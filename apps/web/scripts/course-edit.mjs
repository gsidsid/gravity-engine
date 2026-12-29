// Exercise the live browser, two simulation workers and actual chart gestures.
// Pass an output directory after the script name to keep each checked frame.
import { webGPUArgs } from './gpu-observer.mjs'
import {resolve} from 'node:path'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {chromium} from 'playwright'

const output=resolve(process.argv[2]??'artifacts/course-edit')
await mkdir(output,{recursive:true})
const server=await createServer({root:resolve(import.meta.dirname,'..'),cacheDir:resolve(output,'vite'),
  server:{host:'127.0.0.1',port:0,watch:null,hmr:false},logLevel:'error'})
let browser,page
try{
 await server.listen()
 browser=await chromium.launch({channel:process.env.GRAVITY_BROWSER??'chrome',args:['--mute-audio', ...webGPUArgs()]})
 page=await browser.newPage({viewport:{width:1440,height:900}})
 page.setDefaultTimeout(50000)
 const errors=[]
 page.on('pageerror',e=>{console.error(e);errors.push(e.message)})
 page.on('console',e=>{if(e.type()==='error'){console.error(e.text());errors.push(e.text())}})
 const button=name=>page.getByRole('button',{name,exact:true})
 const radar=page.locator('#radar')
 const main=page.locator('main')
 const route=page.locator('.path-sequence')
 const shot=async name=>{await page.screenshot({path:resolve(output,name+'.jpg'),type:'jpeg',quality:96}); console.log(name,await main.getAttribute('data-clock'),await radar.getAttribute('data-range'),await page.locator('.path-report').allTextContents())}
 const frame=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
 const read=()=>page.evaluate(()=>{
    const r=document.getElementById('radar')
    const [x,y]=r.dataset.origin.split(',').map(Number)
    const [u,v]=[r.clientWidth/2,r.clientHeight/2]
    return {centre:Math.hypot(x-u,y-v),p:r.dataset.ownship.split(',').map(Number),range:Number(r.dataset.range),clock:Number(document.querySelector('main').dataset.clock)}
 })
 const open=async (mission)=>{
    await page.goto(server.resolvedUrls.local[0]+'sandbox.html?flight='+mission)
    await page.waitForSelector('#space[data-state=ready]')
    await page.keyboard.press('v')
    await page.waitForSelector('main[data-navigation="0.0000"] #radar[data-origin]')
    await frame()
    assert.equal(await route.getAttribute('data-detailed'),'false')
    assert.equal(await page.getByRole('spinbutton').count(),0)
 }
 const drift=async(minimum)=>{
   const start=await read()
   await page.waitForFunction(t=>Number(document.querySelector('main').dataset.clock)>t,start.clock+minimum)
   const finish=await read()
   assert.ok(Math.max(start.centre,finish.centre)<.6)
   const travel=Math.hypot(...start.p.map((p,i)=>finish.p[i]-p))
   console.log('travel',travel,'m, centring error',finish.centre,'px')
   return travel
 }
 const zoom=async(n)=>{
   await page.mouse.move(622,390)
   await page.keyboard.down('Alt')
   for(let i=0;i<n;i++)await page.mouse.wheel(0,238)
   await page.keyboard.up('Alt')
   await frame()
   assert.equal(await main.getAttribute('data-view'),'local')
 }
 const pull=async(locator,dx,dy)=>{
   const p=await locator.boundingBox()
   assert.ok(p)
   const x=p.x+p.width/2,y=p.y+p.height/2
   await page.mouse.move(x,y)
   await page.mouse.down()
   await page.mouse.move(x+dx,y+dy,{steps:7})
   await page.mouse.up()
   await frame()
 }
 await open('raise')
 assert.notEqual(await main.getAttribute('data-status'),'Paused')
 await button('Plot approach to Meridian').click()
 await page.waitForSelector('#radar[data-frame=station]')
 assert.ok(await drift(1.0)>70)
 await shot('intercept')
 assert.ok((await read()).range>20000)
 await pull(button('Insert before waypoint 1'),-30,24)
 assert.equal(await page.locator('#maneuver-path').getAttribute('data-count'),'2')
 await pull(button('Waypoint 1 height'),0,-28)
 await shot('crossing')
 await button('Undo chart edit').click()
 await button('Undo chart edit').click()
 assert.equal(await page.locator('#maneuver-path').getAttribute('data-count'),'1')
 await button('Top view, east and north').click()
 await frame()
 await page.mouse.click(1030,510)
 await frame()
 const hit=await button('Waypoint 1').boundingBox()
 assert.ok(hit&&Math.abs(hit.x+hit.width/2-1030)<8&&Math.abs(hit.y+hit.height/2-510)<8,JSON.stringify(hit))
 await shot('redirect')
 await button('Orbit chart').click()
 await button('Plot approach to Meridian').click()
 await page.waitForSelector('.path-sequence[data-ready=true]')
 await drift(.6)
 await button('Execute Maneuver').click()
 const pinned=await route.getAttribute('data-checking').catch(()=>null)
 if(pinned==='true'){
   await button('Cancel departure check').click()
   await drift(.2)
   assert.equal(await main.getAttribute('data-program'),'none')
   await button('Execute Maneuver').click()
 }
 await page.waitForSelector('main[data-program=auto][data-navigation="1.0000"]')
 await shot('committed')
 await page.keyboard.down('q')
 await page.waitForSelector('main[data-program=none]')
 await page.keyboard.up('q')
 await open('spaceport')
 await page.waitForSelector('.path-sequence[data-ready=true]')
 await zoom(12)
 await page.waitForSelector('#radar[data-relief=regional]')
 assert.ok((await read()).range>511999)
 await shot('regional')
 await button('Fit route').click()
 await frame()
 assert.ok((await read()).range<3500)
 await page.keyboard.press('p')
 await drift(.38)
 await shot('approach')
 assert.deepEqual(errors,[])
} catch(e){
 if(page)await page.screenshot({path:resolve(output,'fault.jpg'),type:'jpeg',quality:94}).catch(()=>{})
 throw e
} finally{await browser?.close();await server.close()}
