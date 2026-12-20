import test from 'node:test'
import assert from 'node:assert/strict'
import A from './signals.js'
import Turbo from './turbos/turbo.js'
import {parseTrades,schedule,update} from './quotes.mjs'
import {readFileSync} from 'node:fs'

const day='2026-12-18'
const now=Date.parse(day+'T11:00Z')
const bar=(i,c)=>({d:new Date(Date.UTC(2025,0,i+1)).toISOString().slice(0,10),o:c,c,h:c+1,l:c-1})
const series=fn=>Array.from({length:220},(_,i)=>bar(i,fn(i)))

test('SMA50 en SMA200, Wilder ATR en beide trendrichtingen',()=>{
  const up=A.analyse(series(i=>100+i)).at(-1)
  assert.equal(up.fast,294.5)
  assert.equal(up.slow,219.5)
  assert.equal(up.atr,2)
  assert.equal(up.trend,'stijgend')
  assert.equal(A.analyse(series(i=>400-i)).at(-1).trend,'dalend')
  assert.equal(A.analyse(series(()=>100)).at(-1).trend,'consoliderend')
})
test('Uitbraak na smalle band gebruikt uitsluitend voorgaande dagen',()=>{
  const bars=series(()=>100)
  const before=A.analyse(bars)
  bars.push(bar(220,102))
  const after=A.analyse(bars)
  assert.deepEqual(after.slice(0,-1),before)
  assert.equal(after.at(-1).breakout,true)
  assert.equal(after.at(-1).entry,true)
  assert.equal(A.analyse([...bars.slice(0,-1),bar(220,101)]).at(-1).breakout,false)
})
test('Kruising van onder de SMA50 en onvoldoende historie',()=>{
  const bars=series(i=>100+i)
  bars.push(bar(220,250),bar(221,301))
  assert.ok(A.analyse(bars).at(-1).cross)
  assert.equal(A.analyse(bars.slice(0,199)).at(-1).trend,'onvoldoende data')
  assert.throws(()=>A.analyse([bar(0,1)]))
  assert.equal(A.merge(bars,[bars.at(-1)]).length,bars.length)
})
test('Amsterdamse klok, zomertijd, halve dagen, feestdagen en verse koersen',()=>{
  assert.equal(A.clock(Date.parse('2026-07-01T07:00Z')).open,true)
  assert.equal(A.clock(Date.parse('2026-12-18T07:00Z')).open,false)
  assert.equal(A.clock(Date.parse('2026-12-24T13:00Z')).open,false)
  assert.equal(A.clock(Date.parse('2026-12-28T10:00Z')).previous,'2026-12-24')
  assert.equal(A.freshness(now-1800000,now),'')
  assert.equal(A.freshness(now-1800001,now),'Data te oud')
  assert.ok(A.freshness(now+1,now))
  assert.ok(A.freshness(NaN,now))
  assert.equal(schedule(Date.parse('2026-12-25T10:00Z')),null)
  assert.equal(schedule(Date.parse('2026-12-20T10:00Z'),true),'PREVIOUS_TRADING_DAY')
  assert.equal(schedule(now),'CURRENT_TRADING_DAY')
})
const p={side:'long',spot:100,fn:60,sl:70,ratio:4,rate:.035,fee:5,pct:.0005,spread:.05,ask:10,bid:9.95}
const signal={trend:'stijgend',atr:10}
const light=(changes={},s=signal,reason='')=>Turbo.assess({...p,...changes},s,reason).color
test('3 ATR en 0,5% precies op groen, 1,5 ATR of 1,5% precies op oranje',()=>{
  assert.equal(light(),'green')
  assert.equal(light({sl:85}),'orange')
  assert.equal(light({sl:85.01}),'red')
  assert.equal(light({bid:9.85}),'orange')
  assert.equal(light({bid:9.849}),'red')
  assert.equal(light({rate:.25}),'orange')
  assert.equal(light({},{...signal,trend:'consoliderend'}),'orange')
  assert.equal(light({side:'short',fn:140,sl:130,rate:.03},{...signal,trend:'dalend'}),'green')
})
test('Ontbrekende, tegenstrijdige of oude data krijgen voorrang',()=>{
  for(const x of [{bid:11},{ask:NaN},{sl:110},{fn:90}])assert.equal(light(x),'gray')
  assert.equal(light({bid:1},signal,'Data te oud'),'gray')
  assert.equal(light({},{...signal,atr:0}),'gray')
})
const fixture=readFileSync(new URL('./testdata/xams.csv',import.meta.url),'utf8')
test('CSV selecteert alleen XAMS, EUR, Adyen, orderboek, verstreken publicatievertraging en definitief slot',()=>{
  const t=parseTrades(fixture,day,Date.parse(day+'T17:05Z'),true)
  assert.deepEqual(t.bar,{d:day,o:800,h:830,l:790,c:810})
  assert.equal(t.count,4)
  const partial=parseTrades(fixture,day,Date.parse(day+'T16:45Z'),false)
  assert.equal(partial.bar,null)
  assert.equal(partial.price,790)
  assert.throws(()=>parseTrades(fixture,day,Date.parse(day+'T16:45Z'),true))
  assert.throws(()=>parseTrades('fout',day,now,false))
  assert.throws(()=>parseTrades(fixture.replace('"830"','"0"'),day,Date.parse(day+'T17:05Z'),true))
  const notice='Euronext N.V. '+'test '.repeat(50)
  const state=update(null,t,now,notice)
  assert.equal(update(state,t,now+1,notice),state)
  assert.throws(()=>update(state,{...t,at:'2000'},now,notice))
})

test('Kosten precies op 1% en de eerste hogere waarde',()=>{
  const cost=Turbo.holdingCost(p,1,30)
  const ask=cost*100
  assert.equal(light({ask,bid:ask}),'green')
  assert.equal(light({ask:ask-.001,bid:ask-.001}),'orange')
  assert.equal(light({bid:9.94999}),'orange')
})
test('De vorige beursdag moet aanwezig zijn en een gat sluit actuele toetsing uit',()=>{
  const days=[]
  let d=day
  while(days.length<202){
    days.unshift({d,o:1,h:2,l:1,c:2})
    d=A.previous(d)
  }
  const monday=Date.parse('2026-12-21T11:00Z')
  assert.equal(A.complete(days,monday),true)
  assert.equal(A.complete(days.slice(0,-1),monday),false)
  assert.equal(A.complete(days.filter((_,i)=>i!==150),monday),false)
  assert.equal(A.complete(days.slice(0,40),monday),false)
})
test('De kalender sluit de halve dag af en weigert een onbekend kalenderjaar',()=>{
  assert.equal(schedule(Date.parse('2026-12-24T13:35Z')),'CURRENT_TRADING_DAY')
  assert.equal(schedule(Date.parse('2026-12-24T15:00Z')),null)
  assert.throws(()=>schedule(Date.parse('2028-01-03T10:00Z')))
})
