import {existsSync,readFileSync,writeFileSync,renameSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {rank} from './ranking.mjs'
import markets from './markets.js'
const root=fileURLToPath(new URL('.',import.meta.url))
const json=path=>JSON.parse(readFileSync(root+path,'utf8'))
const universe=json('data/universe.json'),financials=json('data/financials.json')
const series={}
for(const {symbol} of markets.instruments){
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
const snapshot={day:selection.day,stocks:selection.top.map(x=>({symbol:x.symbol,close:x.i.c,score:x.total}))}
if(records.at(-1)?.day!==selection.day)records.push(snapshot)
// Bewaar ook het oorspronkelijke archief van vóór de beperking van de selectie.
selection.history=records.filter(r=>r.day<selection.day).slice(-250).reverse().map(({day,stocks})=>({
  day,stocks:stocks.filter(({symbol})=>series[symbol]).map(({symbol,close})=>{
    const later=series[symbol].filter(b=>b[0]>day && b[0]<=selection.day)
    return {symbol,returns:[1,5,20,60,250].map(n=>later[n-1]?100*(later[n-1][4]/close-1):null)}
  })
})).filter(r=>r.stocks.length)
const content=prefix+JSON.stringify(selection)+'\n'
writeFileSync(path+'.new',content)
writeFileSync(archive+'.new',JSON.stringify(records,null,2)+'\n')
renameSync(archive+'.new',archive)
renameSync(path+'.new',path)
