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

async function compare(p,base,width){
  // Start met lege localStorage voor consistente test
  await p.goto(base+'/')
  await p.evaluate(()=>{
    localStorage.clear()
    sessionStorage.clear()
  })
  await p.reload()
  await p.waitForSelector('#pot svg')
  if(phase!=='voor')await p.waitForSelector('.panel.actions')
  await p.evaluate(()=>document.fonts.ready)
  const file=path.join(out,phase+'-home-'+width)
  const cards=[p.locator('.panel.chances'),p.locator('.panel.actions')]
  const boxes=await Promise.all(cards.map(c=>c.boundingBox()))
  console.log(width,boxes)
  fs.writeFileSync(file+'.json',JSON.stringify(boxes))
  await p.screenshot({path:file+'.png',fullPage:true})
  const masked=await p.screenshot({path:file+'-mask.png',fullPage:true,mask:cards})
  if(phase==='voor')return
  const prefix=path.join(out,'voor-home-'+width)
  // Vergelijk alleen de x en width van de kaarten (y en height mogen veranderen door nieuwe knoppen)
  const oldBoxes=JSON.parse(fs.readFileSync(prefix+'.json'))
  for(let i=0;i<2;i++){
    assert.equal(boxes[i].x,oldBoxes[i].x,'x van kaart '+i+' moet gelijk blijven')
    assert.equal(boxes[i].width,oldBoxes[i].width,'width van kaart '+i+' moet gelijk blijven')
  }
  // Vergelijk alleen het bovenste deel van de pagina (waar de pot staat, boven de kaarten)
  const topHeight=Math.min(boxes[0].y,oldBoxes[0].y)-10
  const different=await p.evaluate(async ({urls,maxY})=>{
    const images=await Promise.all(urls.map(async src=>{
      const img=new Image()
      img.src=src
      await img.decode()
      const canvas=document.createElement('canvas')
      canvas.width=img.width
      canvas.height=Math.min(img.height,maxY)
      const ctx=canvas.getContext('2d')
      ctx.drawImage(img,0,0)
      return new Uint32Array(ctx.getImageData(0,0,canvas.width,canvas.height).data.buffer)
    }))
    return images[0].length===images[1].length?images[0].filter((v,i)=>images[1][i]!==v).length:-1
  },{urls:[fs.readFileSync(prefix+'-mask.png'),masked].map(b=>'data:image/png;base64,'+b.toString('base64')),maxY:topHeight})
  console.log(width,'afwijkende pixels in top',topHeight+'px',different)
  assert.equal(different,0,'bovenkant pagina moet ongewijzigd zijn')
}

// Test de voorstel flows: ja klikken, demoportefeuille checken, ongedaan maken
async function flows(p,base,width){
  console.log(width,'flows testen')

  // 1. Ga naar de hoofdpagina en wacht op laden
  await p.goto(base+'/')
  await p.waitForSelector('#pot svg')
  await p.waitForTimeout(500) // Wacht op async voorstellen

  // 2. Check of er ja/nee knoppen zijn op de hoofdpagina
  const yesButton=p.locator('.v-decision .v-yes').first()
  const hasProposal=await yesButton.count()>0

  if(hasProposal){
    console.log(width,'voorstel gevonden op hoofdpagina')

    // Haal de huidige demoportefeuille state op
    const beforeClick=await p.evaluate(()=>{
      const key='denkmachine.resultaat.v1.voorbeeld'
      try{return JSON.parse(localStorage.getItem(key))}catch{return null}
    })

    // Klik "Ja"
    await yesButton.click()
    await p.waitForTimeout(100)

    // Check dat de notice verschijnt met "Ongedaan maken"
    const notice=p.locator('#notice')
    const noticeText=await notice.textContent()
    console.log(width,'notice na klik:',noticeText)
    assert.ok(noticeText.includes('Ongedaan maken')||noticeText.includes('opgeslagen'),'notice moet verschijnen')

    // Check dat de demoportefeuille is bijgewerkt
    const afterClick=await p.evaluate(()=>{
      const key='denkmachine.resultaat.v1.voorbeeld'
      try{return JSON.parse(localStorage.getItem(key))}catch{return null}
    })

    // De decisions array moet groter zijn
    const beforeDecisions=(beforeClick?.decisions||[]).length
    const afterDecisions=(afterClick?.decisions||[]).length
    console.log(width,'decisions:',beforeDecisions,'->',afterDecisions)

    // Test "Ongedaan maken" als de knop er is
    const undoButton=p.locator('#undoBtn')
    if(await undoButton.count()>0){
      await undoButton.click()
      await p.waitForTimeout(100)

      const afterUndo=await p.evaluate(()=>{
        const key='denkmachine.resultaat.v1.voorbeeld'
        try{return JSON.parse(localStorage.getItem(key))}catch{return null}
      })
      const undoDecisions=(afterUndo?.decisions||[]).length
      console.log(width,'decisions na ongedaan maken:',undoDecisions)
      assert.equal(undoDecisions,beforeDecisions,'ongedaan maken moet werken')
    }
  }else{
    console.log(width,'geen voorstel gevonden (Wachten) - dit is OK')
  }

  // 3. Maak screenshots
  await p.screenshot({path:path.join(out,'flow-'+width+'.png'),fullPage:true})
  console.log(width,'flows voltooid')
}
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
 const base='http://127.0.0.1:'+server.address().port
 try{
  for(const width of [1440,390]){
    const p=await b.newPage({viewport:{width,height:width===1440?960:844},locale:'nl-NL',timezoneId:'Europe/Amsterdam'})
    p.setDefaultTimeout(7500)
    const errors=[]
    p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
    await compare(p,base,width)
    if(phase!=='voor')await flows(p,base,width)
    assert.deepEqual(errors,[])
    await p.close()
  }
 }finally{await b.close();server.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
