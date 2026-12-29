// Run against untouched "npm run build" outputs. Observe only exported HUD
// values and native browser events. Counters measure callbacks, not scanout.
import { chromium } from 'playwright'
import { preview } from 'vite'
import { mkdirSync,writeFileSync } from 'node:fs'
import { resolve,join } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { cpus, totalmem, arch, platform, release } from 'node:os'
const [root,site,out,which,channel='chrome']=process.argv.slice(2)
if(!root||!['forest','spaceport','dune'].includes(site)||!out||!['staged','trial'].includes(which))throw Error('Expected production dist, site, new directory, side')
mkdirSync(out)
const log={site,which,cores:cpus().length,cpu:cpus()[0]?.model,ram:totalmem(),arch:arch(),os:platform()+release(),errors:[],phases:[]}
let browser,server
try {
  server=await preview({root:process.cwd(),configFile:false,logLevel:'error',build:{outDir:resolve(root)},preview:{host:'127.0.0.1',port:0}})
  browser=await chromium.launch({channel,headless:false,args:['--enable-gpu','--use-angle=metal']})
  log.version=browser.version()
  const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1})
  page.on('pageerror',e=>log.errors.push(e.message))
  page.on('crash',()=>log.errors.push('page crashed'))
  await page.addInitScript(()=>{
    const result=window.__handoffReadout={events:[],frames:[],readyAt:null}
    const read=window.__readLens=()=>{
      const main=document.querySelector('main.sandbox')?.dataset||{}
      const canvas=document.querySelector('#space')?.dataset||{}
      const {view,camera,band,navigation,clock,mission}=main
      return {t:performance.now(),state:canvas.state,view,camera,band,navigation,clock,mission}
    }
    function observe(){
      const f=read()
      if(result.readyAt==null&&f.state==='ready'&&document.querySelector('main.sandbox .hud:not([inert])')) result.readyAt=f.t
      if(result.readyAt!=null)result.frames.push(f)
      requestAnimationFrame(observe)
    }
    requestAnimationFrame(observe)
    for(const event of ['keydown','wheel','pointerdown','pointerup','webglcontextlost','webglcontextrestored','visibilitychange'])
      addEventListener(event,e=>result.events.push({...read(),event,key:e.code,wheel:e.deltaY,trusted:e.isTrusted,visible:document.visibilityState}),true)
  })
  await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/sandbox.html?'+(process.env.RENDER_LAB?'renderLab='+encodeURIComponent(process.env.RENDER_LAB)+'&':'')+'flight='+site+(site==='forest'?'&day=7':''),{waitUntil:'domcontentloaded',timeout:90000})
  await page.waitForFunction(()=>window.__handoffReadout.readyAt!==null,null,{timeout:360000,polling:200})
  log.ready=await page.evaluate(()=>{
    const canvas=document.querySelector('#space'),gl=canvas.getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info')
    return {...window.__readLens(),readyAt:window.__handoffReadout.readyAt,visible:document.visibilityState,width:canvas.width,height:canvas.height,renderer:ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)}
  })
  if(log.ready.mission!==site||!log.ready.renderer||/swiftshader|llvmpipe/i.test(log.ready.renderer)||log.ready.visible!=='visible')throw Error('Unexpected launch '+JSON.stringify(log.ready))
  await wait(800)
  const take=async (name)=>page.screenshot({path:join(out,name+'.png'),timeout:20000})
  async function phase(name,run,seconds,expected={}){
    const from=await page.evaluate(()=>window.__readLens())
    await run()
    await wait(1000*seconds)
    const to=await page.evaluate(()=>window.__readLens())
    const ok=Object.entries(expected).every(([k,v])=>to[k]===v)
    log.phases.push({name,from,to,expected,ok})
    if(which==='trial'&&!ok)log.errors.push('Unexpected '+name+' '+JSON.stringify(to))
  }
  const key=k=>page.keyboard.press(k),pair=async k=>{await key(k);await key(k)}
  const ship={band:'ship',view:'flight'}
  const reset=async()=>{await key('Digit1');await wait(1800)}
  await phase('settled',async()=>{},2.5,{...ship,camera:'track'})
  await take('flight')
  await phase('rapid-cycle',()=>pair('KeyC'),2.2,{...ship,camera:'chase'})
  await reset()
  await phase('rapid-orbit',()=>pair('KeyM'),2.6,ship)
  await reset()
  await phase('rapid-instruments',()=>pair('KeyV'),2.6,{band:'cockpit',view:'flight',camera:'pilot'})
  await take('cabin')
  await reset()
  await phase('zoom-drag',async()=>{
    await page.mouse.move(614,357)
    for(const dy of [210,-210,180,-180]){
      await page.mouse.wheel(0,dy);await wait(380)
    }
    await page.mouse.down();await page.mouse.move(749,315,{steps:8});await page.mouse.up()
  },1.4,ship)
  await take('turn')
  await phase('orbit',()=>key('KeyM'),5,{band:'orbit',view:'map'})
  await phase('return',()=>key('KeyM'),4,ship)
  const r=log.trace=await page.evaluate(()=>window.__handoffReadout)
  if(r.events.some(e=>e.event==='webglcontextlost'||e.visible!=='visible')||r.frames.some(f=>f.state!=='ready'))log.errors.push('Lost context, readiness or window visibility')
  for (const p of log.phases){
    const rows=r.frames.filter(f=>p.from.t<=f.t&&f.t<=p.to.t)
    const gaps=rows.slice(1).map((f,i)=>f.t-rows[i].t).sort((a,b)=>a-b)
    const levels=rows.map(f=>Number(f.navigation)).filter(Number.isFinite)
    Object.assign(p,{callbacks:rows.length,rate:1000*rows.length/(p.to.t-p.from.t),p95:gaps[Math.ceil(.95*gaps.length)-1],max:gaps.at(-1),minLevel:Math.min(...levels),maxLevel:Math.max(...levels)})
    if(!rows.length)log.errors.push('No callbacks for '+p.name)
    if(p.name==='zoom-drag'&&!(p.maxLevel-p.minLevel>.05))log.errors.push('Wheel motion missing')
  }
  console.log(JSON.stringify({ready:log.ready,phases:log.phases.map(p=>[p.name,p.ok,p.to.camera,p.to.band,p.rate]),errors:log.errors}))
} catch(e) {log.errors.push(String(e));console.error(e)} finally {
  writeFileSync(join(out,'hud.json'),JSON.stringify(log))
  await browser?.close()
  await server?.close()
}
if(log.errors.length)process.exitCode=1
