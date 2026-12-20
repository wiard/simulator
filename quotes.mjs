import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync,renameSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import Adyen from './signals.js'

const source='https://marketdata.euronext.com/data-reporting-service/trades-file'
const isin='NL0012969182'
const wait=15*60000
const minute=time=>Number(time.slice(0,2))*60+Number(time.slice(3,5))
const finalized=(day,time)=>minute(time)>=minute(Adyen.close(day))+30

export function schedule(now,manual=false) {
  const {day,time,known}=Adyen.clock(now)
  if(!known) throw Error('Werk de XAMS-kalender bij.')
  const end=minute(Adyen.close(day)), t=minute(time)
  if(manual && (!Adyen.session(day)||t<560))return 'PREVIOUS_TRADING_DAY'
  if(!Adyen.session(day)||t<560 || (!manual && t>end+50))return null
  return 'CURRENT_TRADING_DAY'
}

export function parseTrades(csv,day,now,final) {
  const lines=csv.split(/\r?\n/)
  const fields=lines.find(x=>x.startsWith('TradingDateTime,'))?.split(',')
  if(!fields)throw Error('Geen CSV-kop')
  const indexes=['TradingDateTime','PublicationDateTime','MifidInstrumentID','MifidPrice',
    'MifidPriceNotation','MifidCurrency','MmtMarketMechanism','MmtModificationIndicator',
    'Venue','MifidQuantity'].map(k=>fields.indexOf(k))
  if(indexes.includes(-1))throw Error('Onbekend bronformaat')
  let first,last,h=0,l=Infinity,count=0
  for(const line of lines){
    if(!line.includes(isin))continue
    const values=line.split(',').map(s=>s.replace(/^"|"$/g,''))
    if(values.length!==fields.length)throw Error('Onvolledige regel')
    const [ts,pub,id,px,notation,ccy,mechanism,mod,venue,qty]=indexes.map(i=>values[i])
    if(id!==isin || venue!=='XAMS' || mechanism!=='1')continue
    const price=Number(px),at=Date.parse(ts),released=Date.parse(pub)
    if(mod!=='-' || ccy!=='EUR'||notation!=='MONE'||!(Number(qty)>0)||
      !(price>0 && Number.isFinite(price)) || !Number.isFinite(at+released) ||
      !ts.endsWith('Z') || !pub.endsWith('Z') || released<at || released>now){
      throw Error('Controleer de bron, prijs of correctie.')
    }
    if(!ts.startsWith(day+'T') || released+wait>now || at+wait>now)continue
    if(!first || ts<first.ts)first={ts,price}
    if(!last || ts>=last.ts)last={ts,price}
    h=Math.max(h,price)
    l=Math.min(l,price)
    count++
  }
  if(!first)throw Error('Geen vertraagde transacties voor '+day)
  const start=Adyen.stamp(Date.parse(first.ts)).slice(-5)
  const end=Adyen.stamp(Date.parse(last.ts)).slice(-5)
  if(start<'09:00'||start>'09:10'||(final && end<=Adyen.close(day))){
    throw Error('Onvolledige beursdag, vorige gegevens blijven behouden.')
  }
  return {at:last.ts,price:last.price,count,bar:final?{d:day,o:first.price,h,l,c:last.price}:null}
}

export function update(old,trades,now,notice) {
  if(!notice?.includes('Euronext N.V.') || notice.length<200)throw Error('Bronvermelding ontbreekt')
  const {at,price,count,bar}=trades
  if(old && at<old.at)throw Error('Oudere transacties geweigerd')
  const days=[...(old?.days||[])]
  if(bar){
    if(days.at(-1)?.d===bar.d)days.pop()
    days.push(bar)
  }
  const next={source,isin,at,price,count,delay:15,days,notice}
  if(old && JSON.stringify({...old,fetched:undefined})===JSON.stringify(next))return old
  return {...next,fetched:new Date(now).toISOString()}
}

function download(url,path){
  return execFileSync('curl',['-fsS','--max-time','60','--retry','1','--max-filesize','30000000',
    ...(path?['-o',path]:[]),url],{encoding:'utf8',maxBuffer:2000000})
}

function main(){
  const now=Date.now(), manual=process.argv.includes('--manual')
  const period=schedule(now,manual)
  if(!period)return console.log('Geen ophaalmoment.')
  const {day,time,previous}=Adyen.clock(now)
  const target=period==='PREVIOUS_TRADING_DAY'?previous:day
  const path='data/adyen.json'
  const old=JSON.parse(readFileSync(path,'utf8'))
  const dir=mkdtempSync(join(tmpdir(),'xams-'))
  try{
    // Neem de door de uitgever voorgeschreven kennisgeving rechtstreeks over.
    const notice=old?.notice?.includes(day.slice(0,4)+' Euronext')?old.notice:
      download(source).match(/&copy; \d{4} Euronext N\.V\. All Rights Reserved\.[^<]+/)?.[0].replace('&copy;','©')
    function get(which,date,final){
      const file=join(dir,'trades.zip')
      download(source+'/download/EQUITIES/'+which+'/AMS',file)
      const csv=execFileSync('unzip',['-p',file,'Trades_Equities.csv'],{encoding:'utf8',maxBuffer:150000000})
      return parseTrades(csv,date,Date.now(),final)
    }
    let base=old
    if(target===day && (!old || old.days.at(-1)?.d<previous || !old.days.length) && (!old||old.at.slice(0,10)<=previous)){
      base=update(old,get('PREVIOUS_TRADING_DAY',previous,true),Date.now(),notice)
    }
    const trades=get(period,target,target<day||finalized(day,time))
    const result=update(base,trades,Date.now(),notice)
    if(result===old)return console.log('Geen nieuwe gegevens.')
    writeFileSync(path+'.new',JSON.stringify(result,null,2)+'\n')
    renameSync(path+'.new',path)
    console.log('ADYEN',trades.at,trades.price,trades.bar||'Lopende sessie')
  }finally{rmSync(dir,{recursive:true,force:true})}
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href)main()
