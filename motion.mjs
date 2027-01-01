import {directional} from './species.mjs'

const {sin,cos,min,max}=Math
const speed={fish:1,shark:.76,jellyfish:.16,octopus:.31,starfish:.068,turtle:.52}
export function advance(f,dt,edge){
 const s=f.species
 const boost=f.boost||0
 f.time+=dt*(1+boost*1.45)
 const t=f.time
 const duration=s==='shark'?.84:s==='turtle'?.68:.46
 if(f.turn>0){
  f.turn=max(0,f.turn-dt*(1+boost*2))
  if(!f.turn)f.d*=-1
 }else if(dt){
  const remaining=f.d>0?1-edge-f.x:f.x-edge
  const rhythm=s==='octopus'?.94+.66*sin(t*2.6):
   s==='jellyfish'?1+.34*cos(t):s==='starfish'?1+.62*cos(4*t):
   s==='turtle'?1+.26*cos(1.8*t):s==='shark'?1+.15*cos(2.8*t):
   (f.pace??1)+.13*sin(t*2.25)+3.5*boost
  f.x+=f.d*f.speed*speed[s]*rhythm*dt*min(1,.25+remaining*14)
  if(f.d>0?f.x>=1-edge:f.x<=edge){
   if(directional(s))f.turn=duration
   else f.d*=-1
  }
 }
 f.x=min(1-edge,max(edge,f.x))
 const p=f.turn?1-f.turn/duration:0
 const yaw=180*p*p*(3-2*p)
 switch(s){
  case 'starfish':return {bob:0,roll:5*sin(.86*t)+3.6*sin(4*t),yaw:0}
  case 'jellyfish':return {bob:16*cos(1.7*t)+6*sin(.65*t),roll:0,yaw:0}
  case 'octopus':return {bob:8*cos(2.6*t)+4*sin(t),roll:0,yaw:0}
  case 'shark':return {bob:5*sin(.78*t)+1.5*sin(2.8*t),roll:0,yaw}
  case 'turtle':return {bob:6*cos(1.8*t)+1.5*sin(3.6*t),roll:0,yaw}
  default:return {bob:7*sin(1.4*t)+1.2*sin(4.6*t),roll:0,yaw}
 }
}

// Destination space is 320 x 160 plus 14px vertical and, for horizontal
// paddles and tentacles, 24px side gutters. Only read the original canvas.
export function render(g,image,s,face,t,still){
 const {width:w,height:h}=image
 // Limit bends in screen space even for very tall or wide drawings.
 const side=min(1,2*h/w),vertical=min(1,w/h)
 const pad=(g.canvas.width-320)/2
 g.clearRect(0,0,g.canvas.width,188)
 if(still||s==='starfish'){g.drawImage(image,pad,14,320,160);return}
 if(s==='jellyfish'||s==='turtle'){
  for(let y=0;y<160;y+=2){
   const v=y/160
   let dx,spread
   if(s==='jellyfish'){
    const tip=max(0,(v-.39)/.61)
    dx=side*tip*(15*sin(2*t-5*tip)+4*cos(3*t-7*tip))
    spread=side*(12*sin(1.7*t)+2*sin(3.4*t))*max(0,1-(v/.63)**2)
   }else{
    // Paddle the outer flippers while the shell glides.
    const reach=max(0,(Math.abs(2*v-1)-.28)/.72)**2
    dx=side*face*20*reach*sin(1.8*t-v+.23*sin(1.8*t))
    spread=side*3*reach*cos(1.8*t)
   }
   g.drawImage(image,0,y*h/160,w,h/80,pad+dx-spread,14+y,320+2*spread,2)
  }
  return
 }
 if(s==='octopus'){
  // Keep the join at row 94 while the crown contracts on the jet stroke.
  const pulse=4*vertical*sin(t*2.6)
  g.drawImage(image,0,0,w,h/2,0,14+pulse,320,80-pulse)
 }
 for(let x=0;x<320;x+=4){
  const u=face===1?x/320:1-x/320
  if(s==='octopus'){
   // Adjacent bands share the mantle seam, with phase and tempo varying by arm.
   const bend=vertical*(7*sin(t*2.6+u*17)+3*sin(t*1.9-u*11)+3*sin(t*2.6))
   g.drawImage(image,x*w/320,h/2,w/80,h/2,x,94,4,80+bend)
  }else{
   const dy=vertical*(s==='shark'?(1+11*(1-u)**2)*sin(t*2.8+u*4.1):
    (1.3+12*(1-u)**2)*sin(t*4.6+u*5+.32*sin(t*2.25)))
   g.drawImage(image,x*w/320,0,w/80,h,x,14+dy,4,160)
  }
 }
}
