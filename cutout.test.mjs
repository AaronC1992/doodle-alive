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
