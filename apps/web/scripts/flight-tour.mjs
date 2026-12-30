// Fly the actual sandbox. Collect full frames, distance views and shader failures
// separately. No maps or models are injected by the tour.
import { webGPUArgs } from './gpu-observer.mjs'
import {mkdir,realpath,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {chromium} from 'playwright'
import {createServer} from 'vite'
import {observeGPU} from './flight-controls.mjs'
import {worldFor} from '../src/sandbox/simulation/worlds.ts'

const root=resolve(import.meta.dirname,'..')
const out=resolve(process.argv[2]??'artifacts/flight-tour')
const cases=process.argv.length>3 ? process.argv.slice(3)
  : ['alpine','forest','dune','ice','meadow','marsh','ocean','badlands','spaceport','snowport','dustport','spaceport-night']
await mkdir(out,{recursive:true})
const server=await createServer({
  root, cacheDir:resolve(out,'cache'),
  server:{port:0,host:'127.0.0.1',strictPort:false,watch:null,hmr:false,fs:{allow:[
    root,resolve(root,'../host'),resolve(root,'../../examples/surface'),await realpath(resolve(root,'node_modules')),await realpath(resolve(root,'../host/node_modules'))
  ]}},logLevel:'error'
})
const results=[]
let browser
try {
  await server.listen()
  browser=await chromium.launch({channel:process.env.GRAVITY_BROWSER??'chrome',args:['--mute-audio',...webGPUArgs()]})
  for(const name of cases){
    const [mission,day]=name.split('-')
    const world=worldFor({mission})
    if(!world)throw Error('Unknown mission '+mission)
    const start=Date.now()
    const context=await browser.newContext({viewport:{width:1536,height:864},deviceScaleFactor:1})
    const page=await context.newPage()
    await page.addInitScript(observeGPU)
    const r={name,world,errors:[],frames:[]}
    const fail=error=>{
      const message=String(error).slice(0,460)
      if(!r.errors.includes(message)&&r.errors.length<15){console.error(name,message);r.errors.push(message)}
    }
    page.on('pageerror',fail)
    page.on('console',e=>{
      if(e.type()==='error'||/GPUValidationError|cannot compile|Error compiling|device lost/i.test(e.text()))fail(e.text())
    })
    const timeout=Number(process.env.FLIGHT_TIMEOUT??145000)
    page.setDefaultTimeout(timeout)
    try{
      const url=new URL('sandbox.html',server.resolvedUrls.local[0])
      url.searchParams.set('flight',mission)
      if(day==='night')url.searchParams.set('watch','night')
      if(process.env.QUALITY)url.searchParams.set('quality',process.env.QUALITY)
      console.log(name,'start')
      await page.goto(url.href,{waitUntil:'domcontentloaded'})
      const scene=page.locator('#space')
      await page.waitForSelector('#space[data-state=ready]')
      if(await page.locator('main').getAttribute('data-status')!=='Paused')await page.keyboard.press('p')
      r.ready=(Date.now()-start)/1000
      console.log(name,'ready',r.ready)
      await page.waitForSelector('#space[data-scenery=whole]')
      r.whole=(Date.now()-start)/1000
      await page.mouse.move(5,740)
      const wait=async frames=>page.evaluate(remaining=>new Promise(resolve=>{
        const step=()=>--remaining<=0?resolve():requestAnimationFrame(step)
        requestAnimationFrame(step)
      }),frames)
      await page.waitForTimeout(750)
      const take=async(label,n)=>{
        await wait(n)
        const frame=await page.evaluate(()=>{
          const s=window.__scene, e=s.getEngine()
          const gpu=window.__flightGPU
          return {data:{...document.querySelector('#space').dataset},lights:!!window.__light,
            meshes:s.meshes.length,active:s.getActiveMeshes().length,triangles:Math.floor(s.getActiveIndices()/3),
            drawCalls:e._drawCalls.current,gpu,
            eye:s.activeCamera.globalPosition.asArray(),tiles:window.__tiles?.()}
        })
        if(frame.data.graphics!=='webgpu'||!frame.gpu.devices.length)fail('Missing WebGPU device')
        for(const message of frame.gpu.errors)fail(message)
        for(const loss of frame.gpu.losses)fail('WebGPU device lost '+loss.message)
        if(!frame.lights)fail('Missing lighting pipeline')
        r.frames.push({label,...frame})
        await page.screenshot({path:resolve(out,label+'.jpg'),type:'jpeg',quality:96,timeout})
        console.log(label,JSON.stringify({active:frame.active,triangles:frame.triangles,elapsed:(Date.now()-start)/1000}))
      }
      await take(name,9)
      if(world.port){
        const aim=async(eye,at,fov)=>page.evaluate(({eye,at,fov})=>{
          const node=window.__light?.frame.site??window.__scene.getTransformNodeByName('Terminal')
          if(!node)throw Error('No loaded spaceport')
          const base=node.getAbsolutePosition().asArray()
          const add=point=>point.map((v,k)=>v+base[k])
          window.__lens={eye:add(eye),at:add(at),fov}
          window.__light?.cut()
        },{eye,at,fov})
        await aim([-3800,3550,-4750],[120,0,425],1.03)
        await take(name+'-survey',12)
        await aim([-620,178,-890],[100,66,210],.86)
        await take(name+'-arrival',13)
      }
    }catch(e){
      fail(e)
      await page.screenshot({path:resolve(out,name+'-issue.jpg'),type:'jpeg',quality:90,timeout:15000}).catch(()=>{})
    }finally{
      results.push(r)
      await writeFile(resolve(out,'report.json'),JSON.stringify(results,null,2))
      await context.close()
    }
  }
}finally{
  await browser?.close()
  await server.close()
}
if(results.some(r=>!r.frames.length||r.errors.length))process.exitCode=1
