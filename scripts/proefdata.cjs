'use strict'
// Alleen voor tests. De simulator en het publicatieproces laden dit bestand niet.
const Adyen=require('../signals')
const now=Date.parse('2026-12-21T11:00:00Z')
const symbol='ASML.AS'
const dates=['2026-12-18']
while(dates.length<220)dates.unshift(Adyen.previous(dates[0]))
const raw=dates.map((day,i)=>{
  const price=i===219?104:i===218?96:80+i/10
  const bar=[price,price+1,price-1,price]
  return [day,...bar,66,i>=160?Array(102).fill(bar):null]
})
const quote={id:'NL0001234567',symbol,side:'long',spot:104,fn:78,sl:87,ratio:10,rate:.035,
  bid:2.595,ask:2.605,linked:false,at:now-60000}
module.exports={now,symbol,raw,quote}
