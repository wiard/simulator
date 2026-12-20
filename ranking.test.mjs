import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {commonDate,oscillator,rank,quality} from './ranking.mjs'
import markets from './markets.js'
const read=path=>readFileSync(new URL(path,import.meta.url),'utf8')
const universe=JSON.parse(read('data/universe.json')),financials=JSON.parse(read('data/financials.json'))
const prices=Object.fromEntries(Object.keys(universe).map(s=>[s,JSON.parse(read('prices/'+s+'.js').split('=')[1])]))
const calculate=(series=prices,reports=financials)=>rank(series,universe,reports,markets.instruments)
const r=calculate()

test('De doorsnede telt ook bij een beursfeestdag zonder koers',()=>{
  assert.equal(commonDate([[['01'],['02'],['03']],[['01'],['02'],['04']]]),'02')
  assert.throws(()=>commonDate([[['01']],[['02']]]))
  const extra={...prices,AAPL:[...prices.AAPL,['2099-12-31',1000,1200,900,1100]]}
  assert.deepEqual(calculate(extra),r)
})
test('Eén notering van Alphabet en maximaal vijf unieke bedrijven',()=>{
  assert.equal(r.count,34)
  assert.ok(!universe.GOOG&&universe.GOOGL)
  assert.equal(r.top.length,Math.min(5,r.qualified))
  assert.equal(new Set(r.top.map(x=>x.key)).size,r.top.length)
  assert.equal(r.qualified+r.excluded.length,34)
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
  const f=financials['ASML.AS'],d=f.end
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
