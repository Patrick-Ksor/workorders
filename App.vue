<script setup>
import AppDialog from './AppDialog.vue'
import {ref,computed,onMounted,nextTick} from 'vue'
import {ClipboardList,SlidersHorizontal,Search,ChevronLeft,Plus,Check,Camera,Images,X,Download,Upload,Share,Trash2,Copy,Pencil,FileText,MinusCircle} from 'lucide-vue-next'
import {read,write,check,number,woLabel,costLabel,date,today,compress} from './data'
import {generate} from './pdf'
const home='Work orders',form='New work order',settings='Settings',detail='Work order',preview='PDF preview'
const screen=ref(home),orders=ref([]),prefs=ref({name:'',next:1,crew:[]}),draft=ref({}),job=ref({}),query=ref(''),month=ref(''),pdf=ref(null),busy=ref(false),notice=ref(''),pending=ref(false)
const step=ref(0),searching=ref(false),heading=ref(null)
const questions=['Where was the job?','Who worked on it?','What did you do?','What does it cost?','Add your photos'],last=questions.length-1
const modes=['Flat charge','Hours + Materials'],groups=['Before','After']
const cost=o=>costLabel(o).replace('Cost: ','')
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
 if(screen.value===s)return
 if([form,settings].includes(screen.value)&&!await popup.value.open({
   title:'Discard changes?',message:'Leaving this page will discard your unsaved changes.',
   cancel:'Keep editing',action:'Discard',danger:true
 }))return
 pending.value=false
 if(s===form)return create()
 if(s===settings)draft.value=copy(prefs.value)
 if(s===detail)return view(orders.value.find(o=>o.id===job.value.id))
 go(s)
}
function setStep(n){step.value=n;window.scrollTo(0,0);nextTick(()=>heading.value?.focus())}
function edit(){step.value=0;go(form)}
function create(source){
 if(!prefs.value.name){draft.value=copy(prefs.value);pending.value=true;go(settings);toast('Save your name to start your first order.');return}
 job.value=source?{...copy(source),id:null,date:today(),worker:prefs.value.name,workers:[...new Set([prefs.value.name,...source.workers])]}:
 {date:today(),auth:'',cc:'',place:'',worker:prefs.value.name,workers:[prefs.value.name],description:'',mode:modes[0],total:'',hours:'',material:'',Before:[],After:[]}
 edit()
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
const checks=[
 j=>j.place.trim()&&j.auth?.trim()&&j.cc?.trim()?'':'Enter a location, AUTH# and CC#.',
 j=>j.workers.length?'':'Choose at least one worker.',
 j=>j.description.trim()?'':'Enter a description.',
 j=>costKeys(j).every(k=>/^(?:\d{1,10}(?:\.\d{0,2})?|\.\d{1,2})$/.test(String(j[k]).trim()))?'':'Enter a positive number or zero with up to two decimal places.'
]
const costKeys=j=>j.mode===modes[0]?['total']:['hours','material']
function submit(e){
 const action=e.submitter?.value
 run(async()=>{
 const j=copy(job.value)
 if(action==='next'){
 const problem=checks[step.value](j)
 if(problem)throw Error(problem)
 return setStep(step.value+1)
 }
 const bad=checks.findIndex(c=>c(j))
 if(bad>=0){setStep(bad);throw Error(checks[bad](j))}
 for(const key of costKeys(j))j[key]=Number(j[key])
 const saved=await write('save',j)
 view(saved);query.value=month.value='';searching.value=false
 await refresh();toast(number(saved.id)+' saved')
 if(action==='pdf')await render()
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
<header v-if="screen===home"><h1>{{home}}</h1>
<button class="icon" aria-label="Search and filter" :aria-expanded="searching||!!query||!!month" @click="searching=!searching"><Search/></button>
<button class="icon" aria-label="Settings" @click="nav(settings)"><SlidersHorizontal/></button></header>
<header v-else-if="screen===form"><button class="back" @click="nav(job.id?detail:home)">Cancel</button><span>{{woLabel(job.id||prefs.next)}}</span></header>
<header v-else-if="screen===settings"><button class="back" @click="nav(home)"><ChevronLeft/>Orders</button></header>
<header v-else><button class="back" @click="go(screen===detail?home:detail)"><ChevronLeft/>{{screen===detail?'Orders':detail}}</button><span>{{woLabel(job.id)}}</span></header>
<section v-if="install" class="sheet hint"><span>In Safari, tap Share, then Add to Home Screen for quick access.</span><button class="icon" aria-label="Dismiss" @click="dismiss"><X/></button></section>

<template v-if="screen===home">
<div v-if="searching||query||month" class="filters">
<label>Search<input v-model="query" type="search" placeholder="Place or job"></label>
<label>Month<select v-model="month"><option value="">All months</option><option v-for="m in months" :value="m">{{new Date(m+'-01T12:00').toLocaleDateString('en-US',{month:'long',year:'numeric'})}}</option></select></label>
</div>
<button v-for="o in filtered" :key="o.id" class="card" @click="view(o)">
<span class="tape">{{o.place}}</span>
<span class="sheet"><span class="line-clamp-2">{{o.description}}</span><span class="facts"><span>{{woLabel(o.id)}}, {{date(o.date)}}</span><span>{{cost(o)}}</span></span></span>
</button>
<section v-if="!filtered.length" class="empty"><ClipboardList/><h2>{{orders.length?'No matching orders':'Your first work order'}}</h2><p>{{orders.length?'Try a different month or search.':'Start a job, attach photos and share a PDF. Your orders stay on this device.'}}</p></section>
<div class="bar"><button class="btn primary" @click="create()"><Plus/>New work order</button></div>
</template>

<form v-if="screen===settings" @submit.prevent="saveSettings">
<h1>Settings</h1>
<label>Worker name<input required maxlength="50" v-model.trim="draft.name" placeholder="Your name"></label>
<div><label>Next work order number<input required type="number" inputmode="numeric" :min="prefs.next" max="999999999999" v-model.number="draft.next"></label><small>Next up: {{number(draft.next)}}</small></div>
<section class="stack"><h2>Saved crew</h2><button type="button" class="btn row" v-for="(n,i) in draft.crew" :aria-label="'Remove '+n" @click="draft.crew.splice(i,1)">{{n}}<MinusCircle class="danger"/></button><button type="button" class="btn" @click="addName(false)"><Plus/>Add name</button></section>
<section class="stack"><h2>Backup</h2><button type="button" class="btn" @click="backup"><Upload/>Export backup</button><label class="btn"><Download/>Import backup<input class="sr-only" type="file" accept=".json,application/json" @change="restore"></label><small>Backups include saved work orders and photos. Export regularly in case your device clears website data.</small></section>
<div class="bar"><button class="btn primary">Save</button></div>
</form>

<form v-if="screen===form" @submit.prevent="submit">
<div class="track"><div :style="{width:28+step*18+'%'}">{{step+1}} of {{questions.length}}</div></div>
<h1 ref="heading" tabindex="-1">{{questions[step]}}</h1>
<template v-if="step===0">
<label>Building / Location<input required maxlength="100" list="places" v-model.trim="job.place" placeholder="Enter a location"></label><datalist id="places"><option v-for="p in new Set(orders.map(o=>o.place))" :value="p"/></datalist>
<label>Date<input type="date" required v-model="job.date"></label>
<div class="grid grid-cols-2 gap-5"><label>AUTH#<input required maxlength="50" v-model.trim="job.auth" placeholder="e.g. Alan"></label>
<label>CC#<input required maxlength="50" v-model.trim="job.cc" placeholder="e.g. 0042"></label></div>
</template>
<div v-else-if="step===1" class="stack" role="group" aria-label="Workers on job">
<label v-for="n in crew" class="btn choice" :class="{primary:job.workers.includes(n)}"><input type="checkbox" class="sr-only" v-model="job.workers" :value="n"><span class="box"><Check v-if="job.workers.includes(n)"/></span>{{n}}</label>
<button type="button" class="btn" @click="addName(true)"><Plus/>Add name</button></div>
<label v-else-if="step===2">Description<textarea rows="7" required v-model="job.description" placeholder="Describe the work completed"></textarea></label>
<template v-else-if="step===3">
<div class="actions"><button v-for="m in modes" type="button" class="btn choice" :aria-pressed="job.mode===m" :class="{primary:job.mode===m}" @click="job.mode=m"><span class="box"><Check v-if="job.mode===m"/></span>{{m}}</button></div>
<label v-if="job.mode===modes[0]">Cost ($)<input inputmode="decimal" required v-model="job.total" placeholder="0.00"></label>
<div v-else class="grid grid-cols-2 gap-5"><label>Total hours<input inputmode="decimal" required v-model="job.hours" placeholder="0"></label><label>Total material ($)<input inputmode="decimal" required v-model="job.material" placeholder="0.00"></label></div>
</template>
<template v-else>
<section v-for="k in groups"><h2 class="tape small">{{k}}</h2>
<div class="sheet"><div v-if="job[k].length" class="photos"><div class="relative" v-for="(src,i) in job[k]"><img :src="src" :alt="k+' '+(i+1)"><button type="button" class="icon remove" :aria-label="'Remove '+k.toLowerCase()+' photo '+(i+1)" @click="job[k].splice(i,1)"><X/></button></div></div>
<div class="actions"><label class="btn lined"><Camera/>Camera<input class="sr-only" type="file" accept="image/*" capture="environment" @change="photos($event,k)"></label><label class="btn lined"><Images/>Library<input class="sr-only" type="file" accept="image/*" multiple @change="photos($event,k)"></label></div></div></section>
</template>
<div class="bar"><div :class="{split:step}"><button v-if="step" type="button" class="btn" @click="setStep(step-1)">Back</button>
<button v-if="step<last" value="next" class="btn primary">Next</button><button v-else value="pdf" class="btn primary">Save and create PDF</button></div>
<button v-if="step===last||job.id" value="save" class="btn">{{step===last?'Save without PDF':'Save changes'}}</button></div>
</form>

<template v-if="screen===detail">
<h1 class="tape large">{{job.place}}</h1>
<p class="cost">{{cost(job)}}</p>
<p class="whitespace-pre-wrap">{{job.description}}</p>
<p><b>{{job.workers.join(', ')}}</b><br>{{date(job.date)}}<br>AUTH# {{job.auth||'not entered'}}, CC# {{job.cc||'not entered'}}</p>
<div :class="{pair:job.Before.length===1&&job.After.length===1}"><template v-for="k in groups"><section v-if="job[k].length"><h2 class="tape small">{{k}}</h2><div class="photos"><img v-for="(src,i) in job[k]" :src="src" :alt="k+' '+(i+1)"></div></section></template></div>
<div class="bar still"><button class="btn primary" @click="run(render)"><FileText/>Create PDF</button><div class="thirds"><button class="btn" @click="edit"><Pencil/>Edit</button><button class="btn" @click="create(job)"><Copy/>Duplicate</button><button class="btn danger" @click="remove"><Trash2/>Delete</button></div></div>
</template>

<template v-if="screen===preview"><h1 class="file">{{pdf.file.name}}</h1><img v-for="(src,i) in pdf.images" :src="src" :alt="'Page '+(i+1)" class="page"><div class="bar"><div class="actions"><button class="btn primary" @click="share"><Share/>Share</button><button class="btn" @click="download(pdf.file)"><Download/>Download</button></div></div></template>
</main>
<div class="toast" role="status" v-if="notice||busy">{{busy?'Working…':notice}}</div>
</template>
