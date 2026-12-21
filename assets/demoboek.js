'use strict'
// Dezelfde portefeuille als het overzicht. Alleen het voorbeeld kan voorstellen boeken.
const Demoboek=(()=>{
  const node=typeof module!=='undefined'
  const U=node?require('./universe'):Universe
  const V=node?require('./voorstel'):Voorstel
  const P=node?require('../resultaat/portfolio'):Portfolio
  const A=node?require('../signals'):Adyen
  const I=node?require('../resultaat/insights'):Insights
  const T=node?require('../turbos/turbo'):Turbo
  const M=node?require('../model'):{costs,sale}
  const cents=n=>Math.round(100*n)
  const list=b=>(b.decisions||[]).filter(r=>U.isStock(r.q.symbol))
  const index=q=>q.kind==='stock'?0:1
  const open=(b,kind)=>list(b).find(r=>r.yes&&r.q.kind===kind&&r.q.action==='Kopen'&&!r.result)
  const account=(b,q)=>b.input.accounts[index(q)]
  function snapshot(b,at){
    P.calculate(b.input)
    const time=Math.max(at,(b.history[0]?.at||0)+1)
    b.history=[{at:time,input:structuredClone(b.input)},...b.history].slice(0,100)
  }
  function settle(b,r,exit){
    const q=r.q
    r.result={...exit,net:exit.proceeds-q.debit,cost:q.cost+exit.fee}
    if(!r.yes)return
    const a=account(b,q)
    a.open-=r.mark
    const gross=r.result.net+r.result.cost
    a.gain+=Math.max(gross,0)
    a.loss+=Math.max(-gross,0)
    a.cost+=exit.fee
  }
  function decide(old,q,yes,now){
    if(!U.isStock(q.symbol)||!['Kopen','Verkopen'].includes(q.action)||list(old).some(r=>r.q.key===q.key))
      throw Error('Dit voorstel is al verwerkt of vervallen.')
    if(q.kind==='turbo'&&A.freshness(q.at??q.p.at,now))throw Error('Productkoers verlopen.')
    if(q.kind==='stock'&&q.day!==V.asOf(now))throw Error('Dit dagsignaal is verlopen.')
    if(q.kind==='stock'&&!(q.fx>0))throw Error('Er ontbreekt een wisselkoers.')
    const b=structuredClone(old),holding=open(b,q.kind)
    if(q.action==='Kopen'&&(holding||q.debit>cents(V.budget(old,q.kind))))throw Error('Controleer de beschikbare demoruimte.')
    if(q.action==='Verkopen'&&holding?.q.key!==q.source)throw Error('Geen bijbehorende positie.')
    b.decisions??=[]
    const r={at:now,yes,q,reason:yes?'overgenomen':'overgeslagen',mark:0}
    b.decisions.push(r)
    if(yes){
      if(q.action==='Kopen'){
        const a=account(b,q)
        a.cost+=q.cost
        if(q.p)r.mark=cents(q.qty*q.p.bid)-(q.debit-q.cost)
        a.open+=r.mark
      }else settle(b,holding,q.exit)
      snapshot(b,now)
    }
    return b
  }
  function undo(old,key,now){
    const b=structuredClone(old)
    const i=(b.decisions||[]).findIndex(r=>U.isStock(r.q.symbol)&&r.q.key===key)
    const r=b.decisions?.[i]
    if(!r||now<r.at||now-r.at>=10000)throw Error('De tien seconden zijn verstreken.')
    const {q}=r
    if(r.yes){
      const a=account(b,q)
      if(q.action==='Kopen'){
        if(r.result)throw Error('Deze positie is al gesloten.')
        a.cost-=q.cost
        a.open-=r.mark
      }else{
        const entry=list(b).find(x=>x.q.key===q.source)
        const gross=entry.result.net+entry.result.cost
        a.gain-=Math.max(gross,0)
        a.loss-=Math.max(-gross,0)
        a.cost-=entry.result.fee
        a.open+=entry.mark
        delete entry.result
      }
      snapshot(b,now)
    }
    b.decisions.splice(i,1)
    return b
  }

  // Bepaal alleen een uitkomst uit waargenomen koersen ná de instap.
  function follow(q,series,products,now,skipped){
    const before=q.debit-q.cost
    const last=V.asOf(now)
    if(q.kind==='stock'){
      const rows=(series[q.symbol]||[]).filter(b=>b.d>q.day&&b.d<=last)
      if(!rows.length)return {}
      if(!(q.fx>0))return {}
      const mark=cents(rows.at(-1).c*q.qty/q.fx)-before
      for(const row of skipped?rows:rows.slice(-1)){
        if(q.cfg.mode!=='whole'&&q.cfg.mode!=='auction'&&!row.bars)continue
        const hit=M.sale(row,{target:q.target,index:0,atOpen:true},q.cfg)
        if(!hit.price)continue
        const fee=cents(M.costs(hit.price,q.qty,q.cfg)/q.fx)
        return {mark,exit:{day:row.d,price:hit.price,fee,proceeds:cents(hit.price*q.qty/q.fx)-fee}}
      }
      return {mark}
    }
    const p=q.p
    const rows=(series[q.symbol]||[]).filter(b=>b.d>q.day&&b.d<=last)
    const ticks=products.map(V.product).filter(x=>x&&x.id===p.id&&x.symbol===q.symbol&&x.side===p.side&&
      x.at>p.at&&x.at<=now).sort((a,b)=>a.at-b.at)
    const events=rows.map(bar=>({day:bar.d,bar})).concat(ticks.map(t=>({day:A.clock(t.at).day,t})))
    // Bij onzekere volgorde op dezelfde dag heeft een knock-out voorrang.
    events.sort((a,b)=>a.day.localeCompare(b.day))
    let mark
    for(const {day,bar,t} of events){
      const elapsed=(Date.parse(day)-Date.parse(q.day))/86400000
      const hit=T.knockout(T.after(p,elapsed),bar||{o:t.spot,h:t.spot,l:t.spot})
      if(hit)return {exit:{day,price:hit.residual,fee:0,ko:true,proceeds:cents(hit.residual*q.qty)}}
      if(!t)continue
      mark=cents(t.bid*q.qty)-before
      if((skipped||t===ticks.at(-1))&&(p.side==='long'?t.spot>=q.target:t.spot<=q.target)){
        const fee=cents(p.fee+t.bid*q.qty*p.pct)
        return {mark,exit:{day,at:t.at,price:t.bid,fee,proceeds:cents(t.bid*q.qty)-fee}}
      }
    }
    return {mark}
  }
  function review(old,series,products,now){
    const b=structuredClone(old)
    const sales={}
    let changed=false,update=false
    for(const r of list(b)){
      const q=r.q
      if(r.result||q.action!=='Kopen'||now-r.at<10000)continue
      const {mark,exit}=follow(q,series,products,now,!r.yes)
      if(exit&&(!r.yes||exit.ko)){
        settle(b,r,exit)
        changed=true
        update||=r.yes
        continue
      }
      if(Number.isFinite(mark)&&mark!==r.mark){
        if(r.yes){account(b,q).open+=mark-r.mark;update=true}
        r.mark=mark
        changed=true
      }
      if(exit&&r.yes&&exit.day=== (q.p?A.clock(now).day:V.asOf(now))&&
          (!q.p||!A.freshness(exit.at,now))){
        const key=q.key+':sell:'+exit.day
        if(!list(b).some(x=>x.q.key===key))sales[q.kind]={...q,key,source:q.key,day:exit.day,at:exit.at,
          action:'Verkopen',profit:exit.proceeds-q.debit,exit}
      }
    }
    if(update)snapshot(b,now)
    return {book:changed?b:old,sales}
  }
  function stats(b,yes){
    return list(b).filter(r=>r.yes===yes&&r.q.action==='Kopen'&&r.result)
      .map(r=>({...r.result,at:r.at,i:index(r.q),name:r.q.name}))
  }
  function proposals(book,selection,series,products,now){
    const checked=review(book,series,products,now)
    function choose(kind){
      if(checked.sales[kind])return checked.sales[kind]
      const position=open(checked.book,kind)
      if(position)return {...V.wait(kind,position.q.name+' is in portefeuille. Er is nog geen bevestigd verkoopsignaal.'),short:'In positie'}
      const today=kind==='stock'?V.asOf(now):A.clock(now).day
      const done=list(checked.book).find(r=>r.q.key===kind+':'+today||
        (r.yes&&r.q.kind===kind&&r.q.action==='Verkopen'&&r.q.day===today))
      if(done)return {...V.wait(kind,done.q.name+' is voor deze beursdag al verwerkt.'),short:done.yes?'Afgerond':'Overgeslagen'}
      return kind==='stock'?V.stock(selection,series,checked.book,now):V.turbo(products,series,checked.book,now)
    }
    return {book:checked.book,stock:choose('stock'),turbo:choose('turbo')}
  }
  function performance(book){
    const trades=list(book).length?stats(book,true):book.trades||[]
    return I.performance(trades,book.history)
  }
  return {list,open,decide,review,stats,undo,proposals,performance}
})()
if(typeof module!=='undefined')module.exports=Demoboek
