const test=require('node:test')
const assert=require('node:assert/strict')
const {empty,example,calculate,scenario}=require('./portfolio')

test('De drie bijdragen en de volledige opbouw komen tot dezelfde eurocent',()=>{
  const t=calculate(example())
  assert.equal(t.balance,8790085)
  assert.equal(t.net,790085)
  assert.equal(t.net,t.gain-t.loss+t.open-t.cost)
  assert.equal(t.balance,t.accounts.reduce((s,a)=>s+a.balance,0))
  assert.equal(t.net,t.accounts.reduce((s,a)=>s+a.net,0))
})
test('Een extra storting is geen winst en verandert de andere onderdelen niet',()=>{
  const input=example(),before=calculate(input)
  input.accounts[0].deposit+=100000
  const after=calculate(input)
  assert.equal(after.net,before.net)
  assert.equal(after.balance,before.balance+100000)
  assert.equal(after.rate,100*before.net/8100000)
  assert.deepEqual(after.accounts.slice(1),before.accounts.slice(1))
})
test('Nul inleg, verlies en overschrijden van het doel',()=>{
  const input=empty()
  assert.equal(calculate(input).rate,null)
  assert.equal(calculate(input).progress,null)
  input.goal=40000
  Object.assign(input.accounts[2],{start:100000,gain:800,loss:2000,open:-3000,cost:800})
  assert.equal(calculate(input).rate,-5)
  assert.equal(calculate(input).progress,237.5)
})
test('Ongeldige invoer wordt geweigerd',()=>{
  for(const field of [{start:-1},{deposit:1.234},{gain:NaN},{cost:-2},{loss:1},{open:-1}]){
    const data=empty()
    Object.assign(data.accounts[1],field)
    assert.throws(()=>calculate(data))
  }
})
test('Een score zonder bevestiging of koersinformatie leidt niet tot kopen',()=>{
  const stock={v:90,i:{c:99,ma50:100,ma200:91,rsi:50,hist:1,priorHist:0}}
  assert.equal(scenario().action,'Afwachten')
  assert.equal(scenario(stock,false).action,'Afwachten')
  assert.equal(scenario(stock,true).action,'Vasthouden')
  stock.i.c=110
  assert.equal(scenario(stock,false).action,'Kopen')
  Object.assign(stock.i,{c:90,ma200:105,hist:-2})
  assert.equal(scenario(stock,true).action,'Verkopen')
})

test('Terugblik wacht twintig sessies en controleert het vastgelegde slot',()=>{
  const {evaluate}=require('./portfolio')
  const rows=Array.from({length:21},(_,i)=>[String(i),0,0,0,100+i])
  const record={day:'0',close:100,action:'Kopen'}
  assert.equal(evaluate(record,rows.slice(0,20)),null)
  assert.equal(evaluate({...record,close:150},rows),null)
  assert.deepEqual(evaluate(record,rows),{move:20,correct:true})
  assert.deepEqual(evaluate({...record,action:'Afwachten'},rows),{move:20,correct:false})
  rows[20][4]=100
  assert.deepEqual(evaluate(record,rows),{move:0,correct:null})
})

