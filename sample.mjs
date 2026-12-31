export function sample(kind='fish'){if(kind!=='fish')return creatureSample(kind);const c=document.createElement('canvas');c.width=600;c.height=400;const g=c.getContext('2d');g.fillStyle='#f9f4e7';g.fillRect(0,0,600,400);g.strokeStyle='#e6ded0';g.lineWidth=1;for(let y=35;y<400;y+=32){g.beginPath();g.moveTo(0,y);g.lineTo(600,y);g.stroke()}g.lineJoin='round';g.lineCap='round';function path(points,fill){g.beginPath();g.moveTo(...points[0]);for(let i=1;i<points.length;i++)g.lineTo(...points[i]);g.closePath();g.fillStyle=fill;g.fill();g.strokeStyle='#493c58';g.lineWidth=8;g.stroke()}
 path([[205,195],[86,105],[115,193],[84,277]],'#f58d86');path([[246,110],[310,67],[346,125]],'#f7b95a');path([[249,280],[299,333],[337,281]],'#f7b95a');g.beginPath();g.ellipse(329,196,154,91,0,0,2*Math.PI);g.fillStyle='#ffcf6a';g.fill();g.lineWidth=8;g.strokeStyle='#493c58';g.stroke();g.strokeStyle='#ec8d78';g.lineWidth=15;for(let x=236;x<355;x+=42){g.beginPath();g.moveTo(x,132);g.quadraticCurveTo(x-20,190,x,259);g.stroke()}g.beginPath();g.arc(421,174,19,0,2*Math.PI);g.fillStyle='white';g.fill();g.strokeStyle='#493c58';g.lineWidth=5;g.stroke();g.beginPath();g.arc(426,174,8,0,2*Math.PI);g.fillStyle='#493c58';g.fill();g.beginPath();g.arc(436,215,17,.2,2.8);g.stroke();g.fillStyle='#ed9a87';g.beginPath();g.ellipse(405,213,15,8,0,0,2*Math.PI);g.fill();return c}

function creatureSample(kind){
 const c=document.createElement('canvas');c.width=600;c.height=400
 const g=c.getContext('2d');g.fillStyle='#f9f4e7';g.fillRect(0,0,600,400)
 g.lineWidth=1;g.strokeStyle='#e6ded0'
 for(let y=35;y<400;y+=32){g.beginPath();g.moveTo(0,y);g.lineTo(600,y);g.stroke()}
 g.translate(100,32);g.scale(3.9,3.9)
 g.lineJoin=g.lineCap='round';const ink='#493c58'
 function fill(d,color,width=2.2){const p=new Path2D(d);g.fillStyle=color;g.fill(p);g.strokeStyle=ink;g.lineWidth=width;g.stroke(p)}
 function line(d,color=ink,width=2){g.strokeStyle=color;g.lineWidth=width;g.stroke(new Path2D(d))}
 function dot(x,y,r,color){g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle=color;g.fill()}
 function eyes(x,y,pair=true){dot(x,y,4,'#fffdf8');dot(x+1,y,2.5,ink);if(pair){dot(x+22,y,4,'#fffdf8');dot(x+23,y,2.5,ink)}}
 function smile(x,y){line('M'+(x-5)+' '+y+' Q'+x+' '+(y+7)+' '+(x+5)+' '+y)}
 if(kind==='shark'){
  fill('M25 44L5 24Q9 38 11 44L5 65L26 54Q45 62 69 60Q94 59 100 43Q88 28 67 28L46 7L45 30Q32 31 25 44Z','#82beec')
  fill('M26 54Q63 62 97 48Q79 75 26 54Z','#fff4dd',1.6)
  fill('M60 52L43 73L44 55Z','#72a6dc')
  line('M54 36l-3 8m9-9-3 9m9-7-2 7');eyes(79,38,false);smile(89,48)
 }else if(kind==='jellyfish'){
  const strands=['M27 43Q15 57 28 73','M42 43Q52 59 38 82','M57 43Q46 60 58 76','M73 43Q85 64 71 80']
  for(const d of strands){line(d,ink,8);line(d,'#f49bc7',4.6)}
  fill('M14 45C13 15 31 6 51 6C73 6 91 17 89 45Q85 57 73 47Q63 58 52 47Q40 58 30 47Q19 57 14 45Z','#f7add5')
  line('M28 24Q33 16 43 15','#fff3f5',4);eyes(39,34);smile(50,43);dot(31,42,2.8,'#e887b1');dot(69,42,2.8,'#e887b1')
 }else if(kind==='octopus'){
  const arms=['M37 44Q12 64 5 48','M37 49Q8 68 17 75','M42 50Q15 82 31 79','M46 48Q36 81 44 83','M53 48Q60 79 54 81','M61 47Q82 75 69 78','M63 43Q100 70 86 76','M65 38Q92 60 98 48']
  for(const d of arms){line(d,ink,10);line(d,'#bd9be9',6)}
  fill('M25 42C19 0 83 0 79 42Q78 58 52 59Q25 59 25 42Z','#c69cf0')
  line('M34 22Q39 15 47 15','#f4eaff',4);eyes(40,34);smile(51,44);dot(32,43,3,'#ed91b5');dot(72,43,3,'#ed91b5')
 }else if(kind==='starfish'){
  fill('M42 27Q50 5 53 6Q58 6 64 27Q94 21 98 32Q100 37 74 51Q94 77 83 81Q78 83 53 65Q25 83 20 79Q13 74 31 51Q5 39 7 32Q11 24 42 27Z','#f7a16e')
  for(const [x,y,r] of [[52,17,2],[23,35,2.5],[78,35,2.5],[32,68,2],[73,68,2],[40,31,1.6],[63,31,1.6]])dot(x,y,r,'#ffe2a4')
  eyes(41,43);smile(52,53);dot(33,51,3,'#e87f77');dot(71,51,3,'#e87f77')
 }else if(kind==='turtle'){
  fill('M28 33Q5 9 8 26Q11 38 25 43Z','#9cdbb3')
  fill('M30 52Q8 77 12 78Q25 83 39 58Z','#88d7a6')
  fill('M59 30Q72 4 79 16Q86 23 72 40Z','#9cdbb3')
  fill('M65 54Q84 79 75 81Q64 86 54 58Z','#88d7a6')
  fill('M16 46L3 51L16 55Z','#88d7a6')
  fill('M65 38Q77 15 93 25Q108 40 93 53Q83 58 65 52Z','#9cdbb3')
  fill('M15 50Q10 13 43 13Q69 13 74 48Q52 70 15 50Z','#67b894')
  fill('M29 26L46 19L61 29L58 45L43 54L28 43Z','#44a283',1.7)
  line('M29 26L19 26M28 43L15 48M43 54L43 61M58 45L70 50M61 29L68 25')
  eyes(89,35,false);smile(94,45)
 }
 return c
}
