'use strict'
// De hoogte van de stapels volgt het aandeel van het vermogensdoel. Geen willekeurige koersen.
function drawPot(element,progress){
  const fill=Math.max(0,Math.min(1,(progress||0)/100))
  const stacks=[[104,237,1.04],[197,237,.89],[150,252,1.1],[95,269,.76],[203,270,.96],[148,283,.65]]
  const coins=stacks.map(([x,y,factor],index)=>{
    const count=Math.round(fill*18*factor)
    return Array.from({length:count},(_,i)=>{
      const dx=Math.sin(i*53+index)*2
      return '<use href="#coin" x="'+(x+dx)+'" y="'+(y-i*8)+'" opacity="'+(.74+.26*i/count)+'"/>'
    }).join('')
  }).join('')
  element.innerHTML=`<svg viewBox="0 0 300 340" aria-hidden="true">
  <defs>
    <linearGradient id="glass">
      <stop stop-color="#b1ece2" stop-opacity=".46"/><stop offset=".04" stop-color="#659c93" stop-opacity=".2"/>
      <stop offset=".12" stop-color="#d8fff6" stop-opacity=".12"/><stop offset=".24" stop-color="#294842" stop-opacity=".15"/>
      <stop offset=".5" stop-color="#082823" stop-opacity=".22"/><stop offset=".77" stop-color="#14342d" stop-opacity=".1"/>
      <stop offset=".89" stop-color="#c5fff0" stop-opacity=".15"/><stop offset=".97" stop-color="#356b5a" stop-opacity=".3"/>
      <stop offset="1" stop-color="#d1fff6" stop-opacity=".5"/>
    </linearGradient>
    <linearGradient id="rim"><stop stop-color="#589481"/><stop offset=".18" stop-color="#d4fff3"/><stop offset=".43" stop-color="#5a9788"/>
      <stop offset=".74" stop-color="#204c45"/><stop offset=".92" stop-color="#cbffed"/><stop offset="1" stop-color="#437969"/></linearGradient>
    <linearGradient id="edge">
      <stop stop-color="#0b493a"/><stop offset=".09" stop-color="#39a572"/><stop offset=".26" stop-color="#a0f4ba"/>
      <stop offset=".32" stop-color="#5dd993"/><stop offset=".46" stop-color="#29985f"/><stop offset=".72" stop-color="#0b4b37"/>
      <stop offset=".89" stop-color="#268260"/><stop offset="1" stop-color="#062b28"/>
    </linearGradient>
    <linearGradient id="face" x1="0" x2="1" y1="0" y2=".6">
      <stop stop-color="#ddffcd"/><stop offset=".42" stop-color="#8ae7a5"/><stop offset="1" stop-color="#309a63"/>
    </linearGradient>
    <radialGradient id="light"><stop stop-color="#67eaaa" stop-opacity=".35"/><stop offset="1" stop-color="#63eca3" stop-opacity="0"/></radialGradient>
    <g id="coin">
      <path d="M-39-6v7a39 12 0 0 0 78 0v-7" fill="url(#edge)" stroke="#0f4934" stroke-width="1.2"/>
      <ellipse cy="1" rx="38.5" ry="11" fill="none" stroke="#83e9a5" stroke-dasharray=".65 3" stroke-width="2.8" opacity=".55"/>
      <ellipse cy="-6" rx="39" ry="12" fill="url(#face)" stroke="#a1edb2"/>
      <ellipse cy="-6" rx="34" ry="9.5" fill="none" stroke="#328c5c"/>
      <ellipse cy="-5" rx="33" ry="9" fill="none" stroke="#c6ffce" opacity=".8"/>
      <text transform="translate(0 0) scale(1.3 .5)" text-anchor="middle" fill="#257f53" font-size="32" font-weight="600">€</text>
    </g>
    <path id="vessel" d="M70 52Q74 66 55 79Q31 94 31 126V268Q31 309 150 309Q269 309 269 268V126Q269 94 245 79Q226 66 230 52Z"/>
    <clipPath id="inside"><use href="#vessel"/></clipPath>
  </defs>
  <ellipse cx="150" cy="301" rx="150" ry="39" fill="url(#light)"/>
  <ellipse cx="150" cy="299" rx="109" ry="17" fill="#040f0d" opacity=".65"/>
  <use href="#vessel" fill="#11312d" fill-opacity=".72"/>
  <ellipse cx="150" cy="267" rx="114" ry="35" fill="#0d2520" stroke="#477668"/>
  <g clip-path="url(#inside)">
    <ellipse cx="150" cy="210" rx="157" ry="157" fill="url(#light)"/>
    <g class="coins">${coins}</g>
  </g>
  <use href="#vessel" fill="url(#glass)" stroke="url(#rim)" stroke-width="1.6"/>
  <path d="M37 273C55 313 245 313 263 273M63 81Q150 110 237 81" fill="none" stroke="url(#rim)" stroke-width="2" opacity=".6"/>
  <path d="M54 239V125Q54 98 76 87" stroke="#e0fff8" opacity=".19" stroke-width="10" stroke-linecap="round" fill="none"/>
  <path d="M40 166V125Q39 104 56 92M251 145V260Q251 272 241 278" stroke="#ebfffc" opacity=".58" stroke-width="3" stroke-linecap="round" fill="none"/>
  <path d="M234 234V122Q234 103 220 92" stroke="#f1fffb" opacity=".12" stroke-width="13" stroke-linecap="round" fill="none"/>
  <path d="M63 38V58C63 84 237 84 237 58V38" fill="url(#glass)" stroke="url(#rim)" stroke-width="2"/>
  <ellipse cx="150" cy="38" rx="87" ry="19" fill="#223f3b" stroke="url(#rim)" stroke-width="4"/>
  <ellipse cx="150" cy="39" rx="79" ry="13" fill="#0a1c19" stroke="#9de7d1" stroke-opacity=".5"/>
  <path d="M64 49C70 73 230 73 236 49M69 70Q150 100 231 70" fill="none" stroke="url(#rim)" stroke-width="2" opacity=".7"/>
  </svg>`
}