const I=require('./insights')
const Paper=require('./crypto')
const Market=require('../signals')
test('Voorbeeld sluit exact aan op geldpot, bijdragen en demobesluiten',()=>{
  const b=I.demoBook(),t=calculate(b.input),m=I.performance(b.trades,b.history)
  assert.deepEqual([t.balance,t.net,t.rate,t.progress],[1284000,284000,28.4,32.1])
  assert.deepEqual(t.accounts.map(a=>a.net),[168000,72000,44000])
  assert.deepEqual(I.roundedShares(I.contributions(t.accounts)),[59,25,16])
  assert.deepEqual([m.wins,m.losses,m.flat,Math.round(m.rate)],[28,11,3,72])
  assert.equal(m.net,242000)
  assert.equal(m.net+t.open,t.net)
  assert.equal(m.cost,t.cost)
  assert.equal(I.growth(b.history,'half',b.history[0].at).net,284000)
})
test('Geldstromen verklaren saldi zonder winst of terugval te vertekenen',()=>{
  const old=example(),next=example()
  next.accounts[0].withdraw=250000
  next.accounts[1].deposit+=100000
  next.accounts[2].open-=2500
  const h=[{at:2,input:next},{at:1,input:old}]
  const g=I.growth(h,'all',3)
  assert.equal(g.net,-2500)
  assert.equal(g.flow,-150000)
  assert.equal(g.balance,-152500)
  assert.equal(I.performance([],h).drawdown,2500)
  assert.equal(I.performance([{net:0,cost:0}],h).rate,null)
  assert.equal(I.growth(h.slice(1),'half',3).net,undefined)
  assert.deepEqual(I.roundedShares(I.contributions([{net:-30},{net:10},{net:0}])),[-75,25,0])
  next.accounts[0].withdraw=9000000
  assert.throws(()=>calculate(next))
})
test('Periodes volgen maandag, maandgrenzen en schrikkeldagen',()=>{
  const at=new Date(2024,7,31,15)
  const expected={day:[7,31],week:[7,26],month:[7,1],quarter:[4,31],half:[1,29],year:[0,1]}
  for(const [key,[m,d]] of Object.entries(expected))assert.equal(I.boundary(key,at),+new Date(2024,m,d))
  assert.equal(I.boundary('all',at),-Infinity)
})
test('Elke ongunstige cyclus blokkeert uitsluitend nieuwe proefkopen',()=>{
  const s={symbol:'INGA.AS',v:75,i:{c:105,ma50:100,ma200:91,rsi:50,hist:1,priorHist:0,drop:-11}}
  const top=require('../assets/universe').stocks.map(m=>({...s,symbol:m.symbol}))
  assert.equal(I.candidates({top:[...top,{...s,symbol:'NVDA'}]}).length,4)
  for(let i=0;i<4;i++){
    const cycle=Array(4).fill('unknown')
    cycle[i]='down'
    assert.equal(I.candidates({top:[s]},{[s.symbol]:cycle}).length,0)
    assert.equal(I.decision(s,true,cycle).action,'Vasthouden')
  }
})
test('Producttoets vervalt buiten beursuren of na 30 minuten',()=>{
  const at=Date.parse('2026-12-18T10:00:00Z')
  const t={color:'green',at,side:'long',id:'NL1234567890',stop:6,leverage:8}
  assert.equal(I.turbo(t,at,Market).action,'Long')
  assert.equal(I.turbo({...t,side:'short'},at,Market).action,'Short')
  assert.equal(I.turbo({...t,color:'red'},at,Market).action,'Niet geschikt')
  assert.equal(I.turbo({...t,color:'orange'},at,Market).action,'Wachten')
  assert.equal(I.turbo(t,at+1800001,Market),null)
  const end=Date.parse('2026-12-18T16:30:00Z')
  assert.equal(I.turbo({...t,at:end-60000},end,Market),null)
})
const quotes=prices=>prices.map((price,i)=>({day:'2026-12-'+String(i+1).padStart(2,'0'),price}))
const rising=[100,110,120,130,140,150,160,170,180,190,200]
test('BTC-proef handelt pas op het volgende slot en verrekent elke kost eenmaal',()=>{
  const {reports:r}=Paper.simulate(quotes([...rising,150,210]))
  assert.equal(r[9].next,'Kopen')
  assert.equal(r[10].cash,74937) // 100000 - 25000 - 63
  assert.equal(r[10].units,125)
  assert.equal(r[11].next,'Noodstop') // 125 × 150 = 18750, verkoopkosten 47
  assert.equal(r[11].balance,74937+18750-47)
  assert.equal(r[12].balance,r[11].balance)
  assert.equal(r[12].units,0)
  assert.equal(r[12].paid,110)
  assert.equal(r.reduce((v,d)=>v+d.dayNet,0),r.at(-1).net)
})
test('Normale proefverkoop, geen hefboom en controle op opeenvolgende dagen',()=>{
  const {reports:r}=Paper.simulate(quotes([...rising,180,220]))
  assert.equal(r[11].next,'Verkopen')
  assert.equal(r[12].action,'Verkocht')
  assert.equal(r[12].balance,74937+27500-69)
  assert.equal(r[12].open,0)
  assert.throws(()=>Paper.simulate(quotes([100,0])))
  assert.throws(()=>Paper.simulate(quotes([100,101,102]).filter((_,i)=>i!==1)))
})

test('Beleggingsproef onderscheidt positie en ontbrekende historie',()=>{
  const up=quotes(rising),down=up.map((q,i)=>({...q,price:200-i*10}))
  assert.equal(Paper.investment([],true),'Afwachten')
  assert.equal(Paper.investment(up,false),'Kopen')
  assert.equal(Paper.investment(up,true),'Vasthouden')
  assert.equal(Paper.investment(down,true),'Verkopen')
  assert.equal(Paper.investment(down,false),'Afwachten')
})
