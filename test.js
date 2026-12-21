import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {PDFDocument} from 'pdf-lib'
import {readFile} from 'node:fs/promises'
import {preview} from 'vite'
const server=await preview({preview:{host:'127.0.0.1',port:4198}})
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome'})
try{
const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true})
p.setDefaultTimeout(4500)
p.on('requestfailed',r=>console.log(r.url(),r.failure()));p.on('console',m=>console.log(m.text()));p.on('pageerror',console.error)
p.on('dialog',async d=>{console.log(d.message());await d.accept(d.type()==='prompt'?'Franklyn':undefined)})
const click=t=>p.getByText(t,{exact:true}).first().click()
const fill=(t,v)=>p.getByLabel(t).first().fill(v)
async function download(t){
 const [f]=await Promise.all([p.waitForEvent('download'),click(t)])
 console.log(f.suggestedFilename())
 return readFile(await f.path())
}
await p.goto('http://127.0.0.1:4198/')
await p.evaluate(()=>navigator.serviceWorker.ready.then(()=>true))
await p.waitForFunction(()=>!!navigator.serviceWorker.controller);  await p.context().setOffline(true)
await p.reload();await p.waitForTimeout(500)
await click('New Work Order')
await fill('Worker name','Rudy');await click('Add name');await click('Save')
await fill('Date','2026-12-05');await fill('Building',"Alan's House");await click('Franklyn')
await fill('Description',"Painted Alan's living room, kitchen, and hallway. 2 coats of paint since it was a completely different color. Charge includes our labor and materials (besides the paint which Alan bought).")
await fill('Total Charge','240')
await p.locator('button.card').click()
for(const i of [1,3])await p.locator('input[type=file]').nth(i).setInputFiles(['public/512.png','public/192.png'])
await click('Done')
assert(await p.evaluate(()=>document.body.scrollWidth<=390))
await click('Save & Create PDF')
const doc=await PDFDocument.load(await download('Download'))
assert.equal(doc.getPageCount(),1)
await click('New')
await fill('Date','2026-12-06');await fill('Building','Office Whiteboard')
await fill('Description',"Sanded the wall and did a level 5 finish to get it as smooth as possible. PVA primed it and then painted it white. Then applied Sherwin Williams 'Sketch Pad'. Seems like it's better to use an Expo liquid than a dry erase marker. Approx 11.5' x 4'.")
await click('Hours + Materials');await fill('Total Hours','5');await fill('Total Material','167.80');await click('Save')
await click('Edit');await click('Add name');await click('Save');await click('Settings')
const backup=await download('Export backup')
const data=JSON.parse(backup)
assert.equal(data.orders.length,2);assert.equal(data.orders[1].After.length,2)
await p.reload();await p.waitForTimeout(500)
await p.locator('.card').first().click();await click('Duplicate');await click('Save');await click('Delete')
await click('Settings')
await p.locator('input[type=file]').setInputFiles({name:'test.json',mimeType:'application/json',buffer:backup})
await click('New')
assert.equal(await p.locator('[readonly]').inputValue(),'WO-0004')
await fill('Building','Test');await fill('Description','Line one\n\nLine two\n'.repeat(50));await fill('Total Charge','5')
await click('Save & Create PDF')
assert((await PDFDocument.load(await download('Download'))).getPageCount()>1)
console.log('PASS')
}finally{await browser.close();server.httpServer.close()}




