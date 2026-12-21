import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {commonDate,oscillator,rank,quality} from './ranking.mjs'
import markets from './markets.js'
const read=path=>readFileSync(new URL(path,import.meta.url),'utf8')
const universe=JSON.parse(read('data/universe.json')),financials=JSON.parse(read('data/financials.json'))
const prices=Object.fromEntries(markets.instruments.map(({symbol:s})=>[s,JSON.parse(read('prices/'+s+'.js').split('=')[1])]))
const calculate=(series=prices,reports=financials)=>rank(series,universe,reports,markets.instruments)
const r=calculate()

test('De doorsnede telt ook bij een beursfeestdag zonder koers',()=>{
  assert.equal(commonDate([[['01'],['02'],['03']],[['01'],['02'],['04']]]),'02')
  assert.throws(()=>commonDate([[['01']],[['02']]]))
  const extra={...prices,'ADYEN.AS':[...prices['ADYEN.AS'],['2099-12-31',1000,1200,900,1100]]}
  assert.deepEqual(calculate(extra),r)
})
test('Alleen de vier aandelen mogen in de selectie staan',()=>{
  assert.equal(r.count,4)
  assert.deepEqual(new Set([...r.top,...r.below].map(x=>x.symbol)),new Set(Object.keys(prices)))
  assert.equal(r.top.length,r.qualified)
  assert.equal(new Set(r.top.map(x=>x.key)).size,r.top.length)
  assert.equal(r.qualified+r.excluded.length,4)
  for(const [i,x] of r.top.entries()){
    if(i)assert.ok(r.top[i-1].total>=x.total)
    assert.ok(x.v>=60)
    for(const [rows,total] of [[x.technical,x.t],[x.fundamental,x.v],[x.contrarian,x.c]]){
      assert.equal(rows.reduce((a,b)=>a+b.max,0),100)
      assert.equal(rows.reduce((a,b)=>a+b.points,0),total)
      assert.ok(rows.every(o=>o.points>=0&&o.points<=o.max))
    }
    const trend=.45*x.t+.4*x.v+.15*x.c
    const contra=.2*x.t+.4*x.v+.4*x.c
    assert.ok(Math.abs(Math.max(trend,contra)-x.total)<1e-8)
  }
})
test('Ontbrekende en ongeldige jaarcijfers tellen niet als nul',()=>{
  const f=financials['ADYEN.AS'],d=f.end
  for(const patch of [{fcf:[null,1]},{revenue:[1,null]},{eps:[-1,2]},{currency:'USD'},{end:'2035-01-01'}])
    assert.ok(quality({...f,...patch},d,'EUR'))
  assert.ok(quality(f,'2035-01-01','EUR'))
  assert.deepEqual(calculate(prices,{}).top,[])
})
test('Banken en verzekeraars gebruiken de aangepaste balansregels',()=>{
  for(const k of ['INGA.AS','AGN.AS'])assert.equal(quality(financials[k],financials[k].end,'EUR'),'')
})
test('RSI bij oplopende, dalende en vlakke koersen',()=>{
  const xs=Array.from({length:50},(_,i)=>i)
  assert.equal(oscillator(xs).at(-1),100)
  assert.equal(oscillator(xs.reverse()).at(-1),0)
  assert.equal(oscillator(xs.fill(100)).at(-1),50)
})
test('De gepubliceerde top heeft één peildatum en hetzelfde archief',()=>{
  const published=JSON.parse(read('data/top.js').slice('const stockSelection='.length))
  const archive=JSON.parse(read('data/selections.json'))
  assert.equal(published.day,r.day)
  assert.equal(archive.at(-1).day,published.day)
  assert.equal(new Set(archive.map(x=>x.day)).size,archive.length)
  assert.deepEqual(archive.at(-1).stocks,published.top.map(x=>({symbol:x.symbol,close:x.i.c,score:x.total})))
})

test('De workflow bewaart alleen de actieve reeksen en de ETN bevat echte slotprijzen',async()=>{
  const {default:cache}=await import('./scripts/dagbestand.cjs')
  const {default:U}=await import('./assets/universe.js')
  const {series,listings}=cache.snapshot()
  assert.deepEqual(Object.keys(series),U.all.map(m=>m.symbol))
  assert.deepEqual(listings.at(-1),['SOL-EUR','VSOL.PA'])
  const closes=series[U.crypto.symbol]
  assert.ok(closes.length>200)
  assert.ok(closes.every(([day,o,h,l,c],i)=>o===null&&h===null&&l===null&&c>0&&(!i||day>closes[i-1][0])))
  const saved=JSON.parse(read('data/top.js').slice('const stockSelection='.length))
  assert.ok(saved.history.every(item=>item.stocks.every(s=>U.isStock(s.symbol))))
})
