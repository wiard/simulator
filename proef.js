'use strict'
// Alleen de Adyen-pagina's lezen het publieke koersbestand. Handmatige invoer blijft lokaal.
const Proef=(()=>{
  const base=new URL('data/adyen.json',document.currentScript.src)
  const byId=id=>document.getElementById(id)
  const nl=n=>n.toLocaleString('nl-NL',{minimumFractionDigits:2,maximumFractionDigits:2})
  const eur=n=>'€ '+nl(n)
  const date=d=>d.split('-').reverse().join('-')
  const time=t=>{const [d,h]=Adyen.stamp(Date.parse(t)).split(' ');return date(d)+' '+h}
  let source,series,signal,active,problem,options=[],onChange,plan
  async function read(){
    if(location.protocol==='file:'){problem='Offline · alleen historische koersen';return}
    try{
      const data=await fetch(base,{cache:'no-store',signal:AbortSignal.timeout(8000)}).then(r=>{
        if(!r.ok)throw Error()
        return r.json()
      })
      const at=Date.parse(data.at),fetched=Date.parse(data.fetched)
      if(data.isin!=='NL0012969182'||data.delay!==15||!(data.price>0&&Number.isFinite(data.price))||
         !Number.isFinite(at+fetched)||fetched-at<900000||fetched>Date.now()+60000||
         !data.notice?.includes('Euronext N.V.')||!Array.isArray(data.days)||
         data.days.some((b,i)=>!Adyen.validBar(b)||(i && data.days[i-1].d>=b.d)||b.d>data.at.slice(0,10))||
         (source && at<Date.parse(source.at)))throw Error()
      source=data
      problem=''
    }catch{problem='Koersupdate mislukt'}
  }

  function start(symbol,history,changed){
    active=symbol==='ADYEN.AS'
    byId('proef').hidden=!active
    if(!active)return history
    plan=null
    series=Adyen.merge(history,source?.days||[])
    options=[1.5,2.5,3,4].map(factor=>({factor,rows:Adyen.analyse(series,factor)}))
    signal=options[0].rows.at(-1)
    onChange=changed
    const prev=options[0].rows.at(-2)
    byId('proef').innerHTML=`
      <div class="pulse">
        <div><div class="over">Dagsignaal · ${date(signal.d)}</div>
          <strong>Trend ${signal.trend} · Instapcriteria ${signal.entry?'gehaald':'niet gehaald'}</strong></div>
        <div class="feed"><b id="quoteState"></b><small id="quoteTime"></small></div>
      </div>
      <div id="targetState" hidden></div>
      <details><summary>Hoe is dit berekend?</summary>
        <div class="figures">
          <span>SMA 50 <b>${eur(signal.fast)}</b></span>
          <span>SMA 200 <b>${eur(signal.slow)}</b></span>
          <span>ATR 14 <b>${eur(signal.atr)}</b></span>
          <span>Hoogste vorige 20 dagen <b>${eur(prev.high)}</b></span>
        </div>
        <p>Stijgend bij slot boven SMA 50 boven SMA 200 én een oplopende SMA 50. Dalend bij de omgekeerde volgorde en een aflopende SMA 50. Anders consoliderend. Een bandbreedte kleiner dan 1,5 × ATR over 20 dagen telt altijd als consolidatie.</p>
        <p>${signal.breakout?'✓':'×'} Uitbraak boven het hoogste punt van de vorige 20 dagen na een smalle band van minder dan ${eur(1.5*prev.atr)}. De band was ${eur(prev.range)}.</p>
        <p>${signal.cross?'✓':'×'} Slot kruist SMA 50 omhoog terwijl SMA 50 boven SMA 200 ligt. Eén van beide regels volstaat. Alleen afgeronde beursdagen tellen.</p>
        <p id="quoteSource"></p>
      </details>
      <small id="copyright"></small>`
    refresh()
    return series
  }

  function refresh(){
    if(!active)return
    const now=Date.now(), age=Adyen.freshness(Date.parse(source?.at),now)
    const gap=source?.days.at(-1)?.d>signal.d
    const missing=Adyen.clock(now).open && !Adyen.complete(series,now)
    const status=gap?'Nieuw slot · herlaad de pagina':problem||(missing?'Daggegevens verouderd':age)
    const fresh=!status && source
    byId('quoteState').textContent=(status||'Vertraagd')+(source?' · '+eur(source.price):'')
    byId('quoteTime').textContent=source?'Euronext · '+time(source.at)+' · ≥ 15 min vertraagd':'Yahoo Finance · '+date(signal.d)
    byId('quoteSource').textContent='Historie uit Yahoo Finance. '+(source?'Euronext-transacties in Amsterdam, opgehaald op '+time(source.fetched)+'. Dagkoersen uit transacties kunnen afwijken van het officiële slot.':'')
    byId('copyright').textContent=source?.notice||''
    const target=byId('targetState')
    target.hidden=!plan
    if(plan){
      const diff=plan.price-source?.price
      target.textContent=(plan.sold?'Terugkoopgrens vanaf de volgende beursdag ':'Verkoopdoel ')+eur(plan.price)+' · '+
        (!fresh?'Geen actuele toets':(plan.sold?diff>=0:diff<=0)?'Koers voldoet aan de prijsgrens':'Nog '+eur(Math.abs(diff))+' verschil')
    }
    onChange?.(signal,gap?'Herlaad de pagina':missing?'Daggegevens verouderd':'')
  }

  async function poll(){
    if(active && !document.hidden){await read();refresh()}
  }
  setInterval(refresh,30000)
  setInterval(poll,120000)
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){refresh();poll()}})
  return {start,read,plan(value){plan=value;refresh()},get options(){return options}}
})()
