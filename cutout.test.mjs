import test from 'node:test';import assert from 'node:assert/strict';import{extractDrawing}from'./cutout.mjs';
function image(w,h,b=[255,255,255,255]){const a=new Uint8ClampedArray(w*h*4);for(let i=0;i<w*h;i++)a.set(b,i*4);return a}function paint(a,w,x,y,c=[15,40,70,255]){a.set(c,(y*w+x)*4)}
test('connected paper removed and colored drawing cropped',()=>{const a=image(10,10);for(let y=3;y<7;y++)for(let x=2;x<8;x++)paint(a,10,x,y,[255,80,50,255]);const p=extractDrawing(a,10,10,55);assert.equal(p.width,6);assert.equal(p.height,4);assert.deepEqual([...p.data.slice(0,4)],[255,80,50,255])});
test('closed white interior preserved',()=>{const a=image(12,12);for(let x=3;x<9;x++){paint(a,12,x,3);paint(a,12,x,8)}for(let y=3;y<9;y++){paint(a,12,3,y);paint(a,12,8,y)}const p=extractDrawing(a,12,12,55);assert.equal(p.data[(2*p.width+2)*4+3],255)});
test('blank photo returns no cutout',()=>assert.equal(extractDrawing(image(10,10),10,10,55),null));
test('transparent background stays transparent',()=>{const a=image(10,10,[0,0,0,0]);for(let y=2;y<6;y++)for(let x=2;x<6;x++)paint(a,10,x,y);const p=extractDrawing(a,10,10,55);assert.equal(p.width,4);assert.equal(p.height,4)});
test('invalid dimensions rejected',()=>assert.throws(()=>extractDrawing(new Uint8ClampedArray(4),2,2)));


import {brush,paperMask,trim} from './cutout.mjs'
function shade(ink){
 const a=image(240,144)
 for(let y=0;y<144;y++)for(let x=0;x<240;x++){
  const v=Math.round(247-x*.16-52*Math.exp(-((x-90)**2)/2500)-y*.05)
  const mark=x>=35&&x<200&&y>=63&&y<66
  paint(a,240,x,y,[...ink.map(d=>v-(mark?d:0)),255])
 }
 return a
}
test('smooth gradient and soft shadow on blank paper',()=>{
 assert.equal(extractDrawing(shade([0,0,0]),240,144),null)
})
for(const [name,ink] of [['pencil',[32,32,32]],['crayon',[4,34,10]]]){
 test(name+' crosses a soft shadow with original colors',()=>{
  const a=shade(ink),p=extractDrawing(a,240,144)
  assert.deepEqual([p.width,p.height],[165,3])
  assert.deepEqual(p.data.slice(0,660),a.slice((63*240+35)*4,(63*240+200)*4))
 })
}
test('transparent white artwork, partial alpha and blank PNG',()=>{
 const a=image(20,20,[255,255,255,0])
 assert.equal(extractDrawing(a,20,20),null)
 for(let x=4;x<12;x++)paint(a,20,x,8,[255,255,255,130])
 const p=extractDrawing(a,20,20)
 assert.equal(p.width,8);assert.equal(p.data[3],130)
})
test('brush stroke, hidden RGB removed, restore and undo snapshot',()=>{
 const a=image(32,32,[0,0,0,0])
 for(let x=2;x<30;x++)for(let y=2;y<30;y++)paint(a,32,x,y)
 const m=paperMask(a,32,32),initial=m.slice(),start={x:6,y:8},end={x:26,y:8}
 brush(m,32,32,start,end,2,0)
 const undone=m.slice()
 assert.equal(m[8*32+16],0)
 const p=trim(a,32,32,m),i=(6*28+14)*4
 assert.deepEqual([...p.data.slice(i,i+4)],[0,0,0,0])
 brush(m,32,32,start,end,2,1)
 assert.deepEqual(m,initial)
 m.set(undone);assert.equal(m[8*32+16],0)
})

