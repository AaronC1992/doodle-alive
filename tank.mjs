import {effects} from './effects.mjs'
import {steer,stepTime} from './shoal.mjs'
import {names,directional} from './species.mjs'
import {advance,render} from './motion.mjs'

export function aquarium($,status){
 const tank=$('tank'),motion=matchMedia('(prefers-reduced-motion: reduce)')
 const fx=effects($('fish-layer'))
 let swimmers=[],paused=false,ready=false,next=1,raf=0,last=0
 function draw(f,dt=0,w=tank.clientWidth,h=tank.clientHeight){
  if(!w||!h)return
  // Stationary swimmers need separate tap areas, even after a resize.
  const columns=w>h?4:2,rows=8/columns
  const slot=motion.matches?swimmers.indexOf(f):-1
  const cellHeight=(h-76)/rows
  const c=f.canvas,paddedRatio=f.ratio*c.width/320*160/188
  const width=Math.max(48,Math.min(w*.3,178,h*.38*paddedRatio,
   slot<0?Infinity:w/columns-10,slot<0?Infinity:cellHeight*paddedRatio))
  const height=Math.max(48,Math.min(h*.4,width/paddedRatio))
  const edge=width/2/w+.015
  const {bob,roll,yaw}=advance(f,dt,edge)
  const bed=f.species==='starfish'
  const displayWidth=Math.min(width,height*paddedRatio)
  const displayHeight=displayWidth/paddedRatio
  // Bound both axes for the full nine-degree rotation, including thin drawings.
  const scale=bed&&!motion.matches?Math.min(1,width/(displayWidth+.16*displayHeight),
   height/(displayHeight+.16*displayWidth)):1
  const top=Math.min(62,h*.21)+height/2,bottom=h*.88-height/2
  const centre=f.species==='fish'?f.y*h:top+(bottom-top)*(.13+(f.y-.25)*1.6)
  const y=slot>=0?68+(Math.floor(slot/columns)+.5)*cellHeight:
   bed?h*.985-height/2:Math.max(top,Math.min(bottom,centre+bob))
  f.minY=top/h
  f.dw=displayWidth;f.dh=displayHeight;f.edge=edge;f.cy=y;f.cx=f.x*w
  const mirror=directional(f.species)?f.face*f.d:1
  const style=f.el.style
  if(!dt){
   style.width=width+'px';style.height=height+'px'
   c.style.width=displayWidth+'px';c.style.height=displayHeight+'px'
  }
  style.left=(slot>=0?(slot%columns+.5)*w/columns:f.cx)+'px'
  style.top=y+'px'
  if(mirror!==f.mirror){
   style.transform='translate(-50%,-50%) scaleX('+mirror+')'
   f.mirror=mirror
  }
  c.style.transform=motion.matches?'none':bed?'rotate('+roll+'deg) scale('+scale+')':
   'perspective(550px) rotateY('+yaw+'deg)'
  // Raster work at 30 Hz, with smooth position updates between paints.
  if(!dt||f.time-f.painted>=.032&&f.species!=='starfish'){
   render(f.ctx,f.image,f.species,f.face,f.time,motion.matches,f)
   f.painted=f.time
  }
  const kind=motion.matches?'':f.visit?.kind||''
  if(kind!==f.shown){
   f.shown=kind
   f.el.dataset.encounter=kind
  }
  if(dt)fx.trail(f,dt)
 }
 function frame(now){
  const dt=last?stepTime((now-last)/1000,paused||motion.matches):0
  last=now
  const w=tank.clientWidth,h=tank.clientHeight
  fx.tick(dt)
  steer(swimmers,dt,w,h)
  for(const f of swimmers)draw(f,dt,w,h)
  raf=requestAnimationFrame(frame)
 }
 function update(){
  const n=swimmers.length,still=paused||motion.matches
  $('count').textContent=n+' swimmer'+(n===1?'':'s')
  $('tank-empty').hidden=!!n
  $('manage').parentElement.hidden=!n
  $('pause').hidden=motion.matches
  $('pause').classList.toggle('play',paused)
  $('pause').disabled=!n||motion.matches
  $('pause').textContent=paused?'Resume':'Pause'
  $('clear').disabled=!n
  $('release').disabled=!ready||n>=8
  for(const b of document.querySelectorAll('.again'))b.disabled=n>=8
  tank.classList.toggle('paused',still)
  if(!n||motion.matches)fx.clear()
  if(still||!n){cancelAnimationFrame(raf);raf=last=0}
  else if(!raf)raf=requestAnimationFrame(frame)
 }
 function remove(f){
  swimmers.splice(swimmers.indexOf(f),1);f.el.remove();f.card.remove()
  if(motion.matches)redraw()
  if(!swimmers.length)paused=false
  update()
  if(!swimmers.length)$('school').close()
 }
 function add(image,heading=1,species='fish'){
  if(!image||swimmers.length>=8)return
  const id=next++,el=document.createElement('button'),card=document.createElement('div')
  const canvas=document.createElement('canvas'),thumb=new Image()
  const ratio=image.width/image.height
  canvas.width=['jellyfish','turtle'].includes(species)?368:320
  el.dataset.species=species;canvas.height=188
  el.className='fish';el.setAttribute('aria-label',names[species]+' '+id+', tap to ripple')
  el.append(canvas);$('fish-layer').append(el)
  const f={id,ctx:canvas.getContext("2d"),species,image,ratio,canvas,el,card,time:Math.random()*6,x:.2+Math.random()*.6,y:[.31,.57,.43,.69,.36,.6,.25,.52][swimmers.length],
   d:Math.random()<.5?-1:1,face:heading===-1?-1:1,speed:.07+Math.random()*.04,turn:0}
  swimmers.push(f)
  thumb.src=image.toDataURL();thumb.alt=names[species]
  card.className='swimmer-card';card.append(thumb)
  for(const name of directional(species)?['Flip','Remove']:['Remove']){
   const b=document.createElement('button')
   b.textContent=name==='Flip'?'Fix facing':name;b.setAttribute('aria-label',name+' swimmer '+id);if(name==='Flip')b.title='Correct which end of the drawing is the head'
   b.onclick=()=>{if(name==='Remove'){if(confirm('Remove this swimmer from the tank?'))remove(f)}else{f.face*=-1;draw(f)}}
   card.append(b)
  }
  $('swimmers').append(card)
  el.onclick=e=>{
   if(paused||motion.matches)return
   const r=$('fish-layer').getBoundingClientRect()
   fx.splash(e.detail?e.clientX-r.left:f.cx,e.detail?e.clientY-r.top:f.cy)
  }
  draw(f);update()
  if(!paused&&!motion.matches)fx.splash(f.cx,f.cy,'arrival')
  status(swimmers.length===8?'Eight swimmers! Remove one to add another.':'✓ Splash! Tap a swimmer or add another.')
  if(tank.getBoundingClientRect().top>innerHeight*.65||tank.getBoundingClientRect().bottom<100)
   tank.scrollIntoView({block:'center'})
 }
 $('pause').onclick=()=>{paused=!paused;update()}
 $('clear').onclick=()=>{if(!confirm('Clear all swimmers from the tank?'))return;for(const f of [...swimmers])remove(f);status('Aquarium cleared. Saved drawings stay here.')}
 const redraw=()=>swimmers.forEach(f=>draw(f))
 new ResizeObserver(()=>{fx.clear();redraw()}).observe(tank)
 motion.onchange=()=>{redraw();update()}
 update()
 return {add,update,ready(value){ready=value;update()}}
}
