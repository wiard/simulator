'use strict'
const el=id=>document.getElementById(id)
const show=(id,s)=>el(id).innerHTML=s
const val=id=>Number(el(id).value)
const num=(n,k=2)=>n.toLocaleString('nl-NL',{minimumFractionDigits:k,maximumFractionDigits:k})
let market,days,last,recent,names
const amount=(n,k=2)=>(market.us?'$ ':'€ ')+num(n,k)
const price=n=>amount(n,!market.us&&Math.abs(n)<100?3:2)
const signed=(n,value)=>n===0?value:'<span class="'+(n<0?'minus':'plus')+'">'+(n<0?'−':'+')+value+'</span>'
const money=(n,k=0)=>signed(n,amount(Math.abs(n),k))
const date=d=>d.split('-').reverse().join('-')
const line=(a,b)=>'<div class="line"><span>'+a+'</span><strong>'+b+'</strong></div>'
const table=(heads,rows,focus=-1)=>'<table><thead><tr>'+heads.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.map((r,i)=>'<tr class="'+(i===focus?'hot':'')+'">'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')+'</tbody></table>'

function draw(curve){
  const w=Math.max(280,el('chart').clientWidth),h=212
  const values=curve.flatMap(x=>[x.hold,x.pnl])
  const low=Math.min(0,...values),high=Math.max(0,...values)
  const x=i=>84+i*(w-94)/Math.max(curve.length-1,1)
  const y=v=>14+(high-v)*166/(high-low||1)
  const grid=[high,(high+low)/2,low].map(v=>'<text x="0" y="'+(y(v)+4)+'">'+(v<0?'−':v>0?'+':'')+amount(Math.abs(v),0)+'</text><path d="M84 '+y(v)+' H'+w+'" stroke="var(--border)"/>').join('')
  const path=(key,color,dash)=>'<polyline points="'+curve.map((v,i)=>x(i)+','+y(v[key])).join(' ')+'" fill="none" stroke="'+color+'" stroke-width="2.4" stroke-dasharray="'+dash+'"/>'
  show('chart','<svg role="img" aria-label="Nettoresultaat in '+market.currency+' per beursdag vergeleken met vasthouden" viewBox="0 0 '+w+' '+h+'" fill="var(--text-muted)" font-size="12">'+grid+path('hold','var(--text-muted)','6 4')+path('pnl','var(--blue-600)','none')+'<text x="84" y="205">'+date(curve[0].d)+'</text><text x="'+(w-4)+'" y="205" text-anchor="end">'+date(curve.at(-1).d)+'</text></svg>')
}
function drawDay(day,state){
  const w=Math.max(270,el('sessionChart').clientWidth), h=239
  const {completed,closed,target,mark}=state
  const bars=day.bars.slice(0,completed), n=day.bars.length
  const points=[day.bars[0].o,...bars.map(b=>b.c)]
  if(closed) points.push(day.c)
  const prices=[...points,...bars.flatMap(b=>[b.l,b.h])].filter(Number.isFinite)
  const low=Math.min(...prices), high=Math.max(...prices)
  const pad=Math.max(.003,high*.0005,(high-low)*.15)
  // Do not compress the intraday curve for a distant manual target.
  const visible=target>=low-3*pad&&target<=high+3*pad
  const min=(visible?Math.min(low,target):low)-pad
  const max=(visible?Math.max(high,target):high)+pad
  const x=i=>73+(w-85)*i/(n+1)
  const y=p=>14+(max-p)*186/(max-min)
  const rule=(i,p)=>'<line x1="'+x(0)+'" x2="'+x(n+1)+'" y1="'+y(p)+'" y2="'+y(p)+'" class="'+i+'"/>'
  const label=(px,py,str,align='start')=>'<text x="'+px+'" y="'+py+'" text-anchor="'+align+'">'+str+'</text>'
  const band=day.ny==null?'':'<rect x="'+x(day.ny)+'" y="12" width="'+(x(n)-x(day.ny))+'" height="190" fill="var(--ny-session)"/>'
  const grid=[max,(min+max)/2,min].map(p=>label(0,y(p)+4,price(p))+rule('gridline',p)).join('')
  const wicks=bars.map((b,i)=>b.missing?'':'M'+x(i+.5)+' '+y(b.l)+' V'+y(b.h)).join(' ')
  const times=[0,...(w>480?[36]:[]),...(day.ny?[day.ny]:[]),n].map(i=>label(x(i),225,i===n?market.close:day.bars[i].time,i===n||i>0&&i===day.ny&&w<360?'end':i===0?'start':'middle')).join('')
  const path=points.map((p,i)=>p==null?'':(points[i-1]==null?'M':'L')+x(i)+','+y(p)).join(' ')
  show('sessionChart','<svg viewBox="0 0 '+w+' '+h+'" role="img" aria-label="'+market.name+' tot '+state.time+' op '+date(day.d)+'">'+band+grid+times+
    '<path d="'+wicks+'" stroke="var(--stale)"/>'+(visible?rule('goal',target):'')+
    '<path d="'+path+'" stroke="var(--blue-600)" fill="none" stroke-width="2.3" stroke-linejoin="round"/>'+
    '<circle cx="'+x(points.length-1)+'" cy="'+y(mark)+'" r="4" fill="var(--navy-900)"/></svg>')
  el('sessionChart').nextElementSibling.querySelector('.target').textContent=visible?'┄ Verkoopdoel':'Doel buiten grafiek'
}

function renderDay(){
  const cfg=settings()
  const day=recent[Number(el('session').value)]
  const buy=el('startPrice').value==='open'?day.bars[0].o:val('buy')
  const s=replay(day,cfg,buy,val('step'))
  show('dayplan',cfg.qty+' stuks vanaf <b>'+price(buy)+'</b> · Doel <b>'+price(s.target)+'</b>')
  show('clock',s.time+' · '+price(s.mark)+(s.stale?' · laatst bekend':''))
  show('nowPrice','Bij aanhouden '+money(net(buy,s.mark,cfg.qty,cfg)))
  el('step').setAttribute('aria-valuetext',s.time)
  el('startNY').disabled=day.ny==null
  show('nyLabel',market.us?'New York · 09:30 – 16:00':day.ny==null?'NYSE gesloten':'Groen vanaf '+day.bars[day.ny].time+' · New York')
  drawDay(day,s)
  show('outcomes',s.outcomes.map(out=>{
    const sale=out.price!=null
    return '<div class="outcome"><b>'+names[out.mode]+'</b><strong>'+money(out.result)+'</strong><span>'+
      (sale?price(out.price)+' · '+(out.time==='Veiling'?'slotveiling':'vanaf '+out.time):out.status)+'</span><small>'+
      (sale?'Terugkoop tot '+price(out.rebuy):'Open resultaat')+'</small></div>'
  }).join(''))
  const gaps=day.bars.slice(0,s.completed).filter(b=>b.missing).length
  show('replayNote',(gaps?'Intervallen zonder koers en zonder uitvoering · '+gaps+'. ':'')+'Elke variant volgt dezelfde aankoop met een eigen verkoopregel. Je ziet alleen afgeronde intervallen. De dunne streepjes tonen het hoogste en laagste punt. Bedragen zijn na kosten. Terugkoop kan vanaf de volgende beursdag.'+
    (el('startPrice').value==='own'?' Bij de eigen rekenprijs start je de dag al met aandelen.':''))
}

function settings(){
  return {qty:val('qty'),gain:val('gain'),dip:val('dip'),fee:val('fee'),bps:val('bps')}
}


function renderStudy(cfg){
  const results=Proef.options.map(({factor,rows})=>{
    const i=rows.findIndex(x=>x.entry)
    const counts=[num(factor,1)+' × ATR',rows.filter(x=>x.narrow).length,rows.filter(x=>x.entry).length]
    if(i<0||i===days.length-1)return [...counts,'Geen instap','—','—','—']
    const r=simulate(days.slice(i+1),{...cfg,mode:'whole',initial:Infinity})
    return [...counts,date(r.first.date),money(r.pnl),money(r.hold),money(-r.drawdown)]
  })
  show('studyTable',table(['Grens','Smalle banden','Signalen','Instap','Netto','Vasthouden','Terugval'],results,0))
}

function render(){
  if(el('app').hidden)return
  const cfg=settings()
  const {qty,gain,dip,fee,bps}=cfg
  const buy=val('buy')
  const valid=el('inputs').checkValidity()
  if(market.symbol==='ADYEN.AS'){
    const sold=val('sold')>0&&el('sold').checkValidity()
    Proef.plan(valid?{sold,price:sold?val('sold')*(1-dip/100):exitLevel(buy,cfg)}:null)
    if(valid)renderStudy(cfg)
  }
  el('results').hidden=!valid
  el('warning').hidden=valid
  if(!valid){show('warning','Controleer de gemarkeerde bedragen.');return}
  show('costlabel',amount(fee)+' + '+num(bps/100)+'% per order')
  show('ticket',qty+' × '+price(buy)+' = '+amount(qty*buy))
  if(net(buy,buy*(1+gain/100),qty,cfg)<=0){
    el('warning').hidden=false
    show('warning','Kosten overschrijden de beoogde koerswinst. De simulatie verhoogt het doel voor deze aankoop naar '+price(exitLevel(buy,cfg))+'.')
  }
  const options=[...new Set([1,1.5,2,gain])].sort((a,b)=>a-b)
  const adjusted=options.some(g=>net(buy,buy*(1+g/100),qty,cfg)<=0)
  show('ladder',table(['Doel','Verkoop','Na kosten','Terugkoop'],options.map(g=>{
    const target=exitLevel(buy,{...cfg,gain:g})
    const raised=target>buy*(1+g/100)
    return ['+'+num(g,1)+'%'+(raised?'*':''),price(target),money(net(buy,target,qty,cfg),2),price(target*(1-dip/100))]
  }),options.indexOf(gain))+(adjusted?'<p>* Verkoopgrens verhoogd om de kosten te dekken.</p>':''))
  show('rebuy',val('sold')>0&&el('sold').checkValidity()?'Volgende beursdag maximaal '+price(val('sold')*(1-dip/100)):'')
  if(market.symbol==='ADYEN.AS'){
    show('riskTitle','Als € 790 het begeeft')
    show('risk',[790,750,600,buy*.9].map((p,i)=>line(i===3?'Bij −10%':'Bij '+amount(p,0),money((p-buy)*qty,2))).join(''))
    show('long','Bruto verandering vanaf de rekenprijs. Voor € 2.200 over drie jaar is vanaf het laatste slot '+num(100*((2200/last.c)**(1/3)-1),1)+'% groei per jaar nodig. Zonder terugval mis je na de verkoop de verdere stijging op dit deel.')
  }else{
    show('riskTitle','Als de koers daalt')
    show('risk',[2,5,10,20].map(drop=>line('−'+drop+'% · '+price(buy*(1-drop/100)),money(-buy*qty*drop/100,2))).join(''))
    show('long','Bruto verandering vanaf de rekenprijs. Na een daling van 20% is 25% herstel nodig om weer op je aankoopprijs te komen. Kosten komen daar nog bij.')
  }
  renderDay()
  const stats=nyStats(recent,gain)
  show('sample',date(recent[0].d)+' t/m '+date(recent.at(-1).d)+' · '+stats.n+' volledige vensters. Referentie is de koers van '+market.name+' om 09:30 uur New Yorkse tijd. Het slot is om '+market.close+' uur in '+(market.us?'New York':market.exchange)+'.')
  show('freq',stats.n?[['Doel aangetikt vóór '+market.close,stats.peak],['Op of boven doel vlak vóór '+market.close,stats.end],['Op of boven doel bij slotveiling',stats.auction]].map(([k,v])=>line(k,v+' / '+stats.n)+'<div class="track"><div style="width:'+100*v/stats.n+'%"></div></div>').join(''):'Geen volledige intervallen')
  show('explain',stats.n?'<p>Gemiddelde verandering tot vlak vóór '+market.close+' uur <b>'+signed(stats.mean,num(Math.abs(stats.mean)*100)+'%')+'</b> vóór kosten. Op '+stats.positive+' dagen was de koers hoger.</p><p>Dit meet de beweging vanaf New York. Jouw verkoopdoel van '+num(gain,1)+'% wordt vanaf je eigen aankoop berekend.</p>':'')
  const period=el('period').value
  const daily=period==='3y'
  el('mode').disabled=daily
  if(daily) el('mode').value='whole'
  const mode=el('mode').value
  const cutoff=(Number(last.d.slice(0,4))-3)+last.d.slice(4)
  const data=daily?days.filter(b=>b.d>cutoff):period==='20'?recent.slice(-20):recent
  const initial=el('entry').value==='open'?Infinity:buy
  const modes=daily?['whole']:['late','ny','auction','whole']
  const rows=modes.map(m=>simulate(data,{...cfg,mode:m,initial}))
  const r=rows[modes.indexOf(mode)]
  const gaps=daily?0:data.reduce((sum,d)=>sum+d.bars.filter(b=>b.missing).length,0)
  show('basis',data.length+' sessies vanaf '+date(data[0].d)+' t/m '+date(data.at(-1).d)+' · '+(initial===Infinity?'Start bij opening':'Kooplimiet '+price(initial))+' · '+(r.first?'Eerste koop op '+date(r.first.date)+' voor '+price(r.first.price)+' per aandeel.':'Geen aankoop binnen dit venster.')+(daily?' Alleen dagkoersen beschikbaar. De timing rond New York is hier niet getest.':'')+(gaps?' Intervallen zonder bruikbare koers · '+gaps+'. Daarin simuleert het model geen handel.':''))
  show('comparison',table(['Venster','Verkopen','Gerealiseerd','Open positie¹','Totaal','Vasthouden'],rows.map((z,i)=>[names[modes[i]],z.sales,money(z.realized),money(z.pnl-z.realized),money(z.pnl),money(z.hold)]),modes.indexOf(mode))+'<p>¹ Resultaat op de resterende positie inclusief geschatte verkoopkosten. De hele dag gebruikt dagkoersen met minder informatie over de volgorde.</p>')
  el('detail').hidden=!r.first
  if(!r.first)return
  show('totals',[['Verschil met vasthouden',money(r.pnl-r.hold)],['Grootste terugval',money(-r.drawdown)],['Langst in positie',r.longestHold+' dgn'],['Langst in cash incl. start',r.longestWait+' dgn']].map(([a,b])=>'<div><small>'+a+'</small><strong>'+b+'</strong></div>').join(''))
  draw(r.curve)
  show('status','<b>'+names[mode]+' aan het einde van de proef</b> · '+(r.lot?'In positie sinds '+date(r.lot.date)+' tegen '+price(r.lot.price)+'. Doel '+price(r.lot.target)+'.':'In cash. Volgende kooplimiet '+price(r.limit)+'.')+' Onzekere intervallen met onbekende volgorde van koop en piek · '+r.uncertain+'.'+(r.blocked?' Een koop is overgeslagen wegens onvoldoende saldo.':''))
  const runs=recent.slice(0,-19).map((b,i)=>simulate(recent.slice(i,i+20),{...cfg,mode,initial:Infinity}))
  const profits=runs.map(x=>x.pnl).sort((a,b)=>a-b)
  const mid=(profits[Math.floor((runs.length-1)/2)]+profits[Math.floor(runs.length/2)])/2
  show('windows','<h3>Wat als je op een andere dag begon?</h3><p>Losse proef met '+names[mode].toLowerCase()+' en telkens instap bij opening, ongeacht de ingestelde kooplimiet. Van de '+runs.length+' overlappende periodes van 20 beursdagen binnen de recente reeks eindigden er <b>'+runs.filter(x=>x.pnl>0).length+' met winst</b>. De mediaan was '+money(mid)+' en de slechtste periode kwam uit op '+money(profits[0])+'. Deze periodes delen veel beursdagen en geven geen onafhankelijke winstkansen.</p>')
  show('loglabel','Transacties bekijken ('+r.log.length+')')
  show('log',table(['Datum','Interval vanaf','Actie','Koers','Na kosten','Beursdagen'],r.log.slice().reverse().map(t=>[date(t.d),t.time||'Dag',t.kind,price(t.price),t.result==null?'—':money(t.result,2),t.age||'—'])))
}

const picker=el('stock')
for(const [us,label] of [[false,'Amsterdam · EUR'],[true,'Nasdaq · USD']]){
  const group=document.createElement('optgroup')
  group.label=label
  for(const item of instruments.filter(item=>item.us===us)){
    group.append(new Option(item.name+' · '+item.symbol,item.symbol))
  }
  if(group.children.length)picker.append(group)
}

let request=0
function loadMarket(item,focusSimulator=false){
  const current=++request
  const {symbol}=item
  el('app').hidden=true
  el('error').hidden=true
  el('loading').hidden=false
  el('venue').textContent=item.exchange+' · '+item.currency
  const failed=()=>{
    if(current!==request)return
    el('loading').hidden=true
    el('error').hidden=false
  }
  const ready=async ()=>{
    if(current!==request)return
    const raw=stockData[symbol]
    if(!raw?.length||!raw.some(row=>row[6]?.length===item.intervals))return failed()
    if(symbol==='ADYEN.AS')await Proef.read()
    if(current!==request)return
    market=item
    days=Proef.start(symbol,unpack(market,raw))
    el('study').hidden=symbol!=='ADYEN.AS'
    recent=days.filter(b=>b.bars)
    last=days.at(-1)
    names={ny:item.us?'Vanaf opening':'Vanaf New York',late:item.late+' – '+item.close,
      auction:'Slotveiling',whole:'Hele dag'}
    document.title=item.name+' · Aandelensimulator'
    el('title').textContent=item.name
    el('ticker').textContent=symbol
    el('source').href='https://finance.yahoo.com/quote/'+symbol+'/history/'
    el('source').textContent='Yahoo Finance · '+symbol
    for(const node of document.querySelectorAll('.currency'))node.textContent=item.currency
    el('buy').value=String(last.c)
    el('sold').value=''
    show('last',price(last.c))
    show('asof',date(last.d))
    show('session',recent.map((b,i)=>'<option value="'+i+'">'+date(b.d)+'</option>').reverse().join(''))
    el('step').max=item.intervals+1
    el('step').value=el('step').max
    show('zoneLabel','Tijd in '+(item.us?'New York (ET)':item.exchange))
    show('startDay',item.open)
    show('startNY',item.us?'12:00':'New York')
    show('beforeClose',item.late)
    el('mode').querySelector('[value=late]').textContent='Laatste vijf minuten · '+names.late
    el('mode').querySelector('[value=ny]').textContent='Vanaf opening New York tot '+item.close
    el('period').querySelector('[value="3y"]').textContent=days.length<700?'Sinds '+date(days[0].d)+' · dagkoersen':'Drie jaar · dagkoersen'
    el('period').querySelector('[value="60"]').textContent='Alle '+recent.length+' sessies · 5 min'
    el('loading').hidden=true
    el('app').hidden=false
    render()
    if(current===1&&location.hash){
      document.getElementById(location.hash.slice(1))?.scrollIntoView({block:'start'})
    }
    if(focusSimulator){
      el('simulator').focus({preventScroll:true})
      el('simulator').scrollIntoView({block:'start'})
    }
    if(location.protocol!=='file:'&&(focusSimulator||new URLSearchParams(location.search).has('aandeel'))){
      const url=new URL(location.href)
      url.searchParams.set('aandeel',symbol)
      history.replaceState(null,'',url)
    }
  }
  if(stockData[symbol])return ready()
  // Only symbols from the local list can become script paths.
  const script=document.createElement('script')
  script.src='../prices/'+symbol+'.js?v=3'
  script.onload=ready
  script.onerror=failed
  document.head.append(script)
}
el('inputs').addEventListener('submit',event=>event.preventDefault())
el('jumps').addEventListener('click',e=>{
  if(e.target.tagName!=='BUTTON') return
  const day=recent[Number(el('session').value)]
  el('step').value={startDay:0,startNY:market.us?30:day.ny,beforeClose:day.bars.length-1,endDay:day.bars.length+1}[e.target.id]
  renderDay()
})
let previousMode=el('mode').value
document.addEventListener('input',e=>{
  if(e.target===picker||e.target.closest('#demo-limits'))return
  if(['session','step','startPrice'].includes(e.target.id))return renderDay()
  if(e.target.id==='mode') previousMode=el('mode').value
  if(e.target.id==='period' && el('period').value!=='3y') el('mode').value=previousMode
  render()
})
window.addEventListener('resize',render)
const getMarket=symbol=>instruments.find(m=>m.symbol===symbol)||instruments.find(m=>m.symbol==='ADYEN.AS')
const firstMarket=getMarket(new URLSearchParams(location.search).get('aandeel')?.toUpperCase())
picker.value=firstMarket.symbol
picker.addEventListener('change',event=>loadMarket(getMarket(picker.value),event.isTrusted))
loadMarket(firstMarket)
