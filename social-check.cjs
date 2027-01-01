const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const dir='test-results/social'
fs.mkdirSync(dir,{recursive:true})
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--disable-background-networking','--disable-sync']})
 try{
  const page=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,serviceWorkers:'block'})
  const errors=[],root='http://localhost:5178/'
  page.on('pageerror',e=>errors.push(e))
  await page.route('**/*',route=>route.request().url().startsWith(root)?route.continue():route.abort())
  // Test-only access for initial placement. Run the real frame loop on a manual clock.
  await page.route(root+'tank.mjs',async route=>{
   const response=await route.fetch()
   const body=(await response.text()).replace('swimmers.push(f)','window.group=swimmers;swimmers.push(f)')
   await route.fulfill({response,body})
  })
  await page.addInitScript(()=>{
   const raf=requestAnimationFrame
   window.requestAnimationFrame=fn=>fn.name==='frame'?(window.frameStep=fn,123456):raf(fn)
   let now=100
   window.advanceFrames=n=>{while(n--)window.frameStep(now+=40)}
  })
  async function scene(name,rows,kinds,effect){
   await page.goto(root)
   for(const [s] of rows){
    await page.click('#sample')
    if(s!=='fish')await page.click('#pick-'+s)
    await page.click('#release')
   }
   await page.evaluate(rows=>{
    group.forEach((f,i)=>{
     const [,x,y,d=1]=rows[i]
     Object.assign(f,{x,y,d,time:.7+i*.8,speed:.09})
    })
    advanceFrames(1)
    advanceFrames(23)
   },rows)
   const seen=await page.locator('.fish').evaluateAll(els=>els.map(e=>e.dataset.encounter))
   console.log(name,seen)
   for(const kind of kinds)assert(seen.includes(kind),kind)
   if(effect)assert(await page.locator('.'+effect).count())
   const shot=label=>page.locator('#tank').screenshot({path:dir+'/'+label+'.png'})
   await shot(name)
   const state=()=>page.locator('.fish').evaluateAll(els=>els.map(e=>[e.style.cssText,e.firstChild.style.cssText,e.firstChild.toDataURL()]))
   const before=await state()
   await page.evaluate(()=>advanceFrames(8))
   const after=await state()
   for(let i=0;i<seen.length;i++)if(seen[i]){
    assert.notDeepEqual(before[i],after[i])
    if(['wave','duet','paddle'].includes(seen[i]))assert.notEqual(before[i][2],after[i][2])
    if(rows[i][0]==='starfish'){
     assert.equal(before[i][2],after[i][2])
     assert.notEqual(before[i][1],after[i][1])
    }
   }
   if(rows.length===8){
    await page.setViewportSize({width:390,height:844})
    await page.waitForTimeout(150)
    await page.evaluate(()=>advanceFrames(10))
    await shot('portrait')
   }
   await page.click('#pause')
   const frozen=await state()
   await page.locator('.fish').first().evaluate(e=>e.click())
   await page.waitForTimeout(100)
   assert.deepEqual(await state(),frozen)
   await page.emulateMedia({reducedMotion:'reduce'})
   await page.waitForTimeout(120)
   assert.equal(await page.locator('#fish-layer span,.fish:not([data-encounter=""])').count(),0)
   await page.emulateMedia({reducedMotion:'no-preference'})
  }
  await scene('wave',[['fish',.21,.47],['octopus',.51,.42]],['peek','wave'],'ink')
  await scene('floor',[['starfish',.38],['starfish',.56]],['rock'],'glint')
  await scene('bells',[['jellyfish',.34,.4],['jellyfish',.52,.43]],['duet'],'glint')
  await scene('paddles',[['turtle',.31,.36],['turtle',.5,.53]],['paddle'])
  await scene('sharks',[['shark',.33,.44],['shark',.55,.51,-1]],['bank'],'wake')
  await scene('bow',[['octopus',.36,.69],['starfish',.58,.6]],['bow','salute'],'ink')
  await scene('race',[['shark',.25,.45],['fish',.39,.48]],['race'],'wake')
  await scene('landscape',[['fish',.14,.49],['turtle',.36,.25],['jellyfish',.64,.27],['shark',.85,.46,-1],
   ['octopus',.13,.72],['starfish',.31,.6],['starfish',.57,.6],['turtle',.72,.72,-1]],['tag','escort','salute'])
  assert.deepEqual(errors,[])
  console.log('PASS eight synthetic scenes, motion, freeze and reduced motion')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
