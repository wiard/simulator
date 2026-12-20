'use strict'
;(()=>{
  const {names,fields,example,empty,calculate,scenario}=Portfolio
  const $=id=>document.getElementById(id)
  const ids=['aandelen','turbos','crypto']
  const titles={overzicht:'Resultaat in beeld',aandelen:'Aandelen',turbos:'Turbo’s',crypto:'Crypto',analyse:'Analyse',
    strategie:'Strategie',risico:'Risico',algoritme:'Algoritme',historie:'Historie',prestaties:'Prestaties',handel:'Crypto · Handel'}
  const labels=['Startkapitaal','Stortingen','Gerealiseerde winst','Gerealiseerd verlies','Open resultaat','Kosten']
  const money=(c,sign=false)=>(c<0?'−':c&&sign?'+':'')+'€ '+(Math.abs(c)/100).toLocaleString('nl-NL',{minimumFractionDigits:2,maximumFractionDigits:2})
  const percent=(n,signed=true)=>n==null?'—':(n<0?'−':signed&&n?'+':'')+Math.abs(n).toLocaleString('nl-NL',{maximumFractionDigits:2})+'%'
  const tone=n=>n>0?'up':n<0?'down':''
  const sum=n=>'<strong class="'+tone(n)+'">'+money(n,true)+'</strong>'
  const row=(label,value)=>'<div class="row"><span>'+label+'</span>'+value+'</div>'
  const arrow='<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M5 3l5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>'
  const icons=['<path d="M4 20V10h4v10zm6 0V4h4v16zm6 0V7h4v13z"/>','<path d="M14 2 4 14h7l-1 8 10-13h-7z"/>','<path d="m12 2 9 5v10l-9 5-9-5V7zm-9 5 9 5 9-5m-9 5v10"/>']
  const icon=i=>'<span class="icon m'+i+'"><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="1.6" aria-hidden="true">'+icons[i]+'</svg></span>'
  const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
  const selection=typeof stockSelection==='undefined'?{day:'',top:[]}:stockSelection
  const date=selection.day.split('-').reverse().join('-')
  const symbols=selection.top
  const key='denkmachine.resultaat.v1.'
  let demo=true,book,totals
  const memory={}
  function load(){
    const id=demo?'voorbeeld':'eigen'
    try{
      const data=memory[id]||JSON.parse(localStorage.getItem(key+id))
      if(data&&Array.isArray(data.history)){
        calculate(data.input)
        for(const entry of data.history)calculate(entry.input)
        return data
      }
    }catch{$('notice').textContent='Lokale gegevens konden niet worden gelezen.'}
    return {input:demo?example():empty(),history:[]}
  }
  function save(next,records=book.records||[]){
    const id=demo?'voorbeeld':'eigen'
    const snapshot={at:Date.now(),input:next}
    book={input:next,records,history:next===book.input?book.history:[snapshot,...book.history].slice(0,100)}
    memory[id]=book
    try{
      localStorage.setItem(key+id,JSON.stringify(book))
      $('notice').textContent='Opgeslagen in deze browser.'
    }catch{$('notice').textContent='Opslag geblokkeerd. Wijzigingen gelden alleen tot herladen.'}
  }
  function breakdown(t){
    return '<article class="panel ledger"><h2>Opbouw vermogen</h2>'+
      row('Startkapitaal',money(t.start))+row('Stortingen',money(t.deposit))+
      '<hr>'+row('Gerealiseerde winst',sum(t.gain))+row('Gerealiseerd verlies',sum(-t.loss))+
      row('Open resultaat',sum(t.open))+row('Kosten',money(-t.cost))+
      '<div class="net">'+row('Nettoresultaat',sum(t.net))+'</div></article>'
  }
  function overview(){
    const t=totals,goal=book.input.goal
    const contributions=t.accounts.map((a,i)=>'<a class="contribution" href="#'+ids[i]+'">'+icon(i)+'<div>'+names[i]+sum(a.net)+'</div></a>').join('')
    return `<div class="pair">
      <article class="panel wealth">
        <div class="hero">
          <div class="amount">
            <div class="eyebrow">Opgebouwd vermogen</div>
            <div class="balance">${money(t.balance)}</div>
            <div class="growth ${tone(t.net)}">${money(t.net,true)} <span>${percent(t.rate)}</span></div>
            <small>Nettoresultaat op totale inleg</small>
            <div class="goal">
              ${goal?row('Doel '+money(goal),'<b>'+percent(t.progress,false)+'</b>')+
                '<progress max="100" value="'+Math.min(100,t.progress)+'" aria-label="Voortgang vermogensdoel"></progress>':
                '<button data-edit>Vermogensdoel instellen</button>'}
            </div>
          </div>
          <div id="pot" role="img" aria-label="${goal?percent(t.progress,false)+' van het doel':'Geen doel ingesteld'}"></div>
        </div>
        <div class="origin"><h3>Bijdrage aan nettoresultaat</h3><div>${contributions}</div></div>
      </article>
      ${breakdown(t)}
    </div>
    <div class="subhead"><h2>Kansen en acties</h2><small>${date?'Historische proef · '+date:'Geen actuele selectie'}</small></div>
    <div class="opportunities">${opportunities()}</div>`
  }
  function opportunity(i,title,action,why){
    const style={Afwachten:'wait',Vasthouden:'hold',Kopen:'up',Verkopen:'down'}[action]
    return `<a href="#${ids[i]}" class="panel opportunity">
        <div class="row"><span class="category m${i}">${names[i]}</span><b class="action ${style}">${action}</b></div>
        <h3>${escape(title)} ${arrow}</h3><p>${why}</p>
      </a>`
  }
  function opportunities(){
    const first=symbols[0]
    const rule=scenario(first,false)
    const stock=demo&&first?rule:{action:'Afwachten',why:'Zonder actuele koers of posities is er geen bevestigd signaal.'}
    return opportunity(0,first?.name||'Geen selectie',stock.action,stock.why)+
      opportunity(1,'Adyen', 'Afwachten','Vul eerst de biedprijs, laatprijs en stop-loss van het product in.')+
      opportunity(2,'Geen marktgegevens','Afwachten','Er is geen koersfeed gekoppeld. Automatische handel staat uit.')
  }
  function stocks(){
    const list=symbols.map((stock,i)=>{
      const s=scenario(stock,false)
      return `<a class="stock" href="#analyse/${i}"><strong>${escape(stock.name)}</strong><span>${escape(stock.route)} · ${stock.total.toLocaleString('nl-NL')}/100</span>
      <b class="action ${s.action==='Kopen'?'up':'wait'}">${s.action}</b>${arrow}</a>`
    }).join('')
    return `<article class="panel"><h2>Historische proef · ${date}</h2><p>Vijf kandidaten uit de aandelenselectie. De proef gaat uit van een lege positie. Dit zijn geen actuele opdrachten.</p>${list||'Onvoldoende gegevens.'}
      <a class="link" href="aandelen/index.html#topFive">Open de volledige selectie →</a></article>`
  }
  function detail(i){
    const a=totals.accounts[i]
    const links=[
      ['Aandelensimulator','aandelen/index.html#simulator','Test een verkoopdoel, terugkoop of langer aanhouden.'],
      ['Turbo toetsen','turbos/index.html#watch','Toets richting, spread, hefboom, financiering en de afstand tot de stop-loss. Bij knock-out kan de hele inzet verloren gaan.'],
      ['Handelsstatus','#handel','Geen koersen of wallet gekoppeld. Je ziet alleen de ingevoerde bedragen. Er worden geen transacties uitgevoerd.']
    ][i]
    return `<div class="pair"><article class="panel module">${icon(i)}<div class="eyebrow">Vermogen in ${names[i]}</div>
       <div class="balance">${money(a.balance)}</div><div class="growth ${tone(a.net)}">${money(a.net,true)} · ${percent(a.rate)}</div>
       <p>${links[2]}</p><a class="link" href="${links[1]}">${links[0]} →</a></article>
       ${breakdown(a)}</div>${i===0?stocks():''}`
  }
  function analyse(i){
    const s=symbols[i]
    if(!s)return '<p>Geen analyse beschikbaar.</p>'
    const rule=scenario(s,false)
    const held=scenario(s,true)
    return `<article class="panel info"><div class="eyebrow">Historische proef · ${date}</div>
      <h2>${escape(s.name)} · ${escape(s.symbol)}</h2>
      <p>Geen positie · <b>${rule.action}</b>. ${rule.why}</p>
      <p>Met een voorbeeldpositie · <b>${held.action}</b>. ${held.why}</p>
      ${row('Technisch',s.t+'/100')}${row('Fundamenteel',s.v+'/100')}${row('Contrair',s.c+'/100')}
      <p>Een koersdaling kan doorzetten. De score zegt niets over de kans op winst. Controleer de huidige koers en het risico voordat je een beslissing neemt.</p>
      <a class="link" href="aandelen/index.html?aandeel=${encodeURIComponent(s.symbol)}#lange-termijn">Bekijk de koershistorie →</a>
      <h3>Proefbesluit volgen</h3>
      <p>Leg één scenario per aandeel en beursdag vast. De terugblik meet de koersrichting na twintig beursdagen. Er wordt geen order geplaatst.</p>
      ${(book.records||[]).some(r=>r.symbol===s.symbol&&r.day===selection.day)?'<a class="link" href="#historie">Vastgelegd · Bekijk historie →</a>':
        '<div class="record"><button data-record="empty">Geen positie · '+rule.action+'</button><button data-record="held">Met positie · '+held.action+'</button></div>'}
      </article>${stocks()}`
  }
  function retrospective(){
    return info('Terugblik op proefbesluiten',[
      'Kopen of vasthouden telt als juist bij een hoger slot na 20 beursdagen. Afwachten of verkopen telt als juist bij een lager slot. Een gelijk slot telt niet mee. De koersbeweging is bruto, zonder kosten of dividend.',
      'De beslissingen zijn zelf geselecteerd en kunnen achteraf zijn vastgelegd. De uitkomst is geen onafhankelijk bewijs van voorspelkracht.'
    ],'<div id="review">Nog geen vastgelegde proefbesluiten. <a class="link" href="#analyse">Open analyse →</a></div>')
  }
  async function review(){
    const node=$('review'),records=book.records||[]
    if(!node||!records.length)return
    node.textContent='Opgeslagen besluiten controleren…'
    const markets=new Set(instruments.map(m=>m.symbol))
    const tickers=[...new Set(records.map(r=>r.symbol))].filter(s=>markets.has(s))
    await Promise.all(tickers.map(symbol=>new Promise(resolve=>{
      if(stockData[symbol])return resolve()
      const script=document.createElement('script')
      script.onload=script.onerror=()=>resolve()
      script.src='prices/'+symbol+'.js?v=3'
      document.head.append(script)
    })))
    let correct=0,count=0
    const items=records.map(record=>{
      const result=Portfolio.evaluate(record,stockData[record.symbol]||[])
      const status=!result?'Nog geen vergelijkbaar slot':result.correct===null?'Gelijk':result.correct?'Juist':'Onjuist'
      if(result?.correct!=null){count++;if(result.correct)correct++}
      return row(escape(record.symbol)+' · '+escape(record.day)+' · '+escape(record.action),
        '<b>'+status+(result?' · '+percent(result.move):'')+'</b>')
    }).join('')
    node.innerHTML='<h3>'+(count?correct+' van '+count+' juist':'Nog geen meetbare richtingsuitkomst')+'</h3>'+items
  }
  function history(){
    return '<article class="panel info"><h2>Opgeslagen standen</h2><p>De laatste 100 handmatige standen in deze browser. Er worden geen orders of beslissingen van je broker ingelezen.</p>'+
      (book.history.map(entry=>row(new Date(entry.at).toLocaleString('nl-NL'),money(calculate(entry.input).balance))).join('')||
        '<p>Nog geen standen opgeslagen. Bewerk je bedragen om een eerste stand vast te leggen.</p>')+'</article>'
  }
  function performance(){
    return '<article class="panel info"><h2>Resultaat op de inleg</h2>'+
      totals.accounts.map((a,i)=>row(names[i],sum(a.net)+'<b>'+percent(a.rate)+'</b>')).join('')+
      '<hr>'+row('Totaal',sum(totals.net)+'<b>'+percent(totals.rate)+'</b>')+
      '<p>Nettoresultaat gedeeld door startkapitaal en stortingen samen. Het moment van storten telt niet mee. Bij nul inleg is er geen percentage. Dit is geen jaarrendement.</p>'+
      '<p>Er zijn geen geverifieerde transacties waarmee we de betrouwbaarheid van de signalen kunnen meten.</p></article>'
  }
  function info(title,copy,extra=''){
    return '<article class="panel info"><h2>'+title+'</h2>'+copy.map(text=>'<p>'+text+'</p>').join('')+extra+'</article>'
  }
  function more(page,id){
    switch(page){
      case 'analyse':return analyse(id)
      case 'historie':return history()+retrospective()
      case 'prestaties':return performance()+retrospective()
      case 'strategie':return info('Drie aparte onderdelen',[
        'Aandelen volgen de bestaande trend- en herstelstrategie. De historische selectie combineert koersgedrag en bedrijfscijfers.',
        'Bij turbo’s beoordeel je het product afzonderlijk. Een gunstig aandeel kan nog steeds een turbo met een te krappe stop-loss hebben.',
        'Voor crypto ontbreken actuele marktgegevens. De economische, sector- en bedrijfscyclus worden nog niet apart gemeten.'
      ],'<a class="link" href="aandelen/index.html#backtest">Vergelijk historische strategieën →</a>')
      case 'risico':return info('Open resultaat en verlies',[
        'Het open resultaat kan nog veranderen. Een turbo kan bij een knock-out waardeloos worden. Crypto kan sterk in waarde schommelen.',
        'Zonder aantallen, posities en actuele koersen is het maximale portefeuilleverlies niet vast te stellen.'
      ],totals.accounts.map((a,i)=>row(names[i]+' · open',sum(a.open))).join(''))
      case 'algoritme':return info('Hoe komt het voorstel tot stand?',[
        'Het nettoresultaat is gerealiseerde winst min gerealiseerd verlies plus het open resultaat min kosten. De geldpot telt daar het startkapitaal en de stortingen bij op.',
        'De aandelenproef rangschikt de bestaande selectie op historische scores. Voor een koopvoorbeeld gelden vier voorwaarden tegelijk. De fundamentele score is minimaal 70, de koers ligt boven het 50-daags gemiddelde dat boven het 200-daags gemiddelde ligt, RSI is 45 tot onder 70 en het MACD-histogram stijgt.',
        'Bij een bestaande voorbeeldpositie geldt verkopen als de koers onder het 50-daags gemiddelde ligt, dat gemiddelde onder het 200-daags gemiddelde ligt en het MACD-histogram daalt. Anders geldt vasthouden. Bij onvoldoende gegevens geldt afwachten.',
        'Dit zijn illustratieve regels zonder bewezen voorspelkracht. De proef kent je werkelijke posities niet en verwerkt geen transactiekosten. Voor turbo’s en crypto staat geen automatische actie aan.'
      ])
      case 'handel':return info('Automatische handel staat uit',[
        'Er is geen verbinding met een wallet of handelsplatform. Denkmachine vraagt niet naar sleutels of herstelzinnen.',
        'Het cryptosaldo hieronder is een handmatige stand. Er is geen actieve handelsrobot, doorlopende bewaking of noodstop.'
      ],row('Saldo crypto',money(totals.accounts[2].balance)))
    }
  }
  function render(){
    let [page,id]=location.hash.slice(1).split('/')
    if(!Object.hasOwn(titles,page))page='overzicht'
    totals=calculate(book.input)
    document.title=titles[page]+' · Denkmachine'
    $('mode').textContent=demo?'Rekenvoorbeeld':'Eigen bedragen'
    document.querySelectorAll('nav a').forEach(a=>{
      if(a.hash==='#'+page||a.getAttribute('href')===page+'/index.html')a.setAttribute('aria-current','page')
      else a.removeAttribute('aria-current')
    })
    const i=ids.indexOf(page)
    const content=page==='overzicht'?overview():i>=0?detail(i):more(page,Number(id)||0)
    $('screen').innerHTML=`<div class="heading">${page==='overzicht'?'':'<a class="back" href="#overzicht">← Overzicht</a>'}
      <h1 tabindex="-1">${titles[page]}</h1>
      <button data-edit><svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M3 17l4-1L18 5l-3-3L4 13zm9-12 3 3"/></svg>Bedragen bewerken</button></div>${content}`
    for(const button of document.querySelectorAll('[data-record]'))button.onclick=()=>{
      const s=symbols[Number(id)||0]
      const {action}=scenario(s,button.dataset.record==='held')
      save(book.input,[{symbol:s.symbol,day:selection.day,close:s.i.c,action},...(book.records||[])].slice(0,100))
      render()
    }
    review()
    if($('pot'))drawPot($('pot'),totals.progress)
    for(const button of document.querySelectorAll('[data-edit]'))button.onclick=edit
  }

  function edit(){
    $('error').textContent=''
    $('formInfo').textContent=demo?'Je bewerkt het rekenvoorbeeld. Eigen bedragen blijven apart.':'Je eigen bedragen worden lokaal op dit apparaat opgeslagen.'
    const field=(name,label,value,negative=false)=>'<label>'+label+'<input type="number" step=".01" required min="'+(negative?-999999999.99:0)+'" max="999999999.99" name="'+name+'" value="'+(value/100).toFixed(2)+'"></label>'
    $('fields').innerHTML=field('goal','Vermogensdoel in euro’s · 0 voor geen doel',book.input.goal)+book.input.accounts.map((a,i)=>
      '<fieldset><legend>'+names[i]+'</legend>'+fields.map((f,j)=>field(i+f,labels[j],a[f],f==='open')).join('')+'</fieldset>').join('')
    $('edit').showModal()
    $('edit').scrollTop=0
  }
  $('values').onsubmit=e=>{
    e.preventDefault()
    const get=name=>Math.round(e.target.elements[name].valueAsNumber*100)
    const next={goal:get('goal'),accounts:names.map((_,i)=>Object.fromEntries(fields.map(f=>[f,get(i+f)])))}
    try{calculate(next)}catch(error){$('error').textContent=error.message;return}
    save(next)
    $('edit').close()
    render()
  }
  for(const button of document.querySelectorAll('.close,.cancel'))button.onclick=()=>button.closest('dialog').close()
  $('mode').onclick=()=>$('choose').showModal()
  function switchMode(value){
    demo=value
    $('notice').textContent=''
    try{localStorage.setItem(key+'mode',demo?'voorbeeld':'eigen')}catch{}
    book=load()
    $('choose').close()
    render()
  }
  $('demo').onclick=()=>switchMode(true)
  $('own').onclick=()=>switchMode(false)
  window.addEventListener('hashchange',()=>{
    $('notice').textContent=''
    render()
    window.scrollTo(0,0)
    document.querySelector('h1').focus({preventScroll:true})
  })
  try{demo=localStorage.getItem(key+'mode')!=='eigen'}catch{}
  book=load()
  render()
})()
