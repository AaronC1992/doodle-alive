// Estimate paper brightness at tile centers, ignoring transparent rotation padding.
// Measure how the sheet's tint changes with the light. Some shadows scale
// all three channels, others mostly subtract brightness. Constrain local
// color estimates between those two predictions so ink can't set a new hue.
function paperField(data,w,h,bg,base){
 const tint=bg.map(c=>c-base)
 const energy=tint.reduce((sum,c)=>sum+c*c,0)
 const columns=Math.max(1,Math.floor(w/12)),rows=Math.max(1,Math.floor(h/12))
 const grid=new Float32Array(columns*rows),color=new Float32Array(grid.length),hist=new Uint32Array(256)
 for(let row=0;row<rows;row++)for(let col=0;col<columns;col++){
  hist.fill(0)
  let count=0,projection=0
  for(let y=Math.floor(row*h/rows);y<Math.floor((row+1)*h/rows);y++)
   for(let x=Math.floor(col*w/columns);x<Math.floor((col+1)*w/columns);x++){
    const p=(y*w+x)*4
    if(data[p+3]<=128)continue
    hist[Math.round((data[p]+data[p+1]+data[p+2])/3)]++
    projection+=data[p]*tint[0]+data[p+1]*tint[1]+data[p+2]*tint[2]
    count++
   }
  let level=255,remaining=count*.35
  while(level>0 && (remaining-=hist[level])>0)level--
  const index=row*columns+col
  const light=count?Math.max(base*.46,level):base
  grid[index]=light
  const ratio=light/Math.max(1,base)
  const observed=count&&energy>1?projection/(count*energy):1
  color[index]=Math.max(Math.min(ratio,1),Math.min(Math.max(ratio,1),observed))
 }
 return (x,y,p)=>{
  const u=Math.max(0,Math.min(columns-1,(x+.5)*columns/w-.5))
  const v=Math.max(0,Math.min(rows-1,(y+.5)*rows/h-.5))
  const i=Math.floor(u),j=Math.floor(v),dx=u-i,dy=v-j
  const a=j*columns+i,b=Math.min(rows-1,j+1)*columns+i,right=+(i+1<columns)
  const tl=(1-dy)*(1-dx),tr=(1-dy)*dx,bl=dy*(1-dx),br=dy*dx
  const light=grid[a]*tl+grid[a+right]*tr+grid[b]*bl+grid[b+right]*br
  const k=color[a]*tl+color[a+right]*tr+color[b]*bl+color[b+right]*br
  const r=data[p]-tint[0]*k,g=data[p+1]-tint[1]*k,bv=data[p+2]-tint[2]*k
  return Math.max(light-(r+g+bv)/3,Math.max(r,g,bv)-Math.min(r,g,bv))
 }
}

export function hasAlpha(data){
 for(let p=3;p<data.length;p+=4)if(data[p]===0)return true
 return false
}

export function paperMask(data,w,h,tolerance=55,transparent=hasAlpha(data)){
 const n=w*h,mask=new Uint8Array(n)
 if(transparent){
  for(let j=0;j<n;j++)mask[j]=+(data[j*4+3]>0)
  return mask
 }
 const colors=[[],[],[]]
 // First opaque pixels along each scanline also work for tilted frames.
 function edge(j,step,len){
  while(len-- && data[j*4+3]<128)j+=step
  if(len>=0)for(let c=0;c<3;c++)colors[c].push(data[j*4+c])
 }
 for(let x=0;x<w;x++){edge(x,w,h);edge(n-w+x,-w,h)}
 for(let y=0;y<h;y++){edge(y*w,1,w);edge(y*w+w-1,-1,w)}
 const bg=colors.map(a=>a.sort((x,y)=>x-y)[a.length>>1]??255)
 const base=(bg[0]+bg[1]+bg[2])/3,field=paperField(data,w,h,bg,base)
 const q=new Int32Array(n),strength=new Uint8Array(n)
 let end=0
 // 0 = outside, 1 = mark, 2 = possible paper
 function offer(j){if(mask[j]===2){mask[j]=0;q[end++]=j}}
 for(let j=0;j<n;j++){
  const p=j*4,x=j%w,y=Math.floor(j/w)
  if(data[p+3]<128)continue
  strength[j]=Math.min(255,field(x,y,p))
 }
 // Require support for faint edges but keep strong dots. Four-way paper
 // connectivity keeps diagonal ink outlines closed.
 const strong=tolerance*.42,weak=tolerance*.23
 for(let j=0;j<n;j++){
  const x=j%w,y=Math.floor(j/w),score=strength[j]
  let ink=score>=strong
  if(!ink&&score>=weak){
   // A single weak bump along a dark edge is often paper texture.
   // Keep coherent faint lines and weak bridges across gaps in ink.
   for(let dy=-1;dy<=1&&!ink;dy++)for(let dx=-1;dx<=1;dx++){
    if(!(dx||dy)||x+dx<0||x+dx>=w)continue
    const offset=dy*w+dx,neighbor=strength[j+offset]
    if(neighbor>=weak&&(neighbor<=2*strong||
       (x-dx>=0&&x-dx<w&&strength[j-offset]>=weak))){
     ink=true;break
    }
   }
  }
  mask[j]=ink?1:2
  if(!x||x===w-1||!y||y===h-1)offer(j)
 }
 for(let i=0;i<end;i++){
  const j=q[i],x=j%w
  if(x)offer(j-1)
  if(x<w-1)offer(j+1)
  if(j>=w)offer(j-w)
  if(j<n-w)offer(j+w)
 }
 for(let j=0;j<n;j++)if(mask[j])mask[j]=+(data[4*j+3]>0)
 return mask
}

