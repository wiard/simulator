// Download only public ADYEN.AS daily bars. Do not send portfolio settings.
import {execFileSync} from 'node:child_process'
import {readFileSync, writeFileSync, renameSync, existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'

const url = 'https://query1.finance.yahoo.com/v8/finance/chart/ADYEN.AS?interval=1d&range=10y'
const raw = process.argv[2] ? readFileSync(process.argv[2]) :
  execFileSync('curl', ['--fail','--silent','--show-error','--max-time','25','-A','Mozilla/5.0',url], {maxBuffer:4000000})
const result = JSON.parse(raw).chart.result[0]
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
const output=fileURLToPath(new URL('./quotes.js',import.meta.url))
const prefix='globalThis.adyenBars='
if(existsSync(output) && JSON.parse(readFileSync(output,'utf8').slice(prefix.length)).at(-1).d>rows.at(-1).d)
  throw new Error('Nieuwste datum zou achteruitgaan')
writeFileSync(output+'.new', prefix+JSON.stringify(rows)+'\n')
renameSync(output+'.new',output)
console.log(rows.length, 'beursdagen',rows[0].d,'t/m',rows.at(-1).d,'· slot',rows.at(-1).c)
