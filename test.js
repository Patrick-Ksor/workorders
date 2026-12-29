import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {PDFDocument} from 'pdf-lib'
import {readFile} from 'node:fs/promises'
import {preview} from 'vite'
const server=await preview({preview:{host:'127.0.0.1',port:4198}})
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome'})
try{
const open=async width=>{
const p=await browser.newPage({viewport:{width,height:844},hasTouch:true})
p.setDefaultTimeout(4500)
p.on('requestfailed',r=>console.log(r.url(),r.failure()));p.on('console',m=>console.log(m.text()));p.on('pageerror',console.error)
const click=t=>p.getByText(t,{exact:true}).first().click()
const fill=(t,v)=>p.getByLabel(t).first().fill(v)
const tap=t=>p.getByRole('button',{name:t,exact:true}).click()
const fits=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'page scrolls sideways')
await p.goto('http://127.0.0.1:4198/')
return {p,click,fill,tap,fits}
}
async function jobs(){
const {p,click,fill,tap,fits}=await open(390)
const number=async()=>{await p.locator('.track').waitFor();return p.locator('header span').innerText()}
const nativeDialogs=[]
p.on('dialog',async d=>{nativeDialogs.push(d.message());await d.dismiss()})
async function addCrew(){
 await click('Add name')
 await fill('Crew member name','Franklyn')
 await click('Add member')
}
async function download(t){
 const [f]=await Promise.all([p.waitForEvent('download'),click(t)])
 console.log(f.suggestedFilename())
 return readFile(await f.path())
}
await p.evaluate(()=>navigator.serviceWorker.ready.then(()=>true))
await p.waitForFunction(()=>!!navigator.serviceWorker.controller);  await p.context().setOffline(true)
await p.reload();await p.waitForTimeout(500)
await click('New work order')
await click('Save');await click('OK')
await fill('Worker name','Rudy')
await click('Orders');await click('Keep editing')
assert.equal(await p.getByLabel('Worker name').inputValue(),'Rudy')
await addCrew();await click('Save')
assert.equal(await number(),'WO# 0001')
const boxes=await Promise.all(['Building','Date','AUTH#'].map(l=>p.getByLabel(l).first().boundingBox()))
assert(boxes.every(b=>b.height===boxes[0].height),'inputs differ in height')
await fill('AUTH#','Alan');await fill('CC#','0042');await fill('Date','2026-12-05');await fill('Building',"Alan's House");await fits();await tap('Next');await click('Franklyn');await fits();await tap('Next')
await fill('Description',"Painted Alan's living room, kitchen, and hallway. 2 coats of paint since it was a completely different color. Charge includes our labor and materials (besides the paint which Alan bought).")
await fits();await tap('Next');await fill('Cost ($)','240');await fits();await tap('Next')
for(const i of [1,3])await p.locator('input[type=file]').nth(i).setInputFiles(['public/512.png','public/192.png'])
await p.getByAltText('After 2').waitFor();await fits()
await tap('Save and create PDF')
const doc=await PDFDocument.load(await download('Download'))
assert.equal(doc.getPageCount(),1)
await tap('Work order');await fits();await tap('Orders');await click('New work order')
await fill('AUTH#','Alan');await fill('CC#','0042');await fill('Date','2026-12-06');await fill('Building','Office Whiteboard');await tap('Next');await tap('Next')
await fill('Description',"Sanded the wall and did a level 5 finish to get it as smooth as possible. PVA primed it and then painted it white. Then applied Sherwin Williams 'Sketch Pad'. Seems like it's better to use an Expo liquid than a dry erase marker. Approx 11.5' x 4'.")
await tap('Next');await click('Hours + Materials');await fill('Total hours','5');await fill('Total material','167.80');await tap('Next');await tap('Save without PDF')
await p.getByText('5 hr + $167.80 materials',{exact:true}).waitFor()
await click('Edit');await tap('Next');await addCrew();await tap('Save changes');await tap('Orders');await tap('Settings')
const backup=await download('Export backup')
const data=JSON.parse(backup)
assert.equal(data.orders[0].auth,'Alan');assert.equal(data.orders[0].cc,'0042')
assert.equal(data.orders.length,2);assert.equal(data.orders[1].After.length,2)
await p.reload();await p.waitForTimeout(500)
await p.locator('.card').first().click();await click('Duplicate');for(let i=0;i<4;i++)await tap('Next')
await tap('Save without PDF');await click('Delete')
await p.keyboard.press('Escape')
await click('Delete');await click('Delete order')
await tap('Settings')
await p.locator('input[type=file]').setInputFiles({name:'test.json',mimeType:'application/json',buffer:backup})
await click("Replace data")
await click('New work order')
assert.equal(await number(),'WO# 0004')
await fill('AUTH#','Alan');await fill('CC#','0042');await fill('Building','Test');await tap('Next');await tap('Next');await fill('Description','Line one\n\nLine two\n'.repeat(50));await tap('Next');await fill('Cost ($)','5');await tap('Next')
await tap('Save and create PDF')
assert((await PDFDocument.load(await download('Download'))).getPageCount()>1)
assert.deepEqual(nativeDialogs,[])
}
async function steps(){
const {p,click,fill,tap,fits}=await open(320)
const problem=async text=>{await p.getByRole('dialog').getByText(text).waitFor();await tap('OK')}
await tap('New work order');await fill('Worker name','Rudy');await tap('Save')
await tap('Next');await problem('Please fill out this field.')
await fill('Building','Shop');await fill('AUTH#','A');await fill('CC#','1');await tap('Next')
await click('Rudy');await tap('Next');await problem('Choose at least one worker.')
await click('Rudy');await tap('Back')
assert.equal(await p.getByLabel('Building').inputValue(),'Shop')
await p.getByLabel('CC#').press('Enter');await tap('Next')
await fill('Description','   ');await tap('Next');await problem('Enter a description.')
await fill('Description','Patched wall');await tap('Next')
await fill('Cost ($)','abc');await tap('Next');await problem('Enter a positive number')
await fill('Cost ($)','12.50');await fits();await tap('Next');await fits();await tap('Save without PDF')
await p.getByText('$12.50',{exact:true}).waitFor();await fits()
await tap('Edit');await fill('Building','Changed');await tap('Cancel');await tap('Discard')
await p.getByRole('heading',{name:'Shop',exact:true}).waitFor()
await tap('Orders');await tap('Search and filter');await fits()
const search=p.getByRole('searchbox');await search.fill('zzz');await p.getByText('No matching orders').waitFor()
await search.fill('patched');await p.locator('.card').waitFor()
}
await Promise.all([jobs(),steps()])
console.log('PASS')
}finally{await browser.close();server.httpServer.close()}
