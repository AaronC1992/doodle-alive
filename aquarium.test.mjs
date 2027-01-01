import test from 'node:test'
import assert from 'node:assert/strict'
import {advance,render} from './motion.mjs'
import {names,directional} from './species.mjs'
import {steer,stepTime} from './shoal.mjs'
import {effects,cap} from './effects.mjs'

const make=(id,x,species='fish')=>({id,x,species,d:1,y:.45,cy:180,dw:110,dh:70,
 edge:.12,speed:.085,time:id*.3,turn:0})
function step(all,seconds,still=false){
 const dt=stepTime(seconds,still)
 steer(all,dt,800,400)
 for(const f of all){
  const pose=advance(f,dt,f.edge)
  f.cy=f.y*400+pose.bob
  assert(f.x>=f.edge&&f.x<=1-f.edge&&f.y>=.21&&f.y<=.73)
  assert(Object.values(f).every(v=>typeof v!=='number'||Number.isFinite(v)))
 }
}
test('nearby companions close gaps, split, and ignore distant or opposite fish',()=>{
 const a=make(1,.25),b=make(2,.48)
 b.cy+=45
 step([a,b],.04)
 assert(a.school&&a.pace>1&&b.pace<1&&a.y>.45)
 b.x=.85
 step([a,b],.04)
 assert(!a.school&&!b.school)
 b.x=.27;b.d=-1;a.y=.44;b.y=.46;a.cy=176;b.cy=184
 step([a,b],.04)
 assert(!a.school&&a.y<b.y)
 b.d=1;a.time=4
 step([a,b],.04)
 assert(!a.school)
})
test('shark overrides alignment, turns and accelerates away, then recovers',()=>{
 const a=make(1,.55),b=make(2,.34),shark=make(3,.65,'shark'),all=[a,b,shark]
 step([a,b],.02);assert(a.school)
 for(let i=0;i<10;i++)step(all,.04)
 assert(!a.school&&a.d===-1&&a.x<.49&&a.boost>.9)
 assert.equal(all.length,3)
 shark.x=.86
 for(let i=0;i<75;i++)step([a],.05)
 assert(!a.boost&&!a.cool&&Math.abs(a.pace-1)<.01)
})
test('mixed tank keeps moving through walls, short frames and long gaps',()=>{
 const all=[...Object.keys(names),'fish','fish'].map((s,i)=>make(i+1,.88,s))
 const travel=all.map(()=>0)
 for(let i=0;i<2400;i++){
  const before=all.map(f=>f.x)
  step(all,i%3===0?.004:i%3===1?40:.033)
  all.forEach((f,j)=>travel[j]+=Math.abs(f.x-before[j]))
 }
 assert(travel.every(x=>x>.15))
 assert.equal(all.length,8)
})
test('pause and reduced motion freeze interaction clocks',()=>{
 const all=[make(1,.3),make(2,.36,'shark')]
 step(all,.03)
 const frozen=structuredClone(all)
 step(all,9,true)
 assert.deepEqual(all,frozen)
 assert.equal(stepTime(Infinity),0)
 assert.equal(stepTime(90),.05)
})
test('every raster stays padded and facing survives a turn at extreme ratios',()=>{
 for(const s of Object.keys(names))for(const face of [-1,1]){
  const f=make(1,.88,s)
  for(let i=0;i<24;i++)advance(f,.05,.12)
  if(directional(s))assert.equal(f.d*face,-face)
  for(const width of [3,401,5000]){
   const image={width,height:213},canvas={width:['turtle','jellyfish'].includes(s)?368:320}
   const g={canvas,clearRect(){},drawImage(src,...args){
    const [x,y,w,h]=args.slice(-4)
    assert(src===image&&x>=0&&y>=0&&x+w<=canvas.width+.001&&y+h<=188)
   }}
   for(let i=0;i<50;i++)render(g,image,s,face,i*.29,false)
  }
 }
})
test('effects pool caps repeated taps, freezes, fades and clears',()=>{
 const nodes=[],fx=effects({append:n=>nodes.push(n)},()=>({style:{},remove(){this.removed=true}}))
 for(let i=0;i<100;i++)fx.splash(i,120)
 assert.equal(nodes.length,cap)
 const first=nodes[0].style.transform
 fx.tick(0);assert.equal(nodes[0].style.transform,first)
 fx.tick(.25);assert.notEqual(nodes[0].style.transform,first)
 fx.tick(3);assert(nodes.every(n=>!n.style.opacity))
 fx.clear();assert(nodes.every(n=>n.removed))
})
