'use strict'
// Presentatievolgorde en bron per belegging. Een ETN-koers is per effect, niet per SOL.
const Universe=(()=>{
  const all=[
    {name:'Adyen',symbol:'ADYEN.AS',kind:'aandeel',currency:'EUR'},
    {name:'ING',symbol:'INGA.AS',kind:'aandeel',currency:'EUR'},
    {name:'CVC Capital Partners',symbol:'CVC.AS',kind:'aandeel',currency:'EUR'},
    {name:'HAL Trust',symbol:'HAL.AS',kind:'aandeel',currency:'EUR'},
    {name:'Solana',symbol:'SOL-EUR',kind:'crypto',currency:'EUR',
      ticker:'VSOL.PA',exchangeCode:'PAR',product:'VanEck Solana ETN',isin:'DE000A3GSUD3'}
  ]
  const stocks=all.filter(x=>x.kind==='aandeel')
  const crypto=all.find(x=>x.kind==='crypto')
  const isStock=symbol=>stocks.some(x=>x.symbol===symbol)
  return {all,stocks,crypto,isStock}
})()
if(typeof module!=='undefined')module.exports=Universe
