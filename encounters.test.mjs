import test from 'node:test'
import assert from 'node:assert/strict'
import {steer,stepTime} from './shoal.mjs'
import {advance,render} from './motion.mjs'

const make=(species,id,x)=>({species,id,x,d:1,turn:0,edge:.1,speed:.09,
 time:id*.74,y:.65,cy:species==='starfish'?350:260,dw:106,dh:74})
const cases=[
 ['fish','turtle','tag',g=>g.rate<1],
 ['fish','octopus','peek',g=>g.tempo>1&&g.rate<.3],
 ['shark','fish','race',g=>g.rate>1.8],
 ['shark','shark','cruise',g=>g.bob===-23],
 ['shark','shark','bank',g=>g.rate<.5&&g.bob===-36],
 ['jellyfish','jellyfish','duet',g=>Math.abs(g.bob)>3],
 ['jellyfish','turtle','shy',g=>g.slide<0&&g.bob<0],
 ['octopus','fish','wave',g=>g.rate<.2&&g.bob<0],
 ['octopus','starfish','bow',g=>g.slide>0&&g.bob>18],
 ['starfish','starfish','rock',g=>g.slide<0&&Math.abs(g.roll)>1],
 ['starfish','octopus','salute',g=>g.slide>0&&g.roll>0],
 ['turtle','turtle','paddle',g=>g.tempo>1.4],
 ['turtle','jellyfish','glide',g=>g.tempo<.4&&g.rate<.3],
 ['turtle','fish','escort',g=>g.bob<0&&g.rate<.8]
]
for(const [s,other,kind,check] of cases)test(s+' with '+other+' — '+kind,()=>{
 const a=make(s,1,.4),b=make(other,2,kind==='escort'?.28:.52)
 if(kind==='bank')b.d=-1
 const all=[a,b],step=()=>steer(all,.05,800,400)
 const cy=b.cy;b.cy=5;step();assert(!a.visit)
 b.cy=cy;step()
 assert.equal(a.visit?.kind,kind)
 const length=a.visit.length
 for(let i=0;i<Math.floor(length*(kind==='peek'?7.6:9));i++)step()
 const frozen=structuredClone(all)
 steer(all,0,800,400)
 assert.deepEqual(all,frozen)
 assert(check(a.gesture)&&a.gesture.k>.88)
 const idle={...a,gesture:null,visit:null}
 const pose=advance(a,.04,a.edge),normal=advance(idle,.04,idle.edge)
 assert.notDeepEqual([pose,a.x,a.time],[normal,idle.x,idle.time])
 if(s==='starfish')assert(pose.bob===0&&Math.abs(pose.roll)<=9)
 if(['wave','paddle','duet'].includes(kind)){
  function raster(f){
   const calls=[]
   const ctx={canvas:{width:s==='octopus'?320:368},clearRect(){},drawImage(img,...args){
    const [x,y,w,h]=args.slice(-4)
    assert(x>=0&&y>=0&&x+w<=this.canvas.width&&y+h<=188)
    calls.push(args)
   }}
   render(ctx,{width:300,height:260},s,1,a.time,false,f)
   return calls
  }
  assert.notDeepEqual(raster(a),raster(idle))
 }
 for(let i=0;i<70&&a.visit;i++)step()
 assert(!a.visit&&a.rest>2)
 for(let i=0;i<30;i++)step()
 assert(!a.visit)
})
test('removed partner releases independently, rest expires, escape interrupts tag',()=>{
 const a=make('fish',1,.4),b=make('turtle',2,.52)
 steer([a,b],.03,800,400)
 assert.equal(a.visit.kind,'tag')
 steer([a],.03,800,400)
 assert(!a.visit&&a.rest&&b.visit)
 for(let i=0;i<125;i++)steer([a,b],.05,800,400)
 assert.equal(a.visit.kind,'tag')
 steer([a,b,make('shark',3,.31)],.03,800,400)
 assert(a.boost&&!a.visit&&!a.school)
})
test('no race towards wall or distant floor greeting',()=>{
 const a=make('shark',1,.68),b=make('fish',2,.82)
 steer([a,b],.03,800,400)
 assert(!a.visit&&b.boost)
 const star=make('starfish',3,.5),oct=make('octopus',4,.52)
 oct.cy=212
 steer([oct,star],.03,800,400)
 assert(!star.visit&&!oct.visit)
})
test('eight swimmers give identical trajectories in reverse order across stalls',()=>{
 const all=['fish','shark','turtle','octopus','starfish','jellyfish','fish','starfish'].map((s,i)=>make(s,i+1,.23+i*.07))
 const reverse=structuredClone(all).reverse()
 for(let i=0;i<600;i++){
  const dt=stepTime(i%5?.03:60)
  for(const group of [all,reverse]){
   steer(group,dt,800,400)
   for(const f of group){
    const x=f.x,d=f.d
    const pose=advance(f,dt,f.edge)
    if(f.species!=='starfish')f.cy=f.y*400+pose.bob
    assert(f.x>=.1&&f.x<=.9&&Math.abs(f.x-x)<=dt*.551)
    if(['fish','shark','turtle'].includes(f.species))assert((f.x-x)*d>=0)
   }
  }
  assert.deepEqual(all,[...reverse].reverse())
 }
})
test('peek turns once and releases, then swims head first',()=>{
 const a=make('fish',1,.32),b=make('octopus',2,.52)
 let turns=0
 for(let i=0;i<49;i++){
  const was=a.turn
  steer([a,b],.05,800,400)
  if(!was&&a.turn)turns++
  advance(a,.05,a.edge)
 }
 assert.equal(turns,1)
 assert(a.d===-1&&!a.turn&&a.rest&&!a.visit)
})
