'use strict'

// Bedragen in noteringsvaluta. Rente en variabele orderkosten als fracties.
// Alleen de invoer en weergave ronden af, de berekening gebruikt volle precisie.
const Turbo = (() => {
  const criteria=Object.freeze({minATR:3,redATR:1.5,maxSpread:.5,redSpread:1.5,maxCarry:1,maxAge:30})

  // Beoordeel een handmatig overgenomen bied/laatpaar. De simulator blijft theoretisch.
  function assess(p,signal,unavailable='') {
    const gray=reason=>({color:'gray',label:reason,checks:[],distance:0})
    try{validate(p)}catch(e){return gray(e.message)}
    if(!positive(p.bid)||!positive(p.ask)||p.ask<p.bid || !positive(signal?.atr) ||
      !['stijgend','dalend','consoliderend'].includes(signal.trend))return gray('Onvoldoende gegevens')
    const distance=Math.abs(p.spot-level(p)), buffer=distance/signal.atr
    const spread=100*(p.ask-p.bid)/p.ask
    const carry=100*holdingCost(p,1,30)/((p.ask+p.bid)/2)
    if(!Number.isFinite(carry+buffer+spread))return gray('Ongeldige gegevens')
    const c=criteria
    const direction=signal.trend===(p.side==='long'?'stijgend':'dalend')
    const checks=[
      ['Richting',direction,signal.trend+' · '+p.side],
      ['Afstand tot stop',buffer>=c.minATR-1e-10,buffer,' × ATR',c.minATR,'≥'],
      ['Spread',spread<=c.maxSpread+1e-10,spread,'%',c.maxSpread,'≤'],
      ['Financiering in 30 dagen',carry<=c.maxCarry+1e-10,carry,'%',c.maxCarry,'≤'],
      ['Koersen',!unavailable,unavailable||'Hoogstens '+c.maxAge+' minuten oud']
    ]
    const red=buffer<c.redATR-1e-10 || spread>c.redSpread+1e-10
    const color=unavailable?'gray':red?'red':checks.every(x=>x[1])?'green':'orange'
    return {checks,distance,color,label:unavailable||({red:'Risicogrens overschreden',orange:'Let op',green:'Voldoet aan alle criteria'})[color]}
  }

  function check(condition, message) {
    if (!condition) throw new RangeError(message)
  }
  const positive = n => Number.isFinite(n) && n > 0
  const sign = p => p.side === 'long' ? 1 : -1
  const level = p => p.linked ? p.fn : p.sl

  function validate(p) {
    check(['long','short'].includes(p.side), 'Kies long of short.')
    check(positive(p.spot) && positive(p.fn) && positive(level(p)), 'Vul positieve koersen en niveaus in.')
    const k = sign(p)
    check(k * (p.spot-p.fn) > 0, k > 0
      ? 'Bij long moet het financieringsniveau onder de koers liggen.'
      : 'Bij short moet het financieringsniveau boven de koers liggen.')
    check(p.linked || k * (p.sl-p.fn) > 0, k > 0
      ? 'Bij long moet de stop-loss boven het financieringsniveau liggen. Kies de gelijkheidsoptie voor gelijke niveaus.'
      : 'Bij short moet de stop-loss onder het financieringsniveau liggen. Kies de gelijkheidsoptie voor gelijke niveaus.')
    check(k * (p.spot-level(p)) > 0, k > 0
      ? 'Bij long moet de stop-loss onder de koers liggen.'
      : 'Bij short moet de stop-loss boven de koers liggen.')
    check(positive(p.ratio), 'De ratio moet groter zijn dan nul.')
    check(Number.isFinite(p.rate) && Math.abs(p.rate) <= 1, 'Kies een jaarrente tussen −100% en 100%.')
    check(Number.isFinite(p.spread) && p.spread >= 0, 'Vul een spread van nul of hoger in.')
    check(Number.isFinite(p.fee) && p.fee >= 0 && p.pct >= 0 && p.pct < 1, 'Controleer de orderkosten. Het percentage moet onder 100% liggen.')
  }

  function quote(p, spot = p.spot) {
    const mid = sign(p)*(spot-p.fn)/p.ratio
    return {mid, ask:mid+p.spread/2, bid:mid-p.spread/2}
  }

  function after(p, days) {
    check(Number.isInteger(days) && days >= 0, 'Gebruik een geheel aantal kalenderdagen.')
    const fn = p.fn * (1 + sign(p)*p.rate/365)**days
    return {...p, fn, sl:p.linked ? fn : p.sl}
  }

  function holdingCost(p, qty, days) {
    return sign(p)*(after(p,days).fn-p.fn)*qty/p.ratio
  }

  function open(p, size) {
    validate(p)
    const {mid, ask, bid} = quote(p)
    check(bid >= 0, 'De spread is te groot voor deze productprijs. Controleer ratio en spread.')
    const byBudget = size.budget != null
    const unit = ask*(1+p.pct)
    const qty = byBudget ? Math.floor((size.budget-p.fee)/unit+1e-10) : size.qty
    check(Number.isSafeInteger(qty) && qty > 0, byBudget
      ? 'De inleg is te laag voor één heel product inclusief aankoopkosten.'
      : 'Vul een positief geheel aantal producten in.')
    const debit = qty*unit+p.fee
    const budget = byBudget ? size.budget : debit
    check(positive(budget) && debit <= budget+1e-8, 'Controleer de inleg.')
    const requiredBid = (debit+p.fee)/(qty*(1-p.pct))
    return {qty,mid,ask,bid,debit,budget,cash:Math.max(0,budget-debit),
      leverage:p.spot/(mid*p.ratio),distance:Math.abs(p.spot-level(p))/p.spot,
      breakEven:p.fn+sign(p)*p.ratio*(requiredBid+p.spread/2)}
  }

  function residual(p, execution) {
    return p.linked ? 0 : Math.max(0, quote(p,execution).mid)
  }

  // Bij een gap gaat de opening vóór de dagrange, ook als het slot herstelt.
  function knockout(p, bar) {
    const stop = level(p)
    const k = sign(p)
    const gap = k*(bar.o-stop) < 0
    if (!gap && k*((k > 0 ? bar.l : bar.h)-stop) > 0) return null
    const execution = gap ? bar.o : stop
    return {gap, execution, residual:residual(p,execution)}
  }

  function result(p, lot, spot, hit = null) {
    // De afwikkeling is een uitbetaling. Alleen een gewone verkoop kost een tweede order.
    const perUnit = hit ? hit.residual : Math.max(0,quote(p,spot).bid)
    const gross = perUnit*lot.qty
    const proceeds = hit ? gross : gross*(1-p.pct)-p.fee
    return {perUnit, proceeds, pnl:proceeds-lot.debit, value:lot.cash+proceeds}
  }

  // Fractionele aandelen maken exact hetzelfde startbudget mogelijk, inclusief kosten.
  function share(p, budget, spot) {
    const qty = (budget-p.fee)/(p.spot*(1+p.pct))
    const value = qty*spot*(1-p.pct)-p.fee
    return {qty,value,pnl:value-budget}
  }

  function scenario(p, lot, change) {
    const spot = p.spot*(1+change)
    const hit = knockout(p,{o:p.spot,l:Math.min(p.spot,spot),h:Math.max(p.spot,spot)})
    return {spot,hit,...result(p,lot,spot,hit),stock:share(p,lot.budget,spot)}
  }

  function trade(p,lot,target,dip) {
    check(positive(target) && sign(p)*(target-p.spot)>0, sign(p)>0
      ? 'Kies voor long een verkoopdoel boven de instapkoers.'
      : 'Kies voor short een verkoopdoel onder de instapkoers.')
    check(dip>0 && dip<1,'Kies een terugval tussen 0% en 100%.')
    const sale = result(p,lot,target)
    const rebuy = target*(1-sign(p)*dip)
    return {sale,rebuy,blocked:sign(p)*(rebuy-level(p))<=0}
  }

  function replay(p, size, bars) {
    check(bars.length>=2,'Kies minstens twee beursdagen.')
    const lot = open(p,size)
    const start = bars[0]
    check(p.spot===start.c,'De historische instap moet gelijk zijn aan het eerste slot.')
    let hit = null, current = p
    const rows = bars.map((bar,i)=>{
      const {d,o,h,l,c}=bar
      check([o,h,l,c].every(positive) && l<=Math.min(o,c) && h>=Math.max(o,c),
        'Onvolledige OHLC-koersen voor '+d+'. Alleen slotkoersen onderschatten het risico.')
      const elapsed=(Date.parse(d)-Date.parse(start.d))/86400000
      check(Number.isInteger(elapsed) && (!i || d>bars[i-1].d),'Ongeldige volgorde van de beursdagen.')
      if(i && !hit) {
        current=after(p,elapsed)
        const event=knockout(current,bar)
        if(event) hit={...event,d}
      }
      return {bar,elapsed,fn:current.fn,sl:level(current),hit,
        ...result(current,lot,c,hit),stock:share(p,lot.budget,c)}
    })
    return {lot,rows,hit,end:rows.at(-1)}
  }

  function rebase(p,spot,relative) {
    const factor=relative ? spot/p.spot : 1
    return {...p,spot,fn:p.fn*factor,sl:level(p)*factor}
  }

  // Dezelfde buffer tussen financieringsniveau en stop voor de twee varianten.
  function compare(p, budget, bars, tight, wide) {
    check(tight>0 && wide>tight && wide<1,'De krappe afstand moet positief en kleiner dan de ruime afstand zijn. Kies beide onder 100%.')
    const variant=distance=>{
      const sl=p.spot*(1-sign(p)*distance)
      const fn=sl+(p.fn-level(p))
      check(fn>0,'Kies een kleinere afstand of een kleinere buffer tot het financieringsniveau.')
      const product={...p,fn,sl}
      return {product,...replay(product,{budget},bars)}
    }
    const a=variant(tight), b=variant(wide)
    return {stock:a.end.stock,tight:a,wide:b}
  }

  return {assess,criteria,validate,quote,after,holdingCost,open,residual,knockout,result,share,scenario,trade,replay,rebase,compare}
})()

if (typeof module!=='undefined') module.exports=Turbo
