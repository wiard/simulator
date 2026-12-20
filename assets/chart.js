'use strict'

// Reeksen staan in oplopende volgorde. Kalendergrenzen zijn onafhankelijk van de lokale tijdzone.
const LongChart=(()=>{
  const day=86400000
  const periods={'3m':'3 mnd','6m':'6 mnd','12m':'12 mnd','3y':'3 jr','5y':'5 jr',max:'Max'}
  const months={'3m':3,'6m':6,'12m':12,'3y':36,'5y':60}
  const iso=t=>new Date(t).toISOString().slice(0,10)
  const date=d=>d.split('-').reverse().join('-')
  const decimal=new Intl.NumberFormat('nl-NL',{minimumFractionDigits:2,maximumFractionDigits:2})
  const euro=new Intl.NumberFormat('nl-NL',{minimumFractionDigits:2,maximumFractionDigits:3})
  const sign=n=>n>0?'+':n<0?'−':''
  const percent=n=>sign(n)+decimal.format(Math.abs(n))+'%'
  const cash=(n,currency,change=false)=>(change?sign(n):'')+(currency==='USD'?'$ ':'€ ')+(currency==='USD'?decimal:euro).format(Math.abs(n))

  function periodStart(end,period){
    const [y,m,d]=end.split('-').map(Number)
    const month=m-1-months[period]
    const last=new Date(Date.UTC(y,month+1,0)).getUTCDate()
    return iso(Date.UTC(y,month,Math.min(last,d)))
  }
  function slicePeriod(rows,period){
    if(rows.length<2||!Object.hasOwn(periods,period))return []
    if(period==='max')return rows.slice()
    const start=periodStart(rows.at(-1).d,period)
    const i=rows.findIndex(row=>row.d>=start)
    // Een weekend of beursvrije week is geen reden om een complete reeks af te keuren.
    if(i<0||i===rows.length-1||Date.parse(rows[i].d)-Date.parse(start)>7*day)return []
    return rows.slice(i)
  }
  function sma(rows,n){
    let sum=0
    return rows.map(({c},i)=>{
      sum+=c
      if(i>=n)sum-=rows[i-n].c
      return i+1<n?null:sum/n
    })
  }
  function daily(rows){
    const fast=sma(rows,50),slow=sma(rows,200)
    return rows.map(({d,c},i)=>({d,c,fast:fast[i],slow:slow[i]}))
  }
  function sample(rows,period){
    if(!['3y','5y','max'].includes(period))return rows.slice()
    // 5 januari 1970 was een maandag. Kies ook bij feestdagen het laatste beschikbare slot.
    const bucket=d=>period==='3y'?Math.floor((Date.parse(d)/day-4)/7):d.slice(0,7)
    return rows.filter(({d},i)=>i===rows.length-1||bucket(d)!==bucket(rows[i+1].d))
  }
  function change(first,last){
    if(!first||!last||!(first.c>0))return null
    const amount=last.c-first.c
    return {amount,percent:100*amount/first.c}
  }
  function priceTicks(bottom,top,log){
    if(log)return Array.from({length:5},(_,i)=>Math.exp(bottom+(top-bottom)*i/4))
    const target=(top-bottom)/4
    const unit=10**Math.floor(Math.log10(target))
    const step=[1,1.5,2,2.5,3,4,5,6,8,10].map(v=>v*unit)
      .reduce((a,b)=>Math.abs(a-target)<Math.abs(b-target)?a:b)
    const start=Math.ceil(bottom/step)
    return Array.from({length:Math.floor(top/step)-start+1},(_,i)=>(start+i)*step)
  }
  function ticks(start,end,period,width){
    const labels=[]
    const first=new Date(start)
    const names=['jan','feb','mrt','apr','mei','jun','jul','aug','sep','okt','nov','dec']
    const week=period==='3m',month=['6m','12m'].includes(period)
    let t=week?start+(8-first.getUTCDay())%7*day:
      Date.UTC(first.getUTCFullYear(),month?first.getUTCMonth():0,1)
    while(t<=end){
      const dt=new Date(t),m=dt.getUTCMonth(),y=dt.getUTCFullYear()
      if(t>=start)labels.push([t,week?dt.getUTCDate()+' '+names[m]:month?names[m]:String(y)])
      t=week?t+7*day:month?Date.UTC(y,m+1,1):Date.UTC(y+1,0,1)
    }
    const step=Math.max(1,Math.ceil(labels.length*(week?60:46)/width))
    return labels.filter((_,i)=>i%step===0)
  }
  return {periods,slicePeriod,sma,daily,sample,change,priceTicks,ticks,date,cash,percent}
})()

