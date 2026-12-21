import test from 'node:test'
import assert from 'node:assert/strict'

import P from './resultaat/portfolio.js'
import I from './resultaat/insights.js'
import Voorstel from './assets/voorstel.js'
import D from './assets/demoboek.js'
import fixture from './scripts/proefdata.cjs'
import markets from './markets.js'

const bar=(d,c,bars=[])=>({d,o:c,h:c+1,l:c-1,c,bars})
const days=(n,start='2026-10-01',base=100)=>{
  const result=[]
  let d=new Date(start+'T00:00Z')
  for(let i=0;i<n;i++){
    while(d.getUTCDay()===0||d.getUTCDay()===6)d.setUTCDate(d.getUTCDate()+1)
    result.push(bar(d.toISOString().slice(0,10),base+i*0.1,[{o:base,h:base+2,l:base-1,c:base+1}]))
    d.setUTCDate(d.getUTCDate()+1)
  }
  return result
}

test('Voorstel.asOf geeft de laatst afgesloten beursdag',()=>{
  // During trading hours on a trading day
  const tradingNow=Date.parse('2026-12-18T14:00Z')
  assert.equal(Voorstel.asOf(tradingNow),'2026-12-17')

  // After close on a trading day
  const afterClose=Date.parse('2026-12-18T17:30Z')
  assert.equal(Voorstel.asOf(afterClose),'2026-12-18')

  // Weekend - should return previous trading day
  const weekend=Date.parse('2026-12-20T10:00Z')
  assert.equal(Voorstel.asOf(weekend),'2026-12-18')
})

test('Voorstel.budget berekent beschikbaar bedrag per soort',()=>{
  // Portfolio.calculate verwacht goal en 3 accounts (Aandelen, Turbo's, Crypto)
  // Alle bedragen zijn eurocenten
  const account={start:1000000,deposit:0,withdraw:0,gain:0,loss:0,open:0,cost:0}
  const book={
    input:{goal:0,accounts:[account,{...account},{...account}]},
    limits:{stock:20,turbo:5}
  }
  // Elk account: €10.000 → totaal €30.000
  // budget = min(accountBalance, totalBalance × pct / 100) / 100 (omzetting naar euro)
  // stock: min(10000, 30000 × 20% = 6000) = €6000
  assert.equal(Voorstel.budget(book,'stock'),6000)
  // turbo: min(10000, 30000 × 5% = 1500) = €1500
  assert.equal(Voorstel.budget(book,'turbo'),1500)

  // Zonder limits, gebruik defaults (stock:10, turbo:2)
  const bookNoLimits={input:{goal:0,accounts:[account,{...account},{...account}]}}
  // stock: min(10000, 30000 × 10% = 3000) = €3000
  assert.equal(Voorstel.budget(bookNoLimits,'stock'),3000)
  // turbo: min(10000, 30000 × 2% = 600) = €600
  assert.equal(Voorstel.budget(bookNoLimits,'turbo'),600)
})

test('Voorstel.stock wacht bij verkeerde dag of ontbrekende data',()=>{
  const selection={day:'2026-12-18',top:[{symbol:'INGA.AS',name:'ING',i:{c:100}}]}
  const series={'INGA.AS':days(201,'2026-01-01')}
  const account={start:50000000,deposit:0,withdraw:0,gain:0,loss:0,open:0,cost:0}
  const book={input:{goal:0,accounts:[account,{...account},{...account}]}}

  // Verkeerde dag
  const wrongDay=Date.parse('2026-12-17T17:30Z')
  const r1=Voorstel.stock(selection,series,book,wrongDay)
  assert.equal(r1.action,'Wachten')
  assert.ok(r1.why.includes('niet van de laatste'))

  // Geen series data
  const correctDay=Date.parse('2026-12-18T17:30Z')
  const r2=Voorstel.stock(selection,{},book,correctDay)
  assert.equal(r2.action,'Wachten')
  assert.ok(r2.why.includes('Onvoldoende'))
})

test('Voorstel.turbo wacht zonder geldige producten',()=>{
  const account={start:50000000,deposit:0,withdraw:0,gain:0,loss:0,open:0,cost:0}
  const book={input:{goal:0,accounts:[account,{...account},{...account}]}}
  const now=Date.parse('2026-12-18T10:00Z')

  // Geen producten
  const r1=Voorstel.turbo([],{},book,now)
  assert.equal(r1.action,'Wachten')
  assert.ok(r1.why.includes('productgegevens'))

  // Verouderde producten
  const oldProduct={
    id:'NL0001234567',symbol:'TEST.AS',side:'long',spot:100,fn:60,sl:70,
    ratio:4,rate:.035,bid:10,ask:10.05,linked:false,at:'2026-12-18T08:00Z'
  }
  const r2=Voorstel.turbo([oldProduct],{},book,now)
  assert.equal(r2.action,'Wachten')
  assert.ok(r2.why.includes('ouder dan'))
})

test('Voorstel.wait maakt een wachten-object',()=>{
  const w=Voorstel.wait('stock','Test reden')
  assert.equal(w.kind,'stock')
  assert.equal(w.action,'Wachten')
  assert.equal(w.why,'Test reden')
})

test('Voorstel.defaults zijn correct',()=>{
  assert.equal(Voorstel.defaults.stock,10)
  assert.equal(Voorstel.defaults.turbo,2)
  assert.equal(Voorstel.defaults.fx,0)
})

