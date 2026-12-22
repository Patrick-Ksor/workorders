<script setup>
import AppDialog from './AppDialog.vue'
import {ref,computed,onMounted} from 'vue'
import {ClipboardList,CirclePlus,Settings,Search,CalendarDays,ChevronRight,ChevronLeft,Plus,Check,Camera,Images,X,LockKeyhole,Download,Upload,Share,Tag,Clock,Trash2,Copy,Pencil,FileText,MinusCircle} from 'lucide-vue-next'
import {read,write,check,number,woLabel,costLabel,date,today,compress} from './data'
import {generate} from './pdf'
const home='Work Orders',form='New Work Order',settings='Settings',detail='Work Order',photo='Photos',preview='PDF Preview'
const screen=ref(home),orders=ref([]),prefs=ref({name:'',next:1,crew:[]}),draft=ref({}),job=ref({}),query=ref(''),month=ref(''),pdf=ref(null),busy=ref(false),notice=ref(''),pending=ref(false)
const tabs=[[home,ClipboardList],[form,CirclePlus],[settings,Settings]],modes=['Flat charge','Hours + Materials'],groups=['Before','After']
const copy=v=>JSON.parse(JSON.stringify(v))
const filtered=computed(()=>orders.value.filter(o=>o.date.startsWith(month.value)&&[o.place,o.description].some(v=>v.toLowerCase().includes(query.value.trim().toLowerCase()))))
const months=computed(()=>[...new Set(orders.value.map(o=>o.date.slice(0,7)))].sort().reverse())
const crew=computed(()=>[...new Set([prefs.value.name,...prefs.value.crew,...job.value.workers])])
const install=ref(/iPhone|iPad/.test(navigator.userAgent)&&/Safari/.test(navigator.userAgent)&&!/CriOS|FxiOS|EdgiOS/.test(navigator.userAgent)&&!navigator.standalone&&!localStorage.hint)
function dismiss(){install.value=false;localStorage.hint=1}
const popup=ref(null)
function showError(message){return popup.value.open({title:'Something went wrong',message})}
async function invalid(e){
 const field=e.target
 if(field!==field.form.querySelector(':invalid'))return
 await popup.value.open({title:'Check '+(field.labels?.[0]?.firstChild.textContent.trim()||'this field'),message:field.validationMessage})
 field.focus()
}
let timer
function toast(s){notice.value=s;clearTimeout(timer);timer=setTimeout(()=>notice.value='',3000)}
async function run(fn){
 if(busy.value)return
 busy.value=true
 try{await fn()}catch(e){showError(e.name==='QuotaExceededError'?'Storage full. Export a backup and free space.':e.message||'Could not finish. Please try again.')}finally{busy.value=false}
}
async function refresh(){
 const data=await read();prefs.value=data.settings;orders.value=data.orders
 if(!months.value.includes(month.value))month.value=''
}
onMounted(()=>{
 run(refresh)
 if(import.meta.env.PROD && 'serviceWorker' in navigator)
   navigator.serviceWorker.register('./sw.js').catch(()=>showError('Offline setup failed. Reopen while connected.'))
})
function go(s){screen.value=s;window.scrollTo(0,0);if(s!==preview)pdf.value=null}
async function nav(s){
 if(busy.value)return
 if(s===form&&screen.value===photo)return go(form)
 if(screen.value===s)return
 if([form,photo,settings].includes(screen.value)&&!await popup.value.open({
   title:'Discard changes?',message:'Leaving this page will discard your unsaved changes.',
   cancel:'Keep editing',action:'Discard',danger:true
 }))return
 pending.value=false
 if(s===form)return create()
 if(s===settings)draft.value=copy(prefs.value)
 go(s)
}
function create(source){
 if(!prefs.value.name){draft.value=copy(prefs.value);pending.value=true;go(settings);toast('Save your name to start your first order.');return}
 job.value=source?{...copy(source),id:null,date:today(),worker:prefs.value.name,workers:[...new Set([prefs.value.name,...source.workers])]}:
 {date:today(),auth:'',cc:'',place:'',worker:prefs.value.name,workers:[prefs.value.name],description:'',mode:modes[0],total:'',hours:'',material:'',Before:[],After:[]}
 go(form)
}
function view(o){job.value=copy(o);go(detail)}
async function addName(inForm){
 const name=await popup.value.open({title:'Add crew member',prompt:true,action:'Add member'})
 if(!name)return
 const p=inForm?prefs.value:draft.value
 if(name!==p.name&&!p.crew.includes(name))p.crew.push(name)
 if(inForm){if(!job.value.workers.includes(name))job.value.workers.push(name);run(()=>write('crew',name))}
}
function saveSettings(){run(async()=>{
 const d=draft.value
 if(!d.name.trim())throw Error('Enter your name.')
 d.crew=d.crew.filter(n=>n!==d.name)
 await write('settings',d);await refresh()
 if(pending.value){pending.value=false;create()}else go(home)
 toast('Settings saved')
})}
function submit(e){
 const exportNow=e.submitter?.value==='pdf'
 run(async()=>{
 const j=copy(job.value)
 if(!j.auth?.trim()||!j.cc?.trim())throw Error('Enter AUTH# and CC#.')
 if(!j.description.trim()||!j.place.trim()||!j.workers.length)throw Error('Enter a location, description and at least one worker.')
 for(const key of j.mode===modes[0]?['total']:['hours','material']){
 const v=String(j[key]).trim()
 if(!/^(?:\d{1,10}(?:\.\d{0,2})?|\.\d{1,2})$/.test(v))throw Error('Enter a positive number or zero with up to two decimal places.')
 j[key]=Number(v)
 }
 const saved=await write('save',j)
 view(saved);query.value=month.value=''
 await refresh();toast(number(saved.id)+' saved')
 if(exportNow)await render()
 })
}
async function render(){pdf.value=await generate(job.value);go(preview)}
async function remove(){
 if(!await popup.value.open({
   title:'Delete '+number(job.value.id)+'?',message:'This work order and its photos will be permanently deleted.',
   action:'Delete order',danger:true
 }))return
 run(async()=>{await write('delete',job.value.id);await refresh();go(home)})}
