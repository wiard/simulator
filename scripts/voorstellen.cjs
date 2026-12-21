'use strict'
// Standalone controle, zonder afhankelijkheden voor de site. Gebruik een bestaande Playwright-installatie.
const {chromium}=require('playwright-core')
const http=require('node:http')
const fs=require('node:fs')
const path=require('node:path')
const assert=require('node:assert/strict')
const phase=process.argv[2]||'na'
const out=path.resolve(process.argv[3]||'controle')
const root=path.resolve(process.argv[4]||path.resolve(__dirname,'..'))
if(require.main===module)fs.mkdirSync(out,{recursive:true})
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
  await p.waitForLoadState('networkidle')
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
  assert.deepEqual(boxes,JSON.parse(fs.readFileSync(prefix+'.json')))
  const different=await p.evaluate(async ({urls})=>{
    const images=await Promise.all(urls.map(async src=>{
      const img=new Image()
      img.src=src
      await img.decode()
      const canvas=document.createElement('canvas')
      canvas.width=img.width
      canvas.height=img.height
      const ctx=canvas.getContext('2d')
      ctx.drawImage(img,0,0)
      return new Uint32Array(ctx.getImageData(0,0,canvas.width,canvas.height).data.buffer)
    }))
    if(images[0].length!==images[1].length)return -1
    return images[0].filter((v,i)=>images[1][i]!==v).length
  },{urls:[fs.readFileSync(prefix+'-mask.png'),masked].map(b=>'data:image/png;base64,'+b.toString('base64'))})
  console.log(width,'afwijkende pixels buiten de twee kaarten',different)
  assert.equal(different,0,'de volledige pagina buiten de twee kaarten moet gelijk blijven')
}

module.exports={server,chromium}
if(require.main===module)(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--disable-gpu','--force-color-profile=srgb']})
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
 const base='http://127.0.0.1:'+server.address().port
 try{
  for(const width of [1440,390]){
    const p=await b.newPage({viewport:{width,height:width===1440?960:844},locale:'nl-NL',timezoneId:'Europe/Amsterdam'})
    p.setDefaultTimeout(7500)
    const errors=[]
    p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
    await compare(p,base,width)

    assert.deepEqual(errors,[])
    await p.close()
  }
 }finally{await b.close();server.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
