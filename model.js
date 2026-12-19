'use strict'
// Price levels are mathematical thresholds, not rounded broker orders.
// Costs are charged per side in euros and basis points of notional.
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
  const values=data.filter(b=>b.ny!=null).map(b=>{
    const window=b.bars.slice(b.ny)
    const start=window[0].o
    return {d:b.d, start, peak:Math.max(...window.map(x=>x.h))/start-1,
      end:window.at(-1).c/start-1, auction:b.c/start-1}
  })
  const hits=k=>values.filter(x=>x[k]>=gain/100-1e-9).length
  return {n:values.length, peak:hits('peak'),end:hits('end'),auction:hits('auction'),
    positive:values.filter(x=>x.end>0).length,
    mean:values.reduce((s,x)=>s+x.end,0)/values.length}
}

// For NY rules a first or repeat buy must happen during continuous trading.
// Close-only uses a limit in the auction. The precise fill cannot be guaranteed.
function purchase(b, limit, mode) {
  if(mode==='whole') return enter(b,limit)
  if(!b.bars) throw Error('Vijfminutenkoersen ontbreken op '+b.d)
  const index=b.bars.findIndex(x=>x.l<=limit)
  if(index<0)return null
  return {...enter(b.bars[index],limit),index,time:b.bars[index].time}
}

function sale(b,lot,cfg) {
  const target=lot.target
  if (cfg.mode==='auction') return b.c>=target-1e-8 ? {price:b.c,time:'Veiling'} : {}
  if (cfg.mode==='ny' && b.ny==null) return {}
  const full=cfg.mode==='whole'
  const bars=full?[b]:b.bars
  const start=Math.max(full?0:cfg.mode==='late'?bars.length-1:b.ny,lot.index??0)
  let uncertain=false
  for(let i=start;i<bars.length;i++){
    const x=bars[i]
    if(x.h<target-1e-8)continue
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

if(typeof module!=='undefined') module.exports={costs,net,nyStats,simulate,exitLevel}
