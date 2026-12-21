import {readdirSync,writeFileSync} from 'node:fs'
const files=readdirSync('dist',{recursive:true,withFileTypes:true}).filter(x=>x.isFile()&&x.name!='sw.js').map(x=>'./'+(x.parentPath==='dist'?'':'assets/')+x.name)
writeFileSync('dist/sw.js',`
const prefix='orders:'+self.registration.scope, key=prefix+'-${Date.now()}'
self.oninstall=e=>e.waitUntil(caches.open(key).then(c=>c.addAll(${JSON.stringify(files)})))
self.onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(prefix+'-')&&k!==key).map(k=>caches.delete(k)))).then(()=>clients.claim()))
self.onfetch=e=>{
 if(e.request.method==='GET') e.respondWith(caches.open(key).then(async c=>await c.match(e.request.mode==='navigate'?'./index.html':e.request,{ignoreVary:true})||fetch(e.request)))
}`)
