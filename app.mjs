import {paperMask,hasAlpha,trim,brush,tinyFlecks} from './cutout.mjs'
import {sample} from './sample.mjs'
import {aquarium} from './tank.mjs'
import {collection} from './collection.mjs'
import {names,directional,recognize} from './species.mjs'

const $=id=>document.getElementById(id)
const original=$('original'),cutout=$('cutout'),threshold=$('threshold'),angle=$('angle')
const studio=$('studio')
const status=message=>$(studio.open?'status':'notice').textContent=message
function closeFraming(){
 $('rotate-options').hidden=true
 $('rotate-toggle').setAttribute('aria-expanded','false')
}
$('rotate-toggle').onclick=()=>{
 const open=$('rotate-options').hidden
 $('rotate-options').hidden=!open
 $('rotate-toggle').setAttribute('aria-expanded',String(open))
 controls()
}
function edit(active){
 closeFraming()
 studio.classList.toggle('editing',active)
 $('framing').hidden=$('adjust').hidden=$('done').hidden=!active
 $('title').textContent=active?'Fix picture':'Ready to swim?'
 studio.scrollTop=0
}
for(const button of document.querySelectorAll('.back'))button.onclick=()=>{
 const dialog=button.closest('dialog')
 if(dialog===studio&&studio.classList.contains('editing')){
  if(gesture)endGesture(false)
  else if(tracing())$('cancel').click()
  else $('done').click()
 }
 else dialog.close()
}
$('fix').onclick=()=>{
 edit(true)
 status('')
 choose(prepared||dirty?'erase':'trace')
 $(mode).focus({preventScroll:true})
}
$('done').onclick=()=>{
 if(gesture)endGesture(false)
 indicator(null);edit(false);$('fix').focus();controls()
}
$('collection').onclick=()=>$('library').showModal()
$('manage').onclick=()=>$('school').showModal()
$('pick').onclick=()=>$('photo').click()
$('snap').onclick=()=>$('camera').click()
studio.oncancel=e=>{
 if(studio.classList.contains('editing')){
  e.preventDefault()
  studio.querySelector('.back').click()
 }
}
const tank=aquarium($,status)
const library=collection($,tank)
let source,rotated,crop,transparent,turns,raw,preview,display,mask,initial,prepared
let history=[],dirty=false,mode='erase',gesture,request=0,loadId=0,heading=null
let species=null,chosen=false,practice=null
const canPlay=()=>!!prepared&&!!species&&(!directional(species)||heading!==null)
for(const [id,label] of Object.entries(names)){
 const button=document.createElement('button')
 button.id='pick-'+id
 button.innerHTML='<svg aria-hidden="true"><use href="#art-'+id+'"/></svg>'+label
 button.onclick=()=>{
  if(practice&&practice!==id){loadId++;setSource(sample(id),directional(id)?1:null,id);return}
  chosen=true;species=id
  $('save').querySelector('span').textContent='Save'
  status('');controls()
 }
 $('animals').append(button)
}

