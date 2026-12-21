import {PDFDocument} from 'pdf-lib'
import {number,money,date} from './data'
export async function generate(o){
 const pdf=await PDFDocument.create(),pages=[],navy='#1E3A5F',blue='#2F6FED',ink='#1F2937'
 const c=document.createElement('canvas');c.width=1530;c.height=1980
 const g=c.getContext('2d');g.scale(2.5,2.5)
 const font=(size,bold)=>g.font=(bold?'bold ':'')+size+'px Arial, sans-serif'
 const text=(s,x,y,size=12,bold=false,color=ink,align='left',width=540)=>{
 font(size,bold);g.textAlign=align;g.fillStyle=color;g.fillText(s,x,y,width)
 }
 function rect(x,y,w,h,color){g.fillStyle=color;g.fillRect(x,y,w,h)}
 function lines(s,width,size){
 font(size,false)
 return s.split(/\r\n?|\n/).flatMap(row=>{
 const out=[];let line=''
 for(const token of row.split(/(\s+)/)){
 if(line&&g.measureText(line+token).width>width){out.push(line);line=''}
 for(const ch of token){
 if(g.measureText(line+ch).width>width){out.push(line);line=''}
 line+=ch
 }}
 return [...out,line]
 })
 }
 let y,draw
 function start(){
 draw=[];pages.push(draw)
 draw.push(()=>{rect(0,0,612,792,'white');text('WORK ORDER',36,53,25,true,navy);text(number(o.id),576,53,18,true,navy,'right');text(o.worker,36,78,13,true,ink,'left',330);text(date(o.date),576,78,12,false,ink,'right');rect(36,90,540,2,blue)})
 y=109
 }
 function block(h,fn){
 if(y+h>744)start()
 const top=y;draw.push(()=>fn(top));y+=h
 }
 start()
 const cols=[o.date.split('-').slice(1).join('/')+'/'+o.date.slice(0,4),o.place,o.workers.join(', ')].map((s,i)=>lines(s,[90,205,195][i],11))
 for(let i=0;i<Math.max(...cols.map(x=>x.length));i++){
 const head=!i||y+17>744
 block(head?42:17,t=>{
 if(head){rect(36,t,540,25,navy);['Date','Building / Location','Workers on job'].forEach((s,j)=>text(s,[44,149,372][j],t+17,11,true,'white'));t+=25}
 rect(36,t,540,17,'#F1F5FA');cols.forEach((a,j)=>text(a[i]||'', [44,149,372][j],t+13,11))
 })
 }
 if(y+55>744)start()
 block(37,t=>text('Description',36,t+26,16,true,navy))
 for(const line of lines(o.description,539,12))block(16,t=>text(line,36,t+12))
 block(61,t=>{
 rect(36,t+13,540,42,'#E7F0FF')
 if(o.mode==='Flat charge')text('Total Charge: '+money(o.total),49,t+40,16,true,navy)
 else{ text('Total Hours: '+o.hours,49,t+40,13,true,navy);text('Total Material: '+money(o.material),562,t+40,13,true,navy,'right')}
 })
 for(const k of ['Before','After']){
 for(let i=0;i<o[k].length;i+=2){
 const head=i===0||y+162>744
 block(head?194:162,async t=>{
 if(head){text(k+' Photos',36,t+22,16,true,navy);t+=32}
 for(let j=0;j<2&&o[k][i+j];j++){
 const img=new Image();img.src=o[k][i+j];await img.decode()
 const r=Math.min(264/img.width,133/img.height),x=168+j*276
 rect(x-132,t,264,133,'#F5F7FA')
 g.drawImage(img,x-img.width*r/2,t+(133-img.height*r)/2,img.width*r,img.height*r)
 text(k+' '+(i+j+1),x,t+148,10,false,ink,'center')
 }
 })
 }}
 const stamp=new Date().toLocaleString('en-US'),images=[]
 for(const [i,ops] of pages.entries()){
 for(const op of ops)await op()
 rect(36,754,540,1,blue);text('Page '+(i+1)+' of '+pages.length,36,772,10);text('Generated '+stamp,576,772,10,false,ink,'right')
 const src=c.toDataURL('image/jpeg',.92);images.push(src)
 const pic=await pdf.embedJpg(src)
 pdf.addPage([612,792]).drawImage(pic,{x:0,y:0,width:612,height:792})
 }
 c.width=0
 const slug=o.place.replace(/['’]/g,'').replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-|-$/g,'')||'Location'
 return {images,file:new File([await pdf.save()],number(o.id)+'_'+o.date+'_'+slug+'.pdf',{type:'application/pdf'})}
}
