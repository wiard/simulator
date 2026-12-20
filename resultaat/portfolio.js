'use strict'
const Portfolio=(()=>{
  const names=['Aandelen','Turbo’s','Crypto']
  const fields=['start','deposit','withdraw','gain','loss','open','cost']
  const zero=()=>({start:0,deposit:0,withdraw:0,gain:0,loss:0,open:0,cost:0})
  const empty=()=>({goal:0,accounts:names.map(zero)})
  // Alle bedragen zijn eurocenten. Dit voorbeeld staat geheel los van opgeslagen invoer.
  const example=()=>({goal:12500000,accounts:[
    {start:7000000,deposit:480000,gain:554000,loss:84300,open:159500,cost:11000},
    {start:400000,deposit:20000,gain:283000,loss:86800,open:-9700,cost:5875},
    {start:100000,deposit:0,gain:16000,loss:9850,open:-13000,cost:1890}
  ]})
  function check(n,negative=false){
    if(!Number.isSafeInteger(n)||(!negative&&n<0)||Math.abs(n)>99999999999)
      throw Error('Vul geldige bedragen in met maximaal twee decimalen.')
  }
  function calculate(data){
    check(data.goal)
    if(data.accounts?.length!==names.length)throw Error('Drie onderdelen vereist.')
    const totals=zero()
    const accounts=data.accounts.map((original,i)=>{
      const account={withdraw:0,...original}
      for(const field of fields){
        check(account[field],field==='open')
        totals[field]+=account[field]
      }
      const net=account.gain-account.loss+account.open-account.cost
      const capital=account.start+account.deposit
      const balance=capital-account.withdraw+net
      if(balance<0)throw Error(names[i]+' heeft een negatief saldo. Controleer de inleg en het verlies.')
      return {...account,capital,net,balance,rate:capital?100*net/capital:null}
    })
    const net=accounts.reduce((s,a)=>s+a.net,0)
    const capital=totals.start+totals.deposit
    const balance=capital-totals.withdraw+net
    return {...totals,capital,net,balance,accounts,rate:capital?100*net/capital:null,
      progress:data.goal?100*balance/data.goal:null}
  }
  // Historische proefregels. De score rangschikt kandidaten en is geen koopregel.
  function scenario(stock,held){
    const i=stock?.i
    if(!i||![i.c,i.ma50,i.ma200,i.rsi,i.hist,i.priorHist,stock.v].every(Number.isFinite))
      return {action:'Afwachten',why:'Onvoldoende gegevens voor deze proef.'}
    if(held&&i.c<i.ma50&&i.ma50<i.ma200&&i.hist<i.priorHist)
      return {action:'Verkopen',why:'De koers ligt onder beide gemiddelden en het momentum verslechtert.'}
    if(held)return {action:'Vasthouden',why:'De verkoopregel voor de voorbeeldpositie is niet geraakt.'}
    if(stock.v>=70&&i.c>i.ma50&&i.ma50>i.ma200&&i.rsi>=45&&i.rsi<70&&i.hist>i.priorHist)
      return {action:'Kopen',why:'Trend, momentum en bedrijfscijfers voldoen aan de proefregels.'}
    return {action:'Afwachten',why:i.c<i.ma50?'De koers ligt nog onder het gemiddelde van 50 dagen.':
      'Trend, momentum en bedrijfscijfers geven nog geen gezamenlijk signaal.'}
  }
  // Alleen een terugblik op de richting. Geen gesimuleerde order of mutatie van het vermogen.
  function evaluate(record,prices){
    const start=prices.findIndex(r=>r[0]===record.day)
    if(start<0||start+20>=prices.length)return null
    const base=prices[start][4],last=prices[start+20][4]
    if(!(base>0&&last>0)||Math.abs(base-record.close)>.005001)return null
    const move=100*(last-base)/base
    const rising=['Kopen','Vasthouden'].includes(record.action)
    return {move,correct:move===0?null:rising?move>0:move<0}
  }
  return {names,fields,empty,example,calculate,scenario,evaluate}
})()
if(typeof module!=='undefined')module.exports=Portfolio
