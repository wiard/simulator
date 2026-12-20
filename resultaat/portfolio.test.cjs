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
