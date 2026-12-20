'use strict'
// Afzonderlijk proefsaldo in eurocenten. Er bestaat geen adapter voor een wallet of broker.
const Paper=(()=>{
  const initial=100000,limit=5000,order=25000
  const cost=gross=>Math.round(gross*.0025)
  function simulate(quotes){
    let cash=initial,units=0,stopped=false,paid=0,next='Afwachten',realized=0
    const reports=[]
    for(const [i,{day,price}] of quotes.entries()){
      if(!/^\d{4}-\d\d-\d\d$/.test(day)||!Number.isFinite(Date.parse(day))||
        new Date(day).toISOString().slice(0,10)!==day||!Number.isSafeInteger(price)||price<1||price>10000000000||
        i&&Date.parse(day)-Date.parse(quotes[i-1].day)!==86400000)throw Error('Gebruik opeenvolgende datums en positieve koersen.')
      const before=reports.at(-1)?.balance??initial
      let action='Geen transactie',fee=0
      const value=Math.round(units*price)
      if(cash+value-cost(value)<=initial-limit)stopped=true
      // Beslissing op het vorige slot, uitvoering op het volgende ingevoerde slot.
      if(units&&(stopped||next==='Verkopen')){
        fee=cost(value)
        cash+=value-fee
        units=0
        realized=cash-initial
        action=stopped?'Noodstop · verkocht':'Verkocht'
      }else if(!stopped&&!units&&next==='Kopen'&&cash>=order+cost(order)){
        units=order/price
        fee=cost(order)
        cash-=order+fee
        action='Gekocht'
      }
      paid+=fee
      const balance=cash+Math.round(units*price)
      const average=n=>quotes.slice(i+1-n,i+1).reduce((a,b)=>a+b.price,0)/n
      const rising=i>=9&&average(5)>average(10)&&price>average(5)
      next=stopped?'Noodstop':units?(price<average(5)?'Verkopen':'Vasthouden'):rising?'Kopen':'Afwachten'
      reports.push({day,price,action,fee,paid,balance,cash,units,realized,open:balance-initial-realized,
        dayNet:balance-before,net:balance-initial,next,remaining:Math.max(0,balance-initial+limit)})
    }
    return {reports,stopped,next,initial,limit,order}
  }
  // Zelfde invoer, afzonderlijke proef voor een belegger zonder automatische uitvoering.
  function investment(quotes,held){
    if(quotes.length<10)return 'Afwachten'
    const average=n=>quotes.slice(-n).reduce((a,q)=>a+q.price,0)/n
    const price=quotes.at(-1).price,fast=average(5),slow=average(10)
    if(held)return price<slow&&fast<slow?'Verkopen':'Vasthouden'
    return price>fast&&fast>slow?'Kopen':'Afwachten'
  }
  return {simulate,investment,initial,limit,order}
})()
if(typeof module!=='undefined')module.exports=Paper
