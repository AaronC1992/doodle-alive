export function aquarium($,status){
 const tank=$('tank'),motion=matchMedia('(prefers-reduced-motion: reduce)')
 let swimmers=[],paused=false,ready=false,next=1,raf=0,last=0
 function draw(f,dt=0){
  const w=tank.clientWidth,h=tank.clientHeight
  const width=Math.max(48,Math.min(w*.3,178,h*.38*f.ratio))
  const height=Math.max(48,Math.min(h*.44,width/f.ratio*1.17))
  const edge=width/2/w+.015
  f.time+=dt
  // Ease into each turn, then mirror the source at the end of the glide.
  if(f.turn>0){
   f.turn=Math.max(0,f.turn-dt)
   if(!f.turn)f.d*=-1
  }else if(dt){
   const remaining=f.d>0?1-edge-f.x:f.x-edge
   f.x+=f.d*f.speed*dt*Math.min(1,.25+remaining*14)
   if((f.d>0&&f.x>=1-edge)||(f.d<0&&f.x<=edge))f.turn=.46
  }
  f.x=Math.min(1-edge,Math.max(edge,f.x))
  const y=Math.max(height/2,Math.min(h*.88-height/2,f.y*h+6*Math.sin(f.time*1.4)))
  Object.assign(f.el.style,{width:width+'px',height:height+'px',left:f.x*w+'px',top:y+'px',
   transform:'translate(-50%,-50%) scaleX('+f.face*f.d+')'})
  const c=f.canvas,g=c.getContext('2d')
  const displayWidth=Math.min(width,height*f.ratio*160/188)
  c.style.width=displayWidth+'px'
  c.style.height=displayWidth/f.ratio*188/160+'px'
  const progress=f.turn&&!motion.matches?1-f.turn/.46:0
  const yaw=180*progress*progress*(3-2*progress)
  c.style.transform='perspective(550px) rotateY('+yaw+'deg)'
  g.clearRect(0,0,c.width,c.height)
  if(motion.matches){g.drawImage(f.image,0,14,c.width,160);return}
  // Contiguous strips with a traveling bend strongest at the source tail.
  for(let x=0;x<c.width;x+=4){
   const u=f.face===1?x/c.width:1-x/c.width
   const dy=(2+10*(1-u)**2)*Math.sin(f.time*4.3+u*5)
   g.drawImage(f.image,x*f.image.width/c.width,0,4*f.image.width/c.width,f.image.height,x,14+dy,4,160)
  }
 }
 function frame(now){
  const dt=last?Math.min(.05,(now-last)/1000):0
  last=now
  for(const f of swimmers)draw(f,dt)
  raf=requestAnimationFrame(frame)
 }
 function update(){
  const n=swimmers.length,still=paused||motion.matches
  $('count').textContent=n+' swimmer'+(n===1?'':'s')
  $('tank-empty').hidden=!!n
  $('pause').disabled=!n||motion.matches
  $('pause').textContent=paused?'Resume':'Pause'
  $('clear').disabled=!n
  $('release').disabled=!ready||n>=8
  for(const b of document.querySelectorAll('.again'))b.disabled=n>=8
  tank.classList.toggle('paused',still)
  if(still||!n){cancelAnimationFrame(raf);raf=last=0}
  else if(!raf)raf=requestAnimationFrame(frame)
 }
 function remove(f){
  swimmers.splice(swimmers.indexOf(f),1);f.el.remove();f.card.remove()
  if(!swimmers.length)paused=false
  update()
 }
 function add(image){
  if(!image||swimmers.length>=8)return
  const id=next++,el=document.createElement('button'),card=document.createElement('div')
  const canvas=document.createElement('canvas'),thumb=new Image()
  const ratio=image.width/image.height
  canvas.width=320;canvas.height=188
  el.className='fish';el.setAttribute('aria-label','Swimmer '+id+', tap to ripple')
  el.append(canvas);$('fish-layer').append(el)
  const f={image,ratio,canvas,el,card,time:Math.random()*6,x:.2+Math.random()*.6,y:.25+Math.random()*.42,
   d:Math.random()<.5?-1:1,face:1,speed:.07+Math.random()*.04,turn:0}
  swimmers.push(f)
  thumb.src=image.toDataURL();thumb.alt=''
  card.className='swimmer-card';card.append(thumb)
  for(const name of ['Flip','Remove']){
   const b=document.createElement('button')
   b.textContent=name;b.setAttribute('aria-label',name+' swimmer '+id)
   b.onclick=()=>{if(name==='Remove')remove(f);else{f.face*=-1;draw(f)}}
   card.append(b)
  }
  $('swimmers').append(card)
  el.onclick=()=>{
   if(motion.matches)return
   el.querySelector('.ripple')?.remove()
   const bubble=document.createElement('span');bubble.className='ripple';el.append(bubble)
   setTimeout(()=>bubble.remove(),700)
  }
  draw(f);update()
  status(swimmers.length===8?'Eight swimmers! Remove one to add another.':'A new swimmer has joined your aquarium!')
  if(tank.getBoundingClientRect().top>innerHeight*.65||tank.getBoundingClientRect().bottom<100)
   tank.scrollIntoView({block:'center'})
 }
 $('pause').onclick=()=>{paused=!paused;update()}
 $('clear').onclick=()=>{for(const f of [...swimmers])remove(f);status('Aquarium cleared. Saved drawings stay here.')}
 const redraw=()=>swimmers.forEach(f=>draw(f))
 new ResizeObserver(redraw).observe(tank)
 motion.onchange=()=>{redraw();update()}
 update()
 return {add,update,ready(value){ready=value;update()}}
}
