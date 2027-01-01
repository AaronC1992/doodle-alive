const {min,max,hypot,sin,cos,PI,sign}=Math
const clamp=(v,n)=>max(-n,min(n,v))
const room=f=>f.d>0?1-f.edge-f.x:f.x-f.edge
// A stable preference per swimmer, from reserved to adventurous.
const curiosity=f=>(f.id*7%13)/12
const reach=(a,b,w)=>min(240,max(115,w*.23,(a.dw+b.dw)*.72)+curiosity(a)*14)

function choose(a,b,dx,h){
 const ahead=dx*a.d>0,parallel=a.d===b.d&&!b.turn
 switch(a.species){
  case 'fish':
   if(a.cool||!ahead)return
   if(b.species==='turtle'&&parallel)return 'tag'
   if(b.species==='octopus')return 'peek'
   break
  case 'shark':
   if(b.species==='shark')return parallel?'cruise':ahead?'bank':null
   if(b.species==='fish'&&ahead&&room(a)>.19&&room(b)>.12&&(!b.cool||b.dash>.55)&&!b.turn&&parallel)return 'race'
   break
  case 'jellyfish':
   if(b.species==='jellyfish')return 'duet'
   if(b.species==='turtle')return 'shy'
   break
  case 'octopus':
   if(b.species==='fish'||b.species==='octopus')return 'wave'
   if(b.species==='starfish'&&a.cy>.55*h)return 'bow'
   break
  case 'starfish':
   if(b.species==='starfish')return 'rock'
   if(['octopus','turtle'].includes(b.species)&&b.cy>.55*h)return 'salute'
   break
  case 'turtle':
   if(b.species==='turtle'&&parallel)return 'paddle'
   if(b.species==='jellyfish')return 'glide'
   if(b.species==='fish'&&!ahead&&parallel&&!b.cool)return 'escort'
 }
}

// Decide from immutable frame inputs. Store IDs, never references to removed drawings.
export function encounters(all,dt,w,h){
 const plans=all.map(a=>{
  const rest=max(0,(a.rest||0)-dt)
  let visit=a.visit
  const distance=b=>hypot((b.cx??b.x*w)-(a.cx??a.x*w),b.cy-a.cy)
  const alarm=a.species==='fish'&&all.some(b=>b.species==='shark'&&distance(b)<min(225,w*.31))
  const blocked=alarm||a.turn||a.cool||room(a)<.04&&['fish','shark','turtle'].includes(a.species)
  let peer
  if(visit){
   peer=all.find(b=>b.id===visit.id)
   if(blocked||!peer||visit.age+dt>=visit.length||distance(peer)>reach(a,peer,w)*1.32||
    visit.kind==='race'&&(room(a)<.13||room(peer)<.09||peer.turn||(peer.x-a.x)*a.d<=0)||
    ['tag','escort','cruise','paddle'].includes(visit.kind)&&(peer.turn||peer.d!==a.d))
    return {rest:6-3*curiosity(a),visit:null}
   visit={...visit,age:visit.age+dt}
  }else{
   if(blocked||rest)return {rest,visit:null}
   let best=Infinity
   for(const b of all){
    if(a===b)continue
    const dist=distance(b)
    if(dist>reach(a,b,w)||dist>best||dist===best&&b.id>peer.id)continue
    const kind=choose(a,b,b.x-a.x,h)
    if(!kind)continue
    best=dist;peer=b
    const side=sign(b.x-a.x)|| (a.id<b.id?1:-1)
    const lane=sign(a.cy-b.cy)|| (a.id<b.id?-1:1)
    const shared=['duet','paddle','rock'].includes(kind)
    const length=(kind==='race'?1.15:2.65)+(shared?0:.55*curiosity(a))
    visit={id:b.id,kind,side,lane,age:0,length,
     beat:(a.id<b.id?a:b).time}
   }
  }
  if(!peer)return {rest,visit:null}
  const {kind,age,length,side,lane,beat}=visit
  const u=age/length,k=sin(PI*u),t=2*PI*u
  const gap=Math.abs(peer.x-a.x)*w
  const toward=clamp((peer.cy-a.cy)*.38,32)
  let rate=1,bob=0,roll=0,tempo=1,slide=null
  switch(kind){
   case 'tag':
    rate=clamp(.52*peer.speed/a.speed+(gap-(a.dw+peer.dw)*.49)/130,1.35)
    bob=toward+7*sin(2*t);break
   case 'peek':
    rate=gap>(a.dw+peer.dw)*.48&&u<.35?1.38:.2
    bob=toward+lane*18*sin(t);tempo=1.6;break
   case 'cruise':
    rate=(1+peer.speed/a.speed)/2
    bob=lane*23;break
   case 'bank':
    bob=lane*36;rate=.42;tempo=1.45;break
   case 'race':
    rate=1.94;tempo=1.85;bob=toward;break
   case 'duet':
    bob=-20*sin(beat+1.7*t);break
   case 'shy':
    slide=side*(u<.38?.02:-.048)
    bob=-24*sin(PI*u);tempo=.64;break
   case 'wave':
    rate=.18;bob=-13+(3+5*curiosity(a))*sin(3*t);break
   case 'bow':
    slide=side*.026;bob=28-8*cos(2*t);tempo=.62;break
   case 'rock':
    roll=side*8.8*sin(3*t);slide=-side*.012;break
   case 'salute':
    roll=side*(5+3.9*sin(5*t));slide=side*.014;break
   case 'paddle':
    rate=(1+peer.speed/a.speed)/2;bob=lane*16+9*sin(2*t);tempo=1.42;break
   case 'glide':
    rate=.21;tempo=.32;bob=16;break
   case 'escort':
    rate=.68;bob=-14+4*cos(2*t);tempo=.75;break
  }
  // After the peek the fish turns through its normal head-facing arc.
  const turn=kind==='peek'&&u>.39&&side===a.d&&1-2*a.edge-room(a)>.09
  return {rest,visit,turn,gesture:{k,t,bob,roll,slide,rate:max(.18,rate),tempo}}
 })
 all.forEach((a,i)=>{
  const plan=plans[i]
  if(plan.turn)a.turn=.46
  a.rest=plan.rest
  a.visit=plan.visit
  // Ease the last offset out even on early departure or removal.
  const fade=a.gesture?.k-dt*3
  a.gesture=plan.gesture??(fade>0?{...a.gesture,k:fade,slide:null,rate:1}:null)
 })
}
