'use strict'
const Insights=(()=>{
  const {calculate,empty,scenario}=typeof module==='undefined'?Portfolio:require('./portfolio.js')
  const periods={day:'Vandaag',week:'Deze week',month:'Deze maand',quarter:'Drie maanden',half:'Zes maanden',year:'Dit jaar',all:'Sinds de start'}
  function boundary(key,now){
    const d=new Date(now)
    d.setHours(0,0,0,0)
    if(key==='all')return -Infinity
    if(key==='week')d.setDate(d.getDate()-(d.getDay()+6)%7)
    if(key==='month')d.setDate(1)
    if(key==='year')d.setMonth(0,1)
    if(key==='quarter'||key==='half'){
      const day=d.getDate()
      d.setDate(1)
      d.setMonth(d.getMonth()-(key==='half'?6:3))
      d.setDate(Math.min(day,new Date(d.getFullYear(),d.getMonth()+1,0).getDate()))
    }
    return +d
  }

  // Vast, fictief kasboek. De saldi worden uitsluitend uit deze mutaties afgeleid.
  function demoBook(){
    const sample=[
      [120,85,-54,130,0,180,-72,110,195,-80,165,122,0,156,-67,135,110,165],
      [120,-77,134,91,-80,151,-94,112,148,-38,193],
      [46,89,-72,76,45,0,-55,124,-35,44,28,35,35]
    ]
    const input=empty()
    input.goal=4000000
    input.accounts.forEach((a,i)=>a.start=[700000,200000,100000][i])
    const start=+new Date(2026,5,20,12),end=+new Date(2026,11,20,12)
    const history=[{at:start,input:structuredClone(input)}]
    const trades=sample.flatMap((list,i)=>list.map((amount,j)=>({
      i,net:amount*100,cost:200,at:Math.round(start+(end-start)*(j+1)/(list.length+1))
    }))).sort((a,b)=>a.at-b.at)
    for(const trade of trades){
      const a=input.accounts[trade.i],gross=trade.net+trade.cost
      a.gain+=Math.max(0,gross)
      a.loss+=Math.max(0,-gross)
      a.cost+=trade.cost
      history.push({at:trade.at,input:structuredClone(input)})
    }
    input.accounts.forEach((a,i)=>a.open=[28000,6000,8000][i])
    history.push({at:end,input:structuredClone(input)})
    return {input,history:history.reverse(),trades,sample:true}
  }

  function series(history){
    return history.slice().reverse().map(({at,input})=>{
      const t=calculate(input)
      return {at,net:t.net,balance:t.balance,paid:t.capital-t.withdraw}
    })
  }
  function growth(history,period,now=Date.now()){
    const points=series(history),start=boundary(period,now)
    const prior=points.findLast(p=>p.at<=start)
    const window=points.filter(p=>p.at>start&&p.at<=now)
    if(prior)window.unshift({...prior,at:start})
    if(window.length<2)return {points:window}
    const first=window[0],last=window.at(-1)
    return {points:window,net:last.net-first.net,flow:last.paid-first.paid,
      balance:last.balance-first.balance,partial:!prior&&period!=='all'}
  }

  function contributions(accounts){
    const volume=accounts.reduce((v,a)=>v+Math.abs(a.net),0)
    return accounts.map(a=>volume?100*a.net/volume:0)
  }
  function roundedShares(shares){
    // Verdeel resterende procentpunten over de grootste afrondingsresten.
    const magnitudes=shares.map(Math.abs)
    const result=magnitudes.map(Math.floor)
    const remaining=Math.round(magnitudes.reduce((a,b)=>a+b,0))-result.reduce((a,b)=>a+b,0)
    const order=result.map((n,i)=>({i,f:magnitudes[i]-n})).sort((a,b)=>b.f-a.f)
    for(const {i} of order.slice(0,remaining))result[i]++
    return result.map((n,i)=>Math.sign(shares[i])*n)
  }
  function performance(trades,history){
    let high=0,drawdown=0
    for(const p of series(history)){
      high=Math.max(high,p.net)
      drawdown=Math.max(drawdown,high-p.net)
    }
    const wins=trades.filter(r=>r.net>0),losses=trades.filter(r=>r.net<0)
    const total=list=>list.reduce((v,a)=>v+a.net,0)
    const average=list=>list.length?Math.round(total(list)/list.length):null
    return {count:trades.length,wins:wins.length,losses:losses.length,flat:trades.length-wins.length-losses.length,
      rate:wins.length+losses.length?100*wins.length/(wins.length+losses.length):null,
      avgWin:average(wins),avgLoss:average(losses),net:total(trades),cost:trades.reduce((v,a)=>v+a.cost,0),
      drawdown:history.length>=2?drawdown:null}
  }
  // Een gekozen tegenwind is alleen een veto op nieuwe aankopen in de proef.
  const factors=['Economie','Beurs','Sector','Bedrijf']
  function decision(stock,held,phases=[]){
    const base=scenario(stock,held)
    const headwinds=factors.filter((_,i)=>phases[i]==='down')
    if(base.action==='Kopen'&&headwinds.length)
      return {action:'Afwachten',why:'Tegenwind in het ingevoerde cyclusscenario ('+headwinds.join(', ')+').'}
    return base
  }
  function risk(drop){return drop<=-30?"Hoog":drop<=-10?"Middel":"Lager"}
  function candidates(selection,cycles={}){
    const universe=typeof module==='undefined'?Universe:require('../assets/universe')
    return selection.top.map((stock,i)=>({stock,i})).filter(x=>universe.isStock(x.stock.symbol))
      .map(({stock,i})=>({stock,i,...decision(stock,false,cycles[stock.symbol])}))
      .filter(x=>x.action==='Kopen'&&Number.isFinite(x.stock.i.drop))
      .map(x=>({...x,risk:risk(x.stock.i.drop)}))
  }
  function turbo(result,now,market){
    if(!result||market.freshness(result.at,now)||!['long','short'].includes(result.side)||
       !['red','orange','green'].includes(result.color)||!/^[A-Z0-9]{12}$/.test(result.id)||
       !(result.stop>0&&result.leverage>0&&Number.isFinite(result.stop+result.leverage)))return null
    return {...result,action:result.color==='red'?'Niet geschikt':result.color==='green'?
      (result.side==='short'?'Short':'Long'):'Wachten'}
  }
  return {risk,turbo,periods,boundary,demoBook,growth,contributions,roundedShares,performance,candidates,decision,factors}
})()
if(typeof module!=='undefined')module.exports=Insights
