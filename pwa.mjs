const button=document.querySelector('#install-app'),help=document.querySelector('#install-help')
const standalone=matchMedia('(display-mode: standalone)')
let deferred=null,installed=false
function update(){
 installed=standalone.matches||navigator.standalone===true||installed
 button.hidden=installed
 if(installed)help.textContent='Doodle Alive is installed.'
}
window.addEventListener('beforeinstallprompt',event=>{
 if(typeof event.prompt!=='function'||!event.userChoice)return
 event.preventDefault();deferred=event
})
window.addEventListener('appinstalled',()=>{installed=true;deferred=null;update()})
standalone.addEventListener('change',update)
update()
button.addEventListener('click',async()=>{
 if(!deferred){
  const ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
  help.textContent=ios?'In Safari, tap Share, then Add to Home Screen.':'Open your browser menu and choose Install app, Add to home screen, or Create shortcut if offered.'
  return
 }
 const offer=deferred;deferred=null;button.disabled=true
 try{
  await offer.prompt()
  const choice=await offer.userChoice
  help.textContent=choice.outcome==='accepted'?'Install request accepted.':'You can install whenever you are ready.'
 }catch{help.textContent='Try Install app or Add to home screen in your browser menu.'}
 finally{button.disabled=false;update()}
})
if(window.isSecureContext&&'serviceWorker' in navigator){
 navigator.serviceWorker.register(new URL('./sw.js',document.baseURI),{scope:'./',updateViaCache:'none'})
 .then(registration=>{
  const state=document.querySelector('#offline-state')
  function refresh(){
   if(registration.active?.state==='activated'){
    state.textContent='Ready to play offline.'
   }
  }
  function watch(){
   registration.installing?.addEventListener('statechange',refresh)
   refresh()
  }
  registration.addEventListener('updatefound',watch);watch()
 }).catch(()=>{document.querySelector('#offline-state').textContent='Offline setup unavailable. Reopen online to retry.'})
}
