'use strict'
const Lijst=(()=>{
  const groups=new Map()
  let items=new Map(),symbol
  function select(next){
    if(!Universe.isStock(next))throw Error('Onbekend aandeel')
    if(symbol===next)return
    symbol=next
    if(!groups.has(symbol))groups.set(symbol,new Map())
    items=groups.get(symbol)
    form.reset()
    text('manualStatus','')
  }
  const form=document.getElementById('manual')
  const container=document.getElementById('items')
  const order=['green','orange','red','gray']
  let signal,problem
  // Eén toets in hetzelfde tabblad, zonder portefeuille, aantallen of orderbedragen.
  function remember(best){
    const key='denkmachine.turbotoets'
    try{
      if(!best||best.color==='gray')return sessionStorage.removeItem(key)
      const {p,color,distance}=best
      sessionStorage.setItem(key,JSON.stringify({symbol,color,id:p.id,side:p.side,at:p.at,
        leverage:p.spot/Math.abs(p.spot-p.fn),stop:100*distance/p.spot}))
    }catch{}
  }
  function load(p){
    $('side').value=p.side
    $('linked').checked=p.linked
    for(const key of ['spot','fn','sl','ratio','spread'])set(key,p[key])
    set('interest',p.rate*100)
    set('goal',p.spot*(p.side==='long'?1.015:.985))
    $('isin').value=p.id
    set('underlying',p.spot)
    set('bid',p.bid)
    set('ask',p.ask)
    $('observed').value=p.day===Adyen.clock(Date.now()).day?p.time:''
    text('manualStatus',p.id+' geladen')
    switchTab('voorbeeld')
    $('inputs').scrollIntoView({block:'start'})
  }
  function draw(){
    const now=Date.now(), clock=Adyen.clock(now)
    const reason=problem||(!clock.open?(clock.known?'Beurs gesloten':'Kalender controleren'):'')
    $('watchState').classList.toggle('empty',!items.size)
    text('watchState',items.size ? (items.size===1?'1 turbo getoetst':items.size+' turbo’s getoetst') :
      (reason||'Nog geen turbo ingevuld'))
    text('watchHint',items.size?'Klik op een lampje voor de berekening of op een ISIN om de simulator in te vullen.':
      'Vul een turbo in om het eigen lampje te zien. Alleen tijdens beursuren met koersen van maximaal '+Turbo.criteria.maxAge+' minuten oud kan het groen, oranje of rood worden.')
    const list=Array.from(items.values(),p=>({p,...Turbo.assess(p,signal,
      reason||Adyen.freshness(p.at,now,Turbo.criteria.maxAge))}))
    list.sort((a,b)=>order.indexOf(a.color)-order.indexOf(b.color)||b.distance-a.distance)
    if(items.size)remember(list[0])
    const opened=new Set([...container.querySelectorAll('details[open]')].map(n=>n.dataset.id))
    const focus=document.activeElement
    const focused=container.contains(focus)?focus.closest('.productRow')?.dataset.id:null
    const fragment=document.createDocumentFragment()
    for(const {p,color,label,checks} of list){
      const row=document.createElement('div')
      row.className='productRow'
      row.dataset.id=p.id
      const select=document.createElement('button')
      select.type='button'
      select.textContent=p.id+' · '+(p.side==='long'?'Long':'Short')+' →'
      select.title='Laad dit product in de simulator'
      select.onclick=()=>load(p)
      const description=document.createElement('small')
      description.textContent='Bied '+price(p.bid)+' · Laat '+price(p.ask)+' · SL '+price(p.sl)+' · '+date(p.day)+' '+p.time
      const title=document.createElement('div')
      title.append(select,description)
      const details=document.createElement('details')
      details.open=opened.has(p.id)
      details.dataset.id=p.id
      const summary=document.createElement('summary')
      summary.className='light '+color
      summary.textContent=label
      details.append(summary)
      for(const [name,pass,value,unit,limit,op] of checks){
        const line=document.createElement('div')
        const detail=unit?num(value)+unit+' ('+op+' '+num(limit)+unit+')':value
        line.textContent=(pass?'✓ ':'× ')+name+' · '+detail
        details.append(line)
      }
      const remove=document.createElement('button')
      remove.type='button'
      remove.textContent='Verwijder'
      remove.setAttribute('aria-label','Verwijder '+p.id)
      remove.onclick=()=>{items.delete(p.id);if(!items.size)remember();draw();text('manualStatus','Product verwijderd')}
      row.append(title,details,remove)
      fragment.append(row)
    }
    container.replaceChildren(fragment)
    if(focused)container.querySelector('[data-id="'+focused+'"] '+(focus.tagName==='SUMMARY'?'summary':focus.hasAttribute('aria-label')?'button[aria-label]':'button'))?.focus({preventScroll:true})
  }
  form.addEventListener('submit',e=>{
    e.preventDefault()
    const now=Date.now(), {day,time}=Adyen.clock(now)
    const observed=$('observed').value
    const id=$('isin').value.toUpperCase()
    const bid=read('bid'),ask=read('ask'),spot=read('underlying')

    if(observed>time)return text('manualStatus','Vul een tijdstip in dat al voorbij is.')
    if(bid>ask)return text('manualStatus','Biedprijs hoger dan laatprijs.')
    const minutes=s=>Number(s.slice(0,2))*60+Number(s.slice(3,5))
    const at=Math.floor(now/60000)*60000-(minutes(time)-minutes(observed))*60000
    const p={...product(),id,spot,bid,ask,day,time:observed,at,spread:ask-bid}
    if(p.linked)p.sl=p.fn
    try{Turbo.validate(p)}catch(error){return text('manualStatus',error.message)}
    items.set(id,p)
    text('manualStatus',id+' getoetst')
    draw()
    const result=container.querySelector('[data-id="'+id+'"] summary')
    result.focus({preventScroll:true})
    result.scrollIntoView({block:'center'})
  })
  // Adyen ververst via de bestaande proef. De overige fondsen delen dezelfde tijdslimiet.
  setInterval(()=>{if(symbol&&symbol!=='ADYEN.AS'&&!document.hidden)draw()},30000)
  return {select,refresh(s,reason){signal=s;problem=reason;draw()}}
})()
