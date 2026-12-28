// Node 24 from apps/web. Use a normal renderer-fixture build (also works
// with --matrix, without a matrix controller). No save, forced sample, forced
// lens, frame hold, canvas readback, GPU timer, HUD suppression or speed change.
// node scripts/flight-study/native-camera.mjs BUILD dune NEW_DIR --headed --trace
import {mkdirSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {parseArgs} from 'node:util'
import {observePilot,pilotEvidence} from './wall-live.mjs'
import {presentation,traceFrames} from './presentation.mjs'

const queries={dune:'dune',forest:'forest&day=7',spaceport:'spaceport'}
const actions=[
  {name:'near',dy:-91,rest:true},
  {name:'out',dy:169,rest:true},
  {name:'inward',dy:-167},
  {name:'reverse',dy:159},
  {name:'return',dy:-141,rest:true},
  {name:'orbitDrag'}
]

// Same predicate on the page (choosing when to send the next input) and
// from the saved observations. New pilot samples change focus and lighting
// even with no input. Compare the *ship-relative* camera and the actual view.
export function response(e,a,b){
  const changed=a.view.some((x,i)=>Math.abs(x-b.view[i])>1e-6)
  if(!changed||!(Math.hypot(...a.eye.map((x,i)=>x-b.eye[i]))>.001))return false
  if(e.kind==='wheel'){
    const sign=Math.sign(e.dy)
    return (b.dest-a.dest)*sign>1e-6&&(b.level-a.level)*sign>1e-6&&(b.range-a.range)*sign>.001
  }
  // A terrain adjustment to pitch or an inertial input value alone isn't
  // a pan. Require a consistent yaw of the eye and rendered optical axis.
  const turn=(x,z)=>Math.atan2(Math.sin(z-x),Math.cos(z-x))
  const yaw=turn(a.alpha,b.alpha)
  const az=turn(Math.atan2(a.eye[2],a.eye[0]),Math.atan2(b.eye[2],b.eye[0]))
  const ray=turn(Math.atan2(a.view[10],a.view[2]),Math.atan2(b.view[10],b.view[2]))
  return Math.abs(yaw)>.001&&az*Math.sign(yaw)>.001&&ray*Math.sign(yaw)>.001
}
export function usable(f,site){
  return !!(f.calls>0&&f.active&&f.whole&&f.covered&&f.focused&&f.lensReady&&f.lighting&&
    f.output[0]===f.render[0]&&f.output[1]===f.render[1]&&
    (site!=='spaceport'||f.port&&f.share>=1))
}

function observe({site,warm,trace,actions},response,usable){
  const p=window.__live={site,frames:[],events:[],pilot:[],errors:[],warm:0,advance:0}
  let state,from
  addEventListener('webglcontextlost',()=>p.errors.push('WebGL context lost'),true)
  for(const kind of ['keydown','wheel','pointerdown','pointermove','pointerup'])addEventListener(kind,e=>{
    if(!p.armed||p.done||kind==='pointermove'&&!(e.buttons&1))return
    const ms=performance.now()
    if(kind==='keydown'&&e.code==='KeyP')p.start=ms
    p.events.push({kind,ms,stamp:e.timeStamp,trusted:e.isTrusted,target:e.target?.id,
      index:p.frames.length,dy:e.deltaY,unit:e.deltaMode,code:e.code,buttons:e.buttons,
      x:e.clientX,y:e.clientY,id:e.pointerId,level:state.route.level,dest:state.route.destination})
    if(kind==='pointerup')p.released=true
    if(kind==='wheel'||kind==='pointermove')p.input=p.events.length-1
  },true)
  window.__beforeFlightFrame=(_,ctx)=>{
    state=ctx
    from=ctx.camera.getScene().getEngine()._drawCalls?.current
  }
  window.__afterFlightFrame=f=>{
    const ms=performance.now()
    if(p.done||p.errors.length)return
    try{
      const {scene,camera,lens,lumen,canvas,planetScene:land,sample,t}=f
      if(canvas.dataset.state!=='ready'){
        if(p.armed)throw Error('Renderer left ready state')
        return
      }
      const {route,ctrl}=state,tiles=land?.auditTiles
      const {status,mission,view:deck,camera:mode}=document.querySelector('main').dataset
      const frame={ms,t,mission,status,deck,mode,running:ctrl.running,focus:[...f.focus],
        impact:!!(sample.craft.impact||sample.air?.failed||sample.air?.landed||sample.air?.crashed||sample.hardware?.failed),
        level:route.level,dest:route.destination,range:lens.range,fov:camera.fov,
        alpha:camera.alpha,beta:camera.beta,eye:lens.view.eye.asArray(),view:Array.from(camera.getViewMatrix().m),
        output:[canvas.width,canvas.height],render:[lumen.targets?.w,lumen.targets?.h],
        active:land?.auditActive,whole:land?.whole,port:land?.auditPort,share:f.portShare,
        covered:tiles?.covered,focused:tiles?.focused,lensReady:tiles?.lensReady,
        settled:tiles?.settled,metres:tiles?.metres,waiting:tiles?.waiting,stale:tiles?.stale,
        lighting:!!lumen.web.usable&&canvas.dataset.shadows==='ready',history:lumen.historyAge,
        calls:scene.getEngine()._drawCalls?.current-from}
      if(p.start==null){
        if(!p.armed){
          p.warm=usable(frame,site)?p.warm+1:0
          if(p.warm<warm)return
          const gl=scene.getEngine()._gl,ext=gl.getExtension('WEBGL_debug_renderer_info')
          p.gpu=gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER)
          p.seed=sample.setup.seed
          p.reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
          p.armed=true
        }
        p.before=frame
        return
      }
      const i=p.frames.length
      p.frames.push(frame)
      if(trace)frame.submitted=performance.mark('flight-submission-'+i).startTime
      if(frame.impact||status==='Ended')throw Error('Flight ended during input test')
      if(t>p.before.t&&frame.running&&usable(frame,site))p.playing=true
      if(p.input==null)return
      const e=p.events[p.input],prior=p.frames[e.index-1],action=actions[p.advance]
      const ok=b=>response(e,prior,b)&&usable(b,site)&&(!action.rest||b.dest===b.level)
      // Reverse as soon as there is a response in the requested direction.
      // Keep two consecutive usable frames at each intended rest. For the
      // drag measure usable rotation while coasting, not cessation of inertia.
      if(action.dy&&!action.rest?response(e,prior,frame):
          (action.dy||p.released)&&i>e.index&&ok(frame)&&ok(p.frames[i-1])){
        p.input=null
        if(++p.advance===actions.length){
          p.duration=ms-p.start
          p.done=true
        }
      }else if(i-e.index>=60&&ms-e.ms>3000)throw Error('No usable response to '+action.name+' after '+(i-e.index+1)+' submissions')
    }catch(e){p.errors.push(String(e.stack??e))}
  }
}

