'use strict'
const VoorstelUI=(()=>{
  const note='Voorstel volgens vaste rekenregels op vertraagde koersen. Geen beleggingsadvies. Alleen demo, geen echte orders.'
  const label={stock:'Aandelen',turbo:'Turbo’s'}
  const path={stock:'aandelen/',turbo:'turbos/'}
  const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
  const num=(v,d=2)=>v.toLocaleString('nl-NL',{minimumFractionDigits:d,maximumFractionDigits:d})
  const isUsd=q=>q?.noFx||q?.currency==='USD'
  const symbol=q=>isUsd(q)?'$ ':'€ '
  const amount=(q,v)=>(v<0?'−':'')+symbol(q)+num(Math.abs(v)/100)
  const eur=v=>(v<0?'−':'')+'€ '+num(Math.abs(v)/100)
  const pnl=(q,v)=>'<b class="'+(v<0?'down':'up')+'">'+(v>0?'+':'')+amount(q,v)+'</b>'
  const price=(q,v)=>symbol(q)+num(v,q?.p?4:2)
  const usdNote=q=>q?.noFx?'<small class="usd-note">In USD · geen wisselkoers</small>':''
  const date=d=>d.split('-').reverse().join('-')
  const risk=q=>'<small class="risk-tag '+(q.risk==='Hoog'?'down':q.risk==='Middel'?'wait':'up')+'">● '+q.risk+'</small>'
  function choices(q,mini=false){
    return '<div class="v-buttons" data-kind="'+q.kind+'">'+[true,false].map(yes=>
      '<button type="button" class="'+(yes?'v-yes':'v-no')+'" data-choice="'+(yes?'ja':'nee')+'" aria-label="'+
      (yes?'Ja, neem over':'Nee, sla over')+' · '+esc(q.name)+'">'+
      (yes?(mini?'Ja':'Ja, neem over'):(mini?'Nee':'Nee, sla over'))+'</button>').join('')+'</div>'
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
      '<button type="button" class="v-why" aria-controls="reason" aria-expanded="false">Toon waarom</button>':
      usdNote(q)+'<p class="v-size">'+q.qty+' × '+price(q,q.exit?.price??q.entry)+extra+' '+risk(q)+'</p>'+
      '<dl>'+row(q.exit?'Opbrengst na kosten':'Inleg incl. kosten',amount(q,q.exit?.proceeds??q.debit))+
      row(q.p?'Doel aandeel':'Koersdoel',price(q,q.target))+
      row(q.exit?'Netto bij verkoop':'Netto op doel',pnl(q,q.profit))+
      row('Stop-loss',q.stop==null?'Geen · aanhouden':price(q,q.stop))+
      (q.p?row('Verlies op stop',amount(q,q.atStop)):'')+row('Maximaal verlies',amount(q,q.loss))+
      (q.cfg?row('Terugkoop bij',price(q,q.rebuy)+' (−'+num(q.cfg.dip,1)+'%)'):'')+
      '</dl><p>'+explanation(q)+(q.testNote?' '+esc(q.testNote)+'.':'')+'</p>'+choices(q)
    return '<div class="v-intro" data-verdict="'+q.action+'"><div class="over">Demo · '+label[q.kind]+
      (q.day?' · '+date(q.day):'')+'</div><h1>'+esc(title)+'</h1>'+content+'<small>'+note+'</small></div>'
  }
  function overview(host,items,own){
    for(const q of items){
      const target=path[q.kind]
      const row=host.querySelector('[data-pick="'+q.kind+'"]')
      const box=host.querySelector('[data-machine="'+q.kind+'"]')
      if(!row||!box)continue
      const active=!own&&q.action!=='Wachten'
      row.dataset.verdict=active?q.action:'Wachten'
      row.href=target
      const title=active?esc(q.name)+' · '+q.action:label[q.kind]
      const sub=active?amount(q,q.exit?.proceeds??q.debit)+' · '+pnl(q,q.profit)+' · risico '+amount(q,q.loss):
        own?'Alleen beschikbaar in demo':esc(q.short||'Geen bevestiging')
      row.innerHTML='<span class="pick"><b>'+title+'</b><small>'+sub+'</small></span>'+
        (active?risk(q):'<strong>Wachten</strong>')+Denkmachine.glyph('next')
      box.querySelector('small').textContent=active?q.action:own?'Demo':'Geen voorstel'
      box.querySelector('.v-decision').innerHTML=active?choices(q,true):
        '<a href="'+target+'"><span>Wachten '+Denkmachine.glyph('next')+'</span></a>'
    }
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
  return {full,overview,explanation,log,label,eur,pnl,note}
})()
