import {paperMask,hasAlpha,trim,brush} from './cutout.mjs'
import {sample} from './sample.mjs'
import {aquarium} from './tank.mjs'
import {collection} from './collection.mjs'

const $=id=>document.getElementById(id)
const original=$('original'),cutout=$('cutout'),threshold=$('threshold'),angle=$('angle')
const studio=$('studio')
const status=message=>$(studio.open?'status':'notice').textContent=message
function edit(active){
 studio.classList.toggle('editing',active)
 $('framing').hidden=$('adjust').hidden=$('done').hidden=!active
 $('title').textContent=active?'Fix picture':'Ready to swim?'
 studio.scrollTop=0
}
for(const button of document.querySelectorAll('.back'))button.onclick=()=>{
 const dialog=button.closest('dialog')
 if(dialog===studio&&studio.classList.contains('editing'))$('done').click()
 else dialog.close()
}
$('fix').onclick=()=>{
 edit(true)
 if(prepared)status('')
 $(dirty?'erase':'angle').focus({preventScroll:true})
}
$('done').onclick=()=>{edit(false);$('fix').focus();controls()}
$('collection').onclick=()=>$('library').showModal()
$('manage').onclick=()=>$('school').showModal()
$('pick').onclick=()=>$('photo').click()
$('snap').onclick=()=>$('camera').click()
studio.oncancel=e=>{
 if(studio.classList.contains('editing')){e.preventDefault();$('done').click()}
}
const tank=aquarium($,status)
const library=collection($,tank)
let source,rotated,crop,transparent,turns,raw,preview,display,mask,initial,prepared
let history=[],dirty=false,mode=0,gesture,request=0,loadId=0,heading=null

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
 return {
  x:Math.max(0,Math.min(image.width,Math.round(((event.clientX-rect.left)*target.width/rect.width-x)/scale))),
  y:Math.max(0,Math.min(image.height,Math.round(((event.clientY-rect.top)*target.height/rect.height-y)/scale)))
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
 for(const id of ['angle','turn','full'])$(id).disabled=dirty
 threshold.disabled=dirty||transparent
 $('undo').disabled=!!gesture||!history.length
 $('reset').disabled=!!gesture||!dirty
 original.classList.toggle('active',!dirty)
 cutout.classList.toggle('active',!!initial)
 $('lock').textContent=dirty?'Reset edits to unlock the photo and paper slider.':'Brush on the checks. Edits lock the frame and paper slider until reset.'
 $('facing').hidden=!prepared
 if(prepared&&heading===null&&!studio.classList.contains('editing'))status('Tap the matching fish.')
 if(studio.open){
  if(document.querySelectorAll('.fish').length>=8)status('Tank full! Remove a swimmer to make room.')
  else if($('status').textContent.startsWith('Tank full'))status('')
 }
 $('face-left').setAttribute('aria-pressed',heading===-1)
 $('face-right').setAttribute('aria-pressed',heading===1)
 $('save').disabled=!prepared||heading===null||library.busy
 tank.ready(!!prepared&&heading!==null)
}
function paint(){
 for(let j=0;j<mask.length;j++){
  const p=j*4+3
  display.data[p]=mask[j]?raw.data[p]:0
 }
 preview.getContext('2d').putImageData(display,0,0)
 show(cutout,preview)
}
function finish(){
 $('save').querySelector('span').textContent='Save'
 const result=trim(raw.data,raw.width,raw.height,mask)
 prepared=null
 if(result && (transparent||result.coverage<=.94)){
  prepared=canvas(result.width,result.height)
  prepared.getContext('2d').putImageData(new ImageData(result.data,result.width,result.height),0,0)
 }
 if(!dirty)initial=prepared?mask.slice():null
 $('editor').hidden=!initial
 $('empty').hidden=!!initial
 if(!initial)cutout.getContext('2d').clearRect(0,0,cutout.width,cutout.height)
 status(!prepared?(dirty?'Try Undo or Restore.':'No clear drawing yet. Crop closer, move the slider or try brighter light.'):
  !transparent&&result.coverage>.72?'Check for leftover paper before saving.':'')
 controls()
}
function prepare(){
 if(dirty)return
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
angle.oninput=()=>schedule(rotate)
threshold.oninput=()=>schedule(prepare)
$('turn').onclick=()=>{turns=(turns+1)%4;heading=null;rotate()}
$('full').onclick=()=>{crop=null;frame();prepare()}
$('size').oninput=()=>$('diameter').value=$('size').value
for(const id of ['erase','restore'])$(id).onclick=()=>{
 mode=+(id==='restore')
 for(const key of ['erase','restore'])$(key).setAttribute('aria-pressed',key===id)
}
$('undo').onclick=()=>{
 mask=history.pop()
 dirty=mask.some((v,i)=>v!==initial[i])
 if(!dirty)history=[]
 paint();finish()
}
$('reset').onclick=()=>{
 if(!confirm('Discard all brush edits and unlock the frame?'))return
 history=[];dirty=false;mask=initial.slice();paint();finish()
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
  const r=+$('size').value*cutout.width/cutout.getBoundingClientRect().width/fit(cutout,preview).scale/2
  brush(mask,raw.width,raw.height,last,p,r,mode)
  gesture.last=p
  schedule(paint)
 }
}
for(const target of [original,cutout]){
 target.onpointerdown=e=>{
  if(!studio.classList.contains("editing")||gesture||e.button!==0||request||!target.classList.contains('active'))return
  const start=point(e,target,target===original?rotated:preview)
  target.setPointerCapture(e.pointerId)
  gesture={target,start,last:start,id:e.pointerId}
  if(target===cutout){
   gesture.previous=mask.slice();gesture.wasDirty=dirty
   dirty=true;prepared=null;controls();move(e)
  }
 }
 target.onpointermove=move
 target.onpointerup=target.onpointercancel=target.onlostpointercapture=e=>{
  if(!gesture||gesture.id!==e.pointerId)return
  if(e.type==='pointerup')move(e)
  const {box,previous,wasDirty}=gesture;gesture=null
  if(target===original){
   if(e.type==='pointerup'&&box.w>=4&&box.h>=4)crop=box
   frame(crop);prepare()
  }else{
   if(mask.some((v,i)=>v!==previous[i])){
    history.push(previous)
    if(history.length>12)history.shift()
   }else dirty=wasDirty
   cancelAnimationFrame(request);request=0;paint();finish()
  }
 }
}

