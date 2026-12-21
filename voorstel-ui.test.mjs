import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,mkdirSync} from 'node:fs'
import {createRequire} from 'node:module'
const require=createRequire(import.meta.url)
const {chromium,server}=require('./scripts/voorstellen.cjs')
const {raw,quote,now,symbol}=require('./scripts/proefdata.cjs')
const out=process.env.SCREENSHOTS
if(out)mkdirSync(out,{recursive:true})
const top=readFileSync(new URL('./data/top.js',import.meta.url),'utf8')
const fixture=top+'\nstockSelection.top=stockSelection.top.concat(stockSelection.below||[]).filter(s=>s.symbol==="INGA.AS");stockSelection.top[0].i.c=104;stockSelection.day="2026-12-18";'
const key='denkmachine.resultaat.v1.voorbeeld'

test('Voorstellen in Chrome',async t=>{
  const browser=await chromium.launch({channel:'chrome'})
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  const base='http://127.0.0.1:'+server.address().port
  t.after(async()=>{server.close();await browser.close()})
  for(const width of [1440,390])await t.test(width+' px · wachten, ja, nee, ongedaan maken en gedeelde resultaten',async t=>{
    const context=await browser.newContext({viewport:{width,height:width===1440?960:844},locale:'nl-NL',timezoneId:'Europe/Amsterdam'})
    const p=await context.newPage()
    t.after(()=>context.close())
    p.setDefaultTimeout(6000)
    const errors=[]
    p.on('pageerror',err=>{errors.push(err.message);console.error(err.message)})
    await p.clock.setFixedTime(new Date(now))
    const book=()=>p.evaluate(key=>JSON.parse(localStorage.getItem(key)),key)
    const snap=async label=>{
      await p.evaluate(()=>document.fonts.ready)
      assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width)
      if(out)await p.screenshot({path:out+'/'+label+'-'+width+'.png',fullPage:true})
    }
    for(const page of ['aandelen','turbos']){
      await p.goto(base+'/'+page+'/')
      await p.waitForSelector('.v-why')
      assert.equal(await p.locator('#aanpassen').evaluate(e=>e.open),false)
      await snap('na-'+page)
      await p.click('.v-why')
      assert.ok(await p.innerText('#reason'))
      if(page==='aandelen'){
        await p.click('#aanpassen>summary')
        await p.waitForSelector('#ladder tr.hot')
        await p.fill('#buy','817.10')
        const line=(await p.innerText('#ladder tr.hot')).replace(/\s/g,'')
        for(const amount of ['825,27','724,98','817,02'])assert.ok(line.includes(amount),line)
      }
    }
    // Alle testsignalen blijven in dit geïsoleerde profiel.
    await p.route('**/data/top.js',route=>route.fulfill({contentType:'text/javascript',body:fixture}))
    await p.route('**/prices/INGA.AS.js*',route=>route.fulfill({contentType:'text/javascript',body:'stockData["INGA.AS"]='+JSON.stringify(raw)}))
    await p.route('**/data/turbos-index.json',route=>route.fulfill({json:['turbos-test.json']}))
    await p.route('**/data/turbos-test.json',route=>route.fulfill({json:[quote]}))
    for(const [page,kind] of [['','stock'],['aandelen/','stock'],['turbos/','turbo']]){
      await p.goto(base+'/'+page)
      const group=p.locator('.v-buttons[data-kind="'+kind+'"]')
      const yes=group.locator('.v-yes')
      await yes.waitFor()
      if(page){
        assert.equal(await p.locator('#aanpassen').evaluate(e=>e.open),false)
        await p.waitForFunction(()=>document.querySelector('#stock').value==='INGA.AS'&&!document.querySelector('#app').hidden)
        assert.equal(await p.inputValue(kind==='stock'?'#buy':'#fn'),kind==='stock'?'104':'78')
      }
      assert.ok((await yes.boundingBox()).height>=48)
      await snap('testdata-'+(page.slice(0,-1)||'home'))
      await yes.click()
      await p.waitForSelector('#undoBtn')
      const record=(await book()).decisions[0]
      assert.ok(record.yes)
      assert.equal(record.q.kind,kind)
      assert.equal((await book()).history[0].input.accounts[kind==='stock'?0:1].cost,(await book()).input.accounts[kind==='stock'?0:1].cost)
      if(page){
        const home=await p.context().newPage()
        await home.goto(base)
        await home.waitForSelector('.summary .balance')
        assert.doesNotMatch(await home.innerText('.summary .balance'),/12\.840/)
        assert.equal(await home.innerText('.meter b'),'—')
        await home.close()
      }
      await p.click('#undoBtn')
      await yes.waitFor()
      assert.equal((await book()).decisions.length,0)
      await group.locator('.v-no').click()
      await p.waitForSelector('#undoBtn')
      assert.equal((await book()).decisions[0].reason,'overgeslagen')
      await p.click('#undoBtn')
      await yes.waitFor()
      assert.equal((await book()).decisions.length,0)
    }
    await p.goto(base+'/')
    await p.click('.machine.m0 .v-no')
    await p.goto(base+'/#historie')
    await p.waitForSelector('summary:has-text("Nee, overgeslagen")')
    assert.deepEqual(errors,[])
  })
})
