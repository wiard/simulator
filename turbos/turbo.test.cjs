const assert=require('node:assert/strict')
const test=require('node:test')
const T=require('./turbo.js')
const long={side:'long',spot:100,fn:80,sl:85,ratio:10,spread:.10,rate:0,fee:5,pct:.0005}
const short={...long,side:'short',fn:120,sl:115}
const size={qty:100}
const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-8,actual+' ≠ '+expected)
const day=(date,o,h,l,c)=>({d:'2026-12-'+date,o,h,l,c})
const first=day(11,100,130,60,100)

test('Koersen, hefboom en afstand voor beide richtingen',()=>{
  for(const p of [long,short]){
    // 20 / 10 = 2. Bied en laat liggen elk 0,05 van het midden.
    assert.deepEqual(T.quote(p),{mid:2,ask:2.05,bid:1.95})
    const lot=T.open(p,size)
    near(lot.leverage,5) // 100 / 20
    near(lot.distance,.15) // 15 / 100
    near(lot.debit,210.1025) // 205 + 5 + 205 × 0,0005
  }
})
test('Long raakt de stop exact en herstelt vóór het slot',()=>{
  const r=T.replay(long,size,[first,day(14,101,110,85,109),day(15,60,111,55,61)])
  assert.equal(r.rows[0].hit,null) // De beweging vóór het instapslot telt niet.
  assert.equal(r.hit.d,'2026-12-14')
  near(r.hit.residual,.5) // (85 − 80) / 10
  near(r.end.pnl,-160.1025) // 50 uitbetaling − 210,1025 inleg
  assert.equal(r.end.value,r.rows[1].value) // geen heropening
})
test('Short raakt de stop via de dagpiek, met restwaarde',()=>{
  const r=T.replay(short,size,[first,day(14,98,116,91,92)])
  near(r.hit.execution,115)
  near(r.hit.residual,.5) // (120 − 115) / 10
  near(r.end.value,50)
})
test('Gekoppelde stop schuift mee en betaalt nul uit',()=>{
  const p={...long,linked:true,rate:.035}
  const r=T.replay(p,size,[first,day(14,95,101,80,100)])
  near(r.end.sl,r.end.fn)
  near(r.hit.residual,0) // uitvoering = FN
  near(r.end.pnl,-210.1025) // aankoop plus aankoopkosten volledig verloren
})
test('Gap wordt tegen opening afgerekend, restwaarde nooit negatief',()=>{
  const a=T.knockout(long,{o:82,l:76,h:99})
  assert.equal(a.gap,true)
  near(a.residual,.2) // (82 − 80) / 10
  near(T.knockout(short,{o:118,l:95,h:121}).residual,.2) // (120 − 118) / 10
  near(T.knockout(long,{o:70,l:65,h:110}).residual,0) // max(0, −1)
  near(T.knockout(short,{o:125,l:95,h:130}).residual,0)
})
test('30 kalenderdagen rente, gespiegeld en samengesteld',()=>{
  const a={...long,rate:.035}, b={...short,rate:.035}
  near(T.after(a,30).fn,80.230457257854) // 80 × (1 + 0,035/365)^30
  near(T.after(b,30).fn,119.655274068739) // 120 × (1 − 0,035/365)^30
  near(T.holdingCost(a,100,30),2.30457257854) // 100 × 0,230457257854 / 10
  near(T.holdingCost(b,100,30),3.44725931261)
  const r=T.replay(a,size,[first,day(14,100,101,99,100)])
  near(r.end.fn,80*(1+.035/365)**3) // vrijdag tot maandag = drie rentedagen
  near(r.end.sl,85)
})
test('Break-even omvat beide orders en de hele spread',()=>{
  // Benodigd bod (210,1025 + 5) / (100 × 0,9995) = 2,152101050525
  // Midden 2,202101050525. Long 80 + 22,02101 en short 120 − 22,02101.
  for(const [p,expected] of [[long,102.02101050525],[short,97.97898949475]]){
    const lot=T.open(p,size)
    near(lot.breakEven,expected)
    near(T.result(p,lot,lot.breakEven).pnl,0)
  }
})
test('Hele producten, ongebruikt geld en gelijk budget',()=>{
  const lot=T.open(long,{budget:211})
  assert.equal(lot.qty,100) // 101 producten zouden meer dan 211 kosten
  near(lot.cash,.8975)
  const r=T.compare(long,211,[first,day(14,100,103,94,101)],.05,.15)
  // 5% stop op 95, 15% stop op 85. Het dal van 94 raakt alleen de eerste.
  assert.equal(r.tight.hit.execution,95)
  assert.equal(r.wide.hit,null)
  for(const x of [r.stock,r.tight.end,r.wide.end])near(x.value-x.pnl,211)
  near(r.stock.qty,206/100.05) // fracties om dezelfde 211 te beleggen
})
test('Short vergelijkt een stop boven de koers, met dezelfde buffer',()=>{
  const r=T.compare(short,500,[first,day(14,101,106,98,102)],.05,.15)
  near(r.tight.product.fn,110) // SL 105 plus buffer 5
  near(r.wide.product.fn,120)
  assert.equal(r.tight.hit.execution,105)
  assert.equal(r.wide.hit,null)
})
test('Koersdoel en terugkoop zijn gespiegeld',()=>{
  const a=T.trade(long,T.open(long,size),110,.01)
  const b=T.trade(short,T.open(short,size),90,.01)
  near(a.rebuy,108.9) // 110 × 0,99
  near(b.rebuy,90.9) // 90 × 1,01
  near(a.sale.pnl,b.sale.pnl)
  assert.ok(T.scenario(long,T.open(long,size),-.2).hit)
})
test('Onmogelijke niveaus, inleg en ontbrekend dagdal geven uitleg',()=>{
  for(const [p,sl] of [[long,79],[long,80],[long,100],[short,121],[short,100]]){
    assert.throws(()=>T.open({...p,sl},size),/stop-loss/)
  }
  assert.throws(()=>T.open(long,{budget:5}),/inleg/)
  assert.throws(()=>T.replay(long,size,[first,{...day(14,98,99,97,98),l:null}]),/OHLC/)
  assert.throws(()=>T.open({...short,ratio:0},size),/ratio/)
  const scaled=T.rebase(long,200,true)
  near(scaled.fn,160)
  near(scaled.sl,170)
})
