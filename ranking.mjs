// Dagselectie. De strategiegewichten staan los van de rekenvoorbeelden.
const sum=xs=>xs.reduce((a,b)=>a+b,0)
const mean=xs=>sum(xs)/xs.length
const clamp=x=>Math.max(0,Math.min(1,x))
const ramp=(x,low,high)=>clamp((x-low)/(high-low))
const change=(v,base)=>100*(v/base-1)
const growth=pair=>change(...pair)
const fmt=x=>x.toLocaleString('nl-NL',{maximumFractionDigits:2})
const pct=x=>fmt(x)+'%'
const pair=arr=>Array.isArray(arr)&&arr.length===2&&arr.every(Number.isFinite)
const positive=xs=>pair(xs)&&xs.every(x=>x>0)
const factor=(title,value,fraction,max)=>({title,value,points:Math.round(clamp(fraction)*max),max})
const total=rows=>sum(rows.map(r=>r.points))
const median=values=>{
  const sorted=values.slice().sort((a,b)=>a-b)
  return (sorted[Math.floor((sorted.length-1)/2)]+sorted[Math.floor(sorted.length/2)])/2
}
export function commonDate(series){
  if(!series.length||series.some(rows=>!rows.length))throw Error('Geen koersen')
  const calendars=series.slice(1).map(rows=>new Set(rows.map(b=>b[0])))
  const d=series[0].findLast(([d])=>calendars.every(c=>c.has(d)))?.[0]
  if(!d)throw Error('Geen gezamenlijke beursdag')
  return d
}
export function oscillator(values){
  let up=0,down=0
  return values.map((v,i)=>{
    if(!i)return null
    const diff=v-values[i-1]
    up=(i<=14?up:up*13/14)+Math.max(diff,0)
    down=(i<=14?down:down*13/14)+Math.max(-diff,0)
    if(i<14)return null
    return up+down===0?50:100*up/(up+down)
  })
}
function ema(xs,n){
  const k=2/(n+1)
  let value=xs[0]
  return xs.map(x=>value+=k*(x-value))
}
function indicators(bars){
  const prices=bars.map(x=>x[4]),c=prices.at(-1),fast=ema(prices,12),slow=ema(prices,26)
  const macd=fast.map((x,i)=>x-slow[i]),line=ema(macd,9)
  const rsi=oscillator(prices)
  const low=rows=>Math.min(...rows.map(x=>x[3]))
  const high=rows=>Math.max(...rows.map(x=>x[2]))
  const volatility=rows=>mean(rows.map(x=>(x[2]-x[3])/x[4]))
  const last10=bars.slice(-10),before=bars.slice(-20,-10)
  return {c,old:prices.at(-253),return60:change(c,prices.at(-61)),
    ma50:mean(prices.slice(-50)),ma200:mean(prices.slice(-200)),
    rsi:rsi.at(-1),lowRsi:Math.min(...rsi.slice(-11,-1)),
    hist:macd.at(-1)-line.at(-1),priorHist:macd.at(-2)-line.at(-2),
    support:low(bars.slice(-21,-1)),resistance:high(bars.slice(-21,-1)),
    drop:change(c,high(bars.slice(-252))),rebound:change(c,low(bars.slice(-20))),
    floor:low(last10)>=low(before),calmer:volatility(last10)<volatility(before),
    recovery:c>mean(prices.slice(-10)) && c>prices.at(-6)}
}
export function quality(f,day,currency){
  if(!f || f.currency!==currency || !f.link?.startsWith('https://'))return 'Bron of valuta ontbreekt'
  const age=(Date.parse(day)-Date.parse(f.end))/86400000
  const gap=(Date.parse(f.end)-Date.parse(f.prior))/86400000
  if(!(age>=0&&age<=490&&gap>=330&&gap<=400))return 'Geen twee recente boekjaren'
  if(!pair(f.eps))return 'Winst per aandeel ontbreekt'
  if(!positive(f.eps))return 'Geen twee positieve jaarwinsten per aandeel'
  if(!positive(f.revenue)||!positive(f.equity)||!positive(f.assets)||!pair(f.profit))return 'Onvolledige jaarcijfers'
  if(!['bank','insurance'].includes(f.type)&&(!pair(f.operating)||!pair(f.fcf)))return 'Bedrijfsresultaat of vrije kasstroom ontbreekt'
  return ''
}
function score(x,others){
  const {f,i,sector,us}=x
  const peers=others.filter(y=>y!==x&&y.sector===sector)
  const market=others.filter(y=>y!==x&&y.us===us)
  const prices=peers.filter(y=>!y.reason).map(y=>y.pe)
  const basePE=prices.length?median(prices):median(others.filter(y=>y!==x&&!y.reason).map(y=>y.pe))
  if(!Number.isFinite(basePE)||!market.length)return {reason:'Te weinig vergelijkbare aandelen'}
  const relative=i.return60-mean(market.map(y=>y.i.return60))
  const lag=i.return60-mean((peers.length?peers:market).map(y=>y.i.return60))
  const technical=[
    factor('Trend','SMA 50 / 200 · '+fmt(i.ma50)+' / '+fmt(i.ma200),.5*(i.c>i.ma50)+.5*(i.ma50>i.ma200),20),
    factor('RSI 14','Laagste vorige 10 dagen '+fmt(i.lowRsi)+' · nu '+fmt(i.rsi),i.lowRsi<30&&i.rsi>=30?1:i.rsi>=45&&i.rsi<=65?.6:0,15),
    factor('MACD 12/26/9','Histogram '+fmt(i.hist),.6*(i.hist>0)+.4*(i.hist>i.priorHist),15),
    factor('Steun','Vorige 20 dagen · '+fmt(i.support),i.c>=i.support?1-ramp(change(i.c,i.support),1,7):0,15),
    factor('Uitbraak','Vorige 20 dagen · '+fmt(i.resistance),i.c>i.resistance?1:0,20),
    factor('Relatieve sterkte',fmt(relative)+' procentpunt vs. eigen groep',ramp(relative,-5,10),15)
  ]
  const financial=['bank','insurance'].includes(f.type)
  const sales=growth(f.revenue),earnings=growth(f.eps)
  const discount=change(x.pe,i.old/f.eps[1])
  const margin=(financial?f.profit:f.operating).map((n,j)=>100*n/f.revenue[j])
  const equity=100*f.equity[0]/f.assets[0]
  const roe=100*f.profit[0]/mean(f.equity)
  const roa=100*f.operating[0]/mean(f.assets)
  const fundamental=[
    factor(financial?'Inkomstengroei':'Omzetgroei',pct(sales),ramp(sales,-5,12),15),
    factor('Winstgroei per aandeel',pct(earnings),ramp(earnings,-10,20),20),
    factor('K/W vs. '+(prices.length?'sectorgenoten':'selectie'),fmt(x.pe)+' vs. '+fmt(basePE),ramp(1-x.pe/basePE,-.5,.4),20),
    financial?factor('Rendement op eigen vermogen',pct(roe),ramp(roe,3,14),15):
      factor('Vrije kasstroom',fmt(f.fcf[0])+' mln · vorig jaar '+fmt(f.fcf[1]),f.fcf[0]>0?(f.fcf[0]>f.fcf[1]?1:.6):0,15),
    factor('Eigen vermogen / activa',pct(equity),financial?ramp(equity,2,8):ramp(equity,10,50),10),
    factor(financial?'Nettomarge':'Operationele marge',pct(margin[0])+' vs. '+pct(margin[1]),margin[0]>0?ramp(margin[0]-margin[1],-3,1):0,10),
    financial?factor('Groei eigen vermogen',pct(growth(f.equity)),ramp(growth(f.equity),-5,10),10):
      factor('Bedrijfsresultaat / gem. activa',pct(roa),ramp(roa,2,15),10)
  ]
  const contrarian=[
    factor('Onder jaartop',pct(i.drop),ramp(-i.drop,5,30),15),
    factor('K/W vs. een jaar eerder',pct(discount),ramp(-discount,0,35),20),
    factor('Achterstand in 60 sessies',fmt(lag)+' procentpunt vs. '+(peers.length?'sector':'groep'),ramp(-lag,0,20),15),
    factor('Bedrijfsgroei','Omzet '+pct(sales)+' · winst per aandeel '+pct(earnings),.5*(sales>0)+.5*(earnings>0),20),
    factor('Bodemvorming',(i.floor?'Geen lager dal':'Lager dal')+' · '+(i.calmer?'rustiger':'niet rustiger'),.5*i.floor+.5*i.calmer,15),
    factor('Herstel',pct(i.rebound)+' boven 20-daags dal',i.recovery?ramp(i.rebound,0,7):0,15)
  ]
  const t=total(technical),v=total(fundamental),c=total(contrarian)
  const trend=(45*t+40*v+15*c)/100, contrair=(20*t+40*v+40*c)/100
  return {technical,fundamental,contrarian,t,v,c,trend,contrair,total:Math.max(trend,contrair),
    route:trend>=contrair?'Trend':'Contrair',reason:v<60?'Fundamenteel '+v+' / 100':''}
}
export function rank(series,universe,financials,markets){
  const candidates=markets.filter(m=>universe[m.symbol])
  const day=commonDate(candidates.map(m=>series[m.symbol]||[]))
  const all=candidates.map(({symbol,name,us,currency})=>{
    const rows=series[symbol].filter(b=>b[0]<=day).slice(-400)
    const [key,sector]=universe[symbol]
    const f=financials[symbol]
    const base={symbol,name,us,currency,key,sector}
    if(rows.length<253||rows.some(([d,o,h,l,c],j)=>!(l>0&&l<=Math.min(o,c)&&h>=Math.max(o,c)&&Number.isFinite(h))||j&&d<=rows[j-1][0]))
      return {...base,reason:'Onvoldoende betrouwbare dagkoersen'}
    const i=indicators(rows)
    const reason=quality(f,day,currency)
    return {...base,f,i,reason,pe:reason?null:i.c/f.eps[0]}
  })
  const measured=all.filter(x=>x.i)
  const results=all.map(x=>x.reason?x:{...x,...score(x,measured)})
  const scored=results.filter(x=>Number.isFinite(x.total)).sort((a,b)=>b.total-a.total||b.v-a.v||a.symbol.localeCompare(b.symbol))
  const eligible=scored.filter(x=>!x.reason)
  const seen=new Set()
  const top=eligible.filter(x=>!seen.has(x.key)&&seen.add(x.key))
  return {day,count:all.length,qualified:eligible.length,top,below:scored.filter(x=>x.reason),
    excluded:results.filter(x=>x.reason).map(({name,reason})=>({name,reason}))}
}
