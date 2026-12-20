'use strict'
// Price levels are mathematical thresholds, not rounded broker orders.
// Costs are charged per side in the instrument currency and basis points of notional.
function costs(price, qty, cfg) {
  return qty ? cfg.fee + qty * price * cfg.bps / 10000 : 0
}

function net(buy, sell, qty, cfg) {
  return (sell - buy) * qty - costs(buy, qty, cfg) - costs(sell, qty, cfg)
}

function exitLevel(price,cfg) {
  const ratio=cfg.bps/10000
  const breakeven=(price*(1+ratio)+2*cfg.fee/cfg.qty)/(1-ratio)
  const target=price*(1+cfg.gain/100)
  return target>breakeven ? target : breakeven+0.01
}

function enter(bar, limit) {
  if (bar.l > limit) return null
  return {price:Math.min(bar.o,limit), atOpen:bar.o <= limit}
}

function nyStats(data, gain) {
  const values=data.filter(b=>b.ny!=null && !b.bars.slice(b.ny).some(x=>x.missing)).map(b=>{
    const window=b.bars.slice(b.ny)
    const start=window[0].o
    return {d:b.d, start, peak:Math.max(...window.map(x=>x.h))/start-1,
      end:window.at(-1).c/start-1, auction:b.c/start-1}
  })
  const hits=k=>values.filter(x=>x[k]>=gain/100-1e-9).length
  return {n:values.length, peak:hits('peak'),end:hits('end'),auction:hits('auction'),
    positive:values.filter(x=>x.end>0).length,
    mean:values.length?values.reduce((s,x)=>s+x.end,0)/values.length:null}
}

// For NY rules a first or repeat buy must happen during continuous trading.
// Close-only uses a limit in the auction. The precise fill cannot be guaranteed.
function purchase(b, limit, mode) {
  if(mode==='whole') return enter(b,limit)
  if(!b.bars) throw Error('Vijfminutenkoersen ontbreken op '+b.d)
  const index=b.bars.findIndex(x=>!x.missing && x.l<=limit)
  if(index<0)return null
  return {...enter(b.bars[index],limit),index,time:b.bars[index].time}
}

function sale(b,lot,cfg,completed=b.bars?.length) {
  const target=lot.target
  if (cfg.mode==='auction') return b.c>=target-1e-8 ? {price:b.c,time:'Veiling'} : {}
  if (cfg.mode==='ny' && b.ny==null) return {}
  const full=cfg.mode==='whole'
  const bars=full?[b]:b.bars
  const start=Math.max(full?0:cfg.mode==='late'?bars.length-1:b.ny,lot.index??0)
  let uncertain=false
  for(let i=start;i<(full?1:completed);i++){
    const x=bars[i]
    if(x.missing || x.h<target-1e-8)continue
    // Do not assume a peak in the buy bar came after the buy.
    if(!lot.atOpen && i===(lot.index??0) && x.c<target-1e-8){
      uncertain=true
      continue
    }
    const price=(!lot.atOpen && i===(lot.index??0)) ? target : Math.max(target,x.o)
    return {price,time:x.time,uncertain}
  }
  return {uncertain}
}

// Only closed five-minute intervals are visible. The auction is a separate step.
// A manual cost basis assumes the position already existed before the session.
function replay(day,cfg,buy,step){
  const n=day.bars.length
  const completed=Math.min(n,Math.max(0,Math.floor(step)))
  const closed=step>n
  const previous=day.bars.slice(0,completed).findLast(b=>!b.missing)
  const mark=closed?day.c:previous?.c??day.bars[0].o
  const stale=!closed && !!day.bars[completed-1]?.missing
  const time=closed?'Slotveiling':completed===n?(day.closeTime||'17:30'):day.bars[completed].time
  const target=exitLevel(buy,cfg)
  const lot={price:buy,atOpen:true,index:0,target}
  const outcomes=['ny','late','auction'].map(mode=>{
    const auction=mode==='auction'
    const unavailable=mode==='ny' && day.ny==null
    const available=auction?closed:completed>(mode==='ny'?day.ny:n-1)
    const exit=available&&!unavailable?sale(day,lot,{mode},completed):{}
    const status=unavailable?'Geen NYSE-sessie':exit.price?'Verkocht':available?'Aanhouden':'Nog niet gestart'
    return {mode,status,price:exit.price,time:exit.time,
      result:net(buy,exit.price??mark,cfg.qty,cfg),
      rebuy:exit.price==null?null:exit.price*(1-cfg.dip/100)}
  })
  return {time,completed,closed,mark,stale,target,outcomes}
}

// One lot, no pyramiding, no same-day re-entry. Reserve cash after a sale.
// A buy on a later day can be filled at a better opening price.
function simulate(bars, cfg) {
  const {qty, dip, initial, mode}=cfg
  let limit=initial, lot=null, first=null, realized=0, waiting=0, longestWait=0
  let peak=0, drawdown=0, longestHold=0, uncertain=0, sales=0, blocked=false
  const log=[], curve=[]
  for(const [i,b] of bars.entries()){
    if(!lot){
      const fill=purchase(b,limit,mode)
      if(fill){
        const debit=qty*fill.price+costs(fill.price,qty,cfg)
        if(first && debit>first.debit+realized+1e-8){
          blocked=true
        }else{
          lot={...fill,start:i,date:b.d,target:exitLevel(fill.price,cfg)}
          if(!first) first={...lot,debit}
          waiting=0
          log.push({d:b.d,kind:'Koop',price:fill.price,time:fill.time})
        }
      }
      if(!lot) longestWait=Math.max(longestWait,++waiting)
    }
    if(lot){
      const age=i-lot.start+1
      longestHold=Math.max(longestHold,age)
      const exit=sale(b,lot,cfg)
      if(exit.uncertain) uncertain++
      if(exit.price){
        const result=net(lot.price,exit.price,qty,cfg)
        realized+=result
        sales++
        limit=exit.price*(1-dip/100)
        log.push({d:b.d,kind:'Verkoop',time:exit.time,price:exit.price,result,age,uncertain:exit.uncertain})
        lot=null
      }else{
        lot.index=0
        lot.atOpen=true
      }
    }
    const pnl=realized+(lot ? net(lot.price,b.c,qty,cfg) : 0)
    const hold=first ? net(first.price,b.c,qty,cfg) : 0
    peak=Math.max(peak,pnl)
    drawdown=Math.max(drawdown,peak-pnl)
    curve.push({d:b.d,pnl,hold})
  }
  return {first,lot,limit,log,curve,realized,waiting,longestWait,longestHold,sales,
    blocked,uncertain,drawdown,...curve.at(-1)}
}

if(typeof module!=='undefined') module.exports={costs,net,nyStats,simulate,exitLevel,replay,sale}
