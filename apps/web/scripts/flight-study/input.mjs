// Paused, trusted browser input against a stock renderer-fixture build.
// Endpoints are CPU submissions. No pixel reads, synthetic route or display timing.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'

function observe(){
  const p=window.__input={events:[],frames:[],errors:[]}
  let label='',camera,route,checks=0
  window.__mark=value=>{label=value}
  addEventListener('webglcontextlost',()=>p.errors.push('WebGL context lost'),true)
  for(const kind of ['keydown','pointermove','wheel'])addEventListener(kind,e=>{
    if(!label||kind==='pointermove'&&!(e.buttons&1))return
    const at=performance.now()
    p.events.push({label,kind,at,stamp:e.timeStamp,trusted:e.isTrusted,target:e.target.id,
      code:e.code,dx:e.movementX,dy:e.deltaY,index:p.frames.length,dest:route.destination})
  },true)
  window.__beforeFlightFrame=(_,ctx)=>{
    route=ctx.route
    if(camera!==ctx.camera){
      camera=ctx.camera
      camera.onAfterCheckInputsObservable?.add(()=>checks++)
    }
    checks=0
  }
  window.__afterFlightFrame=({canvas,lens,camera,planetScene,t,dt})=>{
    const at=performance.now()
    if(canvas.dataset.state!=='ready')return
    if(!p.ready){
      p.ready=at
      const gl=canvas.getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info')
      p.renderer=gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER)
    }
    const {status,view,camera:cam,mission}=document.querySelector('main').dataset
    p.frames.push({label,at,t,dt,cam,status,view,mission,checks:camera.onAfterCheckInputsObservable?checks:null,
      band:route.band,level:route.level,dest:route.destination,alpha:camera.alpha,beta:camera.beta,
      range:lens.range,fov:lens.fov,eye:lens.view.eye.asArray(),nose:lens.view.nose.asArray(),
      matrix:Array.from(camera.getViewMatrix().m),lens:planetScene?.auditTiles?.lensReady,
      scenery:canvas.dataset.scenery,render:canvas.dataset.renderSize})
  }
}

const changed=(a,b)=>a.some((x,i)=>Math.abs(x-b[i])>1e-6)
const angle=(a,b)=>Math.acos(Math.max(-1,Math.min(1,a.reduce((v,x,i)=>v+x*b[i],0)/
  (Math.hypot(...a)*Math.hypot(...b)))))*180/Math.PI
const optical=(a,b)=>changed(a.eye,b.eye)||changed(a.nose,b.nose)||Math.abs(a.fov-b.fov)>1e-6
export function inputSummary({events,frames}){
  const samples=[]
  for(const label of new Set(events.map(e=>e.label))){
    const motion=events.filter(e=>e.label===label)
    const e=motion[0],from=frames[e.index-1]
    if(!from)throw Error('Missing quiet frame before '+label)
    const series=[]
    for(let i=e.index;i<frames.length&&frames[i].label===label;i++)series.push(frames[i])
    if(!series.length)throw Error('Input had no following submission in '+label)
    const first=test=>{
      const i=series.findIndex(test)
      return i<0?null:{frame:i+1,ms:series[i].at-e.at}
    }
    const last=series.at(-1)
    const sign=Math.sign(e.dy)
    samples.push({label,events:motion.length,submissions:series.length,
      groups:new Set(motion.map(m=>m.index)).size,queueMs:e.at-e.stamp,
      first:first(f=>optical(from,f)&&changed(from.matrix,f.matrix)),
      intent:first(f=>f.dest!==e.dest),rotation:first(f=>Math.abs(f.alpha-from.alpha)>1e-6),
      wheel:sign?first(f=>(f.level-from.level)*sign>1e-6&&optical(from,f)&&changed(from.matrix,f.matrix)):undefined,
      end:{cam:last.cam,band:last.band,level:last.level,view:last.view,angle:angle(from.nose,last.nose)},
      maxGap:Math.max(...series.map((f,i)=>f.at-(series[i-1]??from).at)),
      pending:series.filter(f=>f.lens===false).length})
  }
  const end=label=>frames.findLast(f=>f.label===label)
  const start=end('home'),returning=end('trackAfterCabin')
  return {samples,carryDegrees:start&&returning?angle(start.nose,returning.nose):undefined,
    checks:frames.slice(1).filter(f=>f.checks!==null&&f.checks!==1).length}
}

