'use strict'
// Alleen de lokale, gesimuleerde rekening. Sluit nooit aan op de portefeuille.
const CryptoTrial=(()=>{
  function status(paper){
    return ['Noodstop','Simulatie','Gepauzeerd'].includes(paper?.status)?paper.status:'Uitgeschakeld'
  }
  function page({book,info,row,sum,money,demo}){
    const state=status(book.solanaTrial)
    const {reports,next}=Paper.simulate(book.solanaTrial?.quotes||[])
    const last=reports.at(-1)
    const date=last?new Date(Date.parse(last.day)+86400000).toISOString().slice(0,10):''
    const button=(key,label)=>'<button data-paper="'+key+'">'+label+'</button>'
    const form=`<form id="quoteForm" class="record">
      <label>Dag<input name="day" type="date" required value="${date}" ${date?'readonly':''}></label>
      <label>Solana-ETN-slot in euro’s<input name="price" type="number" step=".01" min=".01" max="100000000" required></label>
      <button>Dag verwerken</button>
    </form>`
    return info('Solana-proef · '+state,[
      'Simulatie met € 1.000 fictief geld. De proef verwerkt alleen ingevoerde dagsloten. Er is geen 24/7 bewaking, wallet of echte order. Dit saldo blijft buiten je geldpot.',
      'Na tien dagen geeft de proef een koopsignaal als de laatste koers boven het vijfdaags gemiddelde ligt en dat boven het tiendaags gemiddelde ligt. Bij een slot onder het vijfdaags gemiddelde volgt een verkoopsignaal. Uitvoering op het volgende ingevoerde slot.',
      'Eén positie van € 250, zonder hefboom of bijstorting. Kosten 0,25% per transactie. Vanaf € 50 verlies inclusief sluitingskosten sluit de proef op dat dagslot. Het verlies kan groter zijn. De handmatige noodstop bevriest de proef.'
    ],'<div class="record">'+(state==='Uitgeschakeld'?button('start','Start simulatie')+(demo?button('sample','Speel 16 fictieve dagen af'):''):
      state==='Noodstop'?button('reset','Nieuwe proef…'):
      button(state==='Simulatie'?'pause':'start',state==='Simulatie'?'Pauzeren':'Hervatten')+button('stop','Noodstop'))+'</div>'+
      (state==='Simulatie'?form:'')+'<p role="alert" id="trialError"></p>'+
      row('Proefsaldo',money(last?.balance??Paper.initial))+row('Resultaat na kosten',sum(last?.net??0))+
      row('Gerealiseerd',sum(last?.realized??0))+row('Open resultaat',sum(last?.open??0))+
      row('Betaalde kosten',money(last?.paid??0))+row('Volgende stap',state==='Simulatie'?next:state))+
      info('Dagrapporten', ['Per dag zie je de slotkoers, de uitvoering en het dagresultaat na kosten.'],
        reports.slice().reverse().map(r=>row(r.day.split('-').reverse().join('-')+' · '+money(r.price)+' · '+r.action,sum(r.dayNet))).join('')||'Nog geen dag verwerkt.')
  }
  function bind(book,commit){
    const quotes=book.solanaTrial?.quotes||[]
    function set(status,days=quotes){
      try{
        const {stopped}=Paper.simulate(days)
        book.solanaTrial={quotes:days,status:stopped?'Noodstop':status}
        commit()
      }catch(e){document.getElementById('trialError').textContent=e.message}
    }
    for(const b of document.querySelectorAll('[data-paper]'))b.onclick=()=>{
      switch(b.dataset.paper){
        case 'start':return set('Simulatie')
        case 'pause':return set('Gepauzeerd')
        case 'stop':return set('Noodstop')
        case 'reset':if(confirm('De oude dagrapporten van deze cryptoproef wissen?'))set('Uitgeschakeld',[])
          return
        case 'sample':return set('Simulatie',[80,82,84,83,85,87,88,89,90,92,94,96,98,93,91,92].map((p,i)=>({
          price:p*4,day:'2026-12-'+String(i+1).padStart(2,'0')
        })))
      }
    }
    const form=document.getElementById('quoteForm')
    if(form)form.onsubmit=e=>{
      e.preventDefault()
      set('Simulatie',[...quotes,{day:form.elements.day.value,price:Math.round(form.elements.price.valueAsNumber*100)}])
    }
  }
  return {page,bind,status}
})()