// Fixed seed so changes in paper leakage and lost strokes are reproducible.
function desk(w,h,marks){
 const data=image(w,h),truth=new Uint8Array(w*h)
 let seed=721
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const u=x/w,v=y/h
  const light=1-.14*u-.34*Math.exp(-(((u-.4)/.14)**2))-.07*v
  const grain=((seed=Math.imul(seed,1664525)+1013904223>>>0)%9)-4
  const rgb=[250,218,167].map(c=>c*light+grain)
  if(marks&&u>.1&&u<.9){
   if(y===Math.floor(h*.33)){truth[y*w+x]=1;rgb.forEach((c,i)=>rgb[i]=c-18)}
   if(Math.abs(y-Math.floor(h*.68))<=1){truth[y*w+x]=1;rgb[1]-=21}
  }
  paint(data,w,x,y,[...rgb,255])
 }
 return {data,truth}
}
for(const marks of [false,true])test('warm grainy shadow, '+(marks?'pencil and pale crayon':'blank'),t=>{
 const w=360,h=216,{data,truth}=desk(w,h,marks)
 const mask=paperMask(data,w,h)
 let lost=0,leaks=0
 for(let i=0;i<mask.length;i++){
  if(truth[i]&&!mask[i])lost++
  if(!truth[i]&&mask[i])leaks++
 }
 t.diagnostic(JSON.stringify({lost,leaks,ink:truth.reduce((a,b)=>a+b)}))
 assert.equal(leaks,0);assert.equal(lost,0)
})
test('1024px mask benchmark',t=>{
 const {data}=desk(1024,1024,true),start=performance.now()
 const mask=paperMask(data,1024,1024)
 t.diagnostic('1024 square mask '+Math.round(performance.now()-start)+' ms')
 assert.equal(mask[337*1024+512],1)
})

import {tinyFlecks} from './cutout.mjs'
test('optional cleanup removes only compact faint islands, leaving distant ink, thin strokes and white eye',()=>{
 const w=150,h=90,a=image(w,h)
 for(let y=25;y<=55;y++)for(let x=20;x<=50;x++)
  if(x===20||x===50||y===25||y===55)paint(a,w,x,y)
 const grey=[224,224,224,255]
 for(let x=70;x<=73;x++)paint(a,w,x,50,grey)
 for(const [x,y] of [[90,15],[91,15],[90,16],[91,16],[66,80]])paint(a,w,x,y,grey)
 paint(a,w,130,70)
 paint(a,w,133,73,[255,225,255,255])
 const mask=paperMask(a,w,h),original=mask.slice()
 const ids=tinyFlecks(a,w,h,mask)
 assert.equal(ids.length,5)
 for(const i of ids)mask[i]=0
 assert.equal(mask[15*w+90],0);assert.equal(mask[80*w+66],0)
 for(const [x,y] of [[130,70],[133,73],[72,50],[35,40]])assert.equal(mask[y*w+x],1)
 assert.equal(original[15*w+90],1)
})
test('cropped tilted paper ignores transparent corners and retains diagonal enclosed white',()=>{
 const w=101,h=85,a=image(w,h,[0,0,0,0])
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const d=Math.abs(x-50)+Math.abs(y-42)
  if(d<65)paint(a,w,x,y,d===18?[30,60,90,255]:[245,232,219,255])
 }
 const mask=paperMask(a,w,h,55,false)
 const p=trim(a,w,h,mask)
 assert.deepEqual([p.width,p.height],[37,37])
 assert.equal(mask[0],0);assert.equal(mask[42*w+50],1)
 assert.deepEqual([...p.data.slice(72,76)],[30,60,90,255])
})

test('warm paper under a neutral shadow with faint diagonal pencil',()=>{
 const w=360,h=216,a=image(w,h)
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const shadow=80*Math.exp(-(((x-170)/60)**2))
  const d=shadow+(x===y?18:0)
  paint(a,w,x,y,[250-d,218-d,167-d,255])
 }
 const mask=paperMask(a,w,h)
 assert.equal(mask.reduce((a,b)=>a+b),h)
 for(let y=0;y<h;y++)assert.equal(mask[y*w+y],1)
})

test('isolated weak edge bumps drop out without breaking a faint extension or bridge',()=>{
 const w=80,h=50,a=image(w,h),pencil=[237,237,237,255]
 for(let x=10;x<70;x++)paint(a,w,x,25)
 for(let x=15;x<65;x+=5)paint(a,w,x,24,pencil)
 paint(a,w,32,25,pencil)
 for(let x=70;x<76;x++)paint(a,w,x,25,pencil)
 const mask=paperMask(a,w,h)
 assert.equal(mask.reduce((a,b)=>a+b),66)
 for(let x=10;x<76;x++)assert.equal(mask[25*w+x],1)
})
