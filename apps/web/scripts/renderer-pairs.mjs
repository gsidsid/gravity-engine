// Production comparison. Build both instruments with renderer-fixture.mjs.
// Reports are per-frame and raw, including the exact camera, light and exposure
// inputs. An incomplete or mismatched pair can never be marked as matched.
import { webGPUArgs } from './gpu-observer.mjs'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { resolve, join } from 'node:path'
import { parseArgs } from 'node:util'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import { imageDifference, machine, readCanvas, rendererDevice, watchRenderer } from './renderer-webgpu.mjs'

const s={type:'string'}, many={...s,multiple:true}
const {values:o,positionals}=parseArgs({allowPositionals:true, options:{
  build:many,out:s,width:s,height:s,frames:s,timeout:s,
}})
const width=+(o.width||1280),height=+(o.height||720),frames=+(o.frames||96),timeout=+(o.timeout||150000)
const out=resolve(o.out||'evidence-pairs')
mkdirSync(out,{recursive:true})
const sites=positionals.length?positionals:['dustport&stand=C4','snowport&stand=F1','forest','badlands','ice','ocean']
const builds=[],runs=[],comparisons=[]
const inputs=['mission','world','seed','place','stand','position','ship','t','time','eye','view','projection','fov','level','band','distance','output','render','jitter','sun','radiance','weather','air','haze','shown','renderer','format']
const comparePage=readFileSync(new URL('./renderer-compare.html',import.meta.url),'utf8')
const write=()=>{
  const report={width,height,frames,browser:browser.version(),host,runs,comparisons}
  writeFileSync(join(out,'review.json'),JSON.stringify(report,null,2)+'\n')
  const page=JSON.stringify(report).replaceAll('<','\\u003c')
  writeFileSync(join(out,'index.html'),comparePage.replace('__REVIEW__',()=>page))
}
function collect({frames,timeout}, capture) {
  let stable=0, start=0, lastStage
  const stages={}
  globalThis.__afterFlightFrame=({canvas,describe,lumen,planetScene,scene})=>{
    if(!start) start=performance.now()
    const c=canvas.dataset, now=Math.round(performance.now())
    const mark = (name,ok)=>{if(ok)stages[name]??=now;return ok}
    const terrain=planetScene?.auditTiles
    const ready=mark('ready',c.state==='ready')
    const world=mark('world',!!planetScene?.whole)
    const land=mark('land',!terrain||!!(terrain.settled??(!terrain.stale&&!terrain.wanted&&!terrain.waiting))&&!terrain.moving)
    const rock=mark('rock',!planetScene?.auditRubble?.waiting)
    const light=mark('light',lumen.web.ready && (!lumen.sunPlane||lumen.mapped) && !!lumen.frame.sky?.isReady())
    const signature=[lumen.targets?.w,lumen.targets?.h,lumen.web.triangles,lumen.web.root,terrain?.shown].join('/')
    const steady=ready&&world&&land&&rock&&light&&signature===lastStage
    stable=steady?stable+1:0
    lastStage=signature
    const matched=stable>=frames&&lumen.count%32===0
    if(!matched && now-start<timeout) return
    globalThis.__holdFlight=true
    const info={...describe(),stable,stages,matched,checked:{ready,world,land,rock,light},at:now}
    void capture(scene.getEngine()).then(image=>{
      globalThis.__received={...info,image}
    }).catch(e=>{globalThis.__received={...info,error:String(e)}})
  }
}
async function differences(left,right){
  const [a,b]=await Promise.all([left,right].map(name=>sharp(name).removeAlpha().raw().toBuffer({resolveWithObject:true})))
  assert.equal(a.info.width,b.info.width)
  assert.equal(a.info.height,b.info.height)
  return imageDifference(a.data,b.data,a.info.width,a.info.height)
}
async function capture(server,name,flight){
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1})
  const errors=[]
  const tag=flight.replace(/[^a-zA-Z0-9_-]+/g,'_')
  const shot={name,flight,errors,png:name+'-'+tag+'.png'}
  runs.push(shot)
  try{
    await watchRenderer(page,e=>{if(errors.length<20)errors.push(String(e).slice(0,500))})
    await page.addInitScript({content:'('+collect.toString()+')('+JSON.stringify({frames,timeout})+','+readCanvas.toString()+')'})
    await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/sandbox.html?flight='+flight,{waitUntil:'domcontentloaded'})
    await page.waitForFunction(()=>document.querySelector('#space')?.dataset.state==='ready',null,{timeout})
    await page.mouse.move(1,1)
    await page.keyboard.press('KeyH')
    await page.waitForFunction(()=>window.__received,null,{timeout:timeout+5000})
    const { image, error, ...frame } = await page.evaluate(()=>window.__received)
    Object.assign(shot,frame)
    shot.gpu=await rendererDevice(page,errors)
    shot.renderer=shot.gpu?.devices.at(-1)
    assert.equal(shot.scene?.graphics,'webgpu')
    if(error) throw Error(error)
    assert.deepEqual([image.width,image.height],shot.output)
    const png=Buffer.from(image.png,'base64')
    shot.format=image.format
    writeFileSync(join(out,shot.png),png)
    // Also retain the composited page including any UI. Pair metrics use
    // the exact canvas pixels of the frame whose camera was recorded.
    shot.page=name+'-'+tag+'-page.png'
    await page.screenshot({path:join(out,shot.page)})
    const stats=await sharp(png).greyscale().stats()
    shot.luminance=stats.channels[0].mean
    console.log(shot.png,shot.at,shot.matched,JSON.stringify(shot.checked),shot.sun,shot.render,shot.triangles,shot.luminance.toFixed(2))
    assert(shot.matched && shot.luminance>3 && shot.luminance<253)
    assert(shot.scene?.lighting==='traced'||shot.scene?.lighting==='hybrid')
    assert.equal(shot.time,0)
    assert.deepEqual(errors,[])
  }catch(e){
    shot.gpu??=await rendererDevice(page,errors)
    shot.failed=String(e).slice(0,500)
    console.error(shot.png,shot.failed,errors.slice(0,2))
    process.exitCode=1
  }finally{
    await page.close()
    write()
  }
  return shot
}
const browser=await chromium.launch({channel:process.env.GRAVITY_BROWSER||'chromium',args:webGPUArgs()})
const host=machine(browser)
try{
  for(const spec of o.build??[]){
    const [name,...folder]=spec.split('=')
    assert(/^[\w-]+$/.test(name) && !builds.some(b=>b.name===name))
    const server=await preview({configFile:false,logLevel:'error',build:{outDir:resolve(folder.join('='))},preview:{host:'127.0.0.1',port:0}})
    builds.push({name,server})
  }
  assert(builds.length>=2)
  for(const site of sites){
    let ref
    for(const {name,server} of builds){
      const shot=await capture(server,name,site)
      if(!ref){ref=shot;continue}
      const changed=inputs.filter(k=>JSON.stringify(shot[k])!==JSON.stringify(ref[k]))
      const accepted=!ref.failed&&!shot.failed&&!changed.length
      const compare={site,reference:ref.name,candidate:name,accepted,changed}
      if(accepted) compare.image=await differences(join(out,ref.png),join(out,shot.png))
      else process.exitCode=1
      comparisons.push(compare)
      console.log(JSON.stringify(compare));write()
    }
  }
}finally{
  await browser.close()
  await Promise.all(builds.map(b=>b.server.close()))
}