function download(f){
 const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=f.name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
async function share(){
 const files=[pdf.value.file]
 try{if(navigator.canShare?.({files}))return await navigator.share({files})}catch(e){if(e.name==='AbortError')return}
 toast('File sharing unavailable. Downloading PDF.');download(files[0])
}
function backup(){run(async()=>{const data=await read();download(new File([JSON.stringify({version:1,...data})],'Work-Orders-'+today()+'.json',{type:'application/json'}))})}
function restore(e){
 const f=e.target.files[0];e.target.value=''
 if(f)run(async()=>{
 const data=JSON.parse(await f.text());check(data)
 if(await popup.value.open({
   title:'Replace local data?',message:'This backup contains '+data.orders.length+' work order(s). Importing replaces your orders and settings. Export a backup first to keep your current data.',
   action:'Replace data',danger:true
 })){
 await write('restore',data);await refresh();month.value=query.value='';go(home);toast('Backup imported')
 }
 })
}
function photos(e,k){
 const files=Array.from(e.target.files);e.target.value=''
 run(async()=>{for(const f of files)job.value[k].push(await compress(f))})
}
</script>
<template>
<AppDialog ref="popup"/>
<main :inert="busy" @invalid.capture.prevent="invalid">
<header><button v-if="[detail,preview,photo].includes(screen)" aria-label="Back" @click="go(screen===detail?home:screen===photo?form:detail)"><ChevronLeft/></button><h1>{{screen===form&&job.id?'Edit Work Order':screen}}</h1></header>
<section v-if="install" class="flex items-center"><span>In Safari, tap Share → Add to Home Screen for quick access.</span><button aria-label="Dismiss" @click="dismiss"><X/></button></section>
<template v-if="screen===home">
<label class="input order-filter"><Search aria-hidden="true"/><input v-model="query" type="search" placeholder="Search building or description" aria-label="Search"></label>
<div class="month-filter"><CalendarDays aria-hidden="true"/><select class="select order-filter" v-model="month" aria-label="Filter by month"><option value="">All months</option><option v-for="m in months" :value="m">{{new Date(m+'-01T12:00').toLocaleDateString('en-US',{month:'long',year:'numeric'})}}</option></select></div>
<button v-for="o in filtered" :key="o.id" class="card" @click="view(o)">
<div class="flex items-center gap-3"><b class="badge">{{woLabel(o.id)}}</b><small>{{date(o.date)}}</small><ChevronRight class="ml-auto"/></div>
<h2>{{o.place}}</h2><p>AUTH# {{o.auth||"—"}} · CC# {{o.cc||"—"}}</p><p class="line-clamp-2">{{o.description}}</p>
<strong><Tag v-if="o.mode===modes[0]"/><Clock v-else/>{{costLabel(o)}}</strong>
</button>
<section v-if="!filtered.length" class="empty"><ClipboardList/><h2>{{orders.length?'No matching orders':'Your first work order'}}</h2><p>{{orders.length?'Try a different month or search.':'Start a job, attach photos and share a PDF. Your orders stay on this device.'}}</p></section>
<button class="primary floating" @click="create()"><Plus/>New Work Order</button>
</template>
<form v-if="screen===settings" @submit.prevent="saveSettings">
<section><label>Worker name<input required maxlength="50" v-model.trim="draft.name" placeholder="Your name"></label>
<label>Next work order number<input required type="number" inputmode="numeric" :min="prefs.next" max="999999999999" v-model.number="draft.next"></label><small>Next up: {{number(draft.next)}}</small></section>
<section><h2>Saved crew</h2><button type="button" class="row" v-for="(n,i) in draft.crew" @click="draft.crew.splice(i,1)">{{n}}<MinusCircle color="#dc2626"/></button><button type="button" @click="addName(false)"><Plus/>Add name</button></section>
<section class="backup"><h2>Backup</h2><button type="button" class="row" @click="backup"><Upload/>Export backup</button><label class="row"><Download/>Import backup<input class="sr-only" type="file" accept=".json,application/json" @change="restore"></label><small>Backups include saved work orders and photos. Export regularly in case your device clears website data.</small></section>
<button class="primary w-full">Save</button>
</form>
<form v-if="screen===form" @submit.prevent="submit">
<section class="grid grid-cols-2 gap-3"><div><b>WO#</b><div class="field"><LockKeyhole/><input readonly :value="String(job.id||prefs.next).padStart(4,'0')" aria-label="Work order number"></div></div><div><label>Date<input type="date" required v-model="job.date"></label></div>
<div><label>AUTH#<input required maxlength="50" v-model.trim="job.auth" placeholder="e.g. Alan"></label></div>
<div><label>CC#<input required maxlength="50" v-model.trim="job.cc" placeholder="e.g. 0042"></label></div></section>
<section><label>Building / Location<input required maxlength="100" list="places" v-model.trim="job.place" placeholder="Enter a location"></label><datalist id="places"><option v-for="p in new Set(orders.map(o=>o.place))" :value="p"/></datalist></section>
<section><b>Workers on job</b><div class="flex flex-wrap gap-2 mt-2"><label v-for="n in crew" class="chip" :class="{primary:job.workers.includes(n)}"><input type="checkbox" class="sr-only" v-model="job.workers" :value="n"><Check v-if="job.workers.includes(n)"/>{{n}}</label><button type="button" class="outlineBtn" @click="addName(true)"><Plus/>Add name</button></div></section>
<section><label>Description<textarea rows="4" required v-model="job.description" placeholder="Describe the work completed"></textarea></label></section>
<section><b>Cost:</b><div class="switch"><button v-for="m in modes" type="button" :aria-pressed="job.mode===m" :class="{primary:job.mode===m}" @click="job.mode=m">{{m}}</button></div>
<div v-if="job.mode===modes[0]"><label>Cost ($)<input inputmode="decimal" required v-model="job.total" placeholder="0.00"></label></div>
<div v-else class="grid grid-cols-2 gap-3"><div><label>Total Hours<input inputmode="decimal" required v-model="job.hours" placeholder="0"></label></div><div><label>Total Material ($)<input inputmode="decimal" required v-model="job.material" placeholder="0.00"></label></div></div></section>
<button type="button" class="card flex items-center" @click="go(photo)"><Camera/>Photos ({{job.Before.length+job.After.length}})<ChevronRight class="ml-auto"/></button>
<div class="actions"><button class="outlineBtn">Save</button><button value="pdf" class="primary">Save &amp; Create PDF</button></div>
</form>
<template v-if="screen===photo||screen===detail">
<section><b class="badge">{{woLabel(job.id||prefs.next)}}</b><h2>{{job.place||'New location'}}</h2>
<template v-if="screen===detail"><p>AUTH# {{job.auth||"—"}} · CC# {{job.cc||"—"}}</p><p>{{date(job.date)}} · {{job.workers.join(', ')}}</p><p class="whitespace-pre-wrap my-4">{{job.description}}</p><strong>{{costLabel(job)}}</strong></template></section>
<template v-for="k in groups"><section v-if="screen===photo||job[k].length"><h2>{{k}}</h2>
<div class="grid grid-cols-2 gap-3 my-3"><div class="relative" v-for="(src,i) in job[k]"><img class="thumb" :src="src" :alt="k+' '+(i+1)"><button class="remove" v-if="screen===photo" aria-label="Remove photo" @click="job[k].splice(i,1)"><X/></button></div></div>
<div v-if="screen===photo" class="actions"><label class="outlineBtn"><Camera/>Camera<input class="sr-only" type="file" accept="image/*" capture="environment" @change="photos($event,k)"></label><label class="outlineBtn"><Images/>Photo Library<input class="sr-only" type="file" accept="image/*" multiple @change="photos($event,k)"></label></div></section></template>
<button v-if="screen===photo" class="primary w-full" @click="go(form)">Done</button>
<template v-else><button class="primary w-full" @click="run(render)"><FileText/>Re-export PDF</button><div class="actions mt-3"><button class="outlineBtn" @click="go(form)"><Pencil/>Edit</button><button class="outlineBtn" @click="create(job)"><Copy/>Duplicate</button></div><button class="danger w-full mt-3" @click="remove"><Trash2/>Delete</button></template>
</template>
<template v-if="screen===preview"><b>{{pdf.file.name}}</b><img v-for="(src,i) in pdf.images" :src="src" :alt="'Page '+(i+1)" class="shadow-md my-4 w-full"><div class="actions sticky bottom-22"><button class="primary" @click="share"><Share/>Share</button><button class="outlineBtn" @click="download(pdf.file)"><Download/>Download</button></div></template>
<nav><button v-for="[s,icon] in tabs" :class="{active:screen===s||(s===home&&[detail,preview].includes(screen))||(s===form&&screen===photo)}" @click="nav(s)"><component :is="icon"/>{{s===form?'New':s}}</button></nav>
</main>
<div class="toast" role="status" v-if="notice||busy">{{busy?'Working…':notice}}</div>
</template>