function canvas(w,h){
 const c=document.createElement('canvas')
 c.width=w;c.height=h
 return c
}
function fit(target,image){
 const scale=Math.min(target.width/image.width,target.height/image.height)
 return {x:(target.width-image.width*scale)/2,y:(target.height-image.height*scale)/2,scale}
}
function show(target,image){
 const g=target.getContext('2d')
 g.clearRect(0,0,target.width,target.height)
 const {x,y,scale}=fit(target,image)
 g.drawImage(image,x,y,image.width*scale,image.height*scale)
}
function point(event,target,image){
 const rect=target.getBoundingClientRect(),{x,y,scale}=fit(target,image)
 const u=((event.clientX-rect.left)*target.width/rect.width-x)/scale
 const v=((event.clientY-rect.top)*target.height/rect.height-y)/scale
 return {
  x:Math.max(0,Math.min(image.width,Math.round(u))),
  y:Math.max(0,Math.min(image.height,Math.round(v))),
  outside:u<0||v<0||u>image.width||v>image.height
 }
}
function frame(box){
 show(original,rotated)
 if(!box)return
 const g=original.getContext('2d'),{x,y,scale}=fit(original,rotated)
 g.save()
 g.translate(x,y);g.scale(scale,scale)
 g.beginPath();g.rect(0,0,rotated.width,rotated.height);g.rect(box.x,box.y,box.w,box.h)
 g.fillStyle='#102f4a88';g.fill('evenodd')
 g.strokeStyle='#ffb74e';g.lineWidth=4/scale;g.strokeRect(box.x,box.y,box.w,box.h)
 g.restore()
}
function rotate(){
 crop=null
 $('degrees').value=angle.value+'°'
 const radians=(turns*90+Number(angle.value))*Math.PI/180
 const cos=Math.abs(Math.cos(radians)),sin=Math.abs(Math.sin(radians))
 const w=source.width*cos+source.height*sin,h=source.width*sin+source.height*cos
 const k=Math.min(1,1024/Math.max(w,h))
 rotated=canvas(Math.ceil(w*k-1e-8),Math.ceil(h*k-1e-8))
 const g=rotated.getContext('2d')
 g.translate(rotated.width/2,rotated.height/2);g.rotate(radians);g.scale(k,k)
 g.drawImage(source,-source.width/2,-source.height/2)
 frame();prepare()
}
function controls(){
 const locked=dirty||!!gesture||tracing()
 for(const id of ['angle','turn','full'])$(id).disabled=locked
 for(const id of ['erase','restore','trace','cancel','size','flecks'])$(id).disabled=!!gesture
 threshold.disabled=locked||transparent
 $('done').disabled=tracing()||!!gesture
 $('apply').disabled=!!gesture||path.length<3
 $('undo').disabled=!!gesture||!history.length
 $('reset').disabled=!!gesture||!history.length
 $('rotate-toggle').disabled=!!gesture
 original.classList.toggle('active',!locked&&!$('rotate-options').hidden)
 cutout.classList.add('active')
 $('lock').textContent=dirty?'Reset edits to unlock framing.':''
 $('empty').hidden=!!prepared||studio.classList.contains('editing')
 $('species').hidden=!prepared
 $('facing').hidden=!prepared||!directional(species)
 const prompt=practice?'Choose a practice creature':!species?'Who did you draw?':chosen?'Your pick · '+names[species]:
  'Is it '+(species==='octopus'?'an ':'a ')+names[species].toLowerCase()+'?'
 if($('guess').textContent!==prompt)$('guess').textContent=prompt
 for(const id of Object.keys(names))$('pick-'+id).setAttribute('aria-pressed',id===species)
 for(const icon of studio.querySelectorAll('#facing use,#release svg:first-child use'))
  icon.setAttribute('href',species?'#art-'+species:'#guppy')
 if(studio.open){
  if(document.querySelectorAll('.fish').length>=8)status('Tank full! Remove a swimmer to make room.')
  else if($('status').textContent.startsWith('Tank full'))status('')
 }
 $('face-left').setAttribute('aria-pressed',heading===-1)
 $('face-right').setAttribute('aria-pressed',heading===1)
 $('save').disabled=!canPlay()||library.busy
 tank.ready(canPlay())
}
function paint(bounds){
 const {width:w,height:h}=raw
 const x=Math.max(0,bounds?.left??0),y=Math.max(0,bounds?.top??0)
 const right=Math.min(w,(bounds?.right??w)+1),bottom=Math.min(h,(bounds?.bottom??h)+1)
 for(let row=y;row<bottom;row++)for(let j=row*w+x;j<row*w+right;j++){
  const p=j*4+3
  display.data[p]=mask[j]?raw.data[p]:0
 }
 preview.getContext('2d').putImageData(display,0,0,x,y,right-x,bottom-y)
 show(cutout,preview)
}
function finish(){
 $('save').querySelector('span').textContent='Save'
 const result=trim(raw.data,raw.width,raw.height,mask)
 prepared=null
 if(!chosen)species=null
 if(result && (transparent||dirty||result.coverage<=.94)){
  if(!chosen)species=recognize(result)
  prepared=canvas(result.width,result.height)
  prepared.getContext('2d').putImageData(new ImageData(result.data,result.width,result.height),0,0)
 }
 if(!dirty)initial=mask.slice()
 flecks=!transparent&&!dirty&&prepared?tinyFlecks(raw.data,raw.width,raw.height,mask):[]
 $('flecks').hidden=!flecks.length||flecks.length>=Math.round(result.coverage*mask.length)
 status(!prepared?(dirty?'Try Undo or Restore.':studio.classList.contains('editing')?'':'Use Cut out in Fix picture to trace your drawing.'):
  !transparent&&result.coverage>.72?'Check for leftover paper before saving.':'')
 controls()
}
function prepare(){
 if(dirty)return
 // Even a fully restored stroke has history. It belongs to the old frame.
 history=[]
 const {x,y,w,h}=crop||{x:0,y:0,w:rotated.width,h:rotated.height}
 raw=rotated.getContext('2d').getImageData(x,y,w,h)
 display=new ImageData(raw.data.slice(),w,h)
 preview=canvas(w,h)

 $('thresholdValue').value=threshold.value
 mask=paperMask(raw.data,w,h,+threshold.value,transparent)
 paint();finish()
}
function schedule(fn){
 cancelAnimationFrame(request)
 request=requestAnimationFrame(()=>{request=0;fn()})
}
// Recompute after a brief pause or on release, not for every slider tick.
for(const [slider,update] of [[angle,rotate],[threshold,prepare]]){
 let timer
 function flush(){
  if(!timer)return
  clearTimeout(timer);timer=null
  if(!slider.disabled)update()
 }
 slider.oninput=()=>{
  clearTimeout(timer)
  timer=setTimeout(flush,100)
  if(slider===angle)$('degrees').value=angle.value+'°'
  else $('thresholdValue').value=threshold.value
 }
 slider.onchange=flush
}
$('turn').onclick=()=>{turns=(turns+1)%4;heading=null;rotate()}
$('full').onclick=()=>{crop=null;frame();prepare()}
const ring=$('ring')
let path=[],manual=false,flecks=[]
const tracing=()=>mode==='trace'
function indicator(p){
 ring.hidden=!p||tracing()||!studio.classList.contains('editing')
 if(ring.hidden)return
 const {x,y,scale}=fit(cutout,preview)
 ring.style.width=$('size').value+'px'
 ring.style.left=(x+p.x*scale)/cutout.width*100+'%'
 ring.style.top=(y+p.y*scale)/cutout.height*100+'%'
}
$('size').oninput=()=>{
 $('diameter').value=$('size').value
 indicator({x:raw.width/2,y:raw.height/2})
}
$('size').onblur=()=>indicator(null)
cutout.onpointerleave=()=>indicator(null)

