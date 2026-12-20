'use strict'
// Vaste geometrie per munt. Dezelfde stand en hetzelfde doel geven altijd hetzelfde beeld.
function drawPot(element,progress,previous){
  const level=n=>Math.min(1,Math.max(0,(n||0)/100))
  const columns=[[86,236,30],[160,237,27],[235,236,33],[121,246,35],[201,246,32],
    [76,255,24],[139,259,22],[192,258,23],[239,252,31]]
  const coins=columns.map(([x,y,count],j)=>{
    const stack=Array.from({length:count},(_,i)=>{
      const dx=2.7*Math.sin(i*53+j)
      const opacity=f=>Math.max(0,Math.min(1,count*level(f)-i))
      const animate=previous!=null&&opacity(previous)!==opacity(progress)&&!matchMedia('(prefers-reduced-motion: reduce)').matches
      const angle=Math.sin(16*j+i)*4
      return '<use href="#gold" transform="translate('+(x+dx)+' '+(y-i*4.25)+') rotate('+angle+')" opacity="'+opacity(progress)+'">'+
        (animate?'<animate attributeName="opacity" from="'+opacity(previous)+'" to="'+opacity(progress)+'" dur=".45s"/>':'')+'</use>'
    })
    return stack.join('')
  }).join('')
  element.innerHTML=`<svg viewBox="0 0 300 300" aria-hidden="true">
    <defs>
      <linearGradient id="gold-edge">
        <stop stop-color="#843202"/><stop offset=".09" stop-color="#ffb222"/><stop offset=".2" stop-color="#fff089"/>
        <stop offset=".3" stop-color="#ffb016"/><stop offset=".53" stop-color="#b54a00"/>
        <stop offset=".67" stop-color="#763100"/><stop offset=".84" stop-color="#ffc22b"/>
        <stop offset=".94" stop-color="#ffe992"/><stop offset="1" stop-color="#8f3600"/>
      </linearGradient>
      <linearGradient id="gold-face" x1="0" x2="1" y1="0" y2=".6">
        <stop stop-color="#fffbd0"/><stop offset=".4" stop-color="#ffe250"/><stop offset="1" stop-color="#ee8500"/>
      </linearGradient>
      <g id="gold">
        <path d="M-25-4V0a25 6 0 0 0 50 0v-4" fill="url(#gold-edge)" stroke="#ae4d00" stroke-width=".8"/>
        <ellipse rx="24.8" ry="5.6" fill="none" stroke="#ffe775" stroke-dasharray=".6 1.7" stroke-width="2" opacity=".65"/>
        <ellipse cy="-4" rx="25" ry="6" fill="url(#gold-face)" stroke="#ffe96c"/>
        <ellipse cy="-4" rx="21.5" ry="4.6" fill="none" stroke="#d38206" stroke-width=".7"/>
        <text transform="translate(0 -1) scale(1.2 .42)" text-anchor="middle" fill="#d68305" font-size="21" font-weight="600">€</text>
      </g>
      <clipPath id="inside"><path d="M38 138Q38 72 150 72T262 138V233Q262 272 220 272H83Q38 272 38 232Z"/></clipPath>
    </defs>
    <g clip-path="url(#inside)">${coins}</g>
    <image href="assets/geldpot.png" width="300" height="300"/>
  </svg>`
}
