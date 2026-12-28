// Diagnostic only. Node 24, apps/web, renderer-fixture --matrix.
// SUITE_PROGRESS=fence node --import ./scripts/flight-study/suite-progress.mjs scripts/flight-study/suite.mjs BUILD forest OUT --headed --steps 64 --warm 24 --passes 3 --select low-wide-0,low-overhead-0,low-reverse-0
// observe = no GPU marker, fence = normal draws, zero = same markers and
// draw arguments except counts are zero in measured frames only. The latter
// cannot establish image quality, gameplay timing or a safe shipping change.
// Optional SUITE_STONE=observe fingerprints the alpha and opaque boulder
// programs. shade/rock/both defer only their WebGL draws for SUITE_STONE_DELAY
// replay frames after first use. second defers only the second alpha target.
// All of these preserve compilation, binding and the ordinary streaming work.
import {registerHooks} from 'node:module'
import {appendFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'

const arm=process.env.SUITE_PROGRESS??'fence'
if(!['observe','fence','zero'].includes(arm))throw Error('SUITE_PROGRESS must be observe, fence or zero')
const cut=process.env.SUITE_CUT??'none'
if(!['none','reflection','contact','tiled','primary','secondary','other','land','no-contact','retain'].includes(cut))
  throw Error('Unrecognized submission diagnostic')
if(cut!=='none'&&(process.env.SUITE_PROGRESS_GL==='0'||arm==='zero'))throw Error('Select one intervention')
const options={arm,cut,detail:process.env.SUITE_PROGRESS_GL!=='0',
  only:(process.env.SUITE_PROGRESS_ONLY??'').split(',').filter(Boolean),tag:'[suite-progress] '}
if(process.env.SUITE_STONE){
  const mode=process.env.SUITE_STONE,delay=Number(process.env.SUITE_STONE_DELAY??48)
  if(!['observe','shade','rock','both','second'].includes(mode)||!Number.isSafeInteger(delay)||delay<0)
    throw Error('Expected SUITE_STONE=observe|shade|rock|both|second and a nonnegative SUITE_STONE_DELAY')
  if(!options.detail||arm==='zero'||!['none','retain'].includes(cut)||options.only.length)
    throw Error('Use the stone probe with full GL tracing and no other submission cuts')
  options.stone={mode,delay}
}
if(process.env.SUITE_OPEN){
  const mode=process.env.SUITE_OPEN
  if(!['observe','split','defer','stagger'].includes(mode)||!options.detail||
      options.stone||arm!=='observe'||cut!=='none'||options.only.length)
    throw Error('Use SUITE_OPEN=observe|split|defer|stagger with unmodified GPU observation')
  options.opening=mode
}
const summaryNote='A fence bounds completion of all prior work. Its first timeout and first successful poll are observations on the browser thread, not GPU timings. CPU spans include driver waits. Zero removes draw counts only, and preserves clears, copies, shader preparation and uploads.'

// Cold first lighting and the first survey upload can be queued together.
// Try a driver submission boundary after each new light pass, and two
// diagnostic omissions. Never skip an atlas generation draw. The two
// omission arms have invalid history and cannot provide pictures or FPS.
export function openingProbe(mode,emit) {
  const seen=new WeakSet()
  return (gl,p,frame,work,draw)=>{
    if(!p||frame>=3||gl.canvas?.dataset.launch!=='preparing')return draw()
    const name=p.shaders.find(s=>s?.name?.startsWith('fragment:Light • '))?.name.slice(17).trim()
    if(!name||!['rain on surfaces','paths','history','wavelet','shading','supersampling',
        'hot air','hot air over the frame','glare down','glare up','exposure','film'].includes(name))return draw()
    const group=['rain on surfaces','paths','history','wavelet'].includes(name)?1:2
    const hold=mode==='defer'&&frame===0||mode==='stagger'&&frame<group
    const first=!seen.has(p)
    work.opening??={seen:0,submitted:0,skipped:0,flushed:0}
    const n=work.opening
    n.seen++
    if(hold){n.skipped++;work.omitted++;return}
    const value=draw()
    n.submitted++
    if(first){
      seen.add(p)
      if(mode==='split'){
        const marker=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
        gl.flush()
        if(marker)gl.deleteSync(marker)
        n.flushed++
      }
      emit('openingFirst',{id:p.id,name,group,mode})
    }
    return value
  }
}

// Runs only in a disposable study page. A length match alone can report
// an unexpected candidate, never exclude its draw. Match both shader stages
// and Babylon's drawing mesh so a rebuilt scene cannot silently cut a
// different shader or treat an unrelated alpha pass as this one.
export function stoneProbe({mode,delay},emit){
  const sources=new WeakMap(),starts=new Map()
  let mesh,watching=false
  function watch(scene){
    if(watching)return
    const m=scene.meshes.find(x=>x.getClassName?.()==='Mesh')
    if(!m)return
    const proto=Object.getPrototypeOf(m),draw=proto._draw
    if(typeof draw!=='function')throw Error('Missing Babylon Mesh._draw')
    proto._draw=function(...args){
      const previous=mesh
      mesh=this
      try{return draw.apply(this,args)}
      finally{mesh=previous}
    }
    watching=true
  }
  function source(shader,code){
    if(shader&&([8943,963,9884,15992].includes(code.length)||code.includes('stoneShare')))sources.set(shader,code)
  }
  function attach(p,shader){
    const code=sources.get(shader)
    if(code)(p.parts??=[]).push(code)
  }
  function link(p){
    if(!p.parts)return
    const vs=p.parts.find(s=>s.includes('gl_Position')),fs=p.parts.find(s=>s!==vs)
    if(!vs||!fs)return
    const stone=vs.includes('stoneShare')&&vs.includes('Stone s=read()')&&fs.includes('retainStone()')
    const role=stone&&vs.includes('depth=illumination.r')&&fs.includes('beam+.25')?'shade':
      stone&&vs.includes('texelFetch(patches')&&fs.includes('rock_tone')?'rock':null
    if(!role&&(vs.length!==8943||fs.length!==963))return
    p.stone={role,targets:new Map(),uniforms:[]}
    const identify=s=>{
      let hash=2166136261
      for(let i=0;i<s.length;i++)hash=Math.imul(hash^s.charCodeAt(i),16777619)
      return {length:s.length,fnv32:(hash>>>0).toString(16),tail:s.slice(-260)}
    }
    emit('stoneProgram',{id:p.id,role,vertex:identify(vs),fragment:identify(fs)})
  }
  function attempt(p,frame,playing,framebuffer,count,work){
    const {role,targets,uniforms}=p.stone
    const material=mesh?.material?.name
    const match=!!role&&material===(role==='shade'?'Shade of loose rock':'Loose rock')
    let slot=targets.get(framebuffer)
    if(!slot){
      slot={ordinal:targets.size+1,held:0}
      targets.set(framebuffer,slot)
    }
    const key=mode==='second'?'second':role
    const eligible=match&&playing&&(mode==='both'||mode===role||mode==='second'&&role==='shade'&&slot.ordinal===2)
    if(eligible&&!starts.has(key))starts.set(key,frame)
    const block=eligible&&frame-starts.get(key)<delay
    if(slot.block!==block||match!==slot.matched||playing!==slot.playing){
      const tile=mesh?.metadata?.node
      emit('stoneAttempt',{id:p.id,role,framebuffer,ordinal:slot.ordinal,playing,material,
        mesh:mesh?.name,geometry:mesh?.geometry?.id,match,count,block,held:slot.held,
        tile:match&&tile?[tile.level,tile.x,tile.z]:undefined,uniforms:slot.seen?undefined:uniforms})
      slot.seen=true;slot.matched=match;slot.block=block;slot.playing=playing
    }
    if(block)slot.held++
    work.stone??={}
    const row=work.stone[role??'unknown']??={calls:0,indices:0,held:0,unconfirmed:0}
    row.calls++;row.indices+=count
    if(!match)row.unconfirmed++
    if(block)row.held++
    return block
  }
  return {watch,source,attach,link,attempt}
}

function progressPage({arm,cut,detail,only,tag,stone,opening},stoneProbe,openingProbe){
  const now=()=>performance.now(),round=n=>Math.round(n*10)/10
  let gl,frame=0,active,omit=false,lost=false,previous,latestBeat=now(),printed=0
  const queue=[]
  const where=()=>({frame,phase:window.__matrix?.phase,cell:window.__matrix?.completed,i:active?.i})
  const emit=(event,fields={})=>console.debug(tag+JSON.stringify({event,ms:round(now()),...where(),...fields}))
  const rocks=stone&&stoneProbe(stone,emit)
  const openingDraw=opening&&openingProbe(opening,emit)
  function loss(reason,status){
    if(lost)return
    lost=true
    emit('loss',{reason,status,queue:queue.map(q=>[q.frame,round(q.sent),q.checks])})
  }
  addEventListener('webglcontextlost',e=>loss('event',e.statusMessage),true)
  addEventListener('webglcontextrestored',()=>emit('restore'),true)
  if(PerformanceObserver.supportedEntryTypes.includes('longtask')){
    const tasks=new PerformanceObserver(list=>{
      for(const e of list.getEntries())if(e.duration>=90)
        emit('task',{from:round(e.startTime),duration:round(e.duration)})
    })
    tasks.observe({type:'longtask',buffered:false})
  }

  // Only the timer polls. A delayed success following a paused browser
  // alone proves nothing. Repeated TIMEOUT_EXPIRED replies while the page
  // is responsive bound the unretired interval from below.
  function tick(){
    const start=now(),gap=start-latestBeat
    latestBeat=start
    if(gap>=90||start-printed>=250){
      emit('beat',{gap:round(gap),queued:queue.length,oldest:queue[0]?.frame,wall:Date.now()})
      printed=start
    }
    while(!lost&&queue.length){
      const q=queue[0],before=now(),reply=gl.clientWaitSync(q.sync,0,0),at=now()
      if(at-before>40)emit('poll',{duration:round(at-before),for:q.frame})
      q.checks++
      if(reply===gl.TIMEOUT_EXPIRED){
        q.pending=before
        if(before-q.lastReport>=150){
          emit('pending',{for:q.frame,age:round(before-q.sent),checks:q.checks})
          q.lastReport=before
        }
        break
      }
      if(reply!==gl.ALREADY_SIGNALED&&reply!==gl.CONDITION_SATISFIED){loss('fence',reply);break}
      queue.shift()
      gl.deleteSync(q.sync)
      emit('retired',{...q.slot,issued:round(q.sent),checks:q.checks,queued:queue.length,
        pendingFor:round(q.pending-q.sent),observedBy:round(at-q.sent)})
    }
  }
  const timer=setInterval(tick,20)

  // Record existing WebGL calls only. Do not call getParameter, getError,
  // getProgramParameter, readPixels or finish to discover their state.
  const state=()=>({draws:0,omitted:0,uploads:0,links:0,bytes:0,held:0,drawsBy:{}})
  let work=state()
  let world
  // Runs only in a disposable study tab. Keep the last complete texture
  // for this counterfactual. Babylon may otherwise rearm the same cube.
  function watchScene(scene){
    world=scene
    if(cut!=='reflection')return
    const draw=scene.render
    scene.render=function(...args){
      if(!active||!scene.metadata?.gravityRadiance)return draw.apply(this,args)
      const list=scene.customRenderTargets
      const i=list.findIndex(t=>t.isCube&&t.name==='Forward observation')
      if(i<0)return draw.apply(this,args)
      const [held]=list.splice(i,1)
      work.held++
      try{return draw.apply(this,args)}
      finally{list.splice(i,0,held)}
    }
  }
  function wrap(g){
    if(gl===g)return
    if(gl)throw Error('Graphics context changed')
    gl=g
    const hook=(name,callback)=>{
      if(typeof gl[name]!=='function')return
      const original=gl[name].bind(gl)
      gl[name]=function(...args){return callback(original,args)}
    }
    let serial=0,program,unit=gl.TEXTURE0,target
    const names=new WeakMap(),programs=new WeakMap(),sources=new WeakMap()
    const objects=new Map(),buffers=new Map()
    const obj=x=>{
      if(!x)return 0
      if(!names.has(x))names.set(x,++serial)
      return names.get(x)
    }
    const watch=(name,begin,fields)=>{
      const duration=now()-begin
      if(duration>=40)emit('gl',{name,from:round(begin),duration:round(duration),...fields()})
    }
    if(detail){
      hook('activeTexture',(fn,a)=>{unit=a[0];return fn(...a)})
      hook('bindTexture',(fn,a)=>{objects.set(unit*65536+a[0],a[1]);return fn(...a)})
      hook('bindBuffer',(fn,a)=>{buffers.set(a[0],a[1]);return fn(...a)})
      hook('bindFramebuffer',(fn,a)=>{if(a[0]!==gl.READ_FRAMEBUFFER)target=a[1];return fn(...a)})
      hook('shaderSource',(fn,a)=>{
        const code=a[1]
        if(rocks)rocks.source(a[0],code)
        if(a[0])sources.set(a[0],{length:code.length,name:code.match(/#define SHADER_NAME\s+([^\n]+)/)?.[1]?.slice(0,100),
          flags:code.match(/^#define (TILED|CONTACT_GROUND|DUNE_TILE|ALPINE_TILE|THIN_INSTANCES|PORT_FACE)\b/gm)})
        return fn(...a)
      })
      hook('attachShader',(fn,a)=>{
        if(a[0]){
          if(!programs.has(a[0]))programs.set(a[0],{id:obj(a[0]),shaders:[],uses:new Set()})
          const p=programs.get(a[0]),source=sources.get(a[1])
          p.shaders.push(source)
          if(rocks)rocks.attach(p,a[1])
          if(source?.flags?.includes('#define CONTACT_GROUND'))p.kind='contact'
          else if(!p.kind&&source?.flags?.includes('#define TILED'))p.kind='tiled'
        }
        return fn(...a)
      })
      hook('useProgram',(fn,a)=>{program=programs.get(a[0]);return fn(...a)})
      if(rocks)hook('getUniformLocation',(fn,a)=>{
        const v=fn(...a)
        if(v)programs.get(a[0])?.stone?.uniforms.push(a[1])
        return v
      })
      for(const name of ['compileShader','linkProgram','getProgramParameter','getShaderParameter','getProgramInfoLog']){
        hook(name,(fn,a)=>{
          const begin=now(),v=fn(...a),p=programs.get(a[0])
          watch(name,begin,()=>({id:obj(a[0]),property:a[1]}))
          if(name==='linkProgram'){
            work.links++
            if(p){p.link=begin;p.confirmed=false;p.uses.clear()}
            emit('link',{id:obj(a[0]),duration:round(now()-begin),shaders:p?.shaders})
            if(rocks&&p)rocks.link(p)
          }else if(name==='getProgramParameter'&&a[1]===gl.LINK_STATUS&&(!v||p&&!p.confirmed)){
            emit('status',{id:obj(a[0]),linked:!!v,sinceLink:p?.link==null?null:round(now()-p.link)})
            if(p)p.confirmed=!!v
          }
          return v
        })
      }
      for(const name of ['bufferData','bufferSubData','texImage2D','texSubImage2D','texStorage2D',
        'texImage3D','texSubImage3D','texStorage3D','generateMipmap','copyBufferSubData','blitFramebuffer','readPixels']){
        hook(name,(fn,a)=>{
          const begin=now(),v=fn(...a)
          const buffer=name.startsWith('buffer'),src=buffer?a[name==='bufferData'?1:2]:a.at(-1)
          // Counts source view bytes. Compressed sizes, unpack-buffer offsets
          // and physical GPU allocation sizes cannot be inferred here.
          const bytes=buffer&&typeof src==='number'?src:src?.byteLength??0
          work.uploads++;work.bytes+=bytes
          watch(name,begin,()=>({
            args:a.map(x=>typeof x==='number'?x:x?.byteLength!=null?'view:'+x.byteLength:typeof x),
            id:obj(buffer?buffers.get(a[0]):objects.get(unit*65536+a[0])),
            pbo:obj(buffers.get(gl.PIXEL_UNPACK_BUFFER)),program:program?.id,bytes,
            stack:new Error().stack?.split('\n').slice(2,8),
          }))
          return v
        })
      }
    }
    for(const name of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced','drawRangeElements']){
      const at=name==='drawRangeElements'?3:name.startsWith('drawArrays')?2:1
      hook(name,(fn,a)=>{
        work.draws++
        const count=a[at]
        const reflected=!!world?.metadata?.portCapture
        const kind=program?.kind??'other',pass=(reflected?'reflected-':'main-')+kind
        work.drawsBy[pass]=(work.drawsBy[pass]??0)+1
        const exclude=!!active&&(cut==='no-contact'?kind==='contact':
          cut==='primary'?!reflected&&kind!=='other':
          reflected&&(cut==='secondary'||cut===kind||cut==='land'&&kind!=='other'))
        if(omit||exclude){a[at]=0;work.omitted++}
        if(!detail)return fn(...a)
        // Omit the GL entry point entirely, since count zero can itself
        // prepare a new pipeline. All earlier state changes stay intact.
        if(rocks&&program?.stone&&count>0&&rocks.attempt(program,frame,!!active,obj(target),count,work)){
          work.omitted++
          return
        }
        const begin=now(),held=work.omitted
        const v=openingDraw&&!active&&count?openingDraw(gl,program,frame,work,()=>fn(...a)):fn(...a)
        if(work.omitted!==held)return v
        watch(name,begin,()=>({count,omitted:omit||exclude,program:program?.id,framebuffer:obj(target)}))
        if(program&&a[at]){
          const key=name+'/'+obj(target)
          if(!program.uses.has(key)){
            program.uses.add(key)
            emit('firstDraw',{id:program.id,name,framebuffer:obj(target),count})
          }
        }
        return v
      })
    }
    emit('attached')
  }
  const original=HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext=function(...args){
    const g=original.apply(this,args)
    if(g&&this.id==='space'&&args[0]==='webgl2')wrap(g)
    return g
  }
  let retained=false
  window.__progressBegin=armed=>{
    active=armed
    if(!retained&&cut==='retain'){
      // Disposable page only. Test whether release and re-link of the
      // launch programs causes the loss at a terrain ownership change.
      const cache=world.getEngine()._compiledEffects,programs=[]
      for(const e of cache instanceof Map?cache.values():Object.values(cache)){
        if(!/^#define (TILED|CONTACT_GROUND)\b/m.test(e.defines)||!Number.isInteger(e._refCount))continue
        programs.push([e.uniqueId,e._refCount,e.defines.match(/^#define (TILED|CONTACT_GROUND|DUNE_TILE|ALPINE_TILE)\b/gm)])
        e._refCount++
      }
      if(!programs.length)throw Error('No releasable ground programs')
      retained=true
      emit('retain',{programs})
    }
    omit=arm==='zero'&&armed.i>=0&&(!only.length||only.includes(window.__matrix.phase))
    emit('begin',{began:round(armed.began),omit})
  }
  window.__progressAfter=(f,g,ms)=>{
    if(!gl)wrap(g)
    if(!world)watchScene(f.scene)
    if(rocks)rocks.watch(f.scene)
    if(gl!==g)throw Error('Unexpected WebGL context')
    const slot=where(),land=f.planetScene
    const queued=queue.length
    // Include warm and measured frames but never alter launch fences.
    const mark=!!active&&arm!=='observe'&&!lost
    let submitted=false,cost=0
    if(mark&&queued<32){
      const sent=now(),sync=g.fenceSync(g.SYNC_GPU_COMMANDS_COMPLETE,0)
      if(sync){
        queue.push({slot,frame,sync,sent,pending:sent,lastReport:sent,checks:0})
        g.flush()
        submitted=true
      }else loss('null marker')
      cost=now()-sent
    }
    emit('frame',{...slot,at:round(ms),dt:previous==null?null:round(ms-previous),
      cpu:active?round(ms-active.began):null,gap:active&&previous!=null?round(active.began-previous):null,
      level:active?.view.level,queued,submitted,markerMs:round(cost),skipped:mark&&queued>=32,
      survey:land?.auditSurvey,stage:land?.auditStage,focus:f.focus,meshes:f.scene.meshes.length,
      cards:window.__woods?.drawn,waiting:land?.auditTiles?.waiting,...work})
    previous=ms;frame++;work=state();active=undefined;omit=false
  }
  window.__progressFinish=async()=>{
    const stop=now()+5000
    while(queue.length&&!lost&&now()<stop)await new Promise(resolve=>setTimeout(resolve,25))
    clearInterval(timer)
    emit('end',{lost,unretired:queue.length,attached:!!gl})
  }
  emit('start',{origin:performance.timeOrigin,wall:Date.now(),arm,detail,only,cut,stone,opening})
}

function attach(page,out,o) {
  if(o.film||o.screen||o.work)throw Error('Use a timing suite, not screenshots, feedback or work replay')
  if(options.only.some(id=>!o.schedule.some(c=>c.id===id)))throw Error('Unknown SUITE_PROGRESS_ONLY case')
  const path=join(out,'progress.json'), log=join(out,'progress.jsonl')
  const stats={...options,diagnostic:true,scope:summaryNote,frames:0,submitted:0,retired:0,
    skipped:0,zeroed:0,links:0,playLinks:0,slowCalls:0,slowIntervals:0}
  const save=()=>writeFileSync(path,JSON.stringify(stats,null,2))
  const write=row=>appendFileSync(log,JSON.stringify({...row,received:Date.now()})+'\n')
  writeFileSync(log,'',{flag:'wx'});save()
  const max=(k,row,field)=>{
    if(row[field]!=null&&(!stats[k]||row[field]>stats[k][field]))stats[k]=row
  }
  let last=performance.now()
  const ticker=setInterval(()=>{
    const now=performance.now(),gap=now-last
    last=now
    if(gap>=120){
      const row={event:'host',gap:Math.round(gap),wall:Date.now()}
      write(row);max('hostGap',row,'gap')
    }
  },25)
  ticker.unref()
  page.on('console',message=>{
    const text=message.text()
    if(!text.startsWith(options.tag))return
    const row=JSON.parse(text.slice(options.tag.length))
    write(row)
    if(row.event==='frame'){
      stats.frames++
      if(row.submitted)stats.submitted++
      if(row.skipped)stats.skipped++
      stats.zeroed+=row.omitted
      stats.last=row
      if(row.i!=null){
        if(row.dt>=250)stats.slowIntervals++
        max('cpu',row,'cpu');max('gap',row,'gap');max('marker',row,'markerMs')
      }
    }else if(row.event==='retired'){
      stats.retired++;max('pending',row,'pendingFor');max('observed',row,'observedBy')
    }else if(row.event==='link'){
      stats.links++;if(row.phase!=='launch')stats.playLinks++
    }else if(row.event==='gl'&&row.phase!=='launch'){
      stats.slowCalls++;max('call',row,'duration')
    }else if(row.event==='beat'&&row.phase!=='launch')max('pageGap',row,'gap')
    else if(row.event==='loss'||row.event==='end')stats[row.event]=row
    if(row.event==='loss'||row.event==='end'||row.event==='frame'&&row.frame%80===0)save()
  })
  page.once('close',()=>{clearInterval(ticker);save()})
  return '('+progressPage.toString()+')('+JSON.stringify(options)+
    (options.stone?','+stoneProbe.toString():options.opening?',null,'+openingProbe.toString():'')+')'
}

globalThis[Symbol.for('flight.progress')]=attach
function replace(text,needle,replacement){
  if(text.split(needle).length!==2)throw Error('Unexpected suite hook: '+needle)
  return text.replace(needle,()=>replacement)
}
registerHooks({load(url,ctx,next){
  const part=next(url,ctx)
  if(!/\/flight-study\/suite(?:-page)?\.mjs$/.test(url))return part
  let s=Buffer.from(part.source).toString('utf8')
  if(url.endsWith('/suite.mjs')){
    s=replace(s,'host.browser=browser.version()','host.progressDiagnostic='+JSON.stringify(options)+';host.browser=browser.version()')
    s=replace(s,'await page.goto(',
      "await page.addInitScript({content:globalThis[Symbol.for('flight.progress')](page,out,o)})\n    await page.goto(")
    s=replace(s,'await browser?.close()',
      "if(page&&!page.isClosed())await page.evaluate(()=>window.__progressFinish?.()).catch(fail)\n    await browser?.close()")
  }else{
    s=replace(s,'return replay','window.__progressBegin(armed);return replay')
    s=replace(s,'if(gl.isContextLost())','window.__progressAfter(f,gl,ms);if(gl.isContextLost())')
  }
  return {...part,source:s}
}})
