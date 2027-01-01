export const cap=26
export function effects(layer,create=()=>document.createElement('span')){
 const pool=[]
 let next=0
 function emit(kind,x,y,size,life,dx,dy){
  let p=pool.find(item=>!item.life)
  if(!p){
   if(pool.length===cap){
    if(kind!=='ripple')return
    p=pool[next++%cap]
   }else{
    p={el:create()};pool.push(p);layer.append(p.el)
   }
  }
  Object.assign(p,{life,x,y,dx,dy,age:0})
  p.el.className=kind
  const style=p.el.style
  style.width=size+'px';style.height=(kind==='wake'?3:size)+'px'
  paint(p)
 }
 function paint(p){
  const u=p.age/p.life,bubble=p.el.className==='pearl'
  const x=p.x+p.dx*u+(bubble?6*Math.sin(8*u):0)
  const scale=p.el.className==='ripple'||p.el.className==='arrival'?.32+u*1.5:.75+u*.45
  p.el.style.transform='translate('+x+'px,'+(p.y+p.dy*u)+'px) translate(-50%,-50%) scale('+scale+')'
  p.el.style.opacity=(1-u*u)*.88
 }
 function bubbles(x,y){
  for(let i=0;i<3;i++)emit('pearl',x+i*5,y-i*6,6+i*3,1.55+i*.26,12-i*10,-68-i*21)
 }
 return {
  splash(x,y,kind='ripple'){
   emit(kind,x,y,58,.72,0,0)
   bubbles(x,y)
  },
  trail(f,dt){
   const v=f.visit
   if(v&&!v.sent&&v.age>.32){
    v.sent=true
    const x=f.cx+v.side*f.dw*.32,y=f.cy-f.dh*.26
    switch(f.species){
     case 'octopus':
      for(let i=0;i<3;i++)emit('ink',x,f.cy+i*4,6+i*2,1.35,v.side*(14+i*9),-48+i*9)
      break
     case 'jellyfish':case 'starfish':
      emit('glint',x,y,13,1.25,v.side*8,-28)
      emit('glint',x-v.side*16,y+7,8,.96,0,-18)
      break
     case 'shark':
      for(const offset of [-6,6])emit('wake',f.cx-f.d*f.dw*.41,f.cy+offset,30,.72,-36*f.d,offset)
      break
     case 'turtle':
      for(const side of [-1,1])emit('pearl',f.cx,f.cy+side*f.dh*.33,9,1,-24*f.d,-12)
      break
     case 'fish':emit('pearl',x,y,10,1,v.side*16,-30)
    }
   }
   if(f.turn||f.species==='starfish')return
   f.wait=(f.wait??(f.id*.73%3))-dt
   if(f.boost&&f.wait>.12)f.wait=0
   if(f.wait>0)return
   const side=f.species==='fish'||f.species==='shark'||f.species==='turtle'
   if(f.boost){
    emit('wake',f.cx-f.d*f.dw*.43,f.cy,22,.45,-24*f.d,3)
    f.wait=.12
   }else{
    bubbles(f.cx+(side?f.d*f.dw*.41:0),f.cy-f.dh*(side?.05:.38))
    f.wait=3.9+f.id%4*.68
   }
  },
  tick(dt){
   if(!dt)return
   for(const p of pool)if(p.life){
    p.age+=dt
    if(p.age>=p.life){p.life=0;p.el.className='';p.el.style.opacity=0}
    else paint(p)
   }
  },
  clear(){for(const p of pool)p.el.remove();pool.length=0}
 }
}
