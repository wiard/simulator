'use strict'
// Alleen de bestaande simulatoren rekenen prijzen, signalen en proefresultaten uit.
// Bedragen in het kasboek zijn eurocenten. Koersen staan in de noteringsvaluta.
const Voorstel=(()=>{
  const node=typeof module!=='undefined'
  const A=node?require('../signals'):Adyen
  const T=node?require('../turbos/turbo'):Turbo
  const M=node?require('../model'):{costs,exitLevel,net,simulate,sale}
  const I=node?require('../resultaat/insights'):Insights
  const P=node?require('../resultaat/portfolio'):Portfolio
  const cents=n=>Math.round(n*100)
  const wait=(kind,why)=>({kind,action:'Wachten',why})
  const defaults={stock:10,turbo:2,fx:0}
  const modes=['late','ny','auction','whole']
  const windows={late:'Laatste vijf minuten',ny:'Vanaf New York',auction:'Slotveiling',whole:'Hele dag'}
  function asOf(now){
    const t=A.clock(now)
    return t.known?(A.session(t.day)&&t.time>=A.close(t.day)?t.day:t.previous):null
  }
  // Kies op de eerste 2/3, toets op de laatste 1/3. Beperk de zoekruimte.
  function trial(rows,qty,fee=5,bps=5){
    const recent=rows.filter(b=>b.bars?.length)
    if(recent.length<9)return null // minimaal 6 keuze + 3 toets
    const split=Math.floor(recent.length*2/3)
    const train=recent.slice(0,split)
    const test=recent.slice(split)
    let best
    // Raster: doel 0,5–3% in stappen van 0,5; terugval 0,5–3% in stappen van 0,5
    const gains=[.5,1,1.5,2,2.5,3]
    const dips=[.5,1,1.5,2,2.5,3]
    for(const mode of modes)for(const gain of gains)for(const dip of dips){
      const cfg={mode,qty,gain,dip,fee,bps}
      const r=M.simulate(train,{...cfg,initial:Infinity})
      if(r.first&&Number.isFinite(r.pnl)&&(!best||r.pnl>best.pnl)){
        const t=M.simulate(test,{...cfg,initial:Infinity})
        best={...cfg,pnl:r.pnl,testPnl:t.pnl||0,sessions:train.length,testSessions:test.length}
      }
    }
    return best
  }
  function budget(book,kind){
    const t=P.calculate(book.input)
    const pct=book.limits?.[kind]??defaults[kind]
    if(!(pct>0&&pct<=100))return 0
    return Math.min(t.accounts[kind==='stock'?0:1].balance,Math.floor(t.balance*pct/100))/100
  }
  function stock(selection,series,book,now){
    const missing=why=>wait('stock',why)
    if(!selection?.day||selection.day!==asOf(now))return missing('De top 5 is niet van de laatste afgesloten beursdag.')
    const notes=[]
    for(const s of selection.top.slice(0,5)){
      const rows=series[s.symbol]
      if(!rows?.length||rows.at(-1).d!==selection.day||rows.length<201||
         Math.abs(rows.at(-1).c-s.i.c)>.005001)return missing('Onvoldoende actuele koershistorie voor '+s.name+'.')
      const signal=A.analyse(rows).at(-1)
      if(!signal.entry){notes.push(s.name+' · geen instapsignaal');continue}
      const phases=book.cycles
      if(phases?.day===selection.day&&phases.phases[s.symbol]?.includes('down')){
        notes.push(s.name+' · krimp in het gekozen scenario');continue
      }
      const fxRate=s.us?book.limits?.fx:1
      const hasRate=fxRate>0&&Number.isFinite(fxRate)
      // Bij Amerikaanse aandelen zonder wisselkoers: toon in USD, tel niet mee in eurotekorten
      const fx=hasRate?fxRate:1
      const entry=rows.at(-1).c
      const fee=5,bps=5
      // Bij USD zonder wisselkoers: gebruik een conservatief budget in dollars
      const availableBudget=s.us&&!hasRate?budget(book,'stock'):budget(book,'stock')*fx
      const qty=Math.min(10000,Math.floor((availableBudget-fee)/(entry*(1+bps/10000))))
      if(qty<1)return missing('Het beschikbare demobedrag is te laag voor één aandeel '+s.name+' inclusief kosten.')
      const cfg=trial(rows,qty,fee,bps)
      if(!cfg)return missing('Geen vergelijkbare vijfminutenproef voor '+s.name+'.')
      const target=M.exitLevel(entry,cfg)
      const cost=cents(M.costs(entry,qty,cfg))
      const debit=cents(entry*qty)+cost
      const currency=s.us?'USD':s.currency
      const noFx=s.us&&!hasRate
      return {key:'stock:'+selection.day,kind:'stock',day:selection.day,symbol:s.symbol,name:s.name,
        action:'Kopen',entry,qty,debit,cost,fx:noFx?null:fx,currency,stop:null,loss:debit,target,cfg,
        profit:cents(M.net(entry,target,qty,cfg)),risk:I.risk(s.i.drop),score:s.total,trend:signal.trend,
        window:s.us&&cfg.mode==='ny'?'Vanaf opening':windows[cfg.mode],rebuy:target*(1-cfg.dip/100),
        noFx,testNote:cfg.testSessions?'Getoetst op de laatste '+cfg.testSessions+' sessies':null}
    }
    return missing(notes.join(' · ')||'De selectie bevat geen kandidaten.')
  }

  function product(raw){
    const at=typeof raw.at==='string'?Date.parse(raw.at):raw.at
    if(!/^[A-Z]{2}[A-Z0-9]{9}[0-9]$/.test(raw.id)||!Number.isFinite(at)||
       !Number.isFinite(raw.rate)||typeof raw.linked!=='boolean'||!(raw.ask>=raw.bid&&raw.bid>0))return null
    const p={...raw,at,fee:5,pct:.0005,spread:raw.ask-raw.bid}
    try{T.validate(p)}catch{return null}
    return p
  }
  function turbo(products,series,book,now){
    const missing=why=>wait('turbo',why)
    if(!products.length)return missing('Geen productgegevens beschikbaar.')
    const clock=A.clock(now)
    if(!clock.open)return missing(clock.known?'De beurs is gesloten.':'De beurskalender ontbreekt.')
    const current=products.map(product).filter(p=>p&&!A.freshness(p.at,now,T.criteria.maxAge))
    if(!current.length)return missing('De productkoersen zijn ouder dan 30 minuten of ongeldig.')
    const signals=new Map(),green=[]
    for(const p of current){
      if(!p.symbol.endsWith('.AS'))continue
      if(!signals.has(p.symbol)){
        const rows=series[p.symbol]||[]
        signals.set(p.symbol,A.complete(rows,now)?A.analyse(rows).at(-1):null)
      }
      const signal=signals.get(p.symbol)
      const light=T.assess(p,signal)
      if(light.color==='green')green.push({p,signal,distance:light.distance})
    }
    if(!green.length)return missing('Geen groen licht met de beschikbare trend en productkoersen.')
    const {p,signal}=green.sort((a,b)=>b.distance-a.distance)[0]
    // Ook bij een openingsgap kan de hele aankoop verloren gaan. Reken dus zonder restwaarde.
    const max=budget(book,'turbo')
    const qty=Math.floor((max-p.fee)/(p.ask*(1+p.pct)))
    if(!Number.isSafeInteger(qty)||qty<1)return missing('Eén product overschrijdt de risicogrens inclusief aankoopkosten.')
    const cost=cents(qty*p.ask*p.pct+p.fee)
    const debit=cents(qty*p.ask)+cost
    if(debit>cents(max))return missing('De aankoop overschrijdt het risicobudget.')
    const stop=p.linked?p.fn:p.sl
    const target=p.spot*(p.side==='long'?1.015:.985)
    const lot={qty,debit:debit/100,cash:0}
    const profit=cents(T.trade(p,lot,target,.01).sale.pnl)
    return {key:'turbo:'+clock.day,kind:'turbo',day:clock.day,action:'Kopen',name:p.id,symbol:p.symbol,
      qty,entry:p.ask,currency:'EUR',fx:1,debit,cost,loss:debit,stop,target,profit,risk:'Hoog',p,
      atStop:debit-cents(T.residual(p,stop)*qty),trend:signal.trend}
  }
  return {stock,turbo,product,budget,trial,asOf,defaults,wait}
})()
if(typeof module!=='undefined')module.exports=Voorstel
