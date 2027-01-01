// Browser capture. The rain and icing cases use real worker checkpoints in
// the requested directory. No rendering parameters are overridden.
import { webGPUArgs } from './gpu-observer.mjs'
import {resolve} from 'node:path'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {chromium} from 'playwright'
import { initSync } from '../src/pkg/gravity.js'
import { preset, validSave, saveFrame } from '../src/sandbox/simulation/schema.ts'
import { readFileSync } from 'node:fs'
initSync({module:readFileSync(new URL('../src/pkg/gravity_bg.wasm',import.meta.url))})
let reply
const worker=globalThis.self={postMessage:r=>reply=structuredClone(r)}
await import('../src/sandbox/simulation/flight.worker.ts')
const send=async q=>{await worker.onmessage({data:structuredClone(q)});if(reply.kind==='error')throw Error(reply.message);return reply.tick??reply}
const reset=(mission,extra={})=>send({kind:'reset',setup:{...preset(mission),...extra}})
import {outlook} from '../src/pkg/gravity.js'
import {worldFor} from '../src/sandbox/simulation/worlds.ts'
const ask=send,start=m=>reset(m,{vehicle:'kestrel'})
async function stormAt(mission, kinds, least) {
  const t = await start(mission)
  const world = worldFor(t.setup)
  const p = t.craft.state.position_m
  for (let time = 0; time < 2e6; time += 900) {
    const a = 7.292115e-5 * time,
      [c, s] = [Math.cos(a), Math.sin(a)]
    const position_m = [c * p[0] - s * p[1], s * p[0] + c * p[1], p[2]]
    const now = JSON.parse(outlook(JSON.stringify({ world, position_m, time_s: time, reach_m: 0 })))
    const storm = now.storms.find((v) => kinds.includes(v.kind) && v.severity * v.strength > least)
    const middle = storm && Math.hypot(...storm.center_m) < 0.35 * storm.radius_m
    if (middle) return { t, time, position_m, c, s }
  }
  throw Error('no such storm')
}
async function enter({ t, time, position_m, c, s }) {
  const save = saveFrame(t)
  const turn = ([x, y, z]) => [c * x - s * y, s * x + c * y, z]
  save.craft = {
    ...save.craft,
    position_m,
    velocity_m_s: turn(save.craft.velocity_m_s),
    time_s: time,
  }
  save.station = { ...save.station, time_s: time }
  const [x, y, z, w] = save.pose.attitude_xyzw
  const [h, k] = [Math.sin(Math.atan2(s, c) / 2), Math.cos(Math.atan2(s, c) / 2)]
  save.pose.attitude_xyzw = [k * x - h * y, k * y + h * x, k * z + h * w, k * w - h * z]
  delete save.air.airframe
  delete save.skin
  return ask({ kind: 'restore', save })
}
const output=resolve(process.argv[2]??'artifacts/glass')
const cases=process.argv.length>3?process.argv.slice(3):['entry','station','spaceport','snowport']
await mkdir(output,{recursive:true})
const server=await createServer({root:resolve(import.meta.dirname,'..'),cacheDir:resolve(output,'vite'),
  server:{host:'127.0.0.1',port:0,watch:null,hmr:false},logLevel:'error'})
let browser,page
try{
 await server.listen()
 browser=await chromium.launch({channel:process.env.GRAVITY_BROWSER??'chrome',args:['--mute-audio', ...webGPUArgs()]})
 const errors=[]
 for(const scenario of cases){
   const [mission,scenarioType]=scenario.split('-')
   const source=server.resolvedUrls.local[0]+'sandbox.html?flight='+mission+(scenarioType==='night'?'&watch=night':'')
   page=await browser.newPage({viewport:{width:1600,height:900}})
   page.setDefaultTimeout(45000)
   page.on('pageerror',e=>{console.error(e);errors.push(e.message)})
   page.on('console',e=>{if(e.type()==='error'){console.error(e.text().slice(0,1024));errors.push(e.text().slice(0,256))}})
   const button=name=>page.getByRole('button',{name,exact:true})
   const frame=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
   const field=k=>page.locator('main').getAttribute('data-'+k)
   async function shot(name){
     await page.mouse.move(3,730)
     await frame()
     await page.screenshot({path:resolve(output,name+'.jpg'),type:'jpeg',quality:97})
     console.log(name,await field('clock'),await page.locator('#space').getAttribute('data-moisture'))
   }
   if(scenarioType==='storm'){
     const snow=['ice','snowport'].includes(mission)
     const tick=await enter(await stormAt(mission,snow?['snow']:['rain','thunder'],mission==='meadow'?.35:mission==='ice'?.3:.25))
     const record=saveFrame(tick)
     assert.ok(validSave(record))
     const saved=JSON.stringify(record)
     await page.addInitScript(s=>localStorage.setItem('gravity.sandbox.kestrel.v1',s),saved)
   }
   await page.goto(source+(scenarioType!=='storm'?'&camera=cockpit':''))
   await page.waitForSelector('#space[data-state=ready]')
   if(scenarioType==='storm'){
      await button('Instruments').click()
      await button('Restore checkpoint').click()
      await page.waitForFunction(()=>Number(document.querySelector('main').dataset.clock)>100)
      await button('Cockpit').click()
   }
   await page.waitForSelector('main[data-navigation="1.0000"] #space[data-glass=active]')
   if(await field('status')!=='Paused')await page.keyboard.press('p')
   await frame()
   await shot(scenario)
   if(scenarioType==='storm'||mission==='entry'||mission==='snowport'){
     const start=Number(await field('clock'))
     await page.keyboard.press('p')
     await page.waitForFunction(t=>Number(document.querySelector('main').dataset.clock)>t,start+3)
     await page.keyboard.press('p')
     await shot(scenario+'-later')
   }
   await page.keyboard.press('v')
   await page.waitForSelector('main[data-navigation="0.0000"] #space:not([data-glass])')
   await page.keyboard.press('v')
   await page.waitForSelector('main[data-navigation="1.0000"] #space[data-glass=active]')
   if(mission==='entry'){
     await page.keyboard.press('c')
     await page.waitForSelector('main[data-band=ship] #space:not([data-glass])')
     await page.waitForTimeout(600)
     await shot(scenario+'-ship')
     await page.keyboard.press('c')
     await page.waitForSelector('main[data-camera="track"]')
     await frame()
     await shot(scenario+'-side')
   }
   await page.close();page=undefined
 }
 assert.deepEqual(errors,[])
} catch(e){
 if(page)await page.screenshot({path:resolve(output,'fault.jpg'),type:'jpeg',quality:93}).catch(()=>{})
 throw e
} finally{await browser?.close();await server.close()}