function setSource(c,initialHeading=null){
 if(dirty&&!confirm('Replace this drawing and its brush edits? Saved drawings will stay.'))return
 cancelAnimationFrame(request);request=0;gesture=null
 source=c;heading=initialHeading;history=[];dirty=false;turns=0;angle.value=0;threshold.value=55
 transparent=hasAlpha(c.getContext('2d').getImageData(0,0,c.width,c.height).data)
 $('help').textContent=transparent?'Using the clear background in your picture.':'Slide left for faint lines, right for shadows.'
 $('notice').textContent=''
 $('resume').hidden=false
 show($('resume').querySelector('canvas'),source)
 edit(false)
 studio.showModal()
 $('erase').click()
 original.width=720;original.height=480;cutout.width=720;cutout.height=440
 rotate()
}
$('sample').onclick=()=>{loadId++;setSource(sample(),1)}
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
 if(!prepared||heading===null)return
 studio.close()
 tank.add(prepared,heading)
}
$('resume').onclick=()=>{
 loadId++
 edit(false)
 studio.showModal()
 controls()
}
$('save').onclick=async()=>{
 if(!prepared||heading===null)return
 const drawing=prepared,direction=heading
 const pending=library.save(drawing,direction)
 controls()
 const message=await pending
 if(drawing===prepared&&direction===heading&&studio.open){
  status(message)
  if(message.startsWith('Saved'))$('save').querySelector('span').textContent='✓ Saved'
 }
 controls()
}
