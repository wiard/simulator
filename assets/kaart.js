'use strict'
const VoorstelUI=(()=>{
  const note='Voorstel volgens vaste rekenregels op vertraagde koersen. Geen beleggingsadvies. Alleen demo, geen echte orders.'
  const label={stock:'Aandelen',turbo:'Turbo’s'}
  const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
  const num=(v,d=2)=>v.toLocaleString('nl-NL',{minimumFractionDigits:d,maximumFractionDigits:d})
  const isUsd=q=>q?.noFx||q?.currency==='USD'
  const symbol=q=>isUsd(q)?'$ ':'€ '
  const eur=v=>(v<0?'−':'')+'€ '+num(Math.abs(v)/100)
  const pnl=(q,v)=>'<b class="'+(v<0?'down':'up')+'">'+(v>0?'+':'')+eur(v)+'</b>'
  const price=(q,v)=>symbol(q)+num(v,q?.p?4:2)
  const usdNote=q=>isUsd(q)?'<small class="usd-note">Rekenkoers € 1 = $ '+num(q.fx,4)+'</small>':''
  const date=d=>d.split('-').reverse().join('-')
  const risk=q=>'<small class="risk-tag '+(q.risk==='Hoog'?'down':q.risk==='Middel'?'wait':'up')+'">● '+q.risk+'</small>'
  function choices(q,mini=false){
    return '<div class="v-buttons" data-kind="'+q.kind+'">'+[true,false].map(yes=>
      '<button type="button" class="'+(yes?'v-yes':'v-no')+'" data-choice="'+(yes?'ja':'nee')+'" aria-label="'+
      (yes?'Ja, neem over':'Nee, sla over')+' · '+esc(q.name)+'">'+
      (yes?(mini?q.action:'Ja, neem over'):(mini?'Nee':'Nee, sla over'))+'</button>').join('')+'</div>'
  }
  function explanation(q){
    if(q.why)return esc(q.why)
    if(q.action==='Verkopen')return 'Het doel is geraakt. De getoonde opbrengst is na verkoopkosten.'
    if(q.p)return 'Groen licht · trend '+esc(q.trend)+' · grootste stopafstand. De hele aankoop kan verloren gaan.'
    return 'Score '+num(q.score,1)+' · trend '+esc(q.trend)+' · beste venster in de proef van '+q.cfg.sessions+
      ' sessies: '+esc(q.window)+' ('+(q.cfg.pnl>0?'+':'')+price(q,q.cfg.pnl)+').'
  }
  function full(q){
    const type=q.kind==='stock'?'aandeel':'turbo'
    const waiting=q.action==='Wachten'
    const extra=q.p?' · '+esc(q.symbol)+' '+(q.p.side==='long'?'long':'short'):''
    const title=waiting?(q.status||'Wachten · Geen '+type+' voldoet vandaag'):q.action+' · '+esc(q.name)
    const row=(k,v)=>'<div><dt>'+k+'</dt><dd>'+v+'</dd></div>'
    const content=waiting?
      '<button type="button" class="v-why" aria-controls="reason" aria-expanded="false">Toon waarom</button><p hidden id="reason">'+esc(q.why)+'</p>':
      usdNote(q)+'<p class="v-size">'+q.qty+' × '+price(q,q.exit?.price??q.entry)+extra+' '+risk(q)+'</p>'+
      '<dl>'+row(q.exit?'Opbrengst na kosten':'Inleg incl. kosten',eur(q.exit?.proceeds??q.debit))+
      row(q.p?'Doel aandeel':'Koersdoel',price(q,q.target))+
      row(q.exit?'Netto bij verkoop':'Netto op doel',pnl(q,q.profit))+
      row('Stop-loss',q.stop==null?'Geen · aanhouden':price(q,q.stop))+
      (q.p?row('Verlies op stop',eur(q.atStop)):'')+row('Maximaal verlies',eur(q.loss))+
      (q.cfg?row('Terugkoop bij',price(q,q.rebuy)+' (−'+num(q.cfg.dip,1)+'%)'):'')+
      '</dl><p>'+explanation(q)+(q.testNote?' '+esc(q.testNote)+'.':'')+'</p>'+choices(q)
    return '<div class="v-intro" data-verdict="'+q.action+'"><div class="over">Demo · '+label[q.kind]+
      (q.day?' · '+date(q.day):'')+'</div><h1>'+esc(title)+'</h1>'+content+'<small>'+note+'</small></div>'
  }
  function log(book){
    const records=Demoboek.list(book)
    const skipped=Demoboek.stats(book,false)
    const skippedNet=skipped.reduce((n,r)=>n+r.net,0)
    const summary=skipped.length?skipped.length+' overgeslagen aankopen afgerond · '+pnl(null,skippedNet):'Nog geen uitkomst voor overgeslagen aankopen.'
    return '<article class="panel info"><h2>Voorstellen · demo</h2><p>'+summary+'</p>'+
      (records.slice().reverse().map(r=>{
        const q=r.q
        const title=esc(q.name)+' · '+q.action+' · '+(r.yes?'Ja, overgenomen':'Nee, overgeslagen')
        const end=r.result?date(r.result.day)+(r.result.ko?' · knock-out':'')+' · '+pnl(q,r.result.net):
          q.exit?(r.yes?'Verkocht':'Bij verkoop')+' · '+pnl(q,q.profit):
          (r.yes?'In positie':'Proef loopt')+' · '+pnl(q,r.mark-q.cost)
        return '<details><summary>'+title+'</summary><p>'+new Date(r.at).toLocaleString('nl-NL')+' · '+label[q.kind]+' · '+
          q.qty+' × '+price(q,q.exit?.price??q.entry)+' · Doel '+price(q,q.target)+' · '+end+'</p></details>'
      }).join('')||'<p>Nog geen keuzes gemaakt.</p>')+'</article>'
  }
  return {full,choices,explanation,log,label,eur,pnl,note}
})()

