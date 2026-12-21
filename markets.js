'use strict'
// AEX as of the review effective 21 December 2026, plus Nasdaq listings.
const legacyListings = [
  ['AALB.AS','Aalberts'], ['ABN.AS','ABN AMRO'], ['ADYEN.AS','Adyen'],
  ['AGN.AS','Aegon'], ['AD.AS','Ahold Delhaize'], ['AKZA.AS','AkzoNobel'],
  ['MT.AS','ArcelorMittal'], ['ASM.AS','ASM International'], ['ASML.AS','ASML'],
  ['ASRNL.AS','ASR Nederland'], ['BESI.AS','BESI'], ['CVC.AS','CVC Capital Partners'],
  ['DSFIR.AS','DSM-Firmenich'], ['EXO.AS','Exor'], ['HEIA.AS','Heineken'],
  ['IMCD.AS','IMCD'], ['INGA.AS','ING'], ['KPN.AS','KPN'],
  ['MICC.AS','Magnum Ice Cream'], ['NN.AS','NN Group'], ['PHIA.AS','Philips'],
  ['PRX.AS','Prosus'], ['RAND.AS','Randstad'], ['REN.AS','RELX'],
  ['SBMO.AS','SBM Offshore'], ['SHELL.AS','Shell'], ['UNA.AS','Unilever'],
  ['UMG.AS','Universal Music Group'], ['WDP.BR','Warehouses De Pauw'], ['WKL.AS','Wolters Kluwer'],
  ['AAPL','Apple'], ['GOOGL','Google · Alphabet A'], ['GOOG','Google · Alphabet C'],
  ['MSFT','Microsoft'], ['NVDA','NVIDIA']
]
const activeUniverse=typeof module==='undefined'?Universe:require('./assets/universe')
const instruments=activeUniverse.stocks.map(({symbol,name})=>{
  const us=!symbol.includes('.')
  return {symbol,name,us,exchange:us?'Nasdaq':symbol==='WDP.BR'?'Brussel':'Amsterdam',currency:us?'USD':'EUR',
    zone:us?'America/New_York':'Europe/Amsterdam',open:us?'09:30':'09:00',
    late:us?'15:55':'17:25',close:us?'16:00':'17:30',intervals:us?78:102}
})

const stockData=Object.create(null)
function unpack(market,rows){
  const [h,m]=market.open.split(':').map(Number)
  const times=Array.from({length:market.intervals},(_,i)=>{
    const t=h*60+m+5*i
    return String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0')
  })
  return rows.map(([d,o,h,l,c,ny,prices])=>{
    const day={d,o,h,l,c}
    if(prices){
      day.ny=ny
      day.closeTime=market.close
      day.bars=prices.map((p,i)=>p?
        {time:times[i],o:p[0],h:p[1],l:p[2],c:p[3]}:{time:times[i],missing:true})
    }
    return day
  })
}
if(typeof module!=='undefined') module.exports={instruments,unpack}
