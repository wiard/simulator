'use strict'
;(()=>{
  if(typeof stockSelection==='undefined')return
  const {day,count,excluded,qualified}=stockSelection
  const top=[...stockSelection.top,...(stockSelection.below||[])].filter(x=>Universe.isStock(x.symbol))
    .sort((a,b)=>b.total-a.total||b.v-a.v||a.symbol.localeCompare(b.symbol))
  const node=(tag,cls,value)=>{
    const n=document.createElement(tag)
    if(cls)n.className=cls
    if(value!=null)n.textContent=value
    return n
  }
  function link(label,url){
    const a=node('a','',label)
    if(/^https:\/\//.test(url))a.href=url
    return a
  }
  const metrics=[['Technisch','technical','t'],['Fundamenteel','fundamental','v'],['Contrair','contrarian','c']]
  function explain(x){
    const panel=node('div','rankAnalysis')
    const eps=x.fundamental[1].value
    const retreat=x.contrarian[0].value
    const detail=node('p','')
    detail.append(node('b','',x.name+' · '),'Winstgroei per aandeel '+eps+
      '. Afstand tot de jaartop '+retreat+'. '+
      (x.i.c<x.i.ma50?'De koers ligt onder het 50-daags gemiddelde.':'De koers ligt op of boven het 50-daags gemiddelde.'))
    panel.append(detail)
    if(x.reason)panel.append(node('p','caution','Geen voorstel · '+x.reason))
    if(x.f.eps[0]>2*x.f.eps[1])panel.append(node('p','caution','De winst per aandeel is meer dan verdubbeld. Controleer het jaarverslag op eenmalige effecten.'))
    const grid=node('div','rankBreakdown')
    for(const [name,key,short] of metrics){
      const section=node('section')
      section.append(node('h3','',name+' · '+x[short]))
      for(const row of x[key]){
        const line=node('div','rankFactor')
        line.append(node('b','',row.title),node('span','',row.points+' / '+row.max),node('small','',row.value))
        section.append(line)
      }
      grid.append(section)
    }
    const note=node('p')
    note.append('Trend '+num(x.trend,2)+' · Contrair '+num(x.contrair,2)+
      ' · Sector '+x.sector+' · Boekjaar t/m '+date(x.f.end)+' · '+x.f.currency+
      ' · '+(x.f.diluted?'Verwaterde':'Gewone')+' winst per aandeel '+num(x.f.eps[0])+
      ' · ',link('Jaarverslag',x.f.link),' · ',link('Jaarcijfers','https://aandelenpagina.nl/instrument/'+x.key))
    if(x.f.extra)note.append(' · ',link('Aanvullende cijfers',x.f.extra))
    const actions=node('nav')
    const stock=node('button','simulate','Simuleer aandeel →')
    stock.type='button'
    stock.onclick=()=>choose(x)
    const turbo=node('a','','Bekijk turbo’s →')
    turbo.href='../turbos/index.html?aandeel='+encodeURIComponent(x.symbol)
    actions.append(stock,turbo)
    panel.append(grid,note,actions)
    return panel
  }
  function choose(x){
    document.getElementById('aanpassen').open=true
    picker.value=x.symbol
    updateTurboLinks()
    loadMarket(getMarket(x.symbol),true)
  }
  el('topDay').textContent=date(day)
  el('selectionInfo').textContent=qualified+' van '+count+' bedrijven voldoen aan de basisregels. Kies een naam voor de simulator of een score voor de uitleg.'
  if(!top.length)el('rankList').append(node('p','','Geen kandidaten met voldoende gegevens en minimaal 60 fundamentele punten.'))
  for(const [i,x] of top.entries()){
    const item=node('div','rankItem')
    const row=node('div','rankGrid')
    const pick=node('button','rankPick')
    pick.type='button'
    pick.append(node('span','place',i+1),node('strong','',x.name),node('small','',x.symbol+' · '+(x.us?'$ ':'€ ')+num(x.i.c)))
    pick.onclick=()=>choose(x)
    row.append(pick)
    const button=node('button','rankButton')
    button.type='button'
    button.setAttribute('aria-expanded','false')
    button.setAttribute('aria-label','Analyse '+x.name+' · '+metrics.map(([n,,k])=>n+' '+x[k]).join(', ')+', totaal '+num(x.total,1))
    for(const [label,,key] of metrics){
      const cell=node('span','rankMetric')
      const track=node('span','rankTrack')
      const bar=node('span')
      bar.style.width=x[key]+'%'
      track.append(bar)
      cell.append(node('small','',label),node('b','',x[key]),track)
      button.append(cell)
    }
    const score=node('span','rankTotal')
    score.append(node('b','',num(x.total,1)),node('small','',x.route))
    button.append(score)
    const panel=explain(x)
    panel.id='analyse-'+i
    panel.hidden=true
    button.setAttribute('aria-controls',panel.id)
    button.onclick=()=>{
      panel.hidden=!panel.hidden
      button.setAttribute('aria-expanded',String(!panel.hidden))
    }
    row.append(button)
    item.append(row,panel)
    el('rankList').append(item)
  }
  if(excluded.length){
    const details=node('details')
    details.append(node('summary','',excluded.length+' afgevallen bedrijven'))
    for(const row of excluded.filter(r=>Universe.stocks.some(m=>m.name===r.name)))details.append(node('p','',row.name+' · '+row.reason))
    el('excluded').append(details)
  }
  const archive=node('details')
  archive.append(node('summary','','Eerdere selecties volgen'))
  const history=stockSelection.history||[]
  archive.append(node('p','',history.length?
    'Koersverandering vanaf het slot van de selectiedag, zonder dividend en kosten. Een streepje betekent dat de periode nog loopt.':
    'De eerste selectie is bewaard. Na de volgende gezamenlijke beursdag verschijnt hier het koersverloop over 1, 5, 20, 60 en 250 sessies.'))
  if(history.length){
    const select=node('select')
    select.setAttribute('aria-label','Eerdere selectiedag')
    for(const [index,snapshot] of history.entries())select.append(new Option(date(snapshot.day),index))
    const result=node('div','scroll')
    function showResults(){
      const table=node('table')
      for(const row of [['Aandeel','1 dag','5 dgn','20 dgn','60 dgn','250 dgn'],
        ...history[Number(select.value)].stocks.map(s=>[s.symbol,...s.returns.map(x=>x==null?'—':(x<0?'−':x>0?'+':'')+num(Math.abs(x))+'%')])]){
        const tr=node('tr')
        for(const v of row)tr.append(node(row[0]==='Aandeel'?'th':'td',v.startsWith('−')?'minus':v.startsWith('+')?'plus':'',v))
        table.append(tr)
      }
      result.replaceChildren(table)
    }
    select.onchange=showResults
    archive.append(select,result)
    showResults()
  }
  el('selectionNotes').append(archive)
  el('topFive').hidden=false
})()
