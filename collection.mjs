import {names} from './species.mjs'
const limit=24
function open(){
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open('doodle-alive',1)
  req.onupgradeneeded=()=>req.result.createObjectStore('drawings',{autoIncrement:true})
  req.onerror=req.onblocked=()=>reject()
  req.onsuccess=()=>resolve(req.result)
 })
}
async function transact(mode,action){
 const db=await open()
 try{
  return await new Promise((resolve,reject)=>{
   const tx=db.transaction('drawings',mode)
   tx.onabort=()=>reject(tx.error)
   const request=action(tx.objectStore('drawings'),tx)
   tx.oncomplete=()=>resolve(request?.result)
  })
 }finally{db.close()}
}
async function read(blob){
 if(!(blob instanceof Blob)||blob.type!=='image/png'||blob.size>5*1024*1024)throw Error()
 const header=new DataView(await blob.slice(0,24).arrayBuffer())
 if(header.getUint32(0)!==0x89504e47||header.getUint32(16)>1024||header.getUint32(20)>1024)throw Error()
 const bitmap=await createImageBitmap(blob)
 const c=document.createElement('canvas')
 c.width=bitmap.width;c.height=bitmap.height
 c.getContext('2d').drawImage(bitmap,0,0);bitmap.close()
 return c
}

export function collection($,tank){
 const gallery=$('gallery'),forget=$('forget'),note=msg=>$('storage').textContent=msg
 let generation=0,busy=false
 function card(key,c,heading=1,species='fish'){
  const row=document.createElement('div'),del=document.createElement('button')
  row.className='saved'
  if(c){
   const again=document.createElement('button')
   again.className='secondary again';again.innerHTML='<svg aria-hidden="true"><use href="#art-'+species+'"/></svg> Let it swim!'
   c.setAttribute('aria-label',names[species])
   again.onclick=()=>{$('library').close();tank.add(c,heading,species)}
   row.append(c,again)
  }else row.append('Unreadable drawing')
  del.className='secondary';del.innerHTML='<svg aria-hidden="true"><use href="#bin"/></svg> Delete'
  del.onclick=async()=>{
   if(!confirm('Delete this saved drawing from this browser?'))return
   try{
    await transact('readwrite',s=>s.delete(key));await refresh()
   }catch{note('Could not delete. Try again.')}
  }
  row.append(del);return row
 }
 async function refresh(){
  const version=++generation
  try{
   const keys=await transact('readonly',s=>s.getAllKeys())
   const rows=await Promise.all(keys.reverse().map(async key=>{
    const entry=await transact('readonly',s=>s.get(key));const blob=entry instanceof Blob?entry:entry?.blob
    return card(key,await read(blob).catch(()=>null),entry?.heading===-1?-1:1,
     Object.keys(names).includes(entry?.species)?entry.species:'fish')
   }))
   if(version!==generation)return
   gallery.replaceChildren(...rows);forget.disabled=!rows.length
   note(!rows.length?'Save a drawing to play with it again.':rows.length>=limit?'Collection full. Delete a drawing to make room.':'')
   tank.update()
  }catch{note('Cannot open saved drawings. You can still play.')}
 }
 forget.onclick=async()=>{
  if(!confirm('Delete ALL saved drawings in this browser? This cannot be undone.'))return
  try{await transact('readwrite',s=>s.clear());await refresh()}
  catch{note('Could not clear the collection. Try again.')}
 }
 refresh()
 return {
  get busy(){return busy},
  async save(c,heading=1,species='fish'){
   busy=true
   try{
    const blob=await new Promise(resolve=>c.toBlob(resolve,'image/png'))
    if(!blob)throw Error()
    await transact('readwrite',(s,tx)=>{
     const count=s.count()
     count.onsuccess=()=>{if(count.result>=limit)tx.abort();else s.add({blob,heading:heading===-1?-1:1,species})}
    })
    await refresh()
    return 'Saved in My drawings on this device.'
   }catch{return 'Could not save. Check browser storage or make room in My drawings.'}
   finally{busy=false}
  }
 }
}
