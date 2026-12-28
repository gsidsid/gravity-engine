// Run against renderer-fixture.mjs. This deliberately interrupts a real
// launch. Keep it separate from route-page, which stops on the first loss.
// Example: node scripts/flight-study/recovery.mjs --dist ../../game --out recovery.json --site forest
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { chromium } from 'playwright'
import { preview } from 'vite'

const string = {type:'string'}
const {values:v} = parseArgs({options:{
  dist:string,out:string,site:string,mode:string,angle:string,width:string,height:string,timeout:string,
}})
const routes = {forest:'forest&day=7',city:'spaceport',dune:'dune'}
const site = v.site || 'forest', modes = (v.mode || 'early,normal,late,retry').split(',')
const width = +(v.width || 640), height = +(v.height || 360), timeout = +(v.timeout || 240000)
const angle = v.angle || (process.platform === 'darwin' ? 'metal' : 'swiftshader')
assert(v.dist && v.out && Object.hasOwn(routes,site), 'Provide --dist FIXTURE --out FILE [--site forest|city|dune]')
assert(modes.every(m=>['early','final','normal','late','retry'].includes(m)))
assert([width,height,timeout].every(n=>Number.isSafeInteger(n)&&n>0))
assert(['metal','swiftshader'].includes(angle))

function install(mode) {
  const p = window.__recovery = {mode,events:[],errors:[],scenes:0,frames:0,after:0,losses:0,restores:0}
  const now = () => Math.round(performance.now())
  const record = (event, fields={}) => p.events.push({at:now(),event,...fields})
  const fail = message => p.errors.push(message)
  const screen = () => document.querySelector('#space')
  const main = () => document.querySelector('main').dataset
  const snapshot = () => {
    const {mission,seed,clock,fuel,attitude,camera,status} = main()
    return {mission,seed,clock:+clock,fuel,attitude,camera,status}
  }
  const scenes = new WeakMap()
  const gates = [0,1].map(()=>({issued:0,completed:0,failed:0,flushed:0}))
  p.gates = gates
  let extension, original, token
  const glp = WebGL2RenderingContext.prototype
  const wrap = (name,observe) => {
    const fn = glp[name]
    glp[name] = function(...args){
      const result = fn.apply(this,args)
      if(this.canvas.id==='space' && this.canvas.dataset.launch==='preparing')observe(this,result,args)
      return result
    }
  }
  wrap('fenceSync',(gl,ticket)=>{
    if(!ticket)return
    const generation = +!!p.losses
    gates[generation].issued++
    token = ticket
    // Only the last launch fence is explicitly flushed in the same turn.
    // Interrupt after submission, before a subsequent turn can poll it.
    queueMicrotask(()=>{
      const flushed = !token
      token = null
      if(!p.forced && (mode==='early'||mode==='final'&&flushed))interrupt()
    })
  })
  wrap('flush',()=>{
    if(token){gates[+!!p.losses].flushed++;token=null}
  })
  wrap('clientWaitSync',(gl,result)=>{
    const gate = gates[+!!p.losses]
    if(result===gl.WAIT_FAILED)gate.failed++
    if(result===gl.ALREADY_SIGNALED||result===gl.CONDITION_SATISFIED)gate.completed++
  })
  function interrupt(){
    original = screen()
    const gl = original.getContext('webgl2')
    extension = gl.getExtension('WEBGL_lose_context')
    if(!extension)return fail('WEBGL_lose_context unavailable')
    const debug = gl.getExtension('WEBGL_debug_renderer_info')
    p.renderer = gl.getParameter(debug?debug.UNMASKED_RENDERER_WEBGL:gl.RENDERER)
    original.addEventListener('webglcontextrestored',()=>{
      p.originalRestored = {at:now(),detached:!original.isConnected}
    },{capture:true,once:true})
    p.forced = {at:now(),state:original.dataset.state,launch:original.dataset.launch,
      ...snapshot(),fence:{...gates[0]}}
    extension.loseContext()
  }
  window.__interrupt = interrupt
  window.__restore = () => extension.restoreContext()
  window.__held = () => p.held = snapshot()
  addEventListener('webglcontextlost',e=>{
    if(e.target.id!=='space')return
    record('lost',{message:e.statusMessage})
    if(++p.losses!==1||!p.forced)fail('Unexpected context loss')
    // A native browser event can run microtasks between listeners. Check
    // cancellation only after the game's own target listener has run.
    setTimeout(()=>{
      if(!e.defaultPrevented)fail('Game did not request restoration')
    },0)
  },true)
  addEventListener('webglcontextrestored',e=>{
    if(e.target.id!=='space')return
    record('restored',{detached:!e.target.isConnected})
    p.restores++
  },true)
  window.__afterFlightFrame = ({scene,canvas,lumen,planetScene,t}) => {
    if(!scenes.has(scene)){
      scenes.set(scene,++p.scenes)
      record('scene',{id:p.scenes,canvas:canvas===original?'original':'fresh'})
    }
    const id = scenes.get(scene)
    if(id!==p.scenes||p.scenes>2||p.losses&&id===1)return fail('Old or duplicate scene rendered')
    if(!p.losses && canvas.dataset.state==='ready')p.frames++
    if(!p.losses || canvas.dataset.state!=='ready')return
    if(!p.after++){
      const land=planetScene?.auditTiles
      p.rebuilt={at:now(),id,t,...snapshot(),replaced:original!==canvas,whole:planetScene?.whole,
        lighting:!!(lumen.presented&&lumen.web.complete),shadows:canvas.dataset.shadows,
        lens:land?.lensReady,missing:land?.departureMissing,fence:{...gates[1]}}
    }
    if(p.after===3){
      // Sample the submitted back buffer before WebGL can discard it.
      const tile=document.createElement('canvas')
      tile.width=32;tile.height=18
      const ctx=tile.getContext('2d')
      ctx.drawImage(canvas,0,0,32,18)
      const data=ctx.getImageData(0,0,32,18).data
      const rgb=data.filter((_,i)=>i%4!==3)
      p.range=Math.max(...rgb)-Math.min(...rgb)
      p.colours=new Set(new Uint32Array(data.buffer)).size
    }
    p.latest={t,...snapshot()}
  }
}

