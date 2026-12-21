const test=require('node:test')
const assert=require('node:assert/strict')
const {net,simulate,nyStats}=require('./model')
const cfg={qty:100,gain:1,dip:1,initial:Infinity,fee:5,bps:5,mode:'ny'}
const bar=(o,h=o,l=o,c=o)=>({o,h,l,c})
const day=(d,...bars)=>({d,ny:1,bars,c:bars.at(-1).c})
const one=day('a',bar(100,109,99),bar(98,100,95,96))
const two=day('b',bar(96),bar(101,102,90))
const three=day('c',bar(100),bar(100))
test('Uitstap alleen na NY, open verlies telt mee',()=>{
  let r=simulate([one],cfg)
  assert.equal(r.sales,0)
  assert.equal(r.pnl,net(100,96,100,cfg))
  assert.equal(r.drawdown,-r.pnl)
})
test('Eerst volgende dag terugkopen, 1% van de verkoop af',()=>{
  const r=simulate([one,two,three],cfg)
  assert.equal(r.sales,1)
  assert.equal(r.limit,99.99)
  assert.equal(r.log.length,2)
  assert.equal(r.waiting,1)
  assert.equal(r.longestHold,2)
  assert.equal(r.realized,79.95)
})
test('Betere opening, geen bijkoop',()=>{
  const r=simulate([one,two,one,one],cfg)
  assert.equal(r.lot.price,99.99)
  assert.equal(r.log.length,3)
  assert.equal(simulate([one,two,day('c',bar(95),bar(95))],cfg).lot.price,95)
})
test('Dagpiek vóór limietkoop of in hetzelfde onzekere interval telt niet',()=>{
  const r=simulate([day('a',bar(110),bar(110,115,98,99))],{...cfg,initial:100})
  assert.equal(r.sales,0)
  assert.equal(r.uncertain,1)
})
test('NYSE-feestdag, slotveiling en laatste vijf minuten',()=>{
  const a={...two,ny:undefined,c:98}
  assert.equal(simulate([one,a],cfg).sales,0)
  assert.equal(simulate([one,a],{...cfg,mode:'auction'}).sales,0)
  assert.equal(simulate([one,a],{...cfg,mode:'late'}).sales,1)
})
test('Geen aankoop boven limiet en geen hoogtepunt vóór de koop gebruiken',()=>{
  assert.equal(simulate([three],{...cfg,initial:98}).first,null)
  const d=day('a',bar(105),bar(104,110),bar(100,100,99))
  assert.equal(simulate([d],{...cfg,initial:100}).sales,0)
})
test('Rekenvoorbeeld en onderlinge vergelijking',()=>{
  assert.ok(Math.abs(net(817.1,825.271,100,cfg)-724.98145)<0.0001)
  const r=simulate([{...bar(100,110,99,105),d:'a'}],{...cfg,mode:'whole'})
  assert.equal(r.sales,1)
  assert.equal(r.hold,net(100,105,100,cfg))
})
test('Venster wordt op Amerikaanse tijd gemeten',()=>{
  const r=nyStats([one,two,{...three,ny:undefined}],1)
  assert.equal(r.n,2)
  assert.equal(r.peak,1)
  assert.equal(r.end,0)
})
test('Kostendekkende verkoopgrens bij kleine posities',()=>{
  const r=simulate([one,two],{...cfg,qty:1})
  assert.equal(r.sales,0)
  assert.ok(r.lot.target>110)
})
test('Eerste vijf minuten na New York en laatste vijf geven verschillende uitkomsten',()=>{
  const d=day('a',bar(100),bar(101),bar(97))
  assert.equal(simulate([d],cfg).sales,1)
  assert.equal(simulate([d],{...cfg,mode:'late'}).sales,0)
})

