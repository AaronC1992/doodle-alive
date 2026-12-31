// Estimate paper brightness at tile centers, ignoring transparent rotation padding.
// The upper quartile favors paper over thin marks. Interpolate between centers.
function paperField(data,w,h,base){
 const columns=Math.max(1,Math.floor(w/24)),rows=Math.max(1,Math.floor(h/24))
 const grid=new Float32Array(columns*rows),hist=new Uint32Array(256)
 for(let row=0;row<rows;row++)for(let col=0;col<columns;col++){
  hist.fill(0)
  let count=0
  for(let y=Math.floor(row*h/rows);y<Math.floor((row+1)*h/rows);y++)
   for(let x=Math.floor(col*w/columns);x<Math.floor((col+1)*w/columns);x++){
    const p=(y*w+x)*4
    if(data[p+3]>128){hist[Math.round((data[p]+data[p+1]+data[p+2])/3)]++;count++}
   }
  let level=255,remaining=count*.25
  while(level>0 && (remaining-=hist[level])>0)level--
  grid[row*columns+col]=count?Math.max(base*.52,level):base
 }
 return (x,y)=>{
  const u=Math.max(0,Math.min(columns-1,(x+.5)*columns/w-.5))
  const v=Math.max(0,Math.min(rows-1,(y+.5)*rows/h-.5))
  const i=Math.floor(u),j=Math.floor(v),dx=u-i,dy=v-j
  const a=j*columns+i,b=Math.min(rows-1,j+1)*columns+i,right=+(i+1<columns)
  return (1-dy)*(grid[a]*(1-dx)+grid[a+right]*dx)+dy*(grid[b]*(1-dx)+grid[b+right]*dx)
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
 const base=(bg[0]+bg[1]+bg[2])/3,field=paperField(data,w,h,base)
 const q=new Int32Array(n)
 let end=0
 // 0 = outside, 1 = mark, 2 = possible paper
 function offer(j){if(mask[j]===2){mask[j]=0;q[end++]=j}}
 for(let j=0;j<n;j++){
  const p=j*4,x=j%w,y=Math.floor(j/w)
  const r=data[p]-bg[0],g=data[p+1]-bg[1],b=data[p+2]-bg[2]
  const contrast=field(x,y)-base-(r+g+b)/3
  const chroma=Math.max(r,g,b)-Math.min(r,g,b)
  mask[j]=data[p+3]>=128 && Math.max(contrast,chroma*.9)>tolerance*.42?1:2
  if(!x||x===w-1||!y||y===h-1)offer(j)
 }
 for(let i=0;i<end;i++){
  const j=q[i],x=j%w
  if(x)offer(j-1)
  if(x<w-1)offer(j+1)
  if(j>=w)offer(j-w)
  if(j<n-w)offer(j+w)
 }
 for(let j=0;j<n;j++)if(mask[j])mask[j]=1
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