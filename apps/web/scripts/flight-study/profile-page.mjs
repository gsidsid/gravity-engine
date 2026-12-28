// Diagnostic instrumentation only. Never derive FPS from an instrumented page.
// Keep GL observations in the page and read them after the last real frame.
export function recordProfile({programs=true, timers=true, skip='',families=false}={}) {
  const now=()=>performance.now()
  const trace=window.__flightStudy={programs:[],events:[],long:[],frames:[],gpu:[],disjoint:0,build:[]}
  const event=(what,...fields)=>trace.events.push([now(),what,...fields])
  window.__buildStep=s=>trace.build.push(s)
  addEventListener('webglcontextlost',e=>event('lost',e.statusMessage),true)
  addEventListener('webglcontextrestored',()=>event('restored'),true)
  trace.longTaskSupported=!!globalThis.PerformanceObserver?.supportedEntryTypes?.includes('longtask')
  if(trace.longTaskSupported)new PerformanceObserver(list=>{
    for(const e of list.getEntries())trace.long.push([e.startTime,e.duration])
  }).observe({type:'longtask',buffered:true})
  let draws={},buffers=0,sub=0,program,installed=false,frame=0,entry={},last=''
  let observe
  const glp=WebGL2RenderingContext.prototype
  const wrap=(name,fn)=>{
    const real=glp[name]
    glp[name]=function(...args){return fn(this,real,args)}
  }
  const resources=new WeakMap(),ids=new WeakMap()
  if(programs) {
    if(families)trace.byFamily=true
    wrap('shaderSource',(gl,fn,[shader,text])=>{
      resources.set(shader,{length:text.length,name:text.match(/#define SHADER_NAME\s+([^\n]+)/)?.[1]?.trim(),
        variant:[...text.matchAll(/#define (ALPINE_TILE|DUNE_TILE|NO_DESERT_TILE|WARM_TILE|TILED|GLOBE|CONTACT_GROUND|SURVEY_AXIS|INSTANCES|THIN_INSTANCES|CITY_SHAPES|CITY_COVER|CITY_OPAQUE|WALL_PANES|PROFILE_PANES|PANES|PORT_FACE|SURVEYED_PARTS|PORT_FINISH)\b/g)].map(m=>m[1]),
        sea:families&&text.includes('uniform vec4 seaState;')})
      return fn.call(gl,shader,text)
    })
    wrap('attachShader',(gl,fn,[p,s])=>{
      if(!ids.has(p)){
        ids.set(p,trace.programs.length)
        trace.programs.push({id:ids.get(p),shaders:[]})
      }
      trace.programs[ids.get(p)].shaders.push(resources.get(s))
      return fn.call(gl,p,s)
    })
    wrap('linkProgram',(gl,fn,[p])=>{
      const meta=trace.programs[ids.get(p)]
      if(meta)meta.link=now()
      return fn.call(gl,p)
    })
    wrap('useProgram',(gl,fn,[p])=>{
      program=ids.get(p)
      const meta=trace.programs[program]
      if(meta)meta.used??=now()
      return fn.call(gl,p)
    })
    for(const name of ['bufferData','bufferSubData'])wrap(name,(gl,fn,a)=>{
      const v=a[name==='bufferData'?1:2],size=typeof v==='number'?v:v?.byteLength??0
      if(name==='bufferData')buffers+=size
      else sub+=size
      return fn.apply(gl,a)
    })
    for(const [key,count,copies] of [['drawElements',1,0],['drawElementsInstanced',1,4],['drawArrays',2,0],['drawArraysInstanced',2,3]])
      wrap(key,(gl,fn,a)=>{
        const d=draws[program]??=[0,0,0]
        d[0]++;d[1]+=a[count]*(copies?a[copies]:1);d[2]+=copies?a[copies]:1
        if(observe)observe(program,a[count]*(copies?a[copies]:1))
        // Simulated omission is only for isolated cost attribution.
        if(skip&&window.__routeLog?.frames?.length&&trace.programs[program]?.shaders.some(s=>s?.name?.includes(skip)))return
        return fn.apply(gl,a)
      })
  }
  function install({scene,lumen}){
    installed=true
    const engine=scene.getEngine(),gl=engine._gl
    const ext=timers&&gl.getExtension('EXT_disjoint_timer_query_webgl2')
    trace.timer=!!ext
    trace.cores=navigator.hardwareConcurrency
    const render=scene.render,bind=lumen.bind,pending=[]
    let open=false,active=false,phase,geometry=false
    const poll=()=>{
      if(!ext)return
      if(gl.getParameter(ext.GPU_DISJOINT_EXT)){
        trace.disjoint++
        for(const {q} of pending)gl.deleteQuery(q)
        pending.length=0
        if(open)open.invalid=true
      }
      while(pending.length&&gl.getQueryParameter(pending[0].q,gl.QUERY_RESULT_AVAILABLE)){
        const {q,i,key,invalid}=pending.shift()
        if(!invalid)trace.gpu.push([i,key,gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6])
        gl.deleteQuery(q)
      }
      trace.pending=pending.length
    }
    const close=()=>{
      if(!open)return
      gl.endQuery(ext.TIME_ELAPSED_EXT)
      pending.push(open)
      open=false
    }
    const start=key=>{
      if(!ext||!active||key===phase)return
      close()
      phase=key
      const q=gl.createQuery()
      if(q){open={i:frame,key,q};gl.beginQuery(ext.TIME_ELAPSED_EXT,q)}
    }
    const buckets={trace:'lighting',shade:'shade',resolve:'resolve',shrink:'post'}
    if(families){
      // Identify real material and mesh bindings independently of their
      // minified WebGL shader names. The engine still issues the same draws.
      let mesh
      const one=scene.meshes.find(m=>m.getClassName()==='Mesh')
      if(!one)throw Error('No representative mesh')
      const proto=Object.getPrototypeOf(one),raw=proto._draw
      if(typeof raw!=='function')throw Error('Unrecognized draw path')
      proto._draw=function(...args){
        const prev=mesh
        mesh=this
        try{return raw.apply(this,args)}
        finally{mesh=prev}
      }
      function kind(p,label){
        const flags=p.shaders[1]?.variant||[]
        if(flags.includes('CONTACT_GROUND'))return 'contact'
        if(flags.includes('TILED'))return flags.find(x=>/^(DUNE|WARM|NO_DESERT|ALPINE)_TILE$/.test(x))||'other tile'
        if(p.shaders.some(s=>s?.sea)||label==='Open water')return 'water'
        if(label==='Canopy'||label==='Branch layers'||label==='Understory')return label
        if(flags.some(f=>/^CITY_|PANE|PORT_|SURVEYED_PARTS/.test(f)))return 'city '+p.id
        if(flags.includes('THIN_INSTANCES')&&p.shaders[1]?.length>45000)return 'instances '+p.id
        if(flags.includes('GLOBE')&&flags.includes('THIN_INSTANCES'))return 'ecology '+p.id
        if(/Crown|Grove|Foliage|Bough|Branch|Woods|Trunks|Leaves/.test(label))return 'wood '+p.id
        if(/Rock|Rubble|Stones|Boulder/.test(label))return 'stone'
        return 'other'
      }
      observe=(id,count)=>{
        if(!active||!geometry||!entry.groups)return
        const target=engine._currentRenderTarget
        const view=target?.isCube||scene.metadata?.portCapture?'cube':
          target===lumen.targets?.main||target?.isMulti&&target.textures?.length===5?'main':'aux'
        const program=trace.programs[id],name=mesh?.name||''
        if(program&&name){
          const labels=program.labels??=[]
          const label=(mesh.material?.name||'')+' / '+name
          if(labels.length<5&&!labels.includes(label))labels.push(label)
        }
        const key=view+'/'+(program?kind(program,name):'unlabelled')
        const v=entry.groups[key]??=[0,0]
        v[0]++
        v[1]+=count
        if(entry.scheme==='family')start(key)
        else if(entry.scheme==='target')start(view)
      }
    }
    lumen.bind=function(name,...args){
      const key=buckets[name]
      if(active&&key&&phase!=='frame'){
        geometry=false
        start(key)
      }
      return bind.call(this,name,...args)
    }
    scene.render=function(...args){
      poll()
      active=!!window.__routeLog?.ready&&(!families||!window.__routeLog?.done)
      phase=null
      geometry=true
      if(active){
        if(families){
          // Leave unsplit and complete-frame controls throughout. Keep
          // a coprime period relative to common two-, four- and eight-frame work.
          const n=(window.__routeLog.frames.length+3)%11
          entry.scheme=n<2?'frame':n<4?'geometry':n<7?'target':'family'
          entry.groups={}
          start(entry.scheme==='frame'?'frame':'geometry')
        }else start(frame%5===0?'frame':'geometry')
      }
      entry.start=now()
      try{return render.apply(this,args)}
      finally{
        entry.end=now()
        close()
        active=false
      }
    }
    for(const key of ['onBeforeActiveMeshesEvaluationObservable','onAfterActiveMeshesEvaluationObservable','onBeforeDrawPhaseObservable','onAfterDrawPhaseObservable']){
      scene[key]?.add(()=>{entry[key.slice(2,-10)]=now()})
    }
    window.__studyPoll=poll
  }
  let handler=window.__afterFlightFrame
  function collect(f){
    const {scene,lumen,canvas,planetScene}=f
    if(!installed)install(f)
    const log=window.__routeLog
    const tag=[canvas.dataset.state,canvas.dataset.surface,canvas.dataset.scenery,canvas.dataset.shadows,canvas.dataset.terrain,canvas.dataset.cockpit,lumen.web.complete,planetScene?.whole,lumen.presented].join('/')
    if(tag!==last){event('status',tag,frame);last=tag}
    trace.frames.push({...entry,i:frame++,time:now(),mode:log?.mode,index:log?.frames?.length,ready:!!log?.ready,
      meshes:scene.meshes.length,sun:!!lumen.mapped,render:[lumen.targets?.w,lumen.targets?.h],draws,buffers,sub})
    draws={};buffers=sub=0;entry={}
    return handler?.(f)
  }
  Object.defineProperty(window,'__afterFlightFrame',{configurable:true,get:()=>collect,set:fn=>{handler=fn}})
}
