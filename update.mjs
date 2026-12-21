import Universe from './assets/universe.js'
import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync,renameSync,existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import markets from './markets.js'

const {instruments}=markets
const holidays=new Set(('2026-11-26 2026-12-25 2027-01-01 2027-01-18 2027-02-15 2027-03-26 2027-05-31 2027-06-18 2027-07-05 2027-09-06 2027-11-25 2027-12-24').split(' '))
const clock=zone=>new Intl.DateTimeFormat('nl-NL',{timeZone:zone,hour:'2-digit',minute:'2-digit'})
const ny=clock('America/New_York')
const date=t=>new Date(t*1000).toISOString().slice(0,10)
const offline=process.env.QUOTE_DIR
function download(m,interval){
  const range=interval==='1d'?'5y':'60d'
  const ticker=m.ticker||m.symbol
  const url='https://query1.finance.yahoo.com/v8/finance/chart/'+ticker+'?interval='+interval+'&range='+range
  const raw=offline?readFileSync(join(offline,ticker+'-'+interval+'.json')):
    execFileSync('curl',['-fsSL','--max-time','25','-A','Mozilla/5.0',url],{maxBuffer:4000000})
  const result=JSON.parse(raw).chart.result[0]
  const meta=result.meta
  const exchange=m.exchangeCode||(m.us?'NMS':m.symbol==='WDP.BR'?'BRU':'AMS')
  if(meta.symbol!==ticker||meta.currency!==m.currency||meta.exchangeName!==exchange||
      meta.dataGranularity!==interval)throw Error('Onjuist fonds, interval, valuta of beurs')
  return result
}
function bar(q,i){
  const prices=['open','high','low','close'].map(k=>q[k][i])
  if(prices.every(p=>p==null))return null
  if(!prices.every(p=>Number.isFinite(p)&&p>0))throw Error('Onvolledige koers')
  const [o,h,l,c]=prices.map(p=>Math.round(p*1000)/1000)
  if(l>Math.min(o,c)||h<Math.max(o,c)||l<=0)throw Error('Ongeldige koers')
  return [o,h,l,c]
}
function build(m){
  const daily=download(m,'1d')
  const now=new Intl.DateTimeFormat('sv-SE',{timeZone:m.zone,dateStyle:'short',timeStyle:'short'}).format(new Date())
  const rows=[]
  const closeOnly=m.kind==='crypto'
  for(const [i,t] of daily.timestamp.entries()){
    const d=date(t)
    if(d>now.slice(0,10)||(d===now.slice(0,10)&&now.slice(-5)<(m.us?'16:30':'18:00')))continue
    const prev=rows.at(-1)?.[0]
    const quote=daily.indicators.quote[0]
    if(closeOnly&&quote.close[i]==null)continue
    // Het ETN heeft losse officiële slotprijzen buiten het intradaybereik.
    // Alleen geobserveerde slotkoersen voor de grafiek, geen verzonnen OHLC.
    const values=closeOnly?[null,null,null,Number.isFinite(quote.close[i])?Number(quote.close[i].toFixed(6)):null]:bar(quote,i)
    if(closeOnly&&!(Number.isFinite(values[3])&&values[3]>0))throw Error('Ongeldig ETN-slot')
    if(!values||(prev&&(d<=prev||Date.parse(d)-Date.parse(prev)>7*86400000)))
      throw Error('Onverwachte koersen of datum op '+d)
    rows.push([d,...values])
  }
  const end=rows.at(-1)[0]
  const start=(Number(end.slice(0,4))-3)+end.slice(4)
  const sample=closeOnly?rows:rows.filter(b=>b[0]>start)
  if(sample.length<200 || (!closeOnly&&sample.length<700&&!['MICC.AS','CVC.AS'].includes(m.symbol)))
    throw Error('Onvolledige historie')
  if(closeOnly)return snapshot(m,sample,end,0)
  const days=new Map(sample.map(b=>[b[0],b]))
  const intra=download(m,'5m')
  const local=clock(m.zone)
  const sessions=new Map()
  for(const [i,t] of intra.timestamp.entries()){
    const d=date(t), time=local.format(t*1000)
    if(!days.has(d)||time<m.open||time>=m.close)continue
    if(d<'2026-09-08'||d>'2027-12-31')throw Error('Actualiseer de Amerikaanse beurskalender')
    if(!sessions.has(d))sessions.set(d,{ny:null,bars:[]})
    const s=sessions.get(d)
    if(ny.format(t*1000)==='09:30'&&!holidays.has(d))s.ny=s.bars.length
    const p=bar(intra.indicators.quote[0],i)
    // The daily feed can round at half a cent. Do not trade on larger contradictions.
    const [, ,high,low]=days.get(d)
    const conflict=p && (p[1]>high+.005001||p[2]<low-.005001)
    s.bars.push({time,p:conflict?null:p})
  }
  const [hour,minute]=m.open.split(':').map(Number)
  let count=0
  for(const [d,s] of sessions){
    // Leave out shortened sessions. Never make up a price for an empty interval.
    if(s.bars.length!==m.intervals||!s.bars[0].p)continue
    if(s.bars.some(({time},i)=>Number(time.slice(0,2))*60+Number(time.slice(3))!==hour*60+minute+5*i))
      throw Error('Onverwachte tijdstippen op '+d)
    if(s.ny!==null&&!(m.us?s.ny===0:[66,78].includes(s.ny)))throw Error('Controleer NY-opening')
    days.get(d).push(s.ny,s.bars.map(x=>x.p))
    count++
  }
  if(count<30||!sample.slice(-3).some(b=>b.length===7))throw Error('Onvoldoende intradaysessies')
  return snapshot(m,sample,end,count)
}
function snapshot(m,sample,end,count){
  const output=fileURLToPath(new URL('./prices/'+m.symbol+'.js',import.meta.url))
  const prefix='stockData['+JSON.stringify(m.symbol)+']='
  if(existsSync(output)){
    const old=readFileSync(output,'utf8')
    if(old.startsWith(prefix)&&JSON.parse(old.slice(prefix.length)).at(-1)[0]>end)
      throw Error('Nieuwste datum zou achteruitgaan')
  }
  const content=prefix+'[\n'+sample.map(b=>JSON.stringify(b)).join(',\n')+'\n]\n'
  return {output,content,info:[m.symbol,end,sample.length,count,sample.at(-1)[4]]}
}
const marketsToUpdate=[...instruments,{...Universe.crypto,zone:'Europe/Paris'}]
const requested=process.argv.slice(2)
if(requested.some(s=>!marketsToUpdate.some(m=>m.symbol===s)))throw Error('Onbekend symbool')
const selected=marketsToUpdate.filter(m=>!requested.length||requested.includes(m.symbol))
// Validate the complete selection before replacing any existing data.
const batch=selected.map(m=>{
  try{return build(m)}catch(e){throw Error(m.symbol+' · '+e.message)}
})
for(const {output,content,info} of batch){
  writeFileSync(output+'.new',content)
  renameSync(output+'.new',output)
  console.log(...info)
}

// Na de hele batch gebruikt de selectie uitsluitend de nieuwste gemeenschappelijke slotdag.
await import('./select.mjs')