export function cameraSamples(log,display){
  const {frames,events,site}=log
  const inputs=events.filter(e=>e.kind==='wheel'||e.kind==='pointermove')
  const seen=new Set(),duplicates=new Set()
  for(const s of display?.samples??[]){
    if(s.eventUs==null)continue
    if(seen.has(s.eventUs))duplicates.add(s.eventUs)
    seen.add(s.eventUs)
  }
  return inputs.map((e,k)=>{
    const a=frames[e.index-1],action=actions[k]
    const end=inputs[k+1]?.index??frames.length
    const rows=frames.slice(e.index,end)
    const moved=f=>a&&response(e,a,f)
    const ready=f=>moved(f)&&usable(f,site)
    const rest=f=>ready(f)&&f.level===f.dest
    const first=(predicate,shown=false)=>{
      for(const [j,f] of rows.entries()){
        if(!predicate(f,j))continue
        const i=e.index+j,s=display?.samples[i]
        if(shown&&!(s?.i===i&&s.status==='STATE_PRESENTED_ALL'&&!s.missing&&s.presented>=f.ms&&
            s.eventUs!=null&&!duplicates.has(s.eventUs)))continue
        const at=shown?s.presented:f.ms
        return {i,after:j+1,fromStampMs:at-e.stamp,fromDispatchMs:at-e.ms,level:f.level,
          range:f.range,fov:f.fov,history:f.history,simSeconds:f.t,beforeNext:at<(inputs[k+1]?.ms??Infinity)}
      }
      return null
    }
    // Report the confirmation frame, never backdate it to the previous frame.
    const usablePair=(f,j)=>j>0&&ready(f)&&ready(rows[j-1])
    const atRest=(f,j)=>j>0&&rest(f)&&rest(rows[j-1])
    const endpoints=shown=>({change:first(moved,shown),usable:first(usablePair,shown),
      rested:action?.rest?first(atRest,shown):undefined})
    return {name:action?.name,frames:rows.length,queueMs:e.ms-e.stamp,fromLevel:e.level,
      reversedInMotion:e.kind==='wheel'&&(e.dest-e.level)*e.dy<0,
      previousStillMoving:e.level!==e.dest,submitted:endpoints(false),presented:display?endpoints(true):undefined,
      waiting:rows.filter(f=>!usable(f,site)).length}
  })
}

