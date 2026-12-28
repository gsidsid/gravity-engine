// Diagnostic against the matched release build. No application/fixture rebuild. Node 24, apps/web:
// SURVEY_PRESSURE=observe SURVEY_ROUTE=cell node --import ./scripts/flight-study/survey-pressure.mjs scripts/flight-study/suite.mjs BUILD forest OUT --headed --steps 48 --warm 20 --select low-follow-535,low-wide-535,low-zoom-535,low-close-535
// Repeat in new directories with off, hold or a forced centre, e.g. -256,512.
// Off holds the initial survey but keeps the tile/plant work on it. Hold lets
// the replacement start naturally, but blocks reveal and idle building. Its
// normal per-frame building and shader preparation still run. A forced centre
// replaces only survey 0, once. All runs are diagnostics, not timing scores.
import {registerHooks} from 'node:module'
import {appendFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'

const mode=process.env.SURVEY_PRESSURE??'observe', route=process.env.SURVEY_ROUTE??'native'
const forced=/^-?\d+,-?\d+$/.test(mode)?mode.split(',').map(Number):null
const detail=process.env.SURVEY_GL==='1'
if(!['native','cell'].includes(route))throw Error('SURVEY_ROUTE must be native or cell')
if(!['observe','off','hold'].includes(mode)&&(!forced||forced.some(v=>Math.abs(v)>20480)))
  throw Error('SURVEY_PRESSURE must be observe, off, hold or X,Z')
const prefix='[survey-pressure] '
const options={mode,route,forced,detail,prefix}

// Serialized into the page immediately after matrixPage. Each event crosses
// the console independently of __matrixCell, including unfinished scenarios.
function install({mode,forced,detail,prefix}) {
  const now=()=>performance.now(), ms=x=>Math.round(x*10)/10
  const matrix=window.__matrix
  let current,previous,frame=0,last,held=false,previousWoods,woods=0
  const emit=(event,more={})=>console.debug(prefix+JSON.stringify({
    event,ms:ms(now()),frame,phase:matrix.phase,cell:matrix.completed,i:current?.i,...more,
  }))
  if(mode==='off')window.__surveyTrack=[]
  if(forced){
    window.__surveyTrack=[[0,...forced]]
    window.__surveyAt=0
  }
  const pending=()=>current?{from:ms(current.began),elapsed:ms(now()-current.began)}:{}
  addEventListener('webglcontextlost',e=>emit('loss',{...pending(),status:e.statusMessage,last}),true)
  addEventListener('webglcontextrestored',()=>emit('restore'),true)
  addEventListener('error',e=>emit('error',{message:e.message,...pending()}))
  if(PerformanceObserver.supportedEntryTypes.includes('longtask')){
    const observer=new PerformanceObserver(list=>{
      for(const e of list.getEntries())if(e.duration>=250)
        emit('task',{from:ms(e.startTime),duration:ms(e.duration)})
    })
    observer.observe({type:'longtask',buffered:false})
  }
  // Hooks in suite-page only. Never probe application GL state or wait on it.
  window.__pressureBegin=armed=>{
    current=armed
    emit('begin',{level:armed.view.level,from:ms(armed.began),gap:previous==null?null:ms(armed.began-previous)})
  }
  window.__pressureAfter=(f,armed,end)=>{
    const {planetScene:land,scene,lumen,canvas}=f
    const coming=land?.auditComing,survey=land?.auditSurvey
    if(mode==='hold'&&coming!=null&&!held){
      window.__surveyTrack=[]
      window.__surveyTrack[survey]=[1e9,...land.auditNext]
      window.__surveyAt=0
      held=true
      emit('hold',{survey,coming,next:land.auditNext})
    }
    const stats=window.__woods
    if(stats!==previousWoods){previousWoods=stats;woods++}
    const dt=previous==null?null:ms(end-previous)
    const cpu=armed?ms(end-armed.began):null
    last={at:ms(end),dt,cpu,gap:armed&&previous!=null?ms(armed.began-previous):null,
      level:armed?.view.level,focus:f.focus,centre:land?.auditCentre,survey,coming,next:land?.auditNext,stage:land?.auditStage,
      whole:land?.whole,scene:canvas.dataset.surface,ready:canvas.dataset.state,lighting:lumen.web?.usable,
      phase32:lumen.count%32,meshes:scene.meshes.length,woods,cards:stats?.drawn,branches:stats?.branches,
      calls:armed?scene.getEngine()._drawCalls?.current-armed.from:undefined,
      waiting:land?.auditTiles?.waiting,stale:land?.auditTiles?.stale}
    emit('frame',last)
    previous=end;frame++;current=undefined
  }
  // Optional high-overhead driver probe. Keep it out of the first isolation
  // pair. Observe existing calls only, including compiles that fail before
  // Babylon asks for uniforms. Do not insert a flush, fence or status query.
  if(detail){
    const proto=WebGL2RenderingContext.prototype, ids=new WeakMap()
    let serial=0
    for(const name of ['compileShader','linkProgram','getProgramParameter','getProgramInfoLog','getShaderParameter',
      'bufferData','bufferSubData','texImage2D','texImage3D','texStorage2D','texStorage3D',
      'texSubImage2D','texSubImage3D','generateMipmap','drawElements','drawElementsInstanced',
      'drawArrays','drawArraysInstanced','blitFramebuffer','readPixels','clientWaitSync']){
      const native=proto[name]
      if(!native)continue
      proto[name]=function(...args){
        const start=now(),value=native.apply(this,args),elapsed=now()-start
        const link=name==='linkProgram',status=name==='getProgramParameter'&&args[1]===this.LINK_STATUS
        if(link&&args[0])ids.set(args[0],++serial)
        if(elapsed>=50||link||status&&!value)
          emit('gl',{call:name,from:ms(start),duration:ms(elapsed),
            program:ids.get(args[0]),ok:status?value:undefined})
        return value
      }
    }
  }
  emit('start',{mode,detail,origin:performance.timeOrigin})
}

function attach(page,out) {
  const file=join(out,'pressure.jsonl'), path=join(out,'pressure.json')
  const stats={mode,route,detail,diagnostic:true,frames:0,slow:0,surveys:[],maxCpu:null,maxGap:null,maxDt:null}
  const save=()=>writeFileSync(path,JSON.stringify(stats,null,2))
  save()
  writeFileSync(file,'',{flag:'wx'})
  page.on('console',msg=>{
    const text=msg.text()
    if(!text.startsWith(prefix))return
    const row=JSON.parse(text.slice(prefix.length))
    appendFileSync(file,JSON.stringify(row)+'\n')
    if(row.event==='frame'){
      stats.frames++
      if(row.dt>=250||row.cpu>=250)stats.slow++
      if(row.survey!==undefined&&stats.surveys.at(-1)?.survey!==row.survey)stats.surveys.push(row)
      for(const [key,measure] of [['maxCpu','cpu'],['maxGap','gap'],['maxDt','dt']])
        if(row[measure]!=null&&(!stats[key]||stats[key][measure]<row[measure]))stats[key]=row
      stats.last=row
    }
    if(row.event==='loss')stats.loss=row
    if(row.event==='hold')stats.hold=row
    if(row.event==='gl'&&row.ok===false&&!stats.unlinked)stats.unlinked=row
    if(row.event==='loss'||row.event==='hold'||row.event==='frame'&&row.frame%80===0)save()
  })
  page.once('close',save)
  return ';('+install.toString()+')('+JSON.stringify(options)+')'
}

// Inject only the standalone runner in this process. No production code or
// on-disk modules are rewritten. Reject a drifted harness rather than silently
// claiming to have isolated a survey.
const hook=Symbol.for('flight.survey-pressure')
globalThis[hook]=attach
function replace(s,needle,value){
  if(s.split(needle).length!==2)throw Error('Unexpected matrix hook: '+needle)
  return s.replace(needle,()=>value)
}
registerHooks({load(url,ctx,next){
  const source=next(url,ctx)
  if(!/\/flight-study\/suite(?:-page|-plan)?\.mjs$/.test(url))return source
  let s=Buffer.from(source.source).toString('utf8')
  if(url.endsWith('/suite.mjs')){
    s=replace(s,'await page.addInitScript({content:inject(o)})',
      "await page.addInitScript({content:inject(o)+globalThis[Symbol.for('flight.survey-pressure')](page,out)})")
    s=replace(s,'const host={build,','const host={surveyDiagnostic:'+JSON.stringify({mode,route,detail})+',build,')
  }else if(url.endsWith('/suite-page.mjs')){
    s=replace(s,'return replay','window.__pressureBegin(armed);return replay')
    s=replace(s,'if(gl.isContextLost())','window.__pressureAfter(f,armed,ms);if(gl.isContextLost())')
  }else if(route==='cell'&&!s.includes('const {site,steps,rate}=o')){
    // CI67 schema 1 chose the corridor for the actual sample count. Newer
    // studies intentionally use a common long corridor at every run length.
    s=replace(s,'const {site,rate}=o,steps=160','const {site,steps,rate}=o')
  }
  return {...source,source:s}
}})
