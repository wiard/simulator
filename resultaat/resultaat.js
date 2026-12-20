'use strict'
;(()=>{
  const {names,fields,empty,calculate}=Portfolio
  const $=id=>document.getElementById(id)
  const ids=['aandelen','turbos','crypto']
  const titles={resultaat:'Mijn resultaat',techniek:'Technische analyse',fundament:'Fundamentele analyse',cycli:'Cyclische analyse',tests:'Historische tests',overzicht:'Resultaat in beeld',aandelen:'Aandelen',turbos:'Turbo’s',crypto:'Crypto',analyse:'Analyse',
    strategie:'Strategie',risico:'Risico',algoritme:'Algoritme',historie:'Historie',prestaties:'Prestaties',handel:'Crypto · Handel'}
  const labels=['Startkapitaal','Stortingen','Opnames','Gerealiseerde winst','Gerealiseerd verlies','Open resultaat','Kosten']
  const money=(c,sign=false)=>(c<0?'−':c&&sign?'+':'')+'€ '+(Math.abs(c)/100).toLocaleString('nl-NL',{minimumFractionDigits:c%100?2:0,maximumFractionDigits:2})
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
  let demo=true,book,totals,priorLevel
  const memory={}
  const series={} // Koersdata per symbool voor voorstellen
  let turboProducts=[] // Turbo-productdata
  let proposals={} // Huidige voorstellen
  let undoTimer=null // Timer voor ongedaan maken
  function load(){
    const id=demo?'voorbeeld':'eigen'
    try{
      const data=memory[id]||JSON.parse(localStorage.getItem(key+id))
      if(data&&Array.isArray(data.history)){
        calculate(data.input)
        for(const entry of data.history)calculate(entry.input)
        if(data.paper)Paper.simulate(data.paper.quotes)
        return data
      }
    }catch{$('notice').textContent='Lokale gegevens konden niet worden gelezen.'}
    return demo?Insights.demoBook():{input:empty(),history:[]}
  }
  function save(next,records=book.records||[]){
    const id=demo?'voorbeeld':'eigen'
    const snapshot={at:Math.max(Date.now(),(book.history[0]?.at||0)+1),input:next}
    book={...book,input:next,records,history:next===book.input?book.history:[snapshot,...book.history].slice(0,100)}
    memory[id]=book
    try{
      localStorage.setItem(key+id,JSON.stringify(book))
      $('notice').textContent='Opgeslagen in deze browser.'
    }catch{$('notice').textContent='Opslag geblokkeerd. Wijzigingen gelden alleen tot herladen.'}
  }
  // Laad koersdata voor voorstellen
  async function loadSeries(symbol){
    if(series[symbol])return series[symbol]
    try{
      const response=await fetch('prices/'+symbol+'.js?v=3')
      const text=await response.text()
      const match=text.match(/stockData\[[^\]]+\]\s*=\s*(\[[\s\S]*?\]);/)
      if(match)series[symbol]=JSON.parse(match[1]).map(([d,o,h,l,c])=>({d,o,h,l,c}))
    }catch{}
    return series[symbol]||[]
  }
  // Laad turbo-productdata
  async function loadTurbos(){
    if(turboProducts.length)return turboProducts
    try{
      const indexRes=await fetch('data/turbos-index.json')
      const files=await indexRes.json()
      for(const file of files.slice(-3)){
        const res=await fetch('data/'+file)
        const data=await res.json()
        turboProducts.push(...data)
      }
    }catch{}
    return turboProducts
  }
  // Genereer voorstellen
  async function generateProposals(){
    if(!demo)return {}
    const now=Date.now()
    // Laad koersdata voor top 5 aandelen
    await Promise.all(selection.top.slice(0,5).map(s=>loadSeries(s.symbol)))
    // Laad vijfminutendata (bars) als die beschikbaar zijn
    for(const s of selection.top.slice(0,5)){
      const rows=series[s.symbol]
      if(rows?.length&&typeof stockData!=='undefined'&&stockData[s.symbol]){
        // Probeer vijfminutendata te laden uit de globale stockData
        const raw=stockData[s.symbol]
        if(raw?.[0]?.length>5){
          rows.length=0
          rows.push(...raw.map(r=>({d:r[0],o:r[1],h:r[2],l:r[3],c:r[4],bars:r[5]})))
        }
      }
    }
    const stock=Voorstel.stock(selection,series,book,now)
    // Turbo's: laad productdata
    await loadTurbos()
    const turbo=Voorstel.turbo(turboProducts,series,book,now)
    return {stock,turbo}
  }
  // Verwerk een ja/nee beslissing
  function handleDecision(kind,yes){
    const q=proposals[kind]
    if(!q||q.action==='Wachten')return
    const now=Date.now()
    try{
      book=Demoboek.decide(book,q,yes,now)
      save(book.input)
      showUndo(q.key)
      render()
    }catch(e){
      $('notice').textContent=e.message
    }
  }
  // Toon "Ongedaan maken" knop
  function showUndo(key){
    clearTimeout(undoTimer)
    const notice=$('notice')
    notice.innerHTML='Beslissing opgeslagen. <button type="button" id="undoBtn">Ongedaan maken</button> (10 sec)'
    const btn=$('undoBtn')
    if(btn)btn.onclick=()=>{
      try{
        book=Demoboek.undo(book,key,Date.now())
        save(book.input)
        notice.textContent='Ongedaan gemaakt.'
        clearTimeout(undoTimer)
        render()
      }catch(e){notice.textContent=e.message}
    }
    undoTimer=setTimeout(()=>{
      notice.textContent=''
    },10000)
  }
  function breakdown(t){
    return '<article class="panel ledger"><h2>Opbouw vermogen</h2>'+
      row('Startkapitaal',money(t.start))+row('Stortingen',money(t.deposit))+row('Opnames',money(-t.withdraw))+
      '<hr>'+row('Gerealiseerde winst',sum(t.gain))+row('Gerealiseerd verlies',sum(-t.loss))+
      row('Open resultaat',sum(t.open))+row('Kosten',money(-t.cost))+
      '<div class="net">'+row('Nettoresultaat',sum(t.net))+'</div></article>'
  }
  function summaryPage(){
    return '<div class="pair"><article class="panel module"><h2>Actueel vermogen</h2><div class="balance">'+money(totals.balance)+'</div>'+
      '<div class="growth '+tone(totals.net)+'">'+money(totals.net,true)+' · '+percent(totals.rate)+'</div>'+
      '<p>De munten tonen het saldo als deel van je doel. Op de groeigrafiek markeren blauwe punten wijzigingen in de netto-inleg. De schaal van de geldpot blijft gelijk tot je zelf het doel wijzigt. Bij 100% is de pot vol.</p>'+
      row('Vermogensdoel',book.input.goal?money(book.input.goal):'Niet ingesteld')+row('Bereikt',percent(totals.progress,false))+
      '<button data-edit>Bedragen bewerken</button></article>'+breakdown(totals)+'</div>'+performance()+tradeForm()+journal()
  }
  function tradeForm(){
    return info('Afgerond besluit registreren',[
      'Gebruik dit logboek voor de prestatiemeter. Bedragen in het logboek wijzigen je portefeuille niet. Neem de uitkomst één keer op in je totalen via Bedragen bewerken.'
    ],`<form id="tradeForm">
      <label>Onderdeel<select name="account">${names.map((n,i)=>'<option value="'+i+'">'+n+'</option>').join('')}</select></label>
      <label>Instrument<input required name="instrument" maxlength="40"></label>
      <label>Resultaat vóór kosten (€)<input type="number" step=".01" min="-999999999" max="999999999" name="gross" required></label>
      <label>Totale kosten (€)<input type="number" step=".01" min="0" max="999999999" value="0" name="cost" required></label>
      <button type="submit">Toevoegen aan ${demo?'demologboek':'eigen logboek'}</button>
    </form>`)
  }
  function journal(){
    return info(demo?'Transacties · Demo':'Transacties · Eigen invoer',['De laatste kolom is na kosten.'],(book.trades||[]).length?
      '<div class="journal">'+book.trades.slice().reverse().map(trade=>row(new Date(trade.at).toLocaleDateString('nl-NL')+' · '+names[trade.i]+' '+escape(trade.name||''),sum(trade.net))).join('')+'</div>':
      '<p>Nog geen afgeronde transacties geregistreerd.</p>')
  }
  function report(){
    const m=Insights.performance(book.trades||[],book.history)
    return info(demo?'Demobesluiten':'Handmatig vastgelegde besluiten',[
      'Succes is het aantal winstgevende besluiten gedeeld door alle winstgevende en verliesgevende besluiten. Een neutraal resultaat telt niet mee. De uitkomsten zijn na kosten. Het logboek staat los van de ingevoerde saldi.',
      'De maximale terugval is de grootste daling van het cumulatieve nettoresultaat vanaf een eerdere piek in de bewaarde standen. Stortingen en opnames tellen niet mee.'
    ],row('Afgerond',m.count)+row('Winst / verlies / neutraal',[m.wins,m.losses,m.flat].join(' / '))+
      row('Succespercentage',percent(m.rate,false))+row('Resultaat na kosten',m.count?sum(m.net):'—')+
      row('Verrekende kosten',m.count?money(m.cost):'—')+
      row('Gemiddelde winst',m.avgWin==null?'—':sum(m.avgWin))+row('Gemiddeld verlies',m.avgLoss==null?'—':sum(m.avgLoss))+
      row('Maximale terugval in bewaarde standen',m.drawdown==null?'—':sum(-m.drawdown))+'<a class="link" href="#resultaat">Naar mijn resultaat →</a>')
  }
  function factors(key){
    return symbols.map(s=>info(escape(s.name)+' · '+date,[],s[key].map(f=>row(escape(f.title),escape(f.value))).join(''))).join('')||'<p>Geen meetgegevens.</p>'
  }
  function categories(){
    const categories=[
      ['Kwaliteit',s=>s.v>=75,'Minstens 75 punten op bedrijfscijfers.'],
      ['Groei',s=>s.f.revenue[0]>s.f.revenue[1]&&s.f.eps[0]>s.f.eps[1],'Omzet en winst per aandeel zijn gestegen.'],
      ['Waarde',s=>s.pe>0&&s.pe<20,'Positieve koers-winstverhouding onder 20.'],
      ['Herstel',s=>s.i.recovery,'Herstel volgens de bestaande contraire analyse.'],
      ['Dividend',()=>false,'Geen dividendhistorie beschikbaar.']
    ]
    return info('Categorieën binnen de selectie',['Een onderneming kan in meerdere categorieën voorkomen.'],
      categories.map(([n,fn,why])=>'<details><summary>'+n+'</summary><p>'+why+'</p>'+symbols.filter(fn).map(s=>escape(s.name)).join(' · ')+'</details>').join(''))
  }

  const phases=()=>book.cycles?.day===selection.day?book.cycles.phases:{}
  const scenario=(stock,held)=>Insights.decision(stock,held,phases()[stock.symbol])
  function cycleForm(s,i){
    return '<form class="record cycle" data-index="'+i+'">'+Insights.factors.map((name,j)=>{
      const current=phases()[s.symbol]?.[j]
      return '<label>'+name+'<select name="phase">'+[['unknown','Onbekend'],['up','Groei'],['flat','Stabiel'],['down','Krimp']].map(([value,label])=>
        '<option value="'+value+'" '+(current===value?'selected':'')+'>'+label+'</option>').join('')+'</select></label>'
    }).join('')+'<button>Proef bijwerken</button></form><p>Zonder positie · '+scenario(s,false).action+'</p>'
  }
  function cycles(){
    return info('Vier factoren',['De economische cyclus en de sectorcyclus hebben geen volledige gegevensreeks. De beursvergelijking en bedrijfsgroei hieronder zijn aanwijzingen. Kies voor deze historische proef zelf de fasen per aandeel. Krimp bij één of meer fasen verandert een koopvoorstel in afwachten. Andere fasen laten de bestaande regels intact. De instellingen gelden alleen voor '+date+'.'])+
      symbols.map((s,i)=>info(escape(s.name),[],
        row('Economie','Geen macroreeks')+
        row('Beurs · relatieve sterkte',escape(s.technical.find(x=>x.title==='Relatieve sterkte')?.value||'Onbekend'))+
        row('Sector · '+escape(s.sector),escape(s.contrarian.find(x=>x.title==='Achterstand in 60 sessies')?.value||'Onbekend'))+
        row('Bedrijf',escape(s.contrarian.find(x=>x.title==='Bedrijfsgroei')?.value||'Onbekend'))+cycleForm(s,i))).join('')
  }
  function stocks(){
    const list=symbols.map((stock,i)=>{
      const s=scenario(stock,false)
      return `<a class="stock" href="#analyse/${i}"><strong>${escape(stock.name)}</strong><span>${escape(stock.route)} · ${stock.total.toLocaleString('nl-NL')}/100</span>
      <b class="action ${s.action==='Kopen'?'up':'wait'}">${s.action}</b>${arrow}</a>`
    }).join('')
    return `<article class="panel"><h2>Historische proef · ${date}</h2><p>Kandidaten uit de aandelenselectie. De proef gaat uit van een lege positie. Dit zijn geen actuele opdrachten.</p>${list||'Onvoldoende gegevens.'}
      <a class="link" href="aandelen/index.html#topFive">Open de volledige selectie →</a></article>`
  }
  function turboCheck(){
    try{return Insights.turbo(JSON.parse(sessionStorage.getItem('denkmachine.turbotoets')),Date.now(),Adyen)}
    catch{return null}
  }
  function productReport(){
    const t=turboCheck()
    return info('Adyen · Handmatige producttoets',[
      'De producttoets vergelijkt de richting met de trend, de stopafstand met de beweeglijkheid en de spread en financieringskosten met de grenzen van de simulator. De spread geeft een indicatie van de verhandelbaarheid. Orderboekdiepte ontbreekt.',
      'De toets geldt in dit tabblad maximaal 30 minuten tijdens beursuren. De hefboom is ter informatie. Het volledige productbedrag kan verloren gaan.'
    ],t?row('Product',escape(t.id))+row('Toets',t.action)+row('Koers van',Adyen.stamp(t.at))+
      row('Stopafstand',percent(t.stop,false))+row('Hefboom',t.leverage.toLocaleString('nl-NL',{maximumFractionDigits:2})+'×'):
      'Wachten · Geen actuele producttoets.')
  }
  function investment(){
    const quotes=book.paper?.quotes||[]
    return info('Bitcoin als belegging · Historische proef',[
      'Deze vergelijking gebruikt de laatste tien ingevoerde dagsloten van je BTC-proef. Er is geen verbinding met een wallet. Bij minder dan tien dagen geldt afwachten.',
      'Zonder positie is het proefsignaal kopen bij een koers boven het vijfdaags gemiddelde dat ook boven het tiendaags gemiddelde ligt. Met positie geldt verkopen wanneer zowel de koers als het vijfdaags gemiddelde onder het tiendaags gemiddelde liggen. Anders geldt vasthouden.'
    ],row('Laatste proefdag',quotes.length?quotes.at(-1).day.split('-').reverse().join('-'):'Geen invoer')+
      row('Zonder BTC',Paper.investment(quotes,false))+row('Met BTC',Paper.investment(quotes,true)))
  }
  function detail(i){
    const a=totals.accounts[i]
    const links=[
      ['Aandelensimulator','aandelen/index.html#simulator','Test een verkoopdoel, terugkoop of langer aanhouden.'],
      ['Turbo toetsen','turbos/index.html#watch','Toets richting, spread, hefboom, financiering en de afstand tot de stop-loss. Bij knock-out kan de hele inzet verloren gaan.'],
      ['Open cryptoproef','#handel','Belegging · Afwachten. Geen actuele cryptokoers of wallet gekoppeld. Aparte handelsproef · '+CryptoTrial.status(book.paper)+'.']
    ][i]
    return `<div class="pair"><article class="panel module">${icon(i)}<div class="eyebrow">Vermogen in ${names[i]}</div>
       <div class="balance">${money(a.balance)}</div><div class="growth ${tone(a.net)}">${money(a.net,true)} · ${percent(a.rate)}</div>
       <p>${links[2]}</p><a class="link" href="${links[1]}">${links[0]} →</a></article>
       ${breakdown(a)}</div>${i===0?stocks():i===1?productReport():investment()}`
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
    return '<article class="panel info"><h2>Opgeslagen standen</h2><p>De laatste 100 standen in deze portefeuille, inclusief eventuele voorbeeldstanden. Er worden geen orders of beslissingen van je broker ingelezen.</p>'+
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
      case 'resultaat':return summaryPage()
      case 'techniek':return factors('technical')
      case 'fundament':return categories()+factors('fundamental')
      case 'cycli':return cycles()
      case 'tests':return info('Historische simulaties',['Vergelijk de uitkomsten van de verkoopregels met vasthouden. Een simulatie verandert je portefeuille niet.'],
        '<a class="link" href="aandelen/index.html#backtest">Aandelen testen →</a><br><a class="link" href="turbos/index.html#vergelijken">Turbo’s vergelijken →</a>')+retrospective()
      case 'analyse':return analyse(id)
      case 'historie':return journal()+history()+retrospective()
      case 'prestaties':return report()+performance()+retrospective()
      case 'strategie':return info('Drie aparte onderdelen',[
        'Aandelen volgen de bestaande trend- en herstelstrategie. De historische selectie combineert koersgedrag en bedrijfscijfers.',
        'Bij turbo’s beoordeel je het product afzonderlijk. Een gunstig aandeel kan nog steeds een turbo met een te krappe stop-loss hebben.',
        'Voor crypto ontbreken actuele marktgegevens. Bij Cycli kun je zelf vier fasen invoeren voor de historische aandelenproef.'
      ],'<a class="link" href="aandelen/index.html#backtest">Vergelijk historische strategieën →</a>')
      case 'risico':return info('Open resultaat en verlies',[
        'Het open resultaat kan nog veranderen. Een turbo kan bij een knock-out waardeloos worden. Crypto kan sterk in waarde schommelen.',
        'Zonder aantallen, posities en actuele koersen is het maximale portefeuilleverlies niet vast te stellen.'
      ],totals.accounts.map((a,i)=>row(names[i]+' · open',sum(a.open))).join(''))
      case 'algoritme':return info('Hoe komt het voorstel tot stand?',[
        'Het nettoresultaat is gerealiseerde winst min gerealiseerd verlies plus het open resultaat min kosten. De geldpot telt het startkapitaal en de stortingen erbij op en trekt opnames af.',
        'De aandelenproef rangschikt de bestaande selectie op historische scores. Voor een koopvoorbeeld gelden vier voorwaarden tegelijk. De fundamentele score is minimaal 70, de koers ligt boven het 50-daags gemiddelde dat boven het 200-daags gemiddelde ligt, RSI is 45 tot onder 70 en het MACD-histogram stijgt.',
        'Bij een bestaande voorbeeldpositie geldt verkopen als de koers onder het 50-daags gemiddelde ligt, dat gemiddelde onder het 200-daags gemiddelde ligt en het MACD-histogram daalt. Anders geldt vasthouden. Bij onvoldoende gegevens geldt afwachten.',
        'Dit zijn illustratieve regels zonder bewezen voorspelkracht. De risicoklasse gebruikt de daling vanaf de jaartop. Bij 30% of meer is die hoog, vanaf 10% middel en daaronder lager. De cyclische proef kan een koopvoorstel tegenhouden. De proef kent je werkelijke posities niet en verwerkt geen transactiekosten. Voor turbo’s en crypto staat geen automatische actie aan.'
      ])
      case 'handel':return CryptoTrial.page({book,info,row,sum,money,demo})
    }
  }
  let expiry
  async function render(){
    clearTimeout(expiry)
    let [page,id]=location.hash.slice(1).split('/')
    if(!Object.hasOwn(titles,page))page='overzicht'
    const last=turboCheck()
    if(last&&['overzicht','turbos'].includes(page)){
      const untilClose=Date.parse(Adyen.clock(last.at).day+'T'+Adyen.close(Adyen.clock(last.at).day)+'Z')-
        Date.parse(Adyen.stamp(last.at).replace(' ','T')+'Z')
      expiry=setTimeout(render,Math.max(1,last.at+Math.min(untilClose,1800000)-Date.now()+1))
    }
    totals=calculate(book.input)
    document.title=titles[page]+' · Denkmachine'
    $('mode').textContent=demo?'Rekenvoorbeeld':'Eigen bedragen'
    document.querySelectorAll('nav a').forEach(a=>{
      if(a.hash==='#'+page||a.getAttribute('href')===page+'/index.html')a.setAttribute('aria-current','page')
      else a.removeAttribute('aria-current')
    })
    const i=ids.indexOf(page)
    $('sourceState').textContent=demo?'Demogegevens · Geen live orders':'Eigen invoer · Geen live koppeling'
    // Genereer voorstellen voor de demo
    if(page==='overzicht'&&demo)proposals=await generateProposals()
    const content=page==='overzicht'?Dashboard.build({book,t:totals,money,percent,tone,sum,row,escape,demo,date,selection,cycles:phases(),turbo:turboCheck(),proposals}):i>=0?detail(i):more(page,Number(id)||0)
    $('screen').innerHTML=page==='overzicht'?content:
      '<div class="heading"><a class="back" href="#overzicht">← Overzicht</a><h1 tabindex="-1">'+titles[page]+'</h1></div>'+content
    if(page==='handel')CryptoTrial.bind(book,()=>{save(book.input);render()})
    for(const form of document.querySelectorAll('.cycle'))form.onsubmit=e=>{
      e.preventDefault()
      const symbol=symbols[form.dataset.index].symbol
      book.cycles={day:selection.day,phases:{...phases(),[symbol]:new FormData(form).getAll('phase')}}
      save(book.input)
      render()
    }
    if($('tradeForm'))$('tradeForm').onsubmit=e=>{
      e.preventDefault()
      const f=e.target.elements
      const cost=Math.round(f.cost.valueAsNumber*100)
      const trade={at:Date.now(),i:Number(f.account.value),name:f.instrument.value.trim(),cost,net:Math.round(f.gross.valueAsNumber*100)-cost}
      book.trades=[...(book.trades||[]),trade]
      save(book.input)
      render()
    }
    for(const button of document.querySelectorAll('[data-record]'))button.onclick=()=>{
      const s=symbols[Number(id)||0]
      const {action}=scenario(s,button.dataset.record==='held')
      save(book.input,[{symbol:s.symbol,day:selection.day,close:s.i.c,action},...(book.records||[])].slice(0,100))
      render()
    }
    review()
    if($('pot')){
      drawPot($('pot'),totals.progress,priorLevel)
      priorLevel=totals.progress
      Dashboard.growth(book,money,tone)
    }
    for(const button of document.querySelectorAll('[data-edit]'))button.onclick=edit
    // Event handlers voor voorstel ja/nee knoppen
    for(const btn of document.querySelectorAll('.v-decision [data-choice]')){
      btn.onclick=()=>{
        const kind=btn.closest('[data-kind]')?.dataset.kind||btn.closest('[data-machine]')?.dataset.machine
        handleDecision(kind,btn.dataset.choice==='ja')
      }
    }
  }

  function edit(){
    $('error').textContent=''
    $('formInfo').textContent=demo?'Je bewerkt het rekenvoorbeeld. Eigen bedragen blijven apart.':'Je eigen bedragen worden lokaal op dit apparaat opgeslagen.'
    const field=(name,label,value,negative=false)=>'<label>'+label+'<input type="number" step=".01" required min="'+(negative?-999999999.99:0)+'" max="999999999.99" name="'+name+'" value="'+(value/100).toFixed(2)+'"></label>'
    $('fields').innerHTML=field('goal','Vermogensdoel in euro’s · 0 voor geen doel',book.input.goal)+book.input.accounts.map((a,i)=>
      '<fieldset><legend>'+names[i]+'</legend>'+fields.map((f,j)=>field(i+f,labels[j],a[f]??0,f==='open')).join('')+'</fieldset>').join('')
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
    priorLevel=undefined
    demo=value
    $('notice').textContent=''
    try{localStorage.setItem(key+'mode',demo?'voorbeeld':'eigen')}catch{}
    book=load()
    $('choose').close()
    render()
  }
  $('demo').onclick=()=>switchMode(true)
  $('own').onclick=()=>switchMode(false)
  window.addEventListener('pageshow',e=>{if(e.persisted)render()})
  window.addEventListener('hashchange',()=>{
    $('notice').textContent=''
    render()
    window.scrollTo(0,0)
    document.querySelector('h1').focus({preventScroll:true})
  })
  try{demo=localStorage.getItem(key+'mode')!=='eigen'}catch{}
  for(const a of document.querySelectorAll('main [data-icon]'))a.insertAdjacentHTML('afterbegin',Dashboard.glyph(a.dataset.icon))
  book=load()
  render()
})()