test('Voorstel.product valideert turbo-producten',()=>{
  // Geldig product
  const valid={
    id:'NL0001234567',symbol:'ADYEN.AS',side:'long',spot:850,fn:700,sl:750,
    ratio:10,rate:.035,bid:15,ask:15.10,linked:false,at:'2026-12-18T10:00Z'
  }
  const p=Voorstel.product(valid)
  assert.ok(p)
  assert.equal(p.symbol,'ADYEN.AS')

  // Ongeldig ISIN
  const badIsin={...valid,id:'INVALID'}
  assert.equal(Voorstel.product(badIsin),null)

  // Negatieve spread
  const badSpread={...valid,bid:16,ask:15}
  assert.equal(Voorstel.product(badSpread),null)
})

test('Voorstel.trial vindt beste parameters op traindata',()=>{
  // Te weinig data
  assert.equal(Voorstel.trial(days(8),100),null)

  // Voldoende data
  const rows=days(60,'2026-09-01')
  const result=Voorstel.trial(rows,100)
  // Kan null zijn als geen winnende strategie, maar moet niet crashen
  if(result){
    assert.ok(['late','ny','auction','whole'].includes(result.mode))
    assert.ok(result.qty===100)
    assert.ok(result.gain>=.5&&result.gain<=3)
    assert.ok(result.dip>=.5&&result.dip<=3)
  }
})

const {now,raw,symbol,quote}=fixture
const series={[symbol]:markets.unpack(markets.instruments.find(m=>m.symbol===symbol),raw)}
const selection={day:'2026-12-18',top:[{symbol,name:'ING',currency:'EUR',total:70,i:{c:104,drop:-8}}]}
const example=I.demoBook()
const proposals=D.proposals(example,selection,series,[quote],now)

test('Eerste instapsignaal, geen tweede koop, geen ongedaan maken na tien seconden',()=>{
  const q=proposals.stock
  assert.equal(q.action,'Kopen')
  assert.equal(q.qty,12)
  const book=D.decide(example,q,true,now)
  assert.equal(D.proposals(book,selection,series,[],now).stock.action,'Wachten')
  assert.equal(D.performance(book).count,0)
  assert.throws(()=>D.decide(book,q,false,now))
  assert.throws(()=>D.undo(book,q.key,now+10000))
  assert.deepEqual(D.undo(book,q.key,now+9999).input,example.input)
  assert.equal(D.list(example).length,0)
})

test('Afgewezen aankoop krijgt een uitkomst zonder het vermogen of de prestaties te veranderen',()=>{
  const q=proposals.stock
  const days={[symbol]:[...series[symbol],{d:'2026-12-21',o:110,h:112,l:109,c:111,ny:0,bars:[{o:110,h:112,l:109,c:111}]}]}
  const later=Date.parse('2026-12-21T18:00Z')
  const skipped=D.review(D.decide(example,q,false,now),days,[],later).book
  assert.deepEqual(skipped.input,example.input)
  assert.equal(D.stats(skipped,false).length,1)
  assert.equal(D.performance(skipped).count,0)
  const held=D.review(D.decide(example,q,true,now),days,[],later)
  assert.equal(held.sales.stock.action,'Verkopen')
  const sold=D.decide(held.book,held.sales.stock,true,later)
  assert.equal(D.performance(sold).wins,1)
  assert.equal(P.calculate(sold.input).net-P.calculate(example.input).net,D.stats(sold,true)[0].net)
  assert.deepEqual(D.undo(sold,held.sales.stock.key,later+1).input,held.book.input)
})

test('USD zonder koers wacht, bij twee dollar per euro worden prijs en kosten omgerekend',()=>{
  const choice={...selection,top:[{...selection.top[0],us:true,currency:'USD'}]}
  assert.equal(Voorstel.stock(choice,series,example,now).action,'Wachten')
  const q=Voorstel.stock(choice,series,{...example,limits:{fx:2}},now)
  // 24 × $104 = €1248. Kosten ($5 + $1,248) / 2 = €3,124.
  assert.equal(q.qty,24)
  assert.equal(q.debit,125112)
})

test('Groenste kandidaten op relatieve stopafstand, geen verouderde quote en maximaal 2% incl. kosten',()=>{
  const other={...quote,id:'NL0001234568',sl:91}
  const q=Voorstel.turbo([other,quote],series,example,now)
  assert.equal(q.name,quote.id)
  assert.equal(q.qty,96)
  // €12.840 × 2% = €256,80. 96 × €2,605 + €5 + 0,05% = €255,21.
  assert.equal(q.loss,25521)
  assert.equal(Voorstel.turbo([quote,{...quote,at:now,bid:2.1}],series,example,now).action,'Wachten')
  assert.match(Voorstel.turbo([quote],series,example,now+1800001).why,/30 minuten/)
  assert.match(Voorstel.turbo([quote],series,example,Date.parse('2026-12-21T19:00Z')).why,/gesloten/)
  assert.throws(()=>D.decide(example,q,true,now+1800001))
  const book=D.decide(example,q,true,now)
  const gap={d:'2026-12-22',o:70,l:68,h:82,c:77}
  const end=D.review(book,{[symbol]:[gap]},[],Date.parse('2026-12-22T18:00Z')).book
  assert.equal(D.stats(end,true)[0].ko,true)
  assert.equal(D.performance(end).net,-25521)
  assert.equal(P.calculate(end.input).balance,1284000-25521)
})

