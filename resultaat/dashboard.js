'use strict'
const Dashboard=(()=>{
  const glyph=Denkmachine.glyph
  const heading=(key,title)=>'<h2>'+glyph(key)+title+'</h2>'
  const types=['stocks','bolt','bitcoin']
  let period='half'
  function chart(points,negative,cash){
    if(points.length<2)return '<p class="missing">Nog onvoldoende standen in deze periode.</p>'
    const min=Math.min(...points.map(p=>p.balance)),max=Math.max(...points.map(p=>p.balance))
    const start=points[0].at,duration=points.at(-1).at-start
    const coords=points.map((p,i)=>{
      const x=duration?(p.at-start)/duration:i/(points.length-1)
      return (5+x*290).toFixed(2)+','+(max===min?60:106-96*(p.balance-min)/(max-min)).toFixed(2)
    })
    const line=coords.join(' ')
    const changes=points.map((p,i)=>i&&p.paid!==points[i-1].paid?'<circle cx="'+coords[i].split(',')[0]+'" cy="'+coords[i].split(',')[1]+'" r="4" fill="var(--blue)"/>':'').join('')
    return `<svg class="curve ${cash?'cash-change':negative?'down':'up'}" viewBox="0 0 300 120" preserveAspectRatio="none" role="img" aria-label="Vermogen van ${new Date(start).toLocaleDateString('nl-NL')} tot ${new Date(points.at(-1).at).toLocaleDateString('nl-NL')}">
      <defs><linearGradient id="wash" x1="0" x2="0" y1="0" y2="1"><stop stop-color="currentColor" stop-opacity=".38"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs>
      <polygon points="5,120 ${line} 295,120" fill="url(#wash)"/>
      <polyline points="${line}" stroke="currentColor" stroke-width="2.7" fill="none" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
      ${changes}</svg>`
  }

  function build(env){
    const {book,t:totals,money,percent,tone,sum,row,escape,demo,date,selection,proposals}=env
    const {names}=Portfolio
    const ids=['aandelen','turbos','crypto']
    // Gebruik eigen voorstellen als er keuzes zijn, anders de demo-statistieken
    const hasOwnDecisions=Demoboek.list(book).some(r=>r.yes&&r.q.action==='Kopen'&&r.result)
    const stats=hasOwnDecisions?
      Insights.performance(Demoboek.stats(book,true).map(r=>({at:r.at,i:r.i,name:r.name,cost:r.cost,net:r.net})),book.history):
      Insights.performance(book.trades||[],book.history)
    const candidates=demo&&date?Insights.candidates(selection,env.cycles):[]
    const abs=Insights.contributions(totals.accounts)
    const rounded=Insights.roundedShares(abs)
    function origin(i){
      const amount=totals.accounts[i].net
      return `<a class="contribution m${i}" href="#${ids[i]}">
        <span class="asset">${glyph(types[i])}</span>
        <span class="flow">
          <span class="line"><b>${names[i]}</b>${sum(amount)}<small>${abs[i]&&!rounded[i]?(abs[i]<0?'−':'')+'&lt;1%':percent(rounded[i],false)}</small></span>
          <span class="track"><span class="${amount<0?'negative':''}" style="width:${Math.abs(abs[i])}%"></span></span>
        </span></a>`
    }
    function entry({stock,i,risk,action}){
      const image={'CVC.AS':'cvc.webp','SBMO.AS':'sbm.png'}[stock.symbol]
      const mark=image?'<img alt="" src="assets/'+image+'">':escape(stock.symbol.split('.')[0].slice(0,4))
      return `<a class="candidate" href="#analyse/${i}"><span class="stamp">${mark}</span>
        <span class="pick"><b>${escape(stock.name)}</b><small>Aandeel · Risico ${risk.toLowerCase()}</small></span>
        <strong class="up">${action}</strong>${glyph('next')}</a>`
    }
    // Machine met ja/nee knoppen voor voorstellen
    function machineWithProposal(i,proposal,href){
      const hasProposal=proposal&&proposal.action!=='Wachten'
      const action=hasProposal?proposal.action:(proposal?.action||'Wachten')
      const detail=hasProposal?(proposal.kind==='turbo'?'Turbo · '+escape(proposal.name):escape(proposal.name)):
        (proposal?.why||'Geen voorstel')
      const buttons=hasProposal?
        `<div class="v-decision" data-kind="${proposal.kind}">
          <button type="button" class="v-yes" data-choice="ja">${action}</button>
          <button type="button" class="v-no" data-choice="nee">Nee</button>
        </div>`:
        `<a href="${href}"><span>Wachten ${glyph('next')}</span></a>`
      return `<div class="machine m${i}" data-machine="${proposal?.kind||['stock','turbo','crypto'][i]}">${glyph(types[i])}<b>${names[i]}</b>
        <small>${detail.length>40?detail.slice(0,37)+'…':detail}</small>${buttons}</div>`
    }
    function machine(i,action,detail,href){
      return `<a class="machine m${i}" href="${href}">${glyph(types[i])}<b>${names[i]}</b><small>${detail}</small>
        <span>${action} ${glyph('next')}</span></a>`
    }
    const score=stats.rate==null?'—':percent(Math.round(stats.rate),false)
    const brief=(k,label,n)=>'<div class="'+k+'">'+glyph(k)+'<b>'+n+'</b> '+label+'</div>'
    const total=money(totals.balance)
    const gain=percent(totals.rate)
    return `<h1 class="sr" tabindex="-1">Resultaat in beeld</h1>
      <div class="summary-grid">
        <a class="panel ledger summary" href="#resultaat">
          ${heading('stocks','Mijn resultaat')}
          <div class="balance ${tone(totals.net)}" style="--digits:${total.length}">${total}</div>
          ${row('Startkapitaal',money(totals.start))}
          ${row('Stortingen',money(totals.deposit,true))}
          ${row('Opnames',money(-totals.withdraw))}
          ${row('Gerealiseerde winst',sum(totals.gain))}
          ${row('Gerealiseerd verlies',sum(-totals.loss))}
          ${row('Open resultaat',sum(totals.open))}
          ${row('Kosten',money(-totals.cost))}
          <div class="net">${row('Nettoresultaat',sum(totals.net))}</div>
        </a>
        <a class="vessel" href="#resultaat" aria-label="Vermogen ${total}. Nettoresultaat ${money(totals.net,true)}, ${gain}. Meer details">
          <div id="pot"></div>
          <div class="pot-value ${totals.progress>54?'filled':''}">
            <svg class="brain" viewBox="0 0 70 60" aria-hidden="true"><use href="#hemisphere"/><use href="#hemisphere" transform="translate(70 0) scale(-1 1)"/></svg>
            <strong style="--digits:${total.length}">${total}</strong>
            <span class="${tone(totals.net)}">${gain}</span>
          </div>
          <small>${book.input.goal?'Doel '+money(book.input.goal)+' · '+percent(totals.progress,false):'Vermogensdoel instellen'}</small>
        </a>
        <article class="panel evolution">
          ${heading('trend','Vermogensgroei')}
          <div id="growth" aria-live="polite"></div>
          <label for="range">${glyph('date')} Periode</label>
          <select id="range">${Object.entries(Insights.periods).map(([v,label])=>'<option value="'+v+'" '+(v===period?'selected':'')+'>'+label+'</option>').join('')}</select>
        </article>
        <article class="panel sources">${heading('layers','Herkomst rendement')}
          ${names.map((_,i)=>origin(i)).join('')}
          <small>De balken tonen het aandeel in alle winsten en verliezen samen.</small>
        </article>
      </div>
      <div class="decision-grid">
        <article class="panel chances">${heading('target','Actuele kansen')}
          ${candidates.length?'<small>Historische proef · Alleen geldig op '+date+'</small>'+candidates.map(entry).join(''):
            '<div class="quiet"><b>GEEN ACTIE NODIG</b><p>Geen actuele, bevestigde signalen.</p></div>'}
          <a class="more" href="#aandelen">Bekijk selectie ${glyph('next')}</a>
        </article>
        <article class="panel actions">${heading('target',demo?'Actie in de demo':'Actie vandaag')}
          <div class="machines">
            ${demo&&proposals?.stock?machineWithProposal(0,proposals.stock,'aandelen/'):
              machine(0,candidates.length?'Kopen':'Afwachten',candidates.length?candidates.length+' koopvoorstellen':'Geen bevestiging','#aandelen')}
            ${demo&&proposals?.turbo?machineWithProposal(1,proposals.turbo,'turbos/'):
              machine(1,env.turbo?.action||'Wachten',env.turbo?'Stop op '+percent(env.turbo.stop,false):'Knock-outrisico',env.turbo?'#turbos':'turbos/index.html#watch')}
            ${machine(2,CryptoTrial.status(book.paper),'Geen wallet','#crypto')}
          </div>
        </article>
        <a class="panel score" href="#prestaties">
          ${heading('trophy','Systeemprestatie')}
          <small>${demo?'Demobesluiten':'Handmatig vastgelegd'} · na kosten</small>
          <div class="meter-row">
            <div class="meter">
              <svg viewBox="0 0 180 104" aria-hidden="true">
                <path d="M12 92a78 78 0 0 1 156 0" stroke="var(--meter-track)"/>
                <path d="M12 92a78 78 0 0 1 156 0" stroke="var(--green)" pathLength="100" stroke-dasharray="${stats.rate||0} 101" opacity="${stats.rate?1:0}"/>
              </svg><b>${score}</b>
            </div>
            <div class="counts">${brief('check','winst',stats.wins)+brief('cross','verlies',stats.losses)+brief('neutral','neutraal',stats.flat)}</div>
          </div>
          <div class="scoreline">${stats.count?stats.count+' afgerond · '+money(stats.net,true):'Nog geen afgeronde besluiten'}</div>
          <small>Succes = winst gedeeld door winst en verlies samen. Neutrale uitkomsten tellen niet mee.</small>
        </a>
      </div>`
  }
  function growth(book,money,tone){
    const select=document.getElementById('range')
    if(!select)return
    function update(){
      period=select.value
      const g=Insights.growth(book.history,period,book.sample?book.history[0].at:Date.now())
      const text=g.balance==null?'':`<strong class="${g.flow?'cash-change':tone(g.net)}">${money(g.balance,true)}</strong>
        <div class="growth-info">Resultaat <span class="${tone(g.net)}">${money(g.net,true)}</span><br>Netto-inleg <span style="color:var(--blue)">${money(g.flow,true)}</span></div>`
      const dates=g.points.map(p=>new Date(p.at).toLocaleDateString('nl-NL',{day:'numeric',month:'short'}))
      document.getElementById('growth').innerHTML=text+chart(g.points,g.balance<0,g.flow)+
        (text?'<div class="row"><small>'+dates[0]+'</small><small>'+dates.at(-1)+'</small></div>':'')
    }
    select.onchange=update
    update()
  }
  return {build,growth,glyph}
})()