function choose(id){
 mode=id;path=[];indicator(null)
 if(tracing())closeFraming()
 for(const key of ['trace','erase','restore'])$(key).setAttribute('aria-pressed',key===id)
 studio.classList.toggle('tracing',tracing())
 $('tracing').hidden=!tracing()
 $('editor').hidden=tracing()
 $('guide').textContent=tracing()?'Trace around your drawing. Finish joins the ends.':
  id==='erase'?'Tap or drag to erase paper.':'Paint back parts of the photo.'
 cutout.setAttribute('aria-label',tracing()?'Source photo for freehand cutout':'Cutout preview')
 controls()
 if(tracing())drawTrace()
 else show(cutout,preview)
}
for(const id of ['erase','restore','trace'])$(id).onclick=()=>{if(id!==mode)choose(id)}
$('cancel').onclick=()=>{choose('erase');$('trace').focus({preventScroll:true})}

// The trace lives in the current raw frame, independent of display scaling.
// Only Finish rasterizes it at working resolution. Never sample the preview.
function outline(g){
 g.moveTo(path[0].x,path[0].y)
 for(let i=1;i<path.length;i++)g.lineTo(path[i].x,path[i].y)
 g.closePath()
}
function drawTrace(){
 const g=cutout.getContext('2d'),{x,y,scale}=fit(cutout,raw)
 g.clearRect(0,0,cutout.width,cutout.height)
 g.save();g.translate(x,y);g.scale(scale,scale)
 g.drawImage(rotated,crop?.x||0,crop?.y||0,raw.width,raw.height,0,0,raw.width,raw.height)
 if(path.length){
  const unit=cutout.width/cutout.clientWidth/scale
  g.beginPath();g.rect(0,0,raw.width,raw.height);outline(g)
  g.fillStyle='#092d51a6';g.fill('evenodd')
  g.beginPath();outline(g);g.lineJoin='round'
  g.lineWidth=4*unit;g.strokeStyle='#163e54';g.stroke()
  g.lineWidth=2*unit;g.setLineDash([6*unit,3*unit]);g.strokeStyle='#ffda63';g.stroke()
  g.beginPath();g.arc(path[0].x,path[0].y,5*unit,0,Math.PI*2)
  g.fillStyle='#ffda63';g.fill()
 }
 g.restore()
}
function remember(previous){
 history.push({mask:previous,manual})
 if(history.length>12)history.shift()
 dirty=true
}
$('apply').onclick=()=>{
 const {width:w,height:h}=raw
 const g=canvas(w,h).getContext('2d')
 g.beginPath();outline(g);g.fill('evenodd')
 const pixels=g.getImageData(0,0,w,h).data,next=new Uint8Array(w*h)
 let count=0
 for(let i=0;i<next.length;i++)if(pixels[i*4+3]>=128&&raw.data[i*4+3]){
  next[i]=1;count++
 }
 const scale=fit(cutout,raw).scale*cutout.clientWidth/cutout.width
 if(count<Math.max(4,w*h*.0002,64/(scale*scale))){
  $('guide').textContent='Trace a bigger loop around the drawing.'
  return
 }
 remember(mask);mask=next;manual=true
 paint();choose('erase');finish();$('erase').focus({preventScroll:true})
}
$('flecks').onclick=()=>{
 remember(mask.slice())
 for(const i of flecks)mask[i]=0
 paint();finish()
 $('undo').focus({preventScroll:true})
}
$('undo').onclick=()=>{
 const last=history.pop()
 mask=last.mask;manual=last.manual
 dirty=manual||mask.some((v,i)=>v!==initial[i])
 paint();finish()
}
$('reset').onclick=()=>{
 if(!confirm('Discard all cuts and brush edits and unlock the frame?'))return
 history=[];dirty=manual=false;mask=initial.slice();paint();finish()
}
function move(e){
 if(!gesture||gesture.id!==e.pointerId)return
 const {target,start,last}=gesture
 if(target===original){
  const p=point(e,target,rotated)
  gesture.box={x:Math.min(p.x,start.x),y:Math.min(p.y,start.y),w:Math.abs(p.x-start.x),h:Math.abs(p.y-start.y)}
  frame(gesture.box)
 }else{
  const p=point(e,target,preview)
  if(tracing()){
   if(p.x!==last.x||p.y!==last.y)path.push(p)
   schedule(drawTrace)
  }else{
   indicator(p)
   const r=+$('size').value*cutout.width/cutout.clientWidth/fit(cutout,preview).scale/2
   brush(mask,raw.width,raw.height,last,p,r,+(mode==='restore'))
   const b=gesture.bounds
   b.left=Math.min(b.left,Math.floor(Math.min(last.x,p.x)-r))
   b.right=Math.max(b.right,Math.ceil(Math.max(last.x,p.x)+r))
   b.top=Math.min(b.top,Math.floor(Math.min(last.y,p.y)-r))
   b.bottom=Math.max(b.bottom,Math.ceil(Math.max(last.y,p.y)+r))
   schedule(()=>{
    paint(b)
    gesture.bounds={left:p.x,right:p.x,top:p.y,bottom:p.y}
   })
  }
  gesture.last=p
 }
}
function endGesture(commit){
 const {target,box,previous}=gesture
 gesture=null;cancelAnimationFrame(request);request=0;indicator(null)
 if(target===original){
  if(commit&&box?.w>=4&&box.h>=4)crop=box
  frame(crop);prepare()
 }else if(tracing()){
  if(!commit)path=[]
  drawTrace();controls()
 }else{
  if(!commit)mask=previous
  else if(mask.some((v,i)=>v!==previous[i]))remember(previous)
  paint();finish()
 }
}
for(const target of [original,cutout]){
 target.onpointerdown=e=>{
  if(!studio.classList.contains('editing')||gesture||e.button!==0||request||!target.classList.contains('active'))return
  const start=point(e,target,target===original?rotated:preview)
  if(target===cutout&&!tracing()&&start.outside)return
  target.setPointerCapture(e.pointerId)
  gesture={target,start,last:start,id:e.pointerId}
  if(target===cutout){
   if(tracing()){
    path=[start]
    $('guide').textContent='Trace around your drawing. Finish joins the ends.'
   }
   else{
    gesture.previous=mask.slice()
    gesture.bounds={left:start.x,right:start.x,top:start.y,bottom:start.y}
   }
   move(e)
  }
  controls()
 }
 target.onpointermove=e=>{
  if(gesture)move(e)
  else if(target===cutout&&e.pointerType!=='touch'){
   const p=point(e,target,preview)
   indicator(p.outside?null:p)
  }
 }
 target.onpointerup=target.onpointercancel=target.onlostpointercapture=e=>{
  if(!gesture||gesture.id!==e.pointerId)return
  const commit=e.type==='pointerup'
  if(commit)move(e)
  endGesture(commit)
  if(commit&&target===cutout&&e.pointerType==='mouse')indicator(point(e,target,preview))
 }
}

