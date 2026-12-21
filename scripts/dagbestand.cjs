'use strict'
// Op koersdata staan alleen JSON-gegevens. Neem nooit JavaScript uit een andere branch over.
const fs=require('node:fs')
const {all}=require('../assets/universe')
const selection='data/selections.json'
const file=symbol=>'prices/'+symbol+'.js'
const prefix=symbol=>'stockData['+JSON.stringify(symbol)+']='
function read(symbol){
  const text=fs.readFileSync(file(symbol),'utf8')
  if(!text.startsWith(prefix(symbol)))throw Error('Onverwacht koersbestand '+symbol)
  return JSON.parse(text.slice(prefix(symbol).length))
}
function snapshot(){
  return {
    listings:all.map(m=>[m.symbol,m.ticker||m.symbol]),
    series:Object.fromEntries(all.map(m=>[m.symbol,read(m.symbol)])),
    history:JSON.parse(fs.readFileSync(selection,'utf8'))
  }
}
function restore(previous){
  const current=snapshot()
  if(JSON.stringify(previous.listings)!==JSON.stringify(current.listings))return
  for(const {symbol} of all){
    const rows=previous.series[symbol]
    if(!Array.isArray(rows)||!rows.length||rows.at(-1)[0]<current.series[symbol].at(-1)[0])return
  }
  if(previous.history.at(-1)?.day<current.history.at(-1)?.day)return
  for(const {symbol} of all){
    const rows=previous.series[symbol]
    fs.writeFileSync(file(symbol),prefix(symbol)+'[\n'+rows.map(row=>JSON.stringify(row)).join(',\n')+'\n]\n')
  }
  fs.writeFileSync(selection,JSON.stringify(previous.history,null,2)+'\n')
}
if(require.main===module){
  if(process.argv[2]==='herstel')restore(JSON.parse(fs.readFileSync(process.argv[3],'utf8')))
  else if(process.argv[2]==='bewaar')fs.writeFileSync(process.argv[3],JSON.stringify(snapshot())+'\n')
  else if(process.argv[2]==='publiceer'){
    for(const {symbol} of all){
      fs.copyFileSync(file(symbol),'_site/'+file(symbol))
      const extra='data/'+symbol+'-ohlc.json'
      if(fs.existsSync(extra))fs.copyFileSync(extra,'_site/'+extra)
    }
  }else throw Error('Onbekende stap')
}
module.exports={snapshot,restore}
