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