const {instruments,unpack}=require('./markets')
const fs=require('node:fs')
const path=require('node:path')
function readDays(m){
  const prefix='stockData['+JSON.stringify(m.symbol)+']='
  const data=fs.readFileSync(path.join(__dirname,'prices',m.symbol+'.js'),'utf8')
  assert.ok(data.startsWith(prefix))
  return unpack(m,JSON.parse(data.slice(prefix.length)))
}
test('De twee simulatoren gebruiken alleen de vier gekozen aandelen',()=>{
  const universe=require('./assets/universe')
  assert.deepEqual(instruments.map(m=>m.symbol),['ADYEN.AS','INGA.AS','CVC.AS','HAL.AS'])
  assert.deepEqual(universe.stocks.map(x=>x.symbol),instruments.map(x=>x.symbol))
  assert.ok(instruments.every(m=>m.currency==='EUR'&&!m.us))
  assert.equal(universe.crypto.symbol,'SOL-EUR')
})
for(const m of instruments)test(m.symbol+' · handelsuren en koersen',()=>{
  const days=readDays(m)
  assert.ok(days.length>=(['MICC.AS','CVC.AS'].includes(m.symbol)?200:700))
  const intraday=days.filter(b=>b.bars)
  assert.ok(intraday.length>=30)
  assert.ok(days.slice(-3).some(b=>b.bars))
  for(const [i,b] of days.entries()){
    if(i>0) assert.ok(b.d>days[i-1].d)
    assert.ok(b.l>0 && b.l<=Math.min(b.o,b.c) && b.h>=Math.max(b.o,b.c))
    if(b.bars){
      assert.equal(b.bars.length,m.us?78:102)
      assert.equal(b.bars[0].time,m.us?'09:30':'09:00')
      assert.equal(b.bars.at(-1).time,m.us?'15:55':'17:25')
      if(m.us)assert.equal(b.ny,0)
      else if(b.ny!=null)assert.match(b.bars[b.ny].time,/^1[45]:30$/)
      for(const x of b.bars.filter(x=>!x.missing)){
        assert.ok(x.l>=b.l-.005001 && x.h<=b.h+.005001)
      }
    }
  }
  assert.ok(nyStats(intraday,1).n>0)
  for(const mode of ['ny','late','auction','whole']){
    const result=simulate(mode==='whole'?days:intraday,{...cfg,mode})
    assert.ok(Number.isFinite(result.pnl))
    assert.ok(result.first)
  }
})

const {replay}=require('./model')
test('Naspelen verbergt toekomstige pieken en de slotveiling',()=>{
  const d=day('a',bar(100),bar(100,115,98,100),bar(104))
  d.c=110
  assert.deepEqual(replay(d,cfg,100,1).outcomes.map(x=>x.price),[undefined,undefined,undefined])
  assert.deepEqual(replay(d,cfg,100,2).outcomes.map(x=>x.price),[101,undefined,undefined])
  assert.deepEqual(replay(d,cfg,100,3).outcomes.map(x=>x.price),[101,104,undefined])
  const end=replay(d,cfg,100,4)
  assert.equal(end.outcomes[2].price,110)
  assert.equal(end.outcomes[0].rebuy,99.99)
  assert.equal(end.mark,110)
})
test('Verlies blijft open en een NYSE-feestdag heeft geen NY-verkoop',()=>{
  const d={...one,ny:undefined}
  const r=replay(d,cfg,110,3)
  assert.equal(r.outcomes[0].status,'Geen NYSE-sessie')
  assert.ok(r.outcomes.every(x=>x.result<0&&x.rebuy===null))
})
test('Alle daguitkomsten komen overeen met de volledige rekenmotor',()=>{
  for(const m of instruments) for(const d of readDays(m).filter(d=>d.bars)){
    for(const gain of [1,1.5,2]){
      const r=replay(d,{...cfg,gain},d.bars[0].o,d.bars.length+1)
      for(const o of r.outcomes){
        const full=simulate([d],{...cfg,gain,mode:o.mode})
        assert.equal(o.result,full.pnl)
        assert.equal(o.price,full.log[1]?.price)
      }
    }
  }
})
test('Geen handel in een gat, indicatieve waardering op de laatst bekende koers',()=>{
  const b=day('a',bar(100),{time:'15:55',missing:true})
  b.closeTime='16:00'
  b.c=103
  b.ny=0
  const r=replay(b,cfg,100,2)
  assert.equal(r.time,'16:00')
  assert.equal(r.stale,true)
  assert.equal(r.mark,100)
  assert.equal(nyStats([b],1).n,0)
  assert.equal(simulate([b],cfg).sales,0)
  assert.equal(simulate([b],{...cfg,mode:'late'}).sales,0)
  assert.equal(simulate([b],{...cfg,mode:'auction'}).sales,1)
})