export function trim(data,w,h,mask){
 let left=w,top=h,right=-1,bottom=-1,count=0
 for(let j=0;j<w*h;j++)if(mask[j]&&data[j*4+3]){
  const x=j%w,y=Math.floor(j/w)
  left=Math.min(left,x);right=Math.max(right,x)
  top=Math.min(top,y);bottom=Math.max(bottom,y);count++
 }
 if(count<Math.max(4,w*h*.0002))return null
 const width=right-left+1,height=bottom-top+1,result=new Uint8ClampedArray(width*height*4)
 const src=new Uint32Array(data.buffer,data.byteOffset,data.length/4),dst=new Uint32Array(result.buffer)
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const j=(y+top)*w+x+left
  if(mask[j]&&data[j*4+3])dst[y*width+x]=src[j]
 }
 return {data:result,width,height,coverage:count/(w*h)}
}

export function extractDrawing(data,w,h,tolerance=55){
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||data.length!==w*h*4)throw new Error('Invalid image')
 return trim(data,w,h,paperMask(data,w,h,tolerance))
}

export function brush(mask,w,h,a,b,r,value){
 const dx=b.x-a.x,dy=b.y-a.y,steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/Math.max(1,r*.4)))
 for(let i=0;i<=steps;i++){
  const cx=a.x+dx*i/steps,cy=a.y+dy*i/steps
  for(let y=Math.max(0,Math.ceil(cy-r));y<=Math.min(h-1,cy+r);y++){
   const span=Math.sqrt(Math.max(0,r*r-(y-cy)**2))
   mask.fill(value,y*w+Math.max(0,Math.ceil(cx-span)),y*w+Math.min(w,Math.floor(cx+span)+1))
  }
 }
}

// Optional only. Look for compact, low-contrast islands surrounded by similar
// paper. Never nominate dark dots, colored details or pieces of a longer line.
export function tinyFlecks(data,w,h,mask){
 const seen=new Uint8Array(mask.length),found=[],queue=new Int32Array(mask.length)
 for(let j=0;j<mask.length;j++){
  if(!mask[j]||seen[j])continue
  let end=1
  queue[0]=j;seen[j]=1
  for(let i=0;i<end;i++){
   const k=queue[i],x=k%w
   for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
    const n=k+dy*w+dx
    if(x+dx>=0&&x+dx<w&&mask[n]&&!seen[n]){
     seen[n]=1;queue[end++]=n
    }
   }
  }
  if(end>4)continue
  const x=j%w
  if(x<2||x>=w-2||j<2*w||j>=w*(h-2))continue
  const p=(j-2*w)*4
  let ok=data[p+3]===255
  for(let i=0;i<end&&ok;i++){
   const k=queue[i],q=k*4
   const r=data[p]-data[q],g=data[p+1]-data[q+1],b=data[p+2]-data[q+2]
   ok=Math.abs(k%w-x)<=1&&k-j<2*w-1&&Math.min(r,g,b)>0&&Math.max(r,g,b)<46&&Math.max(r,g,b)-Math.min(r,g,b)<10
  }
  if(ok)found.push(...queue.subarray(0,end))
 }
 return found
}
