'use strict'
;(()=>{
  const el=id=>document.getElementById(id)
  const kind=document.querySelector('header').dataset.section==='aandelen'?'stock':'turbo'
  const stock=kind==='stock'
  const host=el('voorstel-demo'),notice=el('demo-notice')
  const direct=new URLSearchParams(location.search).has('aandeel')||!!location.hash
  const hashTarget=el(location.hash.slice(1))
  if(hashTarget?.closest('#berekening'))el('berekening').open=true
  else if(direct)el('aanpassen').open=true
  let version=0,current,timer
  function fill(q){
    const symbol=q.symbol
    el('stock').value=symbol
    el('stock').dispatchEvent(new Event('change'))
    function apply(){
      if(el('stock').value!==symbol||current!==q)return
      const p=q.p
      const values=stock?{qty:q.qty,buy:q.entry,gain:q.cfg.gain,dip:q.cfg.dip,mode:q.cfg.mode,
        fee:q.cfg.fee,bps:q.cfg.bps,period:60}:
        {side:p.side,spot:p.spot,fn:p.fn,sl:p.linked?p.fn:p.sl,ratio:p.ratio,spread:Number(p.spread.toFixed(8)),
          size:'qty',quantity:q.qty,interest:p.rate*100,fee:p.fee,pct:p.pct*100,goal:q.target,
          isin:p.id,underlying:p.spot,observed:Adyen.stamp(p.at).split(' ')[1],bid:p.bid,ask:p.ask}
      if(!stock){
        el('linked').checked=p.linked
        el('quantity').min=el('quantity').step='1'
        el('sizeLabel').textContent='Aantal producten'
      }
      for(const [id,value] of Object.entries(values))el(id).value=value
      el(stock?'mode':'quantity').dispatchEvent(new Event('input',{bubbles:true}))
    }
    if(!el('app').hidden)return apply()
    const watch=new MutationObserver(()=>{
      if(el('app').hidden&&el('error').hidden)return
      watch.disconnect()
      if(!el('app').hidden)apply()
    })
    for(const id of ['app','error'])watch.observe(el(id),{attributes:true,attributeFilter:['hidden']})
  }
  async function refresh(prefill=false){
    const id=++version
    clearTimeout(timer)
    let book=Demo.load()
    el('demo-limit').value=book.limits?.[kind]??Voorstel.defaults[kind]
    if(stock)el('demo-fx').value=book.limits?.fx||''
    const next=await Demo.prepare(stockSelection,book)
    if(id!==version)return
    if(next.book!==book)Demo.save(next.book)
    const q=current=next[kind]
    host.innerHTML=VoorstelUI.full(q)
    el('demo-uitleg').innerHTML=VoorstelUI.explanation(q)+' '+(stock?
      'De eerste kandidaat uit de top vijf met een instapsignaal telt. De eerste twee derde van de sessies bepalen de keuze. De rest toetst die keuze.':
      'Tijdens beursuren telt alleen groen licht met een koers van maximaal 30 minuten oud. De grootste procentuele afstand tot de stop gaat voor.')
    if(prefill&&q.action!=='Wachten')fill(q)
    if(!stock&&Adyen.clock(Date.now()).open)timer=setTimeout(()=>refresh(),60000)
  }
  function update(prefill){
    refresh(prefill).catch(e=>{
      console.error(e)
      host.textContent='Wachten · Het voorstel kon niet worden gecontroleerd.'
    })
  }
  host.onclick=e=>{
    const button=e.target.closest('button')
    if(!button)return
    if(button.matches('.v-why')){
      el('reason').hidden=!el('reason').hidden
      button.setAttribute('aria-expanded',String(!el('reason').hidden))
      button.textContent=el('reason').hidden?'Toon waarom':'Verberg uitleg'
      return
    }
    if(!button.dataset.choice)return
    try{
      const book=Demoboek.decide(Demo.load(),current,button.dataset.choice==='ja',Date.now())
      const saved=Demo.save(book)
      Demo.undoBar(notice,current,key=>{
        Demo.save(Demoboek.undo(Demo.load(),key,Date.now()))
        update(true)
      },saved)
      update()
    }catch(error){Demo.message(notice,error.message);update()}
  }
  el('aanpassen').addEventListener('toggle',()=>{
    if(el('aanpassen').open&&!el('app').hidden)render()
  })
  el('demo-limits').onsubmit=e=>{
    e.preventDefault()
    const book=Demo.load()
    book.limits={...book.limits,[kind]:el('demo-limit').valueAsNumber}
    if(stock)book.limits.fx=el('demo-fx').valueAsNumber||0
    const saved=Demo.save(book)
    update(true)
    if(!saved)Demo.message(notice,'Opslag geblokkeerd. Wijzigingen gelden op deze pagina.')
    host.scrollIntoView({block:'start'})
  }
  window.addEventListener('storage',e=>{if(e.key===Demo.key)update()})
  window.addEventListener('pageshow',e=>{if(e.persisted)update()})
  update(!direct)
})()
