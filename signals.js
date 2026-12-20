'use strict'
// Alleen XAMS. Tijdstippen in de bron zijn UTC, de kalender is Amsterdams.
const Adyen = (() => {
  const holidays = new Set(['2026-01-01','2026-04-03','2026-04-06','2026-05-01','2026-12-25',
    '2027-01-01','2027-03-26','2027-03-29'])
  const local = new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Amsterdam',
    year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
  const stamp = time => local.format(time)
  const session = d => ![0,6].includes(new Date(d).getUTCDay()) && !holidays.has(d)
  const close = d => /-12-(24|31)$/.test(d) ? '13:55' : '17:30'
  function previous(d) {
    do { d=new Date(Date.parse(d)-86400000).toISOString().slice(0,10) } while(!session(d))
    return d
  }
  function clock(now) {
    const [day,time]=stamp(now).split(' ')
    const known=day>='2026-01-01' && day<'2028-01-01'
    const open=known && session(day) && time>='09:00' && time<close(day)
    return {day,time,known,open,previous:previous(day)}
  }
  function freshness(at, now, maxMinutes=30) {
    const t=clock(now)
    if(!t.known)return 'Kalender controleren'
    if(!t.open)return 'Beurs gesloten'
    if(!Number.isFinite(at)||at>now)return 'Tijd ontbreekt of ongeldig'
    const [day,time]=stamp(at).split(' ')
    if(day!==t.day || time<'09:00' || now-at>maxMinutes*60000)return 'Data te oud'
    return ''
  }
  function validBar(b) {
    return /^\d{4}-\d\d-\d\d$/.test(b.d) && Number.isFinite(Date.parse(b.d)) &&
      [b.o,b.h,b.l,b.c].every(n=>Number.isFinite(n)&&n>0) &&
      b.l<=Math.min(b.o,b.c) && b.h>=Math.max(b.o,b.c)
  }
  function complete(days, now) {
    const t=clock(now)
    if(!t.known || days.length<201 || days.at(-1).d!==t.previous)return false
    // Laat bij een onderbreking geen actueel verkeerslicht zien.
    for(let i=days.length-1;i>days.length-201 && days[i].d>='2026-01-02';i--){
      if(previous(days[i].d)!==days[i-1].d)return false
    }
    return true
  }
  function analyse(days, factor=1.5) {
    const out=[]
    let atr=0
    for(let i=0;i<days.length;i++){
      const b=days[i], prev=days[i-1]
      if(!validBar(b)||prev && prev.d>=b.d)throw Error('Ongeldige dagreeks')
      if(i){
        const tr=Math.max(b.h,prev.c)-Math.min(b.l,prev.c)
        atr=i<14 ? atr+tr : i===14 ? (atr+tr)/14 : (atr*13+tr)/14
      }
      const mean=n=>i+1<n?null:days.slice(i+1-n,i+1).reduce((s,x)=>s+x.c,0)/n
      const fast=mean(50), slow=mean(200), last=out.at(-1)
      const window=days.slice(Math.max(0,i-19),i+1)
      const high=Math.max(...window.map(x=>x.h)), range=high-Math.min(...window.map(x=>x.l))
      const narrow=i>=19 && range<factor*atr
      let trend='onvoldoende data'
      if(slow!=null && atr>0){
        trend='consoliderend'
        if(!narrow && b.c>fast && fast>slow && fast>last.fast)trend='stijgend'
        if(!narrow && b.c<fast && fast<slow && fast<last.fast)trend='dalend'
      }
      // De uitbraak gebruikt uitsluitend de twintig dagen vóór het huidige slot.
      const breakout=i>=20 && last.narrow && b.c>last.high
      const cross=slow!=null && fast>slow && prev.c<=last.fast && b.c>fast
      out.push({d:b.d,atr,fast,slow,trend,high,range,narrow,breakout,cross,
        entry:slow!=null && atr>0 && (breakout||cross)})
    }
    return out
  }
  function merge(history, extra) {
    const result=history.slice()
    for(const b of extra){
      if(!validBar(b))throw Error('Ongeldige Euronext-dag')
      if(b.d>result.at(-1).d)result.push(b)
    }
    return result
  }
  return {clock,stamp,close,session,previous,freshness,validBar,complete,analyse,merge}
})()
if(typeof module!=='undefined')module.exports=Adyen
