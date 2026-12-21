import Universe from './assets/universe.js'
import {readFileSync,writeFileSync,renameSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {setTimeout as wait} from 'node:timers/promises'

// In miljoenen euro, zoals gerapporteerd door de onderneming (WKL aangepast).
const supplements2025={
  // HAL 2025, p. 98. Operationele kasstroom min materiële en immateriële investeringen.
  // 2683 - 1155,9 - 35,8 en 2623,9 - 1320,4 - 80,5.
  HAL:{fcf:[1491.3,1223],url:'https://www.halholding.com/xmlpages/tan/files?p_file_id=897#page=98'},
  "WKL": {
    "fcf": [
      1348,
      1276
    ],
    "url": "https://assets.contenthub.wolterskluwer.com/api/public/content/3210406-wolters-kluwer-2025-annual-report-pdf-8bb01b4e47?v=ddef685b"
  },
  "AKZA": {
    "fcf": [
      606,
      367
    ],
    "url": "https://www.akzonobel.com/content/dam/akzonobel-corporate/global/en/investor-relations-images/result-center/archive-annual-reports/2029-2020/akzonobel-annual-report-2025.pdf#page=193"
  },
  "KPN": {
    "fcf": [
      952,
      900
    ],
    "url": "https://ir.kpn.com/static-files/0ddf1edf-9cc7-429a-afda-339ef9681049#page=16"
  },
  "PHIA": {
    "fcf": [
      512,
      906
    ],
    "url": "https://www.results.philips.com/app/uploads/2026/04/Philips20F-2025.pdf#page=184"
  },
  "RAND": {
    "fcf": [
      598,
      337
    ],
    "url": "https://www.randstad.com/s3fs-media/rscom/public/2026-02/Randstad_Annual_Report_2025_F.pdf?VersionId=oWhcOhRfI3tRFxNNaGUMvL7cHYdvo0Th#page=11"
  }
}
const universe=JSON.parse(readFileSync('data/universe.json','utf8'))
const reports=JSON.parse(readFileSync('data/financials.json','utf8'))
const requested=process.argv.slice(2)
if(requested.some(s=>!Universe.isStock(s)))throw Error('Onbekend aandeel')
const asNumber=v=>v==null||v===''||!Number.isFinite(+v)?null:+v
for(const {symbol,currency} of Universe.stocks){
  if(requested.length&&!requested.includes(symbol))continue
  const [key]=universe[symbol]
  const s=symbol.split('.')[0]
  const url='https://api.aandelenpagina.nl/api/v1/instruments/'+key+'/financials?limit=4&currency='+currency
  const path=process.env.REPORTS_DIR
  if(!path)await wait(2200)
  const raw=path?readFileSync(path+'/'+s+'.json','utf8'):
    execFileSync('curl',['-fsSL','--max-time','35',url],{encoding:'utf8'})
  const filing=JSON.parse(raw)
  if(!Array.isArray(filing.data)||filing.data.length<2)throw Error('Geen jaarverslag '+symbol)
  const years=filing.data.slice(0,2)
  if(years.some(x=>x.currency!==currency||x.report_type!=='annual'||filing.key!==key))throw Error('Controleer valuta en sleutel '+symbol)
  const [a,b]=years
  const extra=a.fiscal_year===2025&&b.fiscal_year===2024?supplements2025[s]:null
  const diluted=years.every(x=>x.diluted_eps!=null)||!!(extra&&s==='WKL')
  const pair=(field,scale=1)=>years.map(x=>{
    const value=asNumber(x[field])
    return value==null?null:Number((value/scale).toFixed(6))
  })
  reports[symbol]={
    end:a.period_end,prior:b.period_end,currency,type:a.template,
    revenue:pair('revenue',1e6),profit:pair('net_income_attributable',1e6),
    operating:pair('operating_profit',1e6),equity:pair('total_equity',1e6),
    assets:pair('total_assets',1e6),fcf:extra?.fcf||pair('free_cash_flow',1e6),
    eps:extra&&s==='WKL'?[5.64,4.52]:pair(diluted?'diluted_eps':'basic_eps'),diluted,
    link:a.filing_url,extra:extra?.url
  }
}
const path='data/financials.json'
writeFileSync(path+'.new',JSON.stringify(reports,null,2)+'\n')
renameSync(path+'.new',path)
