import test from 'node:test'
import assert from 'node:assert/strict'
import {recognize,names,directional} from './species.mjs'
import {advance,render} from './motion.mjs'
import {trim} from './cutout.mjs'

// Independently sketched contours in 100-unit squares. No sample or icon paths.
// Each pair changes anatomy as well as proportions, not just scale or colour.
const sketches={
 fish:[
  [0,23,22,45,36,25,60,15,84,23,100,42,98,58,82,76,61,81,42,77,22,55,2,78,7,51],
  [1,19,26,43,50,29,63,28,77,31,95,42,100,53,90,63,63,70,39,66,25,55,0,74,5,58,6,34]],
 shark:[
  [0,16,19,43,44,36,40,8,57,34,74,35,97,45,100,50,88,58,62,61,48,75,51,61,20,53,3,75,9,50],
  [2,28,22,48,38,42,49,42,53,19,64,40,82,41,100,49,94,56,65,59,58,68,55,60,33,57,22,53,0,69,10,51]],
 jellyfish:[
  [6,46,10,23,21,10,37,4,61,5,79,13,92,31,93,47,81,47,77,93,71,93,72,47,59,48,53,99,46,93,52,47,32,49,28,87,21,86,24,47],
  [16,37,20,19,34,6,52,2,67,11,80,33,81,40,75,42,72,66,77,82,71,86,66,65,69,42,59,43,56,96,51,95,52,41,45,41,39,90,33,89,39,42,27,43,24,75,19,77,22,41]],
 octopus:[
  [21,51,17,32,22,13,42,2,64,4,79,21,82,41,77,57,98,74,98,88,90,86,71,69,80,94,68,98,56,72,52,96,42,98,39,72,23,95,12,90,28,65,4,85,0,74],
  [30,54,24,34,34,15,52,10,69,16,77,32,70,56,94,60,100,79,91,81,68,66,79,84,70,88,54,68,53,90,42,88,43,68,22,86,17,78,30,65,6,77,0,66]],
 starfish:[
  [47,0,63,33,100,38,71,60,84,99,49,77,16,96,27,60,1,34,36,32],
  [18,5,52,25,85,8,75,43,100,67,65,65,49,99,37,67,0,65,28,42]],
 turtle:[
  [2,10,27,26,52,25,71,2,76,9,68,34,79,42,90,36,99,44,98,55,89,62,74,56,68,61,79,88,71,96,48,73,27,72,6,89,1,82,14,62,8,49,15,36],
  [0,35,16,40,8,24,18,19,34,31,51,31,65,13,73,17,67,36,78,44,91,39,100,48,94,58,79,55,69,61,71,81,61,82,51,67,34,68,12,79,7,71,18,60,9,51]]
}
function raster(points,size,left,outline=false){
 const mask=new Uint8Array(size*size),rgba=new Uint8ClampedArray(size*size*4)
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const u=(left?size-x-.5:x+.5)*100/size+.65*Math.sin(y*.14)
  const v=(y+.5)*100/size+.46*Math.cos(x*.27)
  let inside=false
  for(let i=0,j=points.length-2;i<points.length;j=i,i+=2){
   const a=points[i+1],b=points[j+1]
   if((a>v)!==(b>v)&&u<points[i]+(v-a)*(points[j]-points[i])/(b-a))inside=!inside
  }
  if(inside)mask[y*size+x]=1
 }
 for(let i=0;i<mask.length;i++){
  if(outline&&mask[i-1]&&mask[i+1]&&mask[i-size]&&mask[i+size])continue
  rgba.set(left?[221,14,60,255]:[0,135,230,233],i*4)
 }
 return trim(rgba,size,size,mask)
}
for(const [s,drawings] of Object.entries(sketches))test(s+' silhouettes',()=>{
 const results=drawings.flatMap(p=>[raster(p,113,false),raster(p,277,true),raster(p,160,false,true)].map(recognize))
 assert.deepEqual(results,Array(6).fill(s))
})
test('unknown, ambiguous, tiny and blank masks abstain',()=>{
 for(const p of [[0,0,99,0,99,99,0,99],[0,50,50,0,100,50,50,100],
  [50,0,92,20,100,60,72,96,28,96,0,60,8,20],
  [0,0,100,0,100,99,72,99,72,45,58,45,58,99,43,99,43,45,26,45,26,99,0,99]]){
  assert.equal(recognize(raster(p,140,false)),null)
 }
 assert.equal(recognize({width:90,height:90,data:new Uint8Array(90*90*4)}),null)
 assert.equal(recognize(raster(sketches.fish[0],13,false)),null)
})
const state=species=>({species,d:1,x:.4,time:0,speed:.1,turn:0})
test('six distinct paths, bounded travel and only side views turn',()=>{
 const paths=new Set()
 for(const s of Object.keys(names)){
  const f=state(s)
  const pose=advance(f,.25,.14)
  paths.add(f.x)
  if(s==='starfish'){assert.equal(pose.bob,0);assert.notEqual(pose.roll,0)}
  if(s==='jellyfish')assert(pose.bob>12)
  f.x=.86
  advance(f,.05,.14)
  assert.equal(advance(f,.1,.14).yaw>0,directional(s))
  for(let i=0;i<60;i++)advance(f,.03,.14)
  assert(f.x<.86&&f.x>.14&&f.d===-1)
 }
 assert.equal(paths.size,6)
})
function strips(s,time,still=false,face=1){
 const image={width:415,height:307},calls=[]
 const canvas={width:['jellyfish','turtle'].includes(s)?368:320}
 render({canvas,clearRect(){},drawImage(src,...args){
  assert.equal(src,image)
  const [x,y,w,h]=args.slice(-4)
  assert(x>=0&&y>=0&&x+w<=canvas.width+.001&&y+h<=188)
  calls.push([x,y,w,h])
 }},image,s,face,time,still)
 return calls
}
test('bounded original raster, tail orientation, bell, arms, paddles and rigid star',()=>{
 for(const s of Object.keys(names)){
  assert.deepEqual(strips(s,0,true),strips(s,4,true))
  assert.equal(strips(s,0,true).length,1)
  for(let t=0;t<12;t+=.17)strips(s,t)
  assert.equal(JSON.stringify(strips(s,1))===JSON.stringify(strips(s,3)),s==='starfish')
 }
 for(const s of ['fish','shark']){
  const right=strips(s,.4),left=strips(s,.4,false,-1)
  assert(Math.abs(right[0][1]-14)>6&&Math.abs(left[0][1]-14)<2)
 }
 assert.notDeepEqual(strips('shark',1),strips('fish',1))
 const jelly=strips('jellyfish',1),arms=strips('octopus',1),turtle=strips('turtle',1)
 assert(jelly[0][2]>330&&jelly.at(-1)[2]===320&&jelly.at(-1)[0]!==24)
 const [x,y,w,h]=arms[0]
 assert.deepEqual([x,y+h,w],[0,94,320])
 assert.notEqual(h,80)
 assert(arms.slice(1).every(a=>a[1]===94))
 assert(new Set(arms.slice(1).map(a=>Math.round(a[3]))).size>10)
 assert(turtle[0][0]>35&&turtle[40][0]===24)
})