export function cameraSummary(log,host,display){
  const {events,frames,before,errors,start,duration,site}=log
  const check=(condition,msg)=>{if(!condition)errors.push(msg)}
  const samples=cameraSamples(log,display)
  const [play,...rest]=events
  const [down,move,up]=rest.slice(-3)
  check(log.done&&duration>0&&frames.length&&before?.status==='Paused'&&!before.running&&
    before.mission===site&&before.level===2&&before.dest===2&&usable(before,site)&&!log.reduced,'No complete stock flight')
  check(log.gpu&&(/swiftshader|llvmpipe|software/i.test(log.gpu)===!!host.software)&&
    (host.software||host.platform!=='darwin'||/metal/i.test(log.gpu)),'Unexpected graphics backend')
  check(events.length===actions.length+3&&play?.code==='KeyP'&&play.ms===start&&events.every((e,i)=>
    e.trusted&&Number.isFinite(e.stamp)&&e.ms>=e.stamp-.2&&e.ms>=(events[i-1]?.ms??start)&&
    (!i||e.target==='space'&&e.index>=1&&e.index<frames.length&&e.ms>=frames[e.index-1].ms&&e.ms<=frames[e.index].ms)),
    'Missing or invalid trusted flight input')
  check(down?.kind==='pointerdown'&&move?.kind==='pointermove'&&up?.kind==='pointerup'&&
    move.id===up.id&&down.id===move.id&&down.buttons===1&&move.buttons===1&&up.buttons===0&&
    move.x-down.x>5&&move.y===down.y,'Missing primary drag on canvas')
  check(frames.every((f,i)=>f.mission===site&&f.mode==='track'&&f.deck==='flight'&&f.status!=='Ended'&&
    !f.impact&&f.calls>0&&f.ms>(frames[i-1]?.ms??start)&&f.t>=(frames[i-1]??before).t&&
    f.view.length===16&&f.eye.length===3&&f.focus.length===2&&[...f.view,...f.eye,...f.focus,f.alpha,f.fov,f.level,f.dest,f.range].every(Number.isFinite)&&
    f.output[0]===host.width&&f.output[1]===host.height),'Invalid mission, lens, clock or draw')
  const gestures=rest.filter(e=>e.kind==='wheel'||e.kind==='pointermove')
  check(gestures.length===actions.length&&gestures.every((e,k)=>{
    const a=frames[e.index-1]
    return a?.running&&a.t>before.t&&a.level===e.level&&a.dest===e.dest&&
      (actions[k].dy?e.kind==='wheel'&&e.dy===actions[k].dy&&e.unit===0:e.kind==='pointermove')
  }),'Unexpected or inactive gesture sequence')
  for(const [k,s] of samples.entries()){
    const a=actions[k]
    check(s.submitted.change&&(!(a?.rest||!a?.dy)||s.submitted.usable)&&(!a?.rest||s.submitted.rested),
      'No confirmed camera response for '+s.name)
  }
  const levels=samples.slice(0,2).map(s=>s.submitted.rested?.level)
  check(levels.length===2&&levels[0]<2&&levels[1]>2&&levels.every(x=>x>1.72&&x<3),'Missing distinct intermediate zoom stops')
  const last=frames.at(-1)
  if(!last||!before)return {samples}
  const simulation=last.t-before.t
  const metres=Math.hypot(...last.focus.map((x,i)=>x-before.focus[i]))
  const pilot=log.done?pilotEvidence(log,duration):undefined
  check(simulation>0&&metres>0&&pilot?.completed>0&&last.running,'No live pilot progression')
  return {samples,simulation,metres,meanNetGroundSpeed:metres/simulation,
    simPerWallSecond:simulation*1000/duration,submissions:frames.length,pilot,
    display:display?.summary,speedPreset:false,reversalsInMotion:samples.filter(s=>s.reversedInMotion).length,
    notes:'Milliseconds from trusted browser event timestamp and capture dispatch. Usable means two consecutive responding submissions at output size with active whole terrain, lens coverage and lighting. Rest also requires the wheel spring at destination. Drag measures rotation, not cessation of inertia. Presentation uses unique full Chromium frame reports for the confirmation frame only. These proxies do not prove optical sharpness or monitor scanout.'}
}

