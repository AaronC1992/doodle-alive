export const names={fish:'Fish',shark:'Shark',jellyfish:'Jellyfish',octopus:'Octopus',starfish:'Starfish',turtle:'Sea turtle'}
export const directional=s=>['fish','shark','turtle'].includes(s)

const N=80
// Project the trimmed alpha onto a fixed grid. Flood the exterior so a closed
// crayon outline and a painted body have the same silhouette. Never edit RGBA.
function silhouette({data,width,height}){
 const stride=N+2,grid=new Uint8Array(stride*stride)
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  if(data[(y*width+x)*4+3]<64)continue
  for(let j=Math.floor(y*N/height);j<Math.ceil((y+1)*N/height);j++){
   const start=(j+1)*stride+1
   grid.fill(1,start+Math.floor(x*N/width),start+Math.ceil((x+1)*N/width))
  }
 }
 const queue=[0]
 grid[0]=2
 for(let i=0;i<queue.length;i++){
  const p=queue[i]
  for(const q of [p-1,p+1,p-stride,p+stride])if(grid[q]===0){grid[q]=2;queue.push(q)}
 }
 return (x,y)=>x>=0&&x<N&&y>=0&&y<N&&grid[(y+1)*stride+x+1]!==2
}

function profiles(inside){
 return Array.from({length:N},(_,y)=>{
  let first=N,last=-1,count=0,runs=0,ink=false
  for(let x=0;x<N;x++){
   const on=inside(x,y)
   if(on){
    if(!ink)runs++
    first=Math.min(first,x);last=x;count++
   }
   ink=on
  }
  return {span:Math.max(0,last-first+1)/N,fill:count/N,runs,top:first/N}
 })
}
const mean=a=>a.reduce((sum,x)=>sum+x,0)/a.length
const band=(rows,key,a,b)=>mean(rows.slice(Math.round(a*N),Math.round(b*N)).map(r=>r[key]))

// Count long, separated arms around the centre, independent of rotation.
function fiveArms(inside){
 const rays=Array.from({length:120},(_,i)=>{
  const angle=i*Math.PI/60
  for(let r=1;r<=56;r++){
   if(!inside(Math.floor(40+r*Math.cos(angle)),Math.floor(40+r*Math.sin(angle))))return r
  }
  return 56
 })
 const meanRadius=mean(rays)*1.15
 if(Math.min(...rays)<9||Math.max(...rays)<meanRadius*1.12)return false
 const long=rays.map((r,i)=>(r+rays[(i+119)%120]+rays[(i+1)%120])/3>meanRadius)
 const tips=long.flatMap((v,i)=>v&&!long[(i+119)%120]?[i]:[])
 return tips.length===5&&tips.every((p,i)=>(tips[(i+1)%5]-p+120)%120>=15)
}

// Confidence is a gate, not a probability. Require corroborating landmarks,
// abstain on weak/ambiguous proportions or conflicting matches. Upright views,
// side-on swimmers and top-down turtles work best. No colour or file metadata.
export function recognize(image){
 const {width,height}=image,r=width/height
 if(Math.min(width,height)<12||r<.32||r>5)return null
 const inside=silhouette(image),rows=profiles(inside),cols=profiles((x,y)=>inside(y,x))
 const area=band(rows,'fill',0,1)
 if(area<.17||area>.84||!inside(40,32))return null
 const body=band(rows,'fill',.4,.6)
 if(r>.64&&r<1.52&&area<.59&&body<.83&&fiveArms(inside))return 'starfish'
 const matches=[]
 const crown=band(rows,'span',.19,.44),arms=band(rows,'span',.68,.91)
 const strands=band(rows,'runs',.68,.91)
 if(r<1.65&&strands>=2.35&&band(rows,'runs',.18,.39)<1.45&&crown>.36){
  if(crown>.82&&arms<crown*1.03&&band(rows,'fill',.65,.9)<.61)matches.push('jellyfish')
  else if(arms>crown*1.12&&arms>.74)matches.push('octopus')
 }
 if(r>.88){
  // Paired projecting flippers plus a solid shell and a narrower head.
  const lobes=Math.max(band(rows,'runs',.08,.24),band(rows,'runs',.76,.92))
  const end=Math.min(band(cols,'span',.04,.14),band(cols,'span',.86,.96))
  let tail=false
  // Tail fans out beyond a narrow waist. A shark also needs a lean trunk
  // and a high dorsal fin. Leave intermediate profiles for the child.
  for(const side of [cols,cols.slice().reverse()]){
   const fan=band(side,'span',.03,.12)
   const waist=Math.min(...side.slice(9,27).map(c=>c.span))
   const trunk=band(side,'span',.34,.78)
   if(fan<.32||waist<.025||waist>trunk*.6||fan-waist<.14||trunk-waist<.17)continue
   tail=true
   const dorsal=band(side,'top',.68,.8)-Math.min(...side.slice(24,53).map(c=>c.top))
   if(r>1.4&&trunk/r<.37&&dorsal>.22)matches.push('shark')
   else if(trunk/r>.35||dorsal<.14&&r<2.65)matches.push('fish')
  }
  if(!tail&&lobes>=1.7&&body>.8&&end<.52&&strands<2.35)matches.push('turtle')
 }
 return matches.length===1?matches[0]:null
}