// Geef de volledige dagreeks {d: 'JJJJ-MM-DD', c: slot} door. De retourfunctie ruimt de grafiek op.
function drawChart(element,reeks,opties={}){
  const {period='3m',currency='EUR',fast=period!=='3m',slow=period!=='3m',log=false,name='Koers'}=opties
  const {slicePeriod,daily,sample,change,priceTicks,date,percent,cash,ticks}=LongChart
  element.replaceChildren()
  const valid=Array.isArray(reeks)&&reeks.every((r,i)=>r&&Number.isFinite(r.c)&&r.c>0&&
    /^\d{4}-\d\d-\d\d$/.test(r.d)&&Number.isFinite(Date.parse(r.d))&&(!i||r.d>reeks[i-1].d))
  const rows=valid?slicePeriod(daily(reeks),period):[]
  if(!rows.length){
    element.textContent='Nog onvoldoende historie voor deze periode'
    return ()=>{}
  }
  const points=sample(rows,period)
  // Toon ook het werkelijke beginpunt wanneer het vóór het eerste week- of maandslot ligt.
  if(points[0]!==rows[0])points.unshift(rows[0])
  const lines=['c',...(fast?['fast']:[]),...(slow?['slow']:[])]
  const scale=log?Math.log:v=>v
  const values=points.flatMap(r=>lines.map(key=>r[key])).filter(Number.isFinite).map(scale)
  const low=Math.min(...values),high=Math.max(...values)
  const pad=high>low?(high-low)*.08:log ? .02 : low*.02
  const bottom=log?low-pad:Math.max(0,low-pad),top=high+pad
  const start=Date.parse(points[0].d),end=Date.parse(points.at(-1).d)
  const svg=(tag,attrs,parent,text)=>{
    const node=document.createElementNS('http://www.w3.org/2000/svg',tag)
    for(const [key,value] of Object.entries(attrs))node.setAttribute(key,value)
    if(text!=null)node.textContent=text
    parent.append(node)
    return node
  }
  const plot=svg('svg',{role:'img',tabindex:0,'aria-label':name+' · '+date(rows[0].d)+' – '+date(rows.at(-1).d)+
    '. Gebruik de pijltjestoetsen om de slotkoersen te bekijken.'},element)
  const tip=document.createElement('div')
  tip.className='lt-tip'
  tip.setAttribute('role','status')
  tip.hidden=true
  element.append(tip)
  let positions=[],cursor,dot,index=-1
  function select(i){
    index=i
    cursor.style.display=i<0?'none':''
    tip.hidden=i<0
    if(i<0)return
    const r=points[i],{x,y}=positions[i]
    cursor.setAttribute('transform','translate('+x+' 0)')
    dot.setAttribute('cy',y)
    const delta=change(rows[0],r)
    tip.textContent=date(r.d)+' · '+cash(r.c,currency)+' · '+percent(delta.percent)+' ('+cash(delta.amount,currency,true)+')'
    const width=tip.offsetWidth
    tip.style.left=Math.max(0,Math.min(element.clientWidth-width,x+width+12<element.clientWidth?x+12:x-12-width))+'px'
    tip.style.top=(y<70?element.clientHeight-tip.offsetHeight-40:4)+'px'
  }
  function render(){
    const w=element.clientWidth,h=element.clientHeight
    if(!w||!h)return
    plot.replaceChildren()
    const levels=priceTicks(bottom,top,log)
    const precision=levels.every(v=>Number.isInteger(v))?0:levels[1]-levels[0]<.1?3:2
    const axis=new Intl.NumberFormat('nl-NL',{minimumFractionDigits:precision,maximumFractionDigits:precision})
    const labels=levels.map(v=>axis.format(v))
    const left=6,right=w-16-7.5*Math.max(...labels.map(s=>s.length))
    const base=h-32,span=right-left
    const x=t=>left+span*(t-start)/(end-start)
    const y=v=>base-(base-12)*(scale(v)-bottom)/(top-bottom)
    positions=points.map(r=>({x:x(Date.parse(r.d)),y:y(r.c)}))
    plot.setAttribute('viewBox','0 0 '+w+' '+h)
    labels.forEach((s,i)=>{
      const py=y(levels[i])
      svg('line',{x1:left,x2:right,y1:py,y2:py,class:'lt-grid'},plot)
      svg('text',{x:w-1,y:py+4,'text-anchor':'end'},plot,s)
    })
    for(const [t,label] of ticks(start,end,period,span)){
      const px=x(t)
      svg('text',{x:Math.max(22,px),y:h-7,'text-anchor':'middle'},plot,label)
    }
    const path=key=>points.map((r,i)=>r[key]==null?'':positions[i].x.toFixed(2)+','+y(r[key]).toFixed(2)).filter(Boolean).join(' ')
    const line=path('c')
    svg('polygon',{points:left+','+base+' '+line+' '+right+','+base,class:'lt-area'},plot)
    for(const key of lines.slice().reverse()){
      const coords=key==='c'?line:path(key)
      if(coords)svg('polyline',{points:coords,class:'lt-'+key},plot)
    }
    svg('circle',{cx:right,cy:positions.at(-1).y,r:4,class:'lt-end'},plot)
    cursor=svg('g',{},plot)
    svg('line',{y1:12,y2:base,class:'lt-guide'},cursor)
    dot=svg('circle',{r:5,class:'lt-end'},cursor)
    select(index)
  }
  function point(e){
    const px=e.clientX-plot.getBoundingClientRect().left
    if(positions.length)select(positions.reduce((best,p,i)=>Math.abs(p.x-px)<Math.abs(positions[best].x-px)?i:best,0))
  }
  plot.onpointermove=plot.onpointerdown=point
  plot.onpointerleave=e=>{if(e.pointerType==='mouse')select(-1)}
  plot.onblur=()=>select(-1)
  plot.onkeydown=e=>{
    const keys={ArrowLeft:index<0?points.length-1:Math.max(0,index-1),ArrowRight:Math.min(points.length-1,index+1),
      Home:0,End:points.length-1,Escape:-1}
    if(Object.hasOwn(keys,e.key)){e.preventDefault();select(keys[e.key])}
  }
  const observer=new ResizeObserver(render)
  observer.observe(element)
  render()
  return ()=>observer.disconnect()
}

if(typeof module!=='undefined')module.exports={...LongChart,drawChart}
