'use strict'
// Standalone controle, zonder afhankelijkheden voor de site. Gebruik een bestaande Playwright-installatie.
const {chromium}=require('playwright-core')
const http=require('node:http')
const fs=require('node:fs')
const path=require('node:path')
const assert=require('node:assert/strict')
const phase=process.argv[2]||'na'
const out=path.resolve(process.argv[3]||'controle')
const root=path.resolve(__dirname,'..')
fs.mkdirSync(out,{recursive:true})
const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json','.woff2':'font/woff2','.png':'image/png','.webp':'image/webp'}
const server=http.createServer((req,res)=>{
  let file=new URL(req.url,'http://localhost').pathname
  if(file.endsWith('/'))file+='index.html'
  const type=types[path.extname(file)]
  if(!type||!/^\/[A-Za-z0-9._/-]+$/.test(file)||file.includes('..')||!fs.existsSync(root+file)){
    res.writeHead(404);res.end();return
  }
  res.setHeader('content-type',type)
  fs.createReadStream(root+file).pipe(res)
})
async function run(){
  const browser=await chromium.launch({channel:'chrome',headless:true})
  const errors=[],pairs=new Map()
  try{
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
    const local='http://127.0.0.1:'+server.address().port
    const base=process.env.SITE_URL||local
    for(const width of (phase==='voor'?[1440,390]:[1440,390,360,768])){
      const p=await browser.newPage({viewport:{width,height:width>=1000?960:844},locale:'nl-NL',timezoneId:'Europe/Amsterdam'})
      p.setDefaultTimeout(7500)
      p.on('pageerror',err=>errors.push(err.message))
      p.on('response',resp=>{if(resp.status()>=400)errors.push(resp.url())})
      if(phase==='check'){
        await require('./check-overzicht.cjs')(p,local,width,out)
      }
      for(const turbo of [false,true]){
        const name=turbo?'turbos':'aandelen'
        await p.goto(base+(turbo?'/turbos/':'/aandelen/'))
        await p.waitForSelector('#voorstel-demo .v-intro')
        await p.click('#aanpassen>summary')
        if(!turbo)await p.click('#berekening>summary')
        await p.waitForSelector(turbo?'#watchLink':'#topFive')
        await p.waitForSelector('#ticket')
        await p.evaluate(()=>document.fonts.ready)
        const capture=async (state)=>{
          const label=[phase,name,width,state].filter(Boolean).join('-')
          if(phase!=='live'&&!state&&[1440,390].includes(width))await p.screenshot({path:path.join(out,label+'.png'),fullPage:true})
          console.log(label,await p.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.scrollHeight]))
          if(phase==='voor')return
          const audit=await p.evaluate(()=>{
            const results=[],issues=[]
            const nav=document.querySelector('header .bar nav').getBoundingClientRect()
            for(const item of document.querySelectorAll('header .brand,.market-tools')){
              const rect=item.getBoundingClientRect()
              if(nav.left<rect.right&&rect.left<nav.right&&nav.top<rect.bottom&&rect.top<nav.bottom)
                issues.push('Navigatie overlapt '+item.tagName)
            }
            for(const box of document.querySelectorAll('.scroll')){
              if(!box.clientWidth||box.scrollWidth<=box.clientWidth)continue
              const initial=box.scrollLeft
              box.scrollLeft=box.scrollWidth
              if(box.scrollLeft+box.clientWidth<box.scrollWidth-1)
                issues.push('Laatste kolom onbereikbaar '+box.id)
              box.scrollLeft=initial
            }
            const ctx=document.createElement('canvas').getContext('2d')
            for(const el of document.querySelectorAll('select')){
              if(!el.clientWidth||!el.selectedOptions.length)continue
              const st=getComputedStyle(el)
              ctx.font=st.fontWeight+' '+st.fontSize+' '+st.fontFamily
              const width=ctx.measureText(el.selectedOptions[0].textContent).width
              if(width>el.clientWidth-parseFloat(st.paddingLeft)-parseFloat(st.paddingRight)-18)
                issues.push('Te weinig ruimte voor keuze '+el.id+' '+width+' van '+el.clientWidth)
            }
            const rgb=s=>s.match(/[\d.]+/g)?.map(Number)
            const lum=arr=>arr.slice(0,3).reduce((n,c,i)=>{
              const v=c/255
              return n+[.2126,.7152,.0722][i]*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4)
            },0)
            function bg(el){
              for(let n=el;n;n=n.parentElement){
                const c=getComputedStyle(n).backgroundColor
                if(c!=='rgba(0, 0, 0, 0)')return c
              }
              return 'rgb(255, 255, 255)'
            }
            if(document.documentElement.scrollWidth>innerWidth)issues.push('Pagina te breed')
            for(const el of document.body.querySelectorAll('*')){
              const s=getComputedStyle(el)
              if(!el.getClientRects().length||s.visibility==='hidden'||el.matches('option,optgroup,script,style'))continue
              if(el.matches('article,header,section,.rankGrid,.grid,form,nav,.stats,.rankAnalysis,.line,.rankButton,button,summary,h1,h2')&&el.scrollWidth>el.clientWidth+2)
                issues.push([el.tagName,el.id,el.className,el.scrollWidth,el.clientWidth].join(' '))
              const own=[...el.childNodes].some(n=>n.nodeType===3&&n.textContent.trim())
              if(!own&&!el.matches('select,input:not([type=checkbox],[type=range])'))continue
              const foreground=el.matches('svg text')?s.fill:s.color
              const background=bg(el)
              const a=lum(rgb(foreground)),b=lum(rgb(background))
              const ratio=(Math.max(a,b)+.05)/(Math.min(a,b)+.05)
              const size=parseFloat(s.fontSize)
              const min=size>=24||size>=18.667&&Number(s.fontWeight)>=700?3:4.5
              results.push({foreground,background,ratio,min,example:el.localName+' '+(el.id||el.className||el.textContent.slice(0,28))})
            }
            return {results,issues}
          })
          for(const issue of audit.issues)errors.push(label+' '+issue)
          for(const entry of audit.results){
            if(!Number.isFinite(entry.ratio)||entry.ratio<entry.min)errors.push(label+' '+JSON.stringify(entry))
            pairs.set([entry.foreground,entry.background,entry.min].join('|'),entry)
          }
        }
        await capture()
        if(phase==='voor')continue
        await p.evaluate(()=>Promise.all([400,500,600].map(w=>document.fonts.load(w+' 16px "IBM Plex Sans"')).concat(document.fonts.load('500 14px "IBM Plex Mono"'))))
        assert.ok(await p.evaluate(()=>document.fonts.size>=4&&[...document.fonts].every(font=>font.status==='loaded')))
        if(width===1440){
          for(const selector of ['header .bar nav a:not([aria-current])',turbo?'.testLink':'.rankButton','#inputs summary']){
            await p.hover(selector)
            await capture('hover '+selector)
          }
        }
        if(turbo){
          await p.click('#inputs summary')
          await p.click('#tab-day')
          await p.waitForSelector('#daily table')
          await capture('dag')
          await p.click('#tab-compare')
          await p.waitForSelector('#comparison table')
          await capture('vergelijk')
          await p.click('#tab-example')
          await p.selectOption('#side','short')
          for(const [id,value] of Object.entries({isin:'DE0000000000',underlying:'817.1',observed:'00:00',bid:'12.24',ask:'12.26'}))await p.fill('#'+id,value)
          await p.click('#manual button')
          await p.click('#items summary')
          await capture('toets')
        }else{
          const other=await p.locator('.rankPick').evaluateAll(rows=>rows.findIndex(row=>!row.innerText.includes('ADYEN.AS')))
          assert.ok(other>=0)
          await p.locator('.rankButton').nth(other).click()
          await p.click('#selectionNotes summary')
          await p.click('#inputs summary')
          await p.click('#loglabel')
          await p.click('#study summary')
          await p.click('#proef summary')
          await capture('open')
          await p.click('.rankAnalysis:not([hidden]) .simulate')
          await p.waitForFunction(()=>document.querySelector('#title').textContent!=='Adyen')
          await capture('ander-fonds')
        }
      }
      await p.close()
    }
    if(phase!=='voor'){
      const sorted=[...pairs.values()].sort((a,b)=>a.ratio-b.ratio)
      fs.writeFileSync(path.join(out,phase==='live'?'live-contrast.json':'contrast.json'),JSON.stringify({pairs:sorted,errors},null,2))
      console.log('Combinaties',sorted.length,'laagste',sorted[0],'problemen',errors.length,errors.slice(0,8))
    }
    if(errors.length)process.exitCode=1
  }finally{await browser.close();server.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
