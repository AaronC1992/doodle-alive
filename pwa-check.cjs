const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const http=require('node:http'),fs=require('node:fs'),path=require('node:path')
const base='/doodle-alive/'
const types={'.html':'text/html; charset=utf-8','.css':'text/css','.mjs':'text/javascript','.js':'text/javascript','.png':'image/png','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'}
const server=http.createServer((req,res)=>{
 const pathname=new URL(req.url,'http://localhost').pathname
 if(pathname==='/other-game/test.js'){res.writeHead(200,{'Content-Type':'text/javascript'});return res.end('void 0')}
 if(!pathname.startsWith(base)){res.writeHead(404);return res.end('missing')}
 const name=pathname.slice(base.length)||'index.html',file=path.resolve(__dirname,name)
 if(!file.startsWith(__dirname+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end('missing')}
 res.writeHead(200,{'Content-Type':types[path.extname(file)]||'text/plain','Cache-Control':'no-store'})
 res.end(fs.readFileSync(file))
})
;(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
 const root='http://127.0.0.1:'+server.address().port+base
 const profile=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'doodle-pwa-test-'))
 const context=await chromium.launchPersistentContext(profile,{channel:'chrome',headless:true,args:['--disable-background-networking','--disable-sync'],viewport:{width:390,height:844},hasTouch:true,isMobile:true})
 try{
  const page=context.pages()[0]||await context.newPage()
  const errors=[];page.on('pageerror',e=>errors.push(e.message))
  await page.goto(root)
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller)
  await page.waitForFunction(()=>document.querySelector('#offline-state').textContent.includes('Ready'))
  const info=await page.evaluate(async()=>{
   const manifest=await (await fetch('./manifest.webmanifest')).json()
   const registration=await navigator.serviceWorker.ready
   const cacheName=(await caches.keys()).find(k=>k.startsWith('doodle-alive:'))
   const entries=(await (await caches.open(cacheName)).keys()).map(r=>new URL(r.url).pathname)
   await caches.open('other-game-cache')
   await fetch('/other-game/test.js')
   return {manifest,scope:registration.scope,entries,after:await caches.keys()}
  })
  assert.equal(info.scope,root);assert.equal(info.manifest.start_url,'./');assert.equal(info.manifest.scope,'./');assert.equal(info.manifest.display,'standalone')
  assert(info.entries.includes(base+'app.mjs')&&['species.mjs','shoal.mjs','encounters.mjs','effects.mjs'].every(file=>info.entries.includes(base+file))&&info.entries.every(p=>p.startsWith(base)))
  for(const n of [192,512]){
   assert(info.manifest.icons.some(i=>i.sizes===n+'x'+n))
   const dims=await page.evaluate(async n=>{const image=new Image();image.src='./icon-'+n+'.png';await image.decode();return [image.naturalWidth,image.naturalHeight]},n)
   assert.deepEqual(dims,[n,n])
  }
  assert(info.after.includes('other-game-cache'))
  const cdp=await context.newCDPSession(page)
  const manifestData=await cdp.send('Page.getAppManifest')
  assert(manifestData.url.endsWith('/doodle-alive/manifest.webmanifest'))
  const installability=await cdp.send('Page.getInstallabilityErrors')
  console.log('Chromium installability:',installability.installabilityErrors)
  assert.equal(installability.installabilityErrors.length,0,'Chromium reports installable')
  await page.evaluate(()=>{
   const event=new Event('beforeinstallprompt',{cancelable:true})
   event.prompt=async()=>{window.didPrompt=true}
   event.userChoice=Promise.resolve({outcome:'dismissed'})
   window.dispatchEvent(event)
  })
  await page.locator('#install-app').click()
  assert(await page.evaluate(()=>window.didPrompt))
  await page.waitForFunction(()=>document.querySelector('#install-help').textContent.includes('whenever'))
  await page.locator('#install-app').click()
  assert.match(await page.locator('#install-help').textContent(),/browser menu|Home Screen/)
  await page.locator('#sample').click();await page.locator('#pick-jellyfish').click();await page.locator('#save').click()
  await page.waitForFunction(()=>document.querySelector('#save span').textContent.includes('Saved'))
  await page.locator('#release').click()
  assert.equal(await page.locator('.fish[data-species=jellyfish]').count(),1)
  await context.setOffline(true)
  await page.reload()
  await page.locator('#sample').click();await page.locator('#pick-turtle').click();await page.locator('#release').click()
  assert.equal(await page.locator('.fish[data-species=turtle]').count(),1)
  await page.locator('#collection').click();await page.waitForSelector('.saved .again');await page.locator('.saved .again').click()
  assert.equal(await page.locator('.fish[data-species=jellyfish]').count(),1)
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
  await page.evaluate(()=>dispatchEvent(new Event('appinstalled')))
  assert(await page.locator('#install-app').isHidden())
  assert.deepEqual(errors,[])
  console.log('PASS subdirectory installability, icons, native prompt handling, fallback, isolated cache, offline reload, sample release, saved drawing, and installed state')
 }finally{await context.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close())