async function main(){
  const opt={type:'string'},flag={type:'boolean'}
  const {values:v,positionals:[build,site,out]}=parseArgs({allowPositionals:true,options:{
    width:opt,warm:opt,channel:opt,timeout:opt,headed:flag,software:flag,trace:flag}})
  const width=Number(v.width??1280),height=width*9/16,warm=Number(v.warm??12),timeout=Number(v.timeout??240000)
  if(!out||!Object.hasOwn(queries,site)||!Number.isInteger(width)||!Number.isInteger(height/2)||width<320||width>1280||
    !Number.isInteger(warm)||warm<1||!Number.isInteger(timeout)||timeout<=0)
    throw Error('Use BUILD dune|forest|spaceport NEW_DIR [--trace] [--width 1280] [--headed] [--software]')
  const {chromium}=await import('playwright'),{preview}=await import('vite')
  mkdirSync(out)
  const save=(name,x)=>writeFileSync(join(out,name+'.json'),JSON.stringify(x))
  const server=await preview({configFile:false,logLevel:'error',build:{outDir:resolve(build)},preview:{host:'127.0.0.1',port:0}})
  const url='http://127.0.0.1:'+server.httpServer.address().port
  const args=['--enable-gpu','--mute-audio']
  if(v.software)args.push('--use-angle=swiftshader','--enable-unsafe-swiftshader')
  else if(process.platform==='darwin')args.push('--use-angle=metal')
  const host={build,site,args,...v,platform:process.platform,width,height,warm}
  const errors=[]
  const fail=e=>errors.push(String(e).slice(0,700))
  let browser,page,drain,display,log,summary
  try{
    browser=await chromium.launch({channel:v.channel??'chromium',headless:!v.headed,args})
    host.version=browser.version()
    page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1})
    page.on('pageerror',fail)
    page.on('console',m=>{if(m.type()==='error'||/INVALID_|CONTEXT_LOST_WEBGL/i.test(m.text()))fail(m.text())})
    await page.addInitScript({content:'('+observe+')('+JSON.stringify({site,warm,trace:v.trace,actions})+','+response+','+usable+');('+observePilot+')()'})
    await page.goto(url+'/sandbox.html?flight='+queries[site],{waitUntil:'domcontentloaded',timeout})
    const until=async n=>{
      await page.waitForFunction(n=>{
        const p=window.__live
        return p.errors.length||(n==='armed'?p.armed:n==='playing'?p.playing:p.advance>=n)
      },n,{timeout})
      const error=await page.evaluate(()=>window.__live.errors[0])
      if(error)throw Error(error)
    }
    await until('armed')
    const [x,y,dx]=await page.evaluate(()=>{
      const dx=Math.max(10,Math.round(innerWidth*.074))
      for(const q of [.52,.41,.34,.61,.46])for(const p of [.45,.52,.42,.58]){
        const x=Math.round(innerWidth*p),y=Math.round(innerHeight*q)
        if([0,dx].every(h=>document.elementFromPoint(x+h,y)?.id==='space'))return [x,y,dx]
      }
      throw Error('Flight canvas obscured')
    })
    await page.mouse.move(x,y)
    if(v.trace)drain=await traceFrames(browser)
    await page.keyboard.press('KeyP')
    await until('playing')
    for(const [i,action] of actions.entries()){
      if(action.dy)await page.mouse.wheel(0,action.dy)
      else{
        await page.mouse.down()
        await page.mouse.move(x+dx,y)
        await page.mouse.up()
      }
      await until(i+1)
    }
    if(drain)await page.evaluate(async()=>{for(let i=0;i<5;i++)await new Promise(r=>requestAnimationFrame(r))})
  }catch(e){fail(e)}
  try{
    log=await page?.evaluate(()=>window.__live)
    if(drain){
      const events=await drain()
      save('display',events)
      display=presentation(events,log)
      save('presentation',display)
      if(!display.summary.shown)fail('No full presentation evidence')
    }
  }catch(e){fail(e)}
  try{
    if(log){
      log.errors.push(...errors)
      try{summary=cameraSummary(log,host,display)}catch(e){log.errors.push(String(e))}
    }
    const result={host,log,summary,errors:log?.errors??errors}
    save('camera',result)
    console.log(JSON.stringify({site,gpu:log?.gpu,errors:result.errors,sim:summary?.simulation,
      reversalsInMotion:summary?.reversalsInMotion,samples:summary?.samples.map(s=>[s.name,s.queueMs,s.submitted.change?.fromStampMs,
        s.submitted.usable?.fromStampMs,s.submitted.rested?.fromStampMs,s.presented?.change?.fromStampMs])}))
    if(!log||result.errors.length)process.exitCode=1
  }finally{await browser?.close();await server.close()}
}
export {observe as observeCamera,actions,queries}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main()
