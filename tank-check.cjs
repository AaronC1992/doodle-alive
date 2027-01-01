const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
const dir=require('node:fs').mkdtempSync(path.join(require('node:os').tmpdir(),'doodle-tank-'))
console.log(dir)
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--disable-background-networking','--disable-sync']})
 try{
  const page=await browser.newPage({hasTouch:true,isMobile:true,viewport:{width:844,height:390}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e))
  page.setDefaultTimeout(5000)
  const url='http://localhost:5178/'
  await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
  await page.goto(url)
  const tap=s=>page.tap(s)
  const shot=name=>page.locator('#tank').screenshot({path:path.join(dir,name+'.png')})
  async function add(kind,x,d=.8){
   await tap('#sample')
   if(kind!=='fish')await tap('#pick-'+kind)
   await page.evaluate(([x,d])=>{
    const values=[.11,x,d,.45]
    window.random=Math.random
    Math.random=()=>values.shift()??.5
   },[x,d])
   await tap('#release')
   await page.evaluate(()=>Math.random=window.random)
  }
  const bounds=()=>page.evaluate(()=>{
   const box=document.querySelector('#fish-layer').getBoundingClientRect()
   return [...document.querySelectorAll('.fish')].every(e=>{
    const b=e.getBoundingClientRect()
    return b.width>=47&&b.height>=47&&b.left>=box.left-1&&b.right<=box.right+1&&b.top>=box.top-1&&b.bottom<=box.bottom+1
   })
  })
  await add('fish',.12)
  await add('fish',.48)
  await page.waitForTimeout(900)
  await shot('school')
  await add('shark',.84,.1)
  await page.waitForSelector('.wake')
  await page.waitForTimeout(270)
  await shot('escape')
  await tap('#pause')
  const state=()=>page.locator('#fish-layer').innerHTML()
  const frozen=await state()
  await page.locator('.fish').first().evaluate(e=>e.click())
  await page.waitForTimeout(180)
  assert.equal(await state(),frozen)
  await page.setViewportSize({width:390,height:844})
  await page.waitForTimeout(200)
  assert(await bounds())
  await tap('#pause')
  for(const [i,s] of ['octopus','jellyfish','starfish','turtle','fish'].entries())await add(s,[.08,.91,.57,.24,.63][i])
  assert.equal(await page.locator('.fish').count(),8)
  await page.waitForTimeout(800)
  await shot('portrait')
  for(const [width,height] of [[320,660],[844,390]]){
   await page.setViewportSize({width,height})
   for(let i=0;i<10;i++){
    await page.waitForTimeout(120)
    assert(await bounds())
    assert(await page.locator('#fish-layer>span').count()<=26)
   }
  }
  await shot('landscape')
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.waitForTimeout(150)
  await tap('.fish')
  assert.equal(await page.locator('#fish-layer>span').count(),0)
  await tap('#manage')
  page.once('dialog',d=>d.accept())
  await tap('#clear')
  assert.equal(await page.locator('.fish').count(),0)
  await page.reload()
  assert.equal(await page.locator('.fish').count(),0)
  assert.deepEqual(errors,[])
  console.log('PASS schooling setup, escape wake, freeze, mixed resize, reduced motion, clear and reload')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
