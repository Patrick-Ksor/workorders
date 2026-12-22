import {openDB} from 'idb'
const db=openDB('work-orders',1,{upgrade(d){d.createObjectStore('orders',{keyPath:'id'});d.createObjectStore('settings')}})
export const number=n=>'WO-'+String(n).padStart(4,'0')
export const money=n=>Number(n).toLocaleString('en-US',{style:'currency',currency:'USD'})
export const woLabel=n=>'WO# '+String(n).padStart(4,'0')
export const costLabel=o=>'Cost: '+(o.mode==='Flat charge'?money(o.total):o.hours+' hr + '+money(o.material)+' materials')
export const date=d=>new Date(d+'T12:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'})
export const today=()=>new Date().toLocaleDateString('sv-SE')
const defaults={name:'',next:1,crew:[]}
export async function read(){
 const t=(await db).transaction(['settings','orders'])
 return {settings:await t.objectStore('settings').get(1)||defaults,orders:(await t.objectStore('orders').getAll()).reverse()}
}
const validId=n=>Number.isSafeInteger(n)&&n>0&&n<1e12
const names=a=>Array.isArray(a)&&a.every(x=>typeof x==='string'&&x.trim()&&x.length<=50)
const amount=x=>/^\d{1,10}(\.\d{1,2})?$/.test(String(x))
export function check(b){
 if(b?.version!==1||!validId(b.settings?.next)||(b.settings.name!==''&&!names([b.settings.name]))||!names(b.settings.crew)||!Array.isArray(b.orders))throw Error('Invalid backup.')
 const seen=new Set()
 for(const o of b.orders){
 if(['auth','cc'].some(k=>k in o&&!names([o[k]]))||!validId(o.id)||seen.has(o.id)||!names([o.worker])||!names(o.workers)||!o.workers.length||
 !/^\d{4}-\d\d-\d\d$/.test(o.date)||!Number.isFinite(Date.parse(o.date))||!o.place.trim()||o.place.length>100||!o.description.trim()||
 !(o.mode==='Flat charge'?amount(o.total):o.mode==='Hours + Materials'&&amount(o.hours)&&amount(o.material))||
 !['Before','After'].every(k=>Array.isArray(o[k])&&o[k].every(p=>typeof p==='string'&&p.startsWith('data:image/jpeg;base64,'))))throw Error('Invalid work order in backup.')
 seen.add(o.id)
 }
}
export async function write(action,value){
 const v=JSON.parse(JSON.stringify(value))
 if(action==='restore')check(v)
 const t=(await db).transaction(['settings','orders'],'readwrite')
 const s=t.objectStore('settings'),o=t.objectStore('orders'),prefs=await s.get(1)||{...defaults}
 if(action==='crew'){
 if(value!==prefs.name&&!prefs.crew.includes(value))prefs.crew.push(value)
 await s.put(prefs,1)
 }else if(action==='save'){
 if(v.id&&!await o.getKey(v.id))throw Error('Order was deleted.')
 if(!v.id){if(!validId(prefs.next+1))throw Error('Number limit reached.');v.id=prefs.next++}
 await o.put(v)
 await s.put(prefs,1)
 }else if(action==='delete')await o.delete(v)
 else if(action==='settings'){
 if(!validId(v.next)||v.next<prefs.next)throw Error('Next number must be at least '+prefs.next+'.')
 await s.put(v,1)
 }else if(action==='restore'){
 await o.clear()
 v.settings.next=Math.max(v.settings.next,prefs.next)
 for(const item of v.orders){await o.add(item);v.settings.next=Math.max(v.settings.next,item.id+1)}
 await s.put(v.settings,1)
 }
 await t.done
 return v
}
export async function compress(file){
 const img=new Image(),url=URL.createObjectURL(file)
 try{
 img.src=url;await img.decode()
 const r=Math.min(1,1600/Math.max(img.width,img.height)),c=document.createElement('canvas')
 c.width=Math.max(1,Math.round(img.width*r));c.height=Math.max(1,Math.round(img.height*r))
 const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height)
 const src=c.toDataURL('image/jpeg',.7);c.width=0
 if(!src.startsWith('data:image/jpeg'))throw Error('Photo compression failed.')
 return src
 }finally{URL.revokeObjectURL(url)}
}

