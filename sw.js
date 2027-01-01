// Scope and cache names are isolated from all other GitHub Pages games.
const ROOT=self.registration.scope
const PREFIX='doodle-alive:'+new URL(ROOT).pathname+':'
const CACHE=PREFIX+'3'
const assets=['index.html','styles.css','app.mjs','sample.mjs','species.mjs','motion.mjs','shoal.mjs','encounters.mjs','effects.mjs','tank.mjs','cutout.mjs','collection.mjs','pwa.mjs','manifest.webmanifest','icon.svg','icon-192.png','icon-512.png']
const urls=new Set(assets.map(file=>new URL(file,ROOT).href))
self.addEventListener('install',event=>{
 event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll([...urls].map(url=>new Request(url,{cache:'reload'})))))
})
self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{
  await Promise.all((await caches.keys()).filter(key=>key.startsWith(PREFIX)&&key!==CACHE).map(key=>caches.delete(key)))
  await self.clients.claim()
 })())
})
self.addEventListener('fetch',event=>{
 const request=event.request,url=new URL(request.url)
 if(request.method!=='GET'||url.origin!==new URL(ROOT).origin||!url.href.startsWith(ROOT))return
 const shell=request.mode==='navigate'&&(url.pathname===new URL(ROOT).pathname||url.pathname===new URL('index.html',ROOT).pathname)
 const key=shell?new URL('index.html',ROOT).href:url.origin+url.pathname
 if(!urls.has(key))return
 // Online visits check the current deployment, even if only the app code changed.
 // Fall back to the complete precached shell if offline; never cache photos or other URLs.
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE)
  try{
   const response=await fetch(request,{cache:'no-cache'})
   if(response.ok&&!response.redirected&&response.type==='basic'){
    await cache.put(key,response.clone());return response
   }
   const cached=await cache.match(key);return cached||response
  }catch{
   return await cache.match(key)||new Response('Doodle Alive needs an online visit to prepare offline play.',{status:503,headers:{'Content-Type':'text/plain'}})
  }
 })())
})
