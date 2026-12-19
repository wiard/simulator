// Download ADYEN.AS daily and intraday bars. Do not send portfolio settings.
import {execFileSync} from 'node:child_process'
import {readFileSync, writeFileSync, renameSync, existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'

const url = 'https://query1.finance.yahoo.com/v8/finance/chart/ADYEN.AS?interval=1d&range=10y'
function download(url,path){
  const raw = path ? readFileSync(path) :
  execFileSync('curl', ['--fail','--silent','--show-error','--max-time','25','-A','Mozilla/5.0',url], {maxBuffer:4000000})
  return JSON.parse(raw).chart.result[0]
}
const result = download(url,process.argv[2])
const {meta,timestamp,indicators}=result
if (meta.symbol!=='ADYEN.AS'||meta.currency!=='EUR'||meta.exchangeName!=='AMS'||result.events?.splits)
  throw new Error('Controleer fonds, valuta en eventuele splitsing.')
const q=indicators.quote[0]
const local=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Amsterdam',dateStyle:'short',timeStyle:'short'}).format(new Date())
const rows=[]
for (const [i,t] of timestamp.entries()){
  const d=new Date(t*1000).toISOString().slice(0,10)
  if(d>local.slice(0,10) || (d===local.slice(0,10) && local.slice(-5)<'18:00')) continue
  const [o,h,l,c]=['open','high','low','close'].map(k=>Math.round(q[k][i]*100)/100)
  const prev=rows.at(-1)?.d
  if(!(l>0 && l<=Math.min(c,o) && h>=Math.max(c,o) && Number.isFinite(h)) ||
     (prev && (d<=prev || Date.parse(d)-Date.parse(prev)>7*86400000)))
    throw new Error('Onverwachte koersen of datum op '+d)
  rows.push({d,o,h,l,c})
}
if(rows.length<1000) throw new Error('Onvolledige historie')
const intraday=download(url.replace('1d&range=10y','5m&range=60d'),process.argv[3])
if(intraday.meta.symbol!=='ADYEN.AS'||intraday.meta.currency!=='EUR'||intraday.meta.dataGranularity!=='5m')
  throw new Error('Controleer vijfminutenkoersen')
const holidays=new Set(('2026-11-26 2026-12-25 2027-01-01 2027-01-18 2027-02-15 2027-03-26 2027-05-31 2027-06-18 2027-07-05 2027-09-06 2027-11-25 2027-12-24').split(' '))
const clock=zone=>new Intl.DateTimeFormat('nl-NL',{timeZone:zone,hour:'2-digit',minute:'2-digit'})
const ny=clock('America/New_York'),ams=clock('Europe/Amsterdam')
const days=new Map(rows.map(r=>[r.d,r]))
const prices=intraday.indicators.quote[0]
for(const [i,t] of intraday.timestamp.entries()){
  const b=days.get(new Date(t*1000).toISOString().slice(0,10))
  const time=ams.format(t*1000)
  if(!b || time<'09:00'||time>='17:30') continue
  if(b.d<'2026-09-08'||b.d>'2027-12-31') throw new Error('Actualiseer NYSE-feestdagen')
  const [o,h,l,c]=['open','high','low','close'].map(k=>Math.round(prices[k][i]*100)/100)
  if(!(l>0 && l<=Math.min(c,o) && h>=Math.max(c,o) && Number.isFinite(h))) continue
  b.bars??=[]
  if(ny.format(t*1000)==='09:30'&&!holidays.has(b.d)) b.ny=b.bars.length
  b.bars.push({time,o,h,l,c})
}
let count=0
for(const b of rows){
  if(!b.bars)continue
  if(b.bars.length!==102 || b.bars.some(({time},i)=>Number(time.slice(0,2))*60+Number(time.slice(3))!==540+5*i)){
    delete b.bars
    delete b.ny
  }else if(b.ny!=null)count++
}
if(count<30 || !rows.slice(-3).some(b=>b.bars))
  throw new Error('Onvoldoende recente, volledige intradaysessies')
console.log(count,'volledige dagen met opening New York')
const output=fileURLToPath(new URL('./quotes.js',import.meta.url))
const prefix='globalThis.adyenBars='
if(existsSync(output) && JSON.parse(readFileSync(output,'utf8').slice(prefix.length)).at(-1).d>rows.at(-1).d)
  throw new Error('Nieuwste datum zou achteruitgaan')
// Publish only the three years used by the simulator. Keep one session per line.
const end=rows.at(-1).d
const start=(Number(end.slice(0,4))-3)+end.slice(4)
const sample=rows.filter(b=>b.d>start)
if(sample.length<700) throw new Error('Onvolledige driejaarsreeks')
const content=prefix+'[\n'+sample.map(b=>JSON.stringify(b)).join(',\n')+'\n]\n'
writeFileSync(output+'.new',content)
renameSync(output+'.new',output)
console.log(sample.length, 'beursdagen',sample[0].d,'t/m',rows.at(-1).d,'· slot',rows.at(-1).c)
