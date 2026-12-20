'use strict'
// Op elke pagina dezelfde beeldmerken en pictogrammen. Geen apart netwerkverzoek voor de HTML.
const Denkmachine=(()=>{
  const paths={
    home:'M2 11 12 2l10 9h-3v10h-5v-7h-4v7H5V11Z',
    stocks:'M3 21v-7h4v7H3Zm7 0V9h4v12h-4Zm7 0V3h4v18h-4Z',
    bolt:'M11 2h9l-6 8h6L7 23l3-10H4Z',
    bitcoin:'M9 5l-3 14m6-17-.5 3m5-2-.5 3M8 19l-.5 3M13 20l-.5 3M6 4l10 2c5 1 4 7-1 6L8 10m-3 8 9 2c5 1 7-7 1-8',
    trend:'M2 18 9 11l4 4 9-10m-7 0h7v7',
    layers:'m2 7 10-5 10 5-10 5Zm0 5 10 5 10-5M2 17l10 5 10-5',
    target:'M21 10a9 9 0 1 1-7-7m2 9a4 4 0 1 1-4-4m0 4 8-8m-3 3V4l3-3v3h3l-3 3Z',
    trophy:'M6 3h12v5c0 11-12 11-12 0ZM6 5H2q0 7 5 7m11-7h4q0 7-5 7m-5 4v5m-5 0h10',
    date:'M3 5h18v16H3ZM7 2v6m10-6v6M3 11h18m-14 4h1m4 0h1m4 0h1',
    edit:'M3 21l5-1L22 6l-4-4L4 16ZM15 5l4 4',
    next:'M9 5l7 7-7 7',check:'m5 12 4 4L19 6',cross:'m6 6 12 12M6 18 18 6',neutral:'M5 12h14'
  }
  const glyph=key=>'<svg aria-hidden="true" viewBox="0 0 24 24" class="glyph" fill="'+(['stocks','bolt','home'].includes(key)?'currentColor':'none')+'" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[key]+'"/></svg>'

  const header=document.querySelector('header[data-section]')
  const section=header.dataset.section
  const prefix=section==='overzicht'?'':'../'
  header.insertAdjacentHTML('afterbegin',`
  <div class="wrap bar">
    <a class="brand" href="${prefix}#overzicht" aria-label="Denkmachine overzicht">
      <svg class="brain" viewBox="0 0 70 60" aria-hidden="true">
        <defs>
          <g id="hemisphere" stroke="currentColor" stroke-width="3.3" fill="none" stroke-linecap="round" stroke-linejoin="round">
            <path d="M32 10C32 0 19 3 18 10Q8 10 9 21C0 24 2 37 8 39Q8 50 18 49C21 58 32 58 32 50Z"/>
            <path d="M18 10Q16 18 23 19V26M9 21Q14 21 14 28M8 39Q14 40 17 34H23L32 42M18 49V43M32 17L26 12M32 28H28"/>
          </g>
        </defs>
        <use href="#hemisphere" color="var(--logo-left)"/>
        <use href="#hemisphere" color="var(--logo-right)" transform="translate(70 0) scale(-1 1)"/>
      </svg><span>DENKMACHINE<small>Resultaat in beeld. Actie met impact.</small></span>
    </a>
    <nav aria-label="Onderdeel">
      <a href="${prefix}#overzicht" data-icon="home">Overzicht</a>
      <a href="${prefix}aandelen/index.html" data-icon="stocks">Aandelen</a>
      <a href="${prefix}turbos/index.html" data-icon="bolt">Turbo’s</a>
      <a href="${prefix}#crypto" data-icon="bitcoin">Crypto</a>
      <a href="${prefix}#resultaat" data-icon="trend">Mijn resultaat</a>
    </nav>
  </div>
`)
  for(const a of header.querySelectorAll('nav a')){
    a.insertAdjacentHTML('afterbegin',glyph(a.dataset.icon))
    if(a.getAttribute('href')===prefix+section+'/index.html')a.setAttribute('aria-current','page')
    if(section==='aandelen'&&a.dataset.icon==='bolt')a.dataset.turbos=''
  }
  return {glyph}
})()
