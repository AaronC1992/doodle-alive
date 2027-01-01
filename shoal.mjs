import {encounters} from './encounters.mjs'
const {min,max,abs,hypot,sin}=Math
export const stepTime=(seconds,still=false)=>still||!Number.isFinite(seconds)?0:max(0,min(.05,seconds))

// Read the last displayed centres before moving anyone. No persistent groups.
export function steer(all,dt,w,h){
 dt=stepTime(dt)
 if(!dt||!w||!h)return
 all=[...all].sort((a,b)=>a.id-b.id)
 encounters(all,dt,w,h)
 const previous=all.map(({id,x,cy,dw,dh,d,turn,dash,species,speed})=>({id,x,cy,dw,dh,d,turn,dash,species,speed}))
 for(const f of all){
  if(f.species!=='fish')continue
  f.cool=max(0,(f.cool||0)-dt)
  f.dash=max(0,(f.dash||0)-dt)
  let threat=null,mate=null,near=min(225,w*.31),range=min(260,w*.36)
  let separation=0
  for(const other of previous){
   if(other.id===f.id)continue
   const dx=(other.x-f.x)*w,dy=other.cy-f.cy
   const dist=hypot(dx,dy)
   if(other.species==='shark'&&dist<near){
    threat=other;near=dist
   }
   if(other.species==='shark'||other.species==='starfish')continue
   const gap=(f.dw+other.dw)*.48
   if(abs(dx)<gap&&abs(dy)<(f.dh+other.dh)*.42){
    const crowdedAbove=f.y<=(f.minY??.21)&&other.species!=='fish'
    const away=dy?-Math.sign(dy):f.id<other.id?-1:1
    separation+=(crowdedAbove?1:away)*(1-abs(dx)/gap)
   }
   if(other.species==='fish'&&other.d===f.d&&!other.turn&&!other.dash&&dist<range){
    mate=other;range=dist
   }
  }
  if(threat&&!f.cool){
   const away=Math.sign(f.x-threat.x)||f.d
   const room=away>0?1-f.edge-f.x:f.x-f.edge
   f.lift=f.cy<threat.cy?-1:1
   if(f.y<(f.minY??.21)+.11)f.lift=1
   if(f.y>.61)f.lift=-1
   // At a wall, slip vertically past the shark and turn back into open water.
   const heading=room<.07?-away:away
   if(heading!==f.d&&!f.turn)f.turn=.46
   f.dash=.95;f.cool=3.6
  }
  const join=!threat&&!f.visit&&mate&&!f.turn&&!f.cool&&sin(f.time*1.16)>-.52
  f.school=!!join
  let pace=1,drift=.028*sin(f.time*.87+f.id)
  if(join){
   const lead=(mate.x-f.x)*w*f.d
   const space=(f.dw+mate.dw)*.57
   pace=max(.65,min(1.37,(1+mate.speed/f.speed)/2+
    Math.sign(lead)*.32*(abs(lead)/space-1)))
   drift=max(-.07,min(.07,(mate.cy-f.cy)/h*.65))
  }
  drift+=.14*separation
  f.pace=(f.pace??1)+(pace-(f.pace??1))*dt*3
  const burst=min(1,f.dash*2)
  f.boost=burst
  f.y=min(.73,max(f.minY??.21,f.y+dt*(burst?f.lift*.29*burst:max(-.16,min(.16,drift)))))
 }
}