function setSource(c,initialHeading=null,practiceKind=null){
 if(dirty&&!confirm('Replace this drawing and its edits? Saved drawings will stay.'))return
 cancelAnimationFrame(request);request=0;gesture=null
 practice=practiceKind;chosen=!!practice;species=practice
 source=c;heading=initialHeading;history=[];dirty=manual=false;turns=0;angle.value=0;threshold.value=55
 transparent=hasAlpha(c.getContext('2d').getImageData(0,0,c.width,c.height).data)
 $('help').textContent=transparent?'Using the clear background in your picture.':'Slide left for faint lines, right for shadows.'
 $('notice').textContent=''
 $('resume').hidden=false
 show($('resume').querySelector('canvas'),source)
 edit(false)
 if(!studio.open)studio.showModal()
 original.width=720;original.height=480;cutout.width=720;cutout.height=440
 rotate();choose('erase')
}
$('sample').onclick=()=>{loadId++;setSource(sample(),1,'fish')}
async function loadFile(file){
 if(!file)return
 const id=++loadId
 if(file.size>25*1024*1024)return status('Choose a photo under 25 MB.')
 if(!/^image\/(png|jpeg|webp)$/i.test(file.type))return status('Choose a JPG, PNG or WebP.')
 const url=URL.createObjectURL(file)
 try{
  const image=new Image()
  await new Promise((resolve,reject)=>{
   image.onload=resolve;image.onerror=reject;image.src=url
  })
  if(id!==loadId)return
  const scale=Math.min(1,1024/Math.max(image.naturalWidth,image.naturalHeight))
  const c=canvas(Math.max(1,Math.round(image.naturalWidth*scale)),Math.max(1,Math.round(image.naturalHeight*scale)))
  if(window.createImageBitmap){
   const bitmap=await createImageBitmap(image,{resizeWidth:c.width,resizeHeight:c.height,resizeQuality:'high'})
   c.getContext('2d').drawImage(bitmap,0,0);bitmap.close()
  }else c.getContext('2d').drawImage(image,0,0,c.width,c.height)
  if(id!==loadId)return
  setSource(c)
 }catch{if(id===loadId)status('Could not read that photo. Try another JPG, PNG or WebP.')}
 finally{URL.revokeObjectURL(url)}
}
for(const id of ['photo','camera'])$(id).onchange=e=>{
 const file=e.target.files[0];e.target.value='';loadFile(file)
}
for(const [id,direction] of [['face-left',-1],['face-right',1]])$(id).onclick=()=>{heading=direction;status('');$('save').querySelector('span').textContent='Save';controls()}
$('release').onclick=()=>{
 if(!canPlay())return
 studio.close()
 tank.add(prepared,heading,species)
}
$('resume').onclick=()=>{
 loadId++
 edit(false)
 studio.showModal()
 controls()
}
$('save').onclick=async()=>{
 if(!canPlay())return
 const drawing=prepared,direction=heading,animal=species
 const pending=library.save(drawing,direction,animal)
 controls()
 const message=await pending
 if(drawing===prepared&&direction===heading&&animal===species&&studio.open){
  status(message)
  if(message.startsWith('Saved'))$('save').querySelector('span').textContent='✓ Saved'
 }
 controls()
}
