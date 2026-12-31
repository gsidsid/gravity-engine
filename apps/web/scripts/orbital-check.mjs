// Run from the repository root with the trajectory/surface/contact WASM built.
// Accepts an optional local directory for full-size interaction captures.
import { webGPUArgs } from './gpu-observer.mjs'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import {createServer} from 'vite'

const output=resolve(fileURLToPath(new URL('../../../',import.meta.url)),process.argv[2]??'apps/web/artifacts/orbital')
mkdirSync(output,{recursive:true})
const server=await createServer({
 root:fileURLToPath(new URL('../',import.meta.url)),cacheDir:output+'/vite',
 server:{host:'127.0.0.1',port:0,watch:null,hmr:false},logLevel:'error'
})
let browser,page
const errors=[]
try{
 await server.listen()
 const url=server.resolvedUrls.local[0]
 browser=await chromium.launch({channel:process.env.GRAVITY_BROWSER||'chrome',args:['--mute-audio', ...webGPUArgs()]})
 page=await browser.newPage({viewport:{width:1440,height:900}})
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',s=>{if(s.type()==='error')errors.push(s.text().slice(0,500))})
 page.setDefaultTimeout(30000)
 const root=page.locator('main.sandbox')
 const button=name=>page.getByRole('button',{name,exact:true})
 const label=name=>page.getByLabel(name,{exact:true})
 const state=key=>root.getAttribute('data-'+key)
 const read=async key=>Number(await state(key))
 const dv=async()=>(await state('dv')).split(',').map(Number)
 const wait=async(key,value)=>page.waitForFunction(([k,v])=>document.querySelector('main').dataset[k]===v,[key,value])
 const fresh=async()=>page.waitForSelector('.orbital-editor[data-ready="true"]')
 const frames=async(n=3)=>page.evaluate(n=>new Promise(done=>{
    const wait=()=>--n>0?requestAnimationFrame(wait):done()
    requestAnimationFrame(wait)
 }),n)
 const center=async locator=>{
   const box=await locator.boundingBox()
   assert.ok(box)
   return {x:box.x+box.width/2,y:box.y+box.height/2}
 }
 const node=()=>center(page.locator('#node .origin'))
 const edit=async(name,value)=>{
   await label(name).fill(String(value))
   await label(name).press('Enter')
   await fresh()
 }
 const shot=async(name)=>{
   await page.mouse.move(2,2)
   await frames()
   await page.screenshot({path:resolve(output,name+'.jpg'),type:'jpeg',quality:95})
 }
 const clear=async()=>{await button('Clear burn').click();await fresh();await frames()}
 const fit=async()=>{
   const result=await page.locator('#node button,.map-view-controls button').evaluateAll(buttons=>buttons.map(el=>{
     const r=el.getBoundingClientRect()
     const hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)
     return [el.ariaLabel,r.width,r.height,hit&&el.contains(hit)]
   }))
   assert.equal(result.length,11)
   assert(result.some(([name])=>name==='Center on Kestrel'))
   for(const [name,w,h,ok] of result)assert.ok(ok&&w>=24&&h>=22,'unreachable '+name+' '+JSON.stringify(result))
 }
 const pull=async(name,side,index,fine=false)=>{
   const p=await center(button(name+' '+side)),o=await node()
   const before=await dv()
   if(fine)await page.keyboard.down('Shift')
   await page.mouse.move(p.x,p.y)
   await page.mouse.down()
   await page.mouse.move(p.x+.63*(p.x-o.x),p.y+.63*(p.y-o.y),{steps:5})
   await page.mouse.up()
   if(fine)await page.keyboard.up('Shift')
   await fresh()
   const after=await dv()
   for(let j=0;j<3;j++){
     if(j!==index)assert.equal(before[j],after[j])
     else assert.ok(side==='positive'?after[j]>before[j]:after[j]<before[j],name+' drag polarity')
   }
   return Math.abs(after[index]-before[index])
 }
 await page.goto(url+'sandbox.html?flight=raise',{waitUntil:'domcontentloaded'})
 await page.waitForSelector('#space[data-state=ready]',{timeout:60000})
 await button('Pause flight').click()
 await wait('status','Paused')
 await page.evaluate(()=>document.fonts.ready)
 const fuel=await read('fuel'),time=await read('clock'),throttle=await read('throttle')
 await button('Orbit').click()
 await page.waitForSelector('#node .origin')
 await wait('navigation','4.0000')
 await fresh();await fit()
 await shot('map')
 const origin=await node(),epoch=await read('epoch')
 await pull('Prograde','positive',0)
 await pull('Radial','negative',1)
 const normal=await pull('Normal','positive',2)
 assert.equal(await read('epoch'),epoch)
 for(const percent of [61,14,37,49,51,60,83,100]){
   await label('Burn throttle').fill(String(percent))
   const p=await node()
   assert.ok(Math.hypot(origin.x-p.x,origin.y-p.y)<.25,'preview moved the node')
 }
 await fresh()
 assert.ok(await button('Execute burn').isEnabled())
 await shot('combined')
 await page.mouse.move(origin.x,origin.y)
 await page.mouse.down()
 await page.mouse.move(origin.x+96,origin.y+76,{steps:8})
 await page.mouse.up()
 await fresh()
 assert.notEqual(await read('epoch'),epoch)
 await clear()
 const fine=await pull('Normal','positive',2,true)
 assert.ok(Math.abs(normal/10-fine)<.01)
 assert.equal(await read('throttle'),throttle,'Shift changed throttle')
 await pull('Prograde','negative',0)
 await pull('Radial','positive',1)
 await pull('Normal','negative',2)
 console.log('All six signed drags, time, fixed camera, throttle edits and fine control passed')

 await clear()
 const comparison=page.getByRole('complementary',{name:'Orbit comparison'})
 const tilt=()=>comparison.locator('footer b').first().innerText()
 const vector=async v=>edit('Normal in m/s',v)
 await vector(100)
 assert.equal(await tilt(),'+0.737°')
 await vector(-100)
 assert.equal(await tilt(),'-0.737°')
 await edit('Ignition delay in seconds',1)
 const report=page.locator('.burn-report')
 assert.match(await report.innerText(),/Allow [2-3]\.\d+ s to turn/)
 assert.ok(!await button('Execute burn').isEnabled())
 assert.ok(await button('Load on navball').isEnabled())
 await shot('turn-warning')
 await edit('Ignition delay in seconds',8)
 assert.ok(await button('Execute burn').isEnabled())
 await edit('Ignition angle ahead in degrees',90)
 const timing=await read('epoch')
 assert.ok(timing>time+1100&&timing<time+1550)
 await button('One orbit later').click();await fresh()
 assert.ok((await read('epoch'))-timing>5000)
 await button('Next apoapsis').click();await fresh()
 const ap=await read('epoch')
 await button('Next periapsis').click();await fresh()
 // High transfer starts at periapsis at simulation epoch zero.
 assert.ok(Math.abs((await read('epoch'))/2-ap)<.05)
 await edit('Normal in m/s',-110.275)
 assert.equal((await dv())[2],-110.275)
 const normalField=label('Normal in m/s')
 await normalField.fill('-')
 assert.equal(await normalField.getAttribute('aria-invalid'),'true')
 await normalField.press('Escape')
 await fresh()
 assert.equal((await dv())[2],-110.275)
 await normalField.press('Shift+ArrowUp')
 await normalField.press('Enter')
 await fresh()
 assert.equal((await dv())[2],-110.175)
 await clear()
 await button('Plane change calculator').click()
 await edit('Signed plane turn in degrees',-3)
 await shot('turn-calculator')
 await button('Set plane change vector').click();await fresh()
 assert.ok((await dv())[0]<0&&(await dv())[2]<-350)
 assert.ok(Math.abs(parseFloat(await tilt())+3)<.03)
 await shot('plane-turn')
 console.log('Angle, apsis and revolution changes, signed result, plane rotation and steering margin passed')

 await button('Look along ignition radius').click()
 await frames();await fit()
 await shot('edge')
 const counts=await page.locator('#plot').evaluate(canvas=>{
   const data=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data
   let amber=0,blue=0
   for(let i=0;i<data.length;i+=4){
     if(data[i+3]<128)continue
     if(data[i]>215&&data[i+1]>162&&data[i+2]<160)amber++
     if(data[i]<190&&data[i+1]>185&&data[i+2]>215)blue++
   }
   return {amber,blue}
 })
 assert.ok(counts.amber>200&&counts.blue>200,'Missing projected tracks '+JSON.stringify(counts))
 for(const [i,name] of ['Prograde','Radial','Normal'].entries()){
   await pull(name,'positive',i)
   await pull(name,'negative',i)
 }
 await button('View from orbit pole').click()
 await frames();await fit()
 await shot('pole')
 // Lift the predicted orbit clear of the original coast, then pick a
 // visible blue pixel. A pure tilt seen from the pole overlays both lines.
 await edit('Prograde in m/s',360)
 await frames()
 const coast=await page.locator('#plot').evaluate(canvas=>{
   const width=canvas.width,height=canvas.height
   const data=canvas.getContext('2d').getImageData(0,0,width,height).data
   for(let y=height-1;y>height/2;y--){
     for(let x=Math.round(.47*width);x<width*.53;x++){
       const i=(y*width+x)*4
       if(data[i+3]>120&&data[i]<190&&data[i+1]>185&&data[i+2]>215){
         return {x:x*canvas.clientWidth/width,y:y*canvas.clientHeight/height}
       }
     }
   }
 })
 assert.ok(coast,'no plotted coast to click')
 const beforePick=await dv()
 await page.mouse.click(coast.x,coast.y);await fresh();await frames()
 assert.ok((await read('epoch'))-time>1000)
 assert.deepEqual(await dv(),beforePick)
 const grip=await center(button('Normal positive')),fixed=await node()
 await page.mouse.move(grip.x,grip.y);await page.mouse.down()
 await page.mouse.wheel(0,156);await frames(6)
 const pinned=await node()
 assert.ok(Math.hypot(fixed.x-pinned.x,fixed.y-pinned.y)<.25)
 await page.mouse.move(grip.x+.5*(grip.x-fixed.x),grip.y+.5*(grip.y-fixed.y),{steps:5})
 await page.mouse.up();await fresh()
 await button('Orbital overview').click()
 await wait('navigation','4.0000')
 await frames()
 await edit('Ignition angle ahead in degrees',180)
 await frames();await fit()
 assert.equal(await page.locator('#node').getAttribute('data-detached'),'hidden')
 await shot('far-side')
 await edit('Ignition angle ahead in degrees',35)
 await edit('Prograde in m/s',510)
 await edit('Radial in m/s',120)
 await vector(-825)
 await shot('transfer')
 assert.equal(await read('clock'),time)
 assert.equal(await read('fuel'),fuel)
 console.log('Projected tracks',counts,'and edge-on, polar and zoom-transition grips passed')
 for(const [width,height] of [[1280,720],[1024,768],[393,852],[320,568],[844,390],[736,414],[568,320],[768,1024]]){
   await page.setViewportSize({width,height})
   await frames(4)
   await fit()
   await shot('map-'+width+'x'+height)
   if(width<=393){
     await button('Hide burn controls').click();await frames();await fit()
     assert.ok(!await label('Ignition delay in seconds').isVisible())
     await shot('folded-'+width)
     await button('Show burn controls').click();await frames();await fit()
   }
 }
 await page.setViewportSize({width:1440,height:900})
 await frames()
 await clear()
 await button('Prograde positive').click()
 await fresh()
 assert.equal((await dv())[0],10)
 await button('Load on navball').click()
 await wait('program','manual')
 await wait('navigation','2.0000')
 assert.ok(await read('remaining')>9)
 await button('Cancel maneuver').click()
 await wait('program','none')
 console.log('Eight layouts, handoff and cancellation passed')
 assert.deepEqual(errors,[])
}catch(error){
 if(page)await page.screenshot({path:resolve(output,'error.jpg'),quality:95,type:'jpeg'})
 if(errors.length)console.error(errors)
 throw error
}finally{
 await browser?.close()
 await server.close()
}
