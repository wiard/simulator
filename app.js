'use strict'
const el=id=>document.getElementById(id)
const show=(id,s)=>el(id).innerHTML=s
const val=id=>Number(el(id).value)
const num=(n,k=2)=>n.toLocaleString('nl-NL',{minimumFractionDigits:k,maximumFractionDigits:k})
const eur=(n,k=2)=>'€ '+num(n,k)
const money=n=>'<span class="'+(n<0?'minus':'plus')+'">'+eur(n,0)+'</span>'
const date=d=>d.split('-').reverse().join('-')
const line=(a,b)=>'<div class="line"><span>'+a+'</span><strong>'+b+'</strong></div>'
const table=(heads,rows,focus=-1)=>'<table><thead><tr>'+heads.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.map((r,i)=>'<tr class="'+(i===focus?'hot':'')+'">'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')+'</tbody></table>'
const options=[1,1.5,2]
const names={ny:'Vanaf New York',late:'17.25 – 17.30',auction:'Slotveiling',whole:'Hele dag'}
const days=globalThis.adyenBars||[]
const last=days.at(-1)
const recent=days.filter(b=>b.bars)
function draw(curve){
  const w=Math.max(280,el('chart').clientWidth),h=212
  const values=curve.flatMap(x=>[x.hold,x.pnl])
  const low=Math.min(0,...values),high=Math.max(0,...values)
  const x=i=>84+i*(w-94)/Math.max(curve.length-1,1)
  const y=v=>14+(high-v)*166/(high-low||1)
  const grid=[high,(high+low)/2,low].map(v=>'<text x="0" y="'+(y(v)+4)+'">'+eur(v,0)+'</text><path d="M84 '+y(v)+' H'+w+'" stroke="#dce6e1"/>').join('')
  const path=(key,color,dash)=>'<polyline points="'+curve.map((v,i)=>x(i)+','+y(v[key])).join(' ')+'" fill="none" stroke="'+color+'" stroke-width="2.4" stroke-dasharray="'+dash+'"/>'
  show('chart','<svg role="img" aria-label="Nettoresultaat in euro per beursdag vergeleken met vasthouden" viewBox="0 0 '+w+' '+h+'" fill="#506567" font-size="12">'+grid+path('hold','#506567','6 4')+path('pnl','#00725e','none')+'<text x="84" y="205">'+date(curve[0].d)+'</text><text x="'+(w-4)+'" y="205" text-anchor="end">'+date(curve.at(-1).d)+'</text></svg>')
}
function drawDay(day,state){
  const w=Math.max(270,el('sessionChart').clientWidth), h=239
  const {completed,closed,target,mark}=state
  const bars=day.bars.slice(0,completed), n=day.bars.length
  const points=[day.bars[0].o,...bars.map(b=>b.c)]
  if(closed) points.push(day.c)
  const prices=[...points,...bars.flatMap(b=>[b.l,b.h])]
  const low=Math.min(...prices), high=Math.max(...prices)
  const pad=Math.max(0.5,(high-low)*.15)
  // Do not compress the intraday curve for a distant manual target.
  const visible=target>=low-3*pad&&target<=high+3*pad
  const min=(visible?Math.min(low,target):low)-pad
  const max=(visible?Math.max(high,target):high)+pad
  const x=i=>73+(w-85)*i/(n+1)
  const y=p=>14+(max-p)*186/(max-min)
  const rule=(i,p)=>'<line x1="'+x(0)+'" x2="'+x(n+1)+'" y1="'+y(p)+'" y2="'+y(p)+'" class="'+i+'"/>'
  const label=(px,py,str,align='start')=>'<text x="'+px+'" y="'+py+'" text-anchor="'+align+'">'+str+'</text>'
  const band=day.ny==null?'':'<rect x="'+x(day.ny)+'" y="12" width="'+(x(n)-x(day.ny))+'" height="190" fill="#e1f4eb"/>'
  const grid=[max,(min+max)/2,min].map(p=>label(0,y(p)+4,eur(p))+rule('gridline',p)).join('')
  const wicks=bars.map((b,i)=>'M'+x(i+.5)+' '+y(b.l)+' V'+y(b.h)).join(' ')
  const times=[0,...(w>480?[36]:[]),...(day.ny==null?[]:[day.ny]),n].map(i=>label(x(i),225,i===n?'17:30':day.bars[i].time,i===n||i===day.ny&&w<360?'end':i===0?'start':'middle')).join('')
  const path=points.map((p,i)=>x(i)+','+y(p)).join(' ')
  show('sessionChart','<svg viewBox="0 0 '+w+' '+h+'" role="img" aria-label="Adyen tot '+state.time+' op '+date(day.d)+'">'+band+grid+times+
    '<path d="'+wicks+'" stroke="#8ebcb4"/>'+(visible?rule('goal',target):'')+
    '<polyline points="'+path+'" stroke="#00725e" fill="none" stroke-width="2.3" stroke-linejoin="round"/>'+
    '<circle cx="'+x(points.length-1)+'" cy="'+y(mark)+'" r="4" fill="#153d3d"/></svg>')
  el('sessionChart').nextElementSibling.querySelector('.target').textContent=visible?'┄ Verkoopdoel':'Doel buiten grafiek'
}

function renderDay(){
  const cfg=settings()
  const day=recent[Number(el('session').value)]
  const buy=el('startPrice').value==='open'?day.bars[0].o:val('buy')
  const s=replay(day,cfg,buy,val('step'))
  show('dayplan',cfg.qty+' stuks vanaf <b>'+eur(buy)+'</b> · Doel <b>'+eur(s.target)+'</b>')
  show('clock',s.time+' · '+eur(s.mark))
  show('nowPrice','Bij aanhouden '+money(net(buy,s.mark,cfg.qty,cfg)))
  el('step').setAttribute('aria-valuetext',s.time)
  el('startNY').disabled=day.ny==null
  show('nyLabel',day.ny==null?'NYSE gesloten':'Groen vanaf '+day.bars[day.ny].time+' · New York')
  drawDay(day,s)
  show('outcomes',s.outcomes.map(out=>{
    const sale=out.price!=null
    return '<div class="outcome"><b>'+names[out.mode]+'</b><strong>'+money(out.result)+'</strong><span>'+
      (sale?eur(out.price)+' · '+(out.time==='Veiling'?'slotveiling':'vanaf '+out.time):out.status)+'</span><small>'+
      (sale?'Terugkoop tot '+eur(out.rebuy):'Open resultaat')+'</small></div>'
  }).join(''))
  show('replayNote','Elke variant volgt dezelfde aankoop met een eigen verkoopregel. Je ziet alleen afgeronde intervallen. De dunne streepjes tonen het hoogste en laagste punt. Bedragen zijn na kosten. Terugkoop kan vanaf de volgende beursdag.'+
    (el('startPrice').value==='own'?' Bij de eigen rekenprijs start je de dag al met aandelen.':''))
}

function settings(){
  return {qty:val('qty'),gain:val('gain'),dip:val('dip'),fee:val('fee'),bps:val('bps')}
}


function render(){
  const cfg=settings()
  const {qty,gain,dip,fee,bps}=cfg
  const buy=val('buy')
  const valid=el('inputs').checkValidity()
  el('results').hidden=!valid
  el('warning').hidden=valid
  if(!valid){show('warning','Controleer de gemarkeerde bedragen.');return}
  show('costlabel',eur(fee)+' + '+num(bps/100)+'% per order')
  show('ticket',qty+' × '+eur(buy)+' = '+eur(qty*buy))
  if(net(buy,buy*(1+gain/100),qty,cfg)<=0){
    el('warning').hidden=false
    show('warning','Kosten overschrijden de beoogde koerswinst. De simulatie verhoogt het doel voor deze aankoop naar '+eur(exitLevel(buy,cfg))+'.')
  }
  show('ladder',table(['Doel','Verkoop','Na kosten','Terugkoop'],options.map(g=>{
    const target=buy*(1+g/100)
    return ['+'+num(g,1)+'%',eur(target),eur(net(buy,target,qty,cfg)),eur(target*(1-dip/100))]
  }),options.indexOf(gain)))
  show('rebuy',val('sold')>0&&el('sold').checkValidity()?'Volgende beursdag maximaal '+eur(val('sold')*(1-dip/100)):'')
  show('risk',[790,750,600,buy*.9].map((p,i)=>line(i===3?'Bij −10%':'Bij '+eur(p,0),eur((p-buy)*qty))).join(''))
  show('long','Bruto verandering vanaf de rekenprijs. Voor € 2.200 over drie jaar is vanaf het laatste slot '+num(100*((2200/last.c)**(1/3)-1),1)+'% groei per jaar nodig. Zonder terugval mis je na de verkoop de verdere stijging op dit deel.')
  renderDay()
  const stats=nyStats(recent,gain)
  show('sample',date(recent[0].d)+' t/m '+date(recent.at(-1).d)+' · '+stats.n+' gezamenlijke sessies. Referentie is de koers van Adyen om 09.30 uur New Yorkse tijd.')
  show('freq',[['Doel aangetikt vóór 17.30',stats.peak],['Nog op of boven doel vlak vóór 17.30',stats.end],['Op of boven doel bij slotveiling',stats.auction]].map(([k,v])=>line(k,v+' / '+stats.n)+'<div class="track"><div style="width:'+100*v/stats.n+'%"></div></div>').join(''))
  show('explain','<p>Gemiddelde verandering tot vlak vóór 17.30 uur <b>'+num(stats.mean*100)+'%</b> vóór kosten. Op '+stats.positive+' dagen was de koers hoger.</p><p>Dit meet de beweging vanaf New York. Jouw verkoopdoel van '+num(gain,1)+'% wordt vanaf je eigen aankoop berekend.</p>')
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
  show('basis',data.length+' sessies vanaf '+date(data[0].d)+' · '+(initial===Infinity?'Start bij opening':'Kooplimiet '+eur(initial))+' · '+(r.first?'Eerste koop op '+date(r.first.date)+' voor '+eur(r.first.price)+' per aandeel.':'Geen aankoop binnen dit venster.')+(daily?' Alleen dagkoersen beschikbaar. De timing rond New York is hier niet getest.':''))
  show('comparison',table(['Venster','Verkopen','Gerealiseerd','Open positie¹','Totaal','Vasthouden'],rows.map((z,i)=>[names[modes[i]],z.sales,money(z.realized),money(z.pnl-z.realized),money(z.pnl),money(z.hold)]),modes.indexOf(mode))+'<p>¹ Resultaat op de resterende positie inclusief geschatte verkoopkosten. De hele dag gebruikt dagkoersen met minder informatie over de volgorde.</p>')
  el('detail').hidden=!r.first
  if(!r.first)return
  show('totals',[['Verschil met vasthouden',money(r.pnl-r.hold)],['Grootste terugval',eur(-r.drawdown,0)],['Langst in positie',r.longestHold+' dgn'],['Langst in cash incl. start',r.longestWait+' dgn']].map(([a,b])=>'<div><small>'+a+'</small><strong>'+b+'</strong></div>').join(''))
  draw(r.curve)
  show('status','<b>'+names[mode]+' aan het einde van de proef</b> · '+(r.lot?'In positie sinds '+date(r.lot.date)+' tegen '+eur(r.lot.price)+'. Doel '+eur(r.lot.target)+'.':'In cash. Volgende kooplimiet '+eur(r.limit)+'.')+' Onzekere intervallen met onbekende volgorde van koop en piek · '+r.uncertain+'.'+(r.blocked?' Een koop is overgeslagen wegens onvoldoende saldo.':''))
  const runs=recent.slice(0,-19).map((b,i)=>simulate(recent.slice(i,i+20),{...cfg,mode,initial:Infinity}))
  const profits=runs.map(x=>x.pnl).sort((a,b)=>a-b)
  const mid=(profits[Math.floor((runs.length-1)/2)]+profits[Math.floor(runs.length/2)])/2
  show('windows','<h3>Wat als je op een andere dag begon?</h3><p>Losse proef met '+names[mode].toLowerCase()+' en telkens instap bij opening, ongeacht de ingestelde kooplimiet. Van de '+runs.length+' overlappende periodes van 20 beursdagen binnen de recente reeks eindigden er <b>'+runs.filter(x=>x.pnl>0).length+' met winst</b>. De mediaan was '+money(mid)+' en de slechtste periode kwam uit op '+money(profits[0])+'. Deze periodes delen veel beursdagen en geven geen onafhankelijke winstkansen.</p>')
  show('loglabel','Transacties bekijken ('+r.log.length+')')
  show('log',table(['Datum','Interval vanaf','Actie','Koers','Na kosten','Beursdagen'],r.log.slice().reverse().map(t=>[date(t.d),t.time||'Dag',t.kind,eur(t.price),t.result==null?'—':eur(t.result),t.age||'—'])))
}
if(last&&recent.length){
  show('session',recent.map((b,i)=>'<option value="'+i+'">'+date(b.d)+'</option>').reverse().join(''))
  el('inputs').addEventListener('submit',event=>event.preventDefault())
  el('jumps').addEventListener('click',e=>{
    if(e.target.tagName!=='BUTTON') return
    const day=recent[Number(el('session').value)]
    el('step').value={startDay:0,startNY:day.ny,beforeClose:day.bars.length-1,endDay:day.bars.length+1}[e.target.id]
    renderDay()
  })
  el('app').hidden=false
  el('buy').value=last.c.toFixed(2)
  show('last',eur(last.c))
  show('asof',date(last.d))
  let previousMode=el('mode').value
  document.addEventListener('input',e=>{
    if(['session','step','startPrice'].includes(e.target.id))return renderDay()
    if(e.target.id==='mode') previousMode=el('mode').value
    if(e.target.id==='period' && el('period').value!=='3y') el('mode').value=previousMode
    render()
  })
  window.addEventListener('resize',render)
  render()
}else{
  el('error').hidden=false
}
