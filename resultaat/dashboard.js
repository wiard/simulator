'use strict'
const Dashboard=(()=>{
  const paths={
    home:'M2 11 12 2l10 9h-3v10h-5v-7h-4v7H5V11Z',
    stocks:'M3 21v-7h4v7H3Zm7 0V9h4v12h-4Zm7 0V3h4v18h-4Z',
    bolt:'M11 2h9l-6 8h6L7 23l3-10H4Z',
    bitcoin:'M9 5l-3 14m6-17-.5 3m5-2-.5 3M8 19l-.5 3M13 20l-.5 3M6 4l10 2c5 1 4 7-1 6L8 10m-3 8 9 2c5 1 7-7 1-8',
    trend:'M2 18 9 11l4 4 9-10m-7 0h7v7',
    layers:'m2 7 10-5 10 5-10 5Zm0 5 10 5 10-5M2 17l10 5 10-5',
    target:'M21 10a9 9 0 1 1-7-7m2 9a4 4 0 1 1-4-4m0 4 8-8m-3 3V4l3-3v3h3l-3 3Z',
    trophy:'M6 3h12v5c0 11-12 11-12 0ZM6 5H2q0 7 5 7m11-7h4q0 7-5 7m-5 4v5m-5 0h10',
    date:'M3 5h18v16H3ZM7 2v6m10-6v6M3 11h18m-14 4h1m4 0h1m4 0h1',
    edit:'M3 21l5-1L22 6l-4-4L4 16ZM15 5l4 4',
    next:'M9 5l7 7-7 7',check:'m5 12 4 4L19 6',cross:'m6 6 12 12M6 18 18 6',neutral:'M5 12h14'
  }
  const glyph=key=>'<svg aria-hidden="true" viewBox="0 0 24 24" class="glyph" fill="'+(['stocks','bolt','home'].includes(key)?'currentColor':'none')+'" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[key]+'"/></svg>'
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
    const {book,t:totals,money,percent,tone,sum,row,escape,demo,date,selection}=env
    const {names}=Portfolio
    const ids=['aandelen','turbos','crypto']
    const stats=Insights.performance(book.trades||[],book.history)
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
            ${machine(0,candidates.length?'Kopen':'Afwachten',candidates.length?candidates.length+' koopvoorstellen':'Geen bevestiging','#aandelen')}
            ${machine(1,env.turbo?.action||'Wachten',env.turbo?'Stop op '+percent(env.turbo.stop,false):'Knock-outrisico',env.turbo?'#turbos':'turbos/index.html#watch')}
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