async function run(){
  const opt={type:'string'}
  const {values:v}=parseArgs({options:{dist:opt,out:opt,site:opt,angle:opt,mode:opt,width:opt,height:opt,timeout:opt}})
  const site=v.site||'forest',mode=v.mode||'short',width=+(v.width||1280),height=+(v.height||720)
  const route={forest:'forest&day=7',city:'spaceport',dune:'dune'}[site]
  const angle=v.angle||(process.platform==='darwin'?'metal':'swiftshader')
  assert(v.dist&&v.out&&route&&['short','full'].includes(mode)&&['metal','swiftshader'].includes(angle))
  const {chromium}=await import('playwright'),{preview}=await import('vite')
  const server=await preview({configFile:false,logLevel:'error',build:{outDir:resolve(v.dist)},preview:{host:'127.0.0.1',port:0}})
  let browser,page
  const errors=[]
  try{
    browser=await chromium.launch({channel:process.env.GRAVITY_BROWSER||'chromium',
      args:['--enable-gpu','--use-angle='+angle,'--mute-audio',...(angle==='swiftshader'?['--enable-unsafe-swiftshader']:[])]})
    page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1})
    page.on('pageerror',e=>errors.push(String(e)))
    page.on('console',m=>{if(m.type()==='error'||/INVALID_|CONTEXT_LOST_WEBGL/i.test(m.text()))errors.push(m.text().slice(0,250))})
    await page.addInitScript(observe)
    await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/sandbox.html?flight='+route,{waitUntil:'domcontentloaded'})
    await page.waitForFunction(()=>__input.frames.length>=12,null,{timeout:+(v.timeout||240000)})
    const mark=name=>page.evaluate(value=>__mark(value),name)
    const wait=(label,n,level,cam)=>page.waitForFunction(({label,n,level,cam})=>{
      const f=__input.frames.at(-1),e=__input.events.find(e=>e.label===label)
      return e&&__input.frames.length>=e.index+n&&
        (level===undefined||Math.abs(f.level-level)<.00001&&f.dest===level)&&(!cam||f.cam===cam)
    },{label,n,level,cam},{timeout:60000})
    const key=async(label,code,level,cam,n=3)=>{
      await mark(label)
      await page.keyboard.press(code)
      await wait(label,n,level,cam)
    }
    const drag=async(label,sign,held=5)=>{
      const [x,y]=await page.evaluate(()=>{
        for(const y of [.52,.41,.34,.61])for(const x of [.48,.52,.42,.58]){
          const point=[Math.round(innerWidth*x),Math.round(innerHeight*y)]
          if(document.elementFromPoint(...point)?.id==='space')return point
        }
        throw Error('Flight canvas not exposed for drag')
      })
      await page.mouse.move(x,y)
      await page.mouse.down()
      await mark(label)
      await page.mouse.move(x+sign*Math.round(width*.09375),y)
      await wait(label,held)
      await page.mouse.up()
    }
    await drag('dragRight',1)
    await key('center','KeyF',2,'track')
    await drag('dragLeft',-1)
    await key('centerAgain','KeyF',2,'track')
    for(let i=0;i<4;i++){
      const label='wheel'+i
      await mark(label)
      for(let j=0;j<6;j++)await page.mouse.wheel(0,i%2?-150:150)
      await wait(label,4)
    }
    await key('ship','Digit1',2,'track')
    await key('towardCabin','KeyC',undefined,undefined,1)
    await key('reverseCabin','KeyC',2,'chase')
    await key('track','KeyC',2,'track')
    await key('towardMap','KeyM',undefined,undefined,1)
    await key('reverseMap','KeyM',2,'track')
    await key('home','KeyF',2,'track')
    await key('cabin','KeyC',1,'pilot')
    await drag('cabindrag',1)
    await key('trackAfterCabin','Digit1',2,'track')
    if(mode==='full'){
      await key('reset','KeyF',2,'track')
      await key('pilot','KeyC',1,'pilot')
      await key('chase','KeyC',2,'chase')
      await drag('chasedrag',1)
      await key('external','KeyC',2,'track')
      await key('orbit','KeyM',4,'track')
      await drag('orbitdrag',-1)
      await key('return','Digit1',2,'track')
    }
  }catch(e){errors.push(String(e))}
  finally{
    const data=await page?.evaluate(()=>__input).catch(()=>null)
    await browser?.close()
    await server.close()
    if(!data)throw Error(errors.join(' / ')||'Missing input trace')
    errors.push(...data.errors)
    if(data.events.some(e=>!e.trusted))errors.push('Untrusted inputs')
    if(data.frames.some(f=>f.t!==data.frames[0].t||f.mission!==route.split('&')[0]||f.status!=='Paused'))errors.push('Expected a paused flight throughout')
    let summary
    try{
      summary=inputSummary(data)
      for(const s of summary.samples){
        if(s.label.startsWith('wheel')&&!s.wheel)errors.push(s.label+' failed to reverse')
        if(['dragRight','dragLeft','orbitdrag'].includes(s.label)&&!s.first)errors.push(s.label+' produced no change')
      }
      console.log(JSON.stringify({carryDegrees:summary.carryDegrees,extraOrMissingChecks:summary.checks,
        first:summary.samples.map(s=>[s.label,s.first?.frame,s.wheel?.frame,s.first?.ms])}))
    }catch(e){errors.push(String(e))}
    mkdirSync(dirname(v.out),{recursive:true})
    writeFileSync(v.out,JSON.stringify({site,mode,width,height,angle,...data,summary,errors},null,2))
    if(errors.length){console.error(errors);process.exitCode=1}
  }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await run()
