'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {server,chromium}=require('./scripts/voorstellen.cjs')
const U=require('./assets/universe')
const symbols=U.stocks.map(x=>x.symbol)
const out=process.env.SCREENSHOTS
const disallowed=fs.readdirSync('prices').filter(f=>f.endsWith('.js')).map(f=>f.slice(0,-3)).filter(s=>!U.all.some(m=>m.symbol===s))

test('De vijf gekozen beleggingen op alle pagina’s',async t=>{
  const b=await chromium.launch({channel:'chrome',args:['--disable-gpu','--force-color-profile=srgb']})
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  const base='http://127.0.0.1:'+server.address().port
  t.after(async()=>{server.close();await b.close()})
  for(const width of [1440,390])await t.test(width+'px',async t=>{
    const p=await b.newPage({viewport:{width,height:width===1440?960:844},locale:'nl-NL',timezoneId:'Europe/Amsterdam'})
    t.after(()=>p.close())
    p.setDefaultTimeout(7500)
    const errors=[]
    p.on('pageerror',e=>errors.push(e.message))
    p.on('request',req=>{
      const match=new URL(req.url()).pathname.match(/\/prices\/(.+)\.js$/)
      if(match&&!U.all.some(m=>m.symbol===match[1]))errors.push(req.url())
    })
    async function check(){
      const text=await p.innerText('body')
      for(const symbol of disallowed)assert.ok(!text.includes(symbol+' ·'),symbol+' staat op '+p.url())
      assert.doesNotMatch(text,/Bitcoin|\bBTC\b|NVIDIA|Alphabet|Apple|Microsoft|SBM Offshore|ASML|Randstad/i)
      assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width,p.url())
      assert.deepEqual(errors,[])
    }
    await p.goto(base+'/')
    await p.waitForSelector('#pot svg')
    await check()
    for(const hash of ['aandelen','turbos','analyse','historie','prestaties','techniek','fundament','cycli','resultaat','handel','crypto']){
      await p.evaluate(hash=>new Promise(resolve=>{
        const watch=new MutationObserver(()=>{watch.disconnect();resolve()})
        watch.observe(document.querySelector('#screen'),{childList:true})
        location.hash=hash
      }),hash)
      await check()
    }
    await p.waitForSelector('#solana-chart .lt-c')
    assert.match(await p.innerText('#solana-chart'),/VanEck Solana ETN/)
    const price=await p.innerText('.lt-quote strong')
    assert.match(price,/€ \d+,\d+/)
    assert.equal(await p.isVisible('.lt-legend [name=log]'),false)
    if(out)await p.screenshot({path:out+'/na-crypto-'+width+'.png',fullPage:true})
    await p.click('.lt-periods [value="12m"]')
    await p.waitForSelector('.lt-c')
    await check()
    for(const slug of ['aandelen','turbos']){
      await p.goto(base+'/'+slug+'/?aandeel=NVDA')
      await p.waitForSelector('#ticket')
      const options=await p.locator('#stock option').evaluateAll(nodes=>nodes.map(n=>n.value))
      assert.deepEqual(options,symbols)
      assert.equal(await p.inputValue('#stock'),'ADYEN.AS')
      for(const {symbol,name} of U.stocks){
        await p.selectOption('#stock',symbol)
        await p.waitForFunction(name=>document.getElementById('title').textContent===name&&!document.getElementById('app').hidden,name)
        if(slug==='turbos'){
          assert.ok(await p.isVisible('#watch'))
          assert.ok(await p.isVisible('#watchLink'))
          assert.ok((await p.innerText('#watch')).includes(name))
        }
        await check()
      }
      if(slug==='aandelen'){
        await p.click('#berekening>summary')
        assert.equal(await p.innerText('#topTitle'),'Selectie')
        assert.deepEqual((await p.locator('.rankPick strong').allTextContents()).sort(),U.stocks.map(x=>x.name).sort())
        const scores=(await p.locator('.rankTotal b').allTextContents()).map(s=>Number(s.replace(',','.')))
        assert.deepEqual(scores,[...scores].sort((a,b)=>b-a))
        const cards=p.locator('#lange-termijn .lt-card')
        assert.deepEqual(await cards.evaluateAll(nodes=>nodes.map(n=>n.dataset.symbol)),U.all.map(m=>m.symbol))
        for(const card of await cards.all()){
          await card.scrollIntoViewIfNeeded()
          await card.locator('.lt-c').waitFor()
        }
        assert.equal(await cards.last().locator('.lt-quote strong').innerText(),price)
        await check()
      }
    }
  })
})
