import {existsSync,readFileSync,writeFileSync,renameSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {rank} from './ranking.mjs'
import markets from './markets.js'
const root=fileURLToPath(new URL('.',import.meta.url))
const json=path=>JSON.parse(readFileSync(root+path,'utf8'))
const universe=json('data/universe.json'),financials=json('data/financials.json')
const series={}
for(const symbol of Object.keys(universe)){
  const text=readFileSync(root+'prices/'+symbol+'.js','utf8')
  const prefix='stockData['+JSON.stringify(symbol)+']='
  if(!text.startsWith(prefix))throw Error('Onjuist symbool '+symbol)
  series[symbol]=JSON.parse(text.slice(prefix.length))
}
const selection=rank(series,universe,financials,markets.instruments)
console.log(selection.day,selection.qualified,'kwalificaties',selection.top.map(x=>[x.name,x.route,x.total]))
const path=root+'data/top.js'
const prefix='const stockSelection='
// Behoud de eerste selectie van een dag. Geen teruggevulde resultaten met latere jaarcijfers.
const archive=root+'data/selections.json'
const records=existsSync(archive)?json('data/selections.json'):[]
if(records.at(-1)?.day>selection.day)throw Error('Gemeenschappelijke peildatum zou achteruitgaan')
if(records.at(-1)?.day===selection.day && existsSync(path)){
  console.log('Zelfde peildatum · eerdere selectie behouden')
}else{
  const snapshot={day:selection.day,stocks:selection.top.map(x=>({symbol:x.symbol,close:x.i.c,score:x.total}))}
  records.push(snapshot)
  selection.history=records.slice(0,-1).slice(-250).reverse().map(({day,stocks})=>({
    day,stocks:stocks.map(({symbol,close})=>{
      const later=series[symbol].filter(b=>b[0]>day && b[0]<=selection.day)
      return {symbol,returns:[1,5,20,60,250].map(n=>later[n-1]?100*(later[n-1][4]/close-1):null)}
    })
  }))
  const content=prefix+JSON.stringify(selection)+'\n'
  writeFileSync(path+'.new',content)
  writeFileSync(archive+'.new',JSON.stringify(records,null,2)+'\n')
  renameSync(archive+'.new',archive)
  renameSync(path+'.new',path)
}