const server = await preview({configFile:false,logLevel:'error',build:{outDir:resolve(v.dist)},preview:{host:'127.0.0.1',port:0}})
const study = {site,angle,width,height,dist:v.dist,runs:[]}
mkdirSync(dirname(v.out),{recursive:true})
async function run(mode) {
  let browser,page
  const result = {mode,errors:[],console:[]}
  const preflight = mode==='early'||mode==='final'
  const deferred = mode==='late'||mode==='retry'
  try {
    browser = await chromium.launch({channel:process.env.GRAVITY_BROWSER||'chromium',
      args:['--enable-gpu','--use-angle='+angle,'--mute-audio',...(angle==='swiftshader'?['--enable-unsafe-swiftshader']:[])]})
    page = await browser.newPage({viewport:{width,height},deviceScaleFactor:1})
    page.on('pageerror',e=>result.errors.push(e.message))
    page.on('crash',()=>result.errors.push('Page crashed'))
    page.on('console',m=>{
      const text=m.text().slice(0,420)
      if(m.type()==='error'||/CONTEXT_LOST_WEBGL|INVALID_|feedback loop/i.test(text)){
        if(result.console.length<30)result.console.push(text)
        if(!/CONTEXT_LOST_WEBGL/i.test(text)&&result.errors.length<10)result.errors.push(text)
      }
    })
    await page.addInitScript(install,mode)
    await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/sandbox.html?flight='+routes[site],{waitUntil:'domcontentloaded'})
    const wait=async(fn,arg=null,ms=timeout)=>{
      await page.waitForFunction(fn,arg,{timeout:ms,polling:100})
    }
    const retry = page.getByRole('button',{name:'Retry graphics',exact:true})
    if(!preflight){
      await wait(()=>__recovery.frames>=4)
      await page.keyboard.press('KeyP')
      await wait(()=>+document.querySelector('main').dataset.clock>.1)
      if(deferred){
        await page.keyboard.press('KeyP')
        await wait(()=>document.querySelector('main').dataset.status==='Paused')
      }
      await page.evaluate(()=>__interrupt())
    }
    await wait(()=>__recovery.losses&&document.querySelector('#space').dataset.state==='lost'&&
      document.querySelector('main').dataset.status==='Paused')
    await page.waitForTimeout(300)
    assert.equal(await retry.isVisible(),false,'Premature retry')
    const held=await page.evaluate(()=>__held())
    if(deferred){
      await retry.waitFor({state:'visible',timeout:18000})
      result.delay=await page.evaluate(()=>performance.now()-__recovery.forced.at)
      assert.ok(result.delay>=9900,'Recovery did not wait for the browser')
      assert.equal(await page.evaluate(()=>+document.querySelector('main').dataset.clock),held.clock)
    }
    if(mode==='retry')await retry.click()
    else await page.evaluate(()=>__restore())
    await wait(()=>__recovery.after>=5||__recovery.errors.length||document.querySelector('.fault:not(.recovery)'))
    assert.equal(await retry.isVisible(),false,'Recovery action remained visible')
    const p=await page.evaluate(()=>__recovery)
    assert.deepEqual(p.errors,[])
    assert.equal(p.losses,1)
    assert.equal(p.restores,mode==='retry'?0:1)
    assert.equal(p.scenes,2)
    assert.equal(p.forced.state,preflight?'loading':'ready')
    if(preflight){
      assert.equal(p.forced.launch,'preparing')
      assert.ok(p.forced.fence.issued>p.forced.fence.completed)
      if(mode==='early')assert.equal(p.forced.fence.issued,1)
      else assert.ok(p.forced.fence.flushed)
    }
    const r=p.rebuilt
    assert.equal(r.replaced,mode==='retry')
    assert.ok(r.fence.flushed>0&&r.fence.issued===r.fence.completed&&!r.fence.failed,'Invalid launch fence')
    assert.ok(r.whole&&r.lighting&&r.lens&&!r.missing&&r.shadows==='ready','Incomplete rebuilt scene')
    assert.ok(p.range>4&&p.colours>16,'Blank output')
    assert.equal(r.mission,routes[site].split('&')[0])
    for(const k of ['mission','seed','camera'])assert.equal(r[k],held[k],k)
    assert.ok(Math.abs(r.t-held.clock)<.00001,'Simulation clock changed while lost')
    if(mode!=='normal'){
      for(const k of ['clock','fuel','attitude','status'])assert.equal(p.latest[k],held[k],k)
      await page.keyboard.press('KeyP')
    }
    await wait(t=>__recovery.latest?.t>t+.02,held.clock)
    if(mode==='retry'){
      // Even a very late browser restoration cannot revive the old scene.
      await page.evaluate(()=>__restore())
      const frames=await page.evaluate(()=>__recovery.after)
      await wait(n=>__recovery.originalRestored&&__recovery.after>=n+4,frames,30000)
      assert.ok(await page.evaluate(()=>__recovery.originalRestored.detached))
      assert.equal(await page.evaluate(()=>__recovery.scenes),2)
    }
  } catch(e) {
    result.errors.push(String(e.stack||e).slice(0,1400))
  } finally {
    result.trace=await page?.evaluate(()=>({...window.__recovery,state:{...document.querySelector('#space')?.dataset},
      prompt:document.querySelector('.fault')?.textContent})).catch(()=>null)
    if(result.trace?.errors?.length)result.errors.push(...result.trace.errors)
    await browser?.close()
    study.runs.push(result)
    writeFileSync(v.out,JSON.stringify(study,null,2))
    console.log(site,mode,result.errors[0]||'passed')
    if(result.errors.length)process.exitCode=1
  }
}
try { for(const mode of modes)await run(mode) }
finally { await server.close() }
