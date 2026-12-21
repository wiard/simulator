'use strict'
const LongTerm=(()=>{
  const base=new URL('../',document.currentScript.src)
  const template=document.createElement('template')
  template.innerHTML=`
  <article class="lt-card">
    <div class="lt-head">
      <div class="lt-name"><h3></h3><span class="lt-symbol"></span></div>
      <div class="lt-quote"><small>Laatste slot</small><strong></strong></div>
      <div class="lt-return" aria-live="polite"><small>Rendement</small><strong></strong></div>
    </div>
    <div class="lt-tools">
      <div class="lt-periods" role="group" aria-label="Periode"></div>
      <div class="lt-legend">
        <label><input type="checkbox" name="fast">SMA50</label>
        <label><input type="checkbox" name="slow">SMA200</label>
        <label hidden><input type="checkbox" name="log">Log-schaal</label>
      </div>
    </div>
    <div class="lt-plot">Koersen laden…</div>
    <small class="lt-source"></small>
  </article>
`
  const {periods,slicePeriod,change,date,percent,cash}=LongChart
  async function json(path){
    if(location.protocol==='file:')return null
    try{
      const response=await fetch(new URL('data/'+path,base),{signal:AbortSignal.timeout(8000)})
      return response.ok?await response.json():null
    }catch{return null}
  }
  let archives
  function prices(symbol){
    if(stockData[symbol])return Promise.resolve(stockData[symbol])
    return new Promise(resolve=>{
      const script=document.createElement('script')
      script.src=new URL('prices/'+symbol+'.js?v=3',base)
      script.onload=()=>resolve(stockData[symbol]||[])
      script.onerror=()=>resolve([])
      document.head.append(script)
    })
  }
  async function historyFor({symbol,currency,kind,ticker,product}){
    if(kind==='crypto'){
      const rows=(await prices(symbol)).map(([d,,,,c])=>({d,c}))
      return {rows,source:'Yahoo Finance · '+product+' · '+ticker+' · EUR per ETN'}
    }
    archives??=json('ohlc-index.json')
    const [raw,index,extra]=await Promise.all([prices(symbol),archives,symbol==='ADYEN.AS'?json('adyen.json'):null])
    const recent=raw.map(([d,o,h,l,c])=>({d,o,h,l,c}))
    let rows=recent
    if(Array.isArray(index)&&index.includes(symbol)){
      const file=await json(symbol+'-ohlc.json')
      if(file?.symbol===symbol&&file.currency===currency&&Array.isArray(file.days)){
        const older=file.days.filter(r=>!recent.length||r.d<recent[0].d)
        if(older.length&&older.every(r=>r&&Adyen.validBar(r))&&
          (!recent.length||Date.parse(recent[0].d)-Date.parse(older.at(-1).d)<=7*86400000)){
          rows=older.concat(recent)
        }
      }
    }
    const source=['Yahoo Finance']
    if(rows.length&&extra?.isin==='NL0012969182'&&Array.isArray(extra.days)&&
        extra.days.every(r=>r&&Adyen.validBar(r)&&r.d<=extra.at?.slice(0,10))){
      const extended=Adyen.merge(rows,extra.days)
      if(extended.length>rows.length){rows=extended;source.push('Euronext')}
    }
    if(!rows.every((r,i)=>Adyen.validBar(r)&&(!i||r.d>rows[i-1].d&&
        Date.parse(r.d)-Date.parse(rows[i-1].d)<=7*86400000)))return {rows:[]}
    return {rows,source:source.join(' en ')}
  }

  const pending=new WeakMap()
  const observer='IntersectionObserver' in window?new IntersectionObserver(entries=>{
    for(const entry of entries){
      if(!entry.isIntersecting)continue
      observer.unobserve(entry.target)
      pending.get(entry.target)()
      pending.delete(entry.target)
    }
  },{rootMargin:'500px 0px'}):null

  function card(section,market){
    const {name,symbol,currency}=market
    const node=template.content.firstElementChild.cloneNode(true)
    const find=selector=>node.querySelector(selector)
    node.dataset.symbol=symbol
    if(market.kind==='crypto')node.classList.add('panel')
    node.setAttribute('aria-label',name+' · '+symbol)
    find('h3').textContent=name
    find('.lt-symbol').textContent=market.ticker?market.product+' · '+market.ticker:symbol
    const key='denkmachine.lange-termijn.'+symbol
    let period='3m',rows,dispose
    try{
      const stored=localStorage.getItem(key)
      if(Object.hasOwn(periods,stored))period=stored
    }catch{}
    const plot=find('.lt-plot'),result=find('.lt-return strong')
    const fast=find('[name=fast]'),slow=find('[name=slow]'),log=find('[name=log]')
    function render(){
      if(!rows)return
      const part=slicePeriod(rows,period)
      log.parentElement.hidden=!['3y','5y','max'].includes(period)||!slicePeriod(rows,'3y').length
      if(log.parentElement.hidden)log.checked=false
      const delta=change(part[0],part.at(-1))
      result.textContent=delta?percent(delta.percent)+' · '+cash(delta.amount,currency,true):'—'
      result.className=delta?.amount>0?'plus':delta?.amount<0?'minus':''
      find('.lt-return small').textContent='Rendement · '+periods[period]
      dispose?.()
      dispose=drawChart(plot,rows,{name,currency,period,fast:fast.checked,slow:slow.checked,log:log.checked})
    }
    function choose(value){
      period=value
      for(const b of find('.lt-periods').children)b.setAttribute('aria-pressed',String(b.value===period))
      fast.checked=slow.checked=period!=='3m'
      log.checked=false
      render()
    }
    for(const [value,title] of Object.entries(periods)){
      const b=document.createElement('button')
      b.type='button'
      b.value=value
      b.textContent=title
      b.onclick=()=>{
        if(value===period)return
        choose(value)
        try{localStorage.setItem(key,value)}catch{}
      }
      find('.lt-periods').append(b)
    }
    for(const input of [fast,slow,log])input.onchange=render
    choose(period)
    section.append(node)
    async function load(){
      const history=await historyFor(market).catch(()=>({rows:[]}))
      if(!node.isConnected)return
      rows=history.rows
      const last=rows.at(-1)
      find('.lt-quote strong').textContent=last?cash(last.c,currency):'—'
      if(last)find('.lt-source').textContent='Bron · '+history.source+'  /  Laatste slot · '+date(last.d)
      render()
    }
    if(observer){
      pending.set(node,load)
      observer.observe(node)
    }else load()
    return ()=>{observer?.unobserve(node);dispose?.()}
  }

  function mount(section,markets){
    section.addEventListener('input',event=>event.stopPropagation())
    const cleanups=markets.map(m=>card(section,m))
    return ()=>cleanups.forEach(cleanup=>cleanup())
  }
  return {mount}
})()
if(document.getElementById('lange-termijn'))LongTerm.mount(document.getElementById('lange-termijn'),Universe.all)
