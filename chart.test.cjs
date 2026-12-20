'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {slicePeriod,sma,sample,daily,change,ticks}=require('./assets/chart.js')
const rows=Array.from({length:2200},(_,i)=>({d:new Date(Date.UTC(2019,0,1+i)).toISOString().slice(0,10),c:i+1}))
const periodData=rows.filter(r=>r.d<='2024-12-31')
for(const [period,start] of Object.entries({'3m':'2024-09-30','6m':'2024-06-30','12m':'2023-12-31',
  '3y':'2021-12-31','5y':'2019-12-31',max:'2019-01-01'})){
  test('Kalenderperiode '+period+' t/m 31 december',()=>{
    const subset=slicePeriod(periodData,period)
    assert.equal(subset[0].d,start)
    assert.equal(subset.at(-1).d,'2024-12-31')
  })
}
test('Schrikkeldag, weekend en ontbrekende historie',()=>{
  const leap=slicePeriod(rows.filter(r=>r.d<='2024-02-29'),'12m')
  assert.equal(leap[0].d,'2023-02-28')
  const trading=periodData.filter(r=>![0,6].includes(new Date(r.d).getUTCDay()))
  assert.equal(slicePeriod(trading,'6m')[0].d,'2024-07-01')
  assert.deepEqual(slicePeriod(leap,'5y'),[])
  assert.deepEqual(slicePeriod([],'3m'),[])
  assert.deepEqual(slicePeriod(leap.slice(-1),'max'),[])
})
test('Weekslot per maandagweek, inclusief jaarwisseling en onvoltooide laatste week',()=>{
  const trading=['2024-12-23','2024-12-27','2024-12-30','2024-12-31','2025-01-02','2025-01-06'].map(d=>({d}))
  assert.deepEqual(sample(trading,'3y').map(r=>r.d),['2024-12-27','2025-01-02','2025-01-06'])
  for(const period of ['5y','max'])assert.deepEqual(sample(trading,period).map(r=>r.d),['2024-12-31','2025-01-06'])
  for(const period of ['3m','6m','12m'])assert.deepEqual(sample(trading,period),trading)
})
test('SMA50 en SMA200 gebruiken ook de dagen vóór het zichtbare venster',()=>{
  for(const n of [50,200]){
    const averages=sma(rows,n)
    assert.equal(averages[n-2],null)
    assert.equal(averages[n-1],(n+1)/2)
    assert.equal(averages[n],(n+3)/2)
  }
  const visible=slicePeriod(daily(periodData),'5y')
  for(const p of sample(visible,'5y')){
    assert.equal(p.fast,p.c-24.5)
    assert.equal(p.slow,p.c-99.5)
  }
})
test('Rendement op werkelijke begin- en eindkoers, onafhankelijk van uitdunnen',()=>{
  assert.deepEqual(change({c:80},{c:100}),{amount:20,percent:25})
  assert.deepEqual(change({c:100},{c:80}),{amount:-20,percent:-20})
  assert.deepEqual(change({c:100},{c:100}),{amount:0,percent:0})
  assert.equal(change({c:0},{c:100}),null)
  const full=slicePeriod(periodData,'5y')
  assert.equal(change(full[0],full.at(-1)).amount,1827)
})
test('Tijdsas kiest weken, maanden en jaren en beperkt labels op mobiel',()=>{
  const labels=(period,w)=>{
    const part=slicePeriod(periodData,period)
    return ticks(Date.parse(part[0].d),Date.parse(part.at(-1).d),period,w).map(t=>t[1])
  }
  assert.equal(labels('3m',1100)[0],'30 sep')
  assert.equal(labels('6m',1100)[0],'jul')
  assert.equal(labels('5y',1100)[0],'2020')
  assert.ok(labels('12m',240).length<labels('12m',1100).length)
})

test('Prijsas heeft oplopende stappen en op logschaal vaste verhoudingen',()=>{
  const {priceTicks}=require('./assets/chart.js')
  assert.deepEqual(priceTicks(780,967,false),[800,850,900,950])
  const levels=priceTicks(Math.log(10),Math.log(160),true)
  levels.forEach((v,i)=>assert.ok(Math.abs(v-10*2**i)<1e-8))
})

test('Import controleert bronmetadata, volgorde en dagbereik zonder bestanden te schrijven',()=>{
  const {parseDaily}=require('./scripts/backfill-ohlc')
  const m={symbol:'TEST.AS',currency:'EUR'}
  const meta={...m,exchangeName:'AMS',dataGranularity:'1d'}
  const q={open:[11,10],high:[13,11],low:[9,9],close:[12,10.1234]}
  const result={meta,timestamp:[1704196800,1704283200],indicators:{quote:[q]}}
  const read=()=>parseDaily(m,{chart:{result:[result]}})
  assert.equal(read()[1].c,10.123)
  meta.currency='USD'
  assert.throws(read,/valuta/)
  meta.currency='EUR'
  q.high[0]=10
  assert.throws(read,/OHLC/)
  q.high[0]=13
  result.timestamp.reverse()
  assert.throws(read,/OHLC/)
})
test('Import vult alleen oudere sessies aan en bewaakt de aansluiting op de simulator',()=>{
  const {extend}=require('./scripts/backfill-ohlc')
  const recent=rows.slice(5,9),source=rows.slice(0,12)
  assert.deepEqual(extend([],source,recent),rows.slice(0,9))
  assert.deepEqual(extend(rows.slice(0,9),source,recent),rows.slice(0,9))
  assert.throws(()=>extend([],source.slice(0,4),recent),/gedeelde/)
  assert.throws(()=>extend([],[{...source[5],c:800}],recent),/Afwijkende/)
})