// De drie pagina's gebruiken dezelfde opslag, marktgegevens en beslissingen.
const Demo=(()=>{
  const root=new URL('../',document.currentScript.src)
  const key='denkmachine.resultaat.v1.voorbeeld'
  const memory={}
  function load(){
    try{
      const data=memory.book||JSON.parse(localStorage.getItem(key))
      if(data&&Array.isArray(data.history)){
        Portfolio.calculate(data.input)
        for(const row of data.history)Portfolio.calculate(row.input)
        if(data.solanaTrial&&typeof Paper!=='undefined')Paper.simulate(data.solanaTrial.quotes)
        return data
      }
    }catch{}
    return Insights.demoBook()
  }
  function save(book){
    try{
      localStorage.setItem(key,JSON.stringify(book))
      delete memory.book
      return true
    }catch{
      memory.book=book
      return false
    }
  }
  async function products(){
    try{
      const read=async file=>{
        const res=await fetch(new URL('data/'+file,root),{cache:'no-cache'})
        if(!res.ok)throw Error('Geen gegevens')
        const rows=await res.json()
        return Array.isArray(rows)?rows:[]
      }
      const files=await read('turbos-index.json')
      const valid=files.filter(f=>typeof f==='string'&&/^turbos-[a-zA-Z0-9._-]+\.json$/.test(f)&&f!=='turbos-index.json')
      const lists=await Promise.all(valid.map(f=>read(f).catch(()=>[])))
      return lists.flat().filter(p=>Universe.isStock(p?.symbol)&&Voorstel.product(p))
    }catch{return []}
  }
  async function seriesFor(symbol){
    const market=instruments.find(m=>m.symbol===symbol)
    if(!market)return []
    if(!stockData[symbol])await new Promise(resolve=>{
      const script=document.createElement('script')
      script.src=new URL('prices/'+symbol+'.js?v=3',root)
      script.onload=script.onerror=resolve
      document.head.append(script)
    })
    return unpack(market,stockData[symbol]||[])
  }
  async function prepare(selection,book){
    const quotes=await products()
    const symbols=new Set([...Universe.stocks,...quotes,
      ...Demoboek.list(book).filter(r=>!r.result&&r.q.action==='Kopen').map(r=>r.q)].map(s=>s.symbol))
    const series={}
    await Promise.all([...symbols].map(async symbol=>{
      series[symbol]=await seriesFor(symbol).catch(()=>[])
    }))
    return Demoboek.proposals(book,selection,series,quotes,Date.now())
  }
  function message(host,text){
    clearTimeout(timeout)
    host.textContent=text
    host.hidden=false
    host.className='demo-toast'
  }
  let timeout
  function undoBar(host,q,undo,saved){
    clearTimeout(timeout)
    message(host,(saved?'':'Alleen op deze pagina. ')+'Keuze opgeslagen. ')
    const btn=document.createElement('button')
    btn.type='button'
    btn.id='undoBtn'
    btn.textContent='Ongedaan maken'
    btn.onclick=()=>{
      try{
        undo(q.key)
        message(host,'Ongedaan gemaakt.')
        timeout=setTimeout(()=>{host.textContent='';host.className=''},2500)
      }catch(e){message(host,e.message)}
    }
    host.append(btn)
    timeout=setTimeout(()=>{host.textContent='';host.className=''},10000)
  }
  return {key,load,save,prepare,undoBar,message}
})()
