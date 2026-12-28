// Playwright page.addInitScript(recordAlpine). Diagnostic only. Do not run
// alongside another ANY_SAMPLES_PASSED observer, or time this page.
// Measure the *drawn* cover, with the skirt, parent and any excavation.
export function recordAlpine(){
  const trace=window.__terrainAlpine={packets:[],draws:[],errors:[],frames:0,pending:0}
  const cache=new WeakMap(),queries=[]
  let camera,installed=false
  function inspect(mesh,contact){
    const n=mesh.getTotalVertices()
    const state=mesh.getVertexBuffer('state'),parent=mesh.getVertexBuffer('farState')
    const old=cache.get(mesh)
    if(old&&old.state===state&&old.parent===parent&&(!contact||old.frame===trace.frames))return old.id
    // The eight local and four parent tile fields are packed into two
    // streams. Read each as raw bytes. Contact uses separate float arrays.
    function field(name){
      const b=mesh.getVertexBuffer(name),data=b?.getData()
      if(!n||!data||b.getSize()!==4)throw Error('Missing '+name+' on '+mesh.name)
      if(contact){
        if(!(data instanceof Float32Array)||data.length!==n*4||b.byteStride!==16||b.byteOffset)
          throw Error('Unexpected contact layout '+name)
        return data
      }
      if(!ArrayBuffer.isView(data)||b.byteStride!==4||!b.normalized||b.type!==5121||
          b.byteOffset+n*4>data.byteLength)throw Error('Unexpected tile layout '+name)
      return new Uint8Array(data.buffer,data.byteOffset+b.byteOffset,n*4)
    }
    const local=field('state'),coarse=contact?local:field('farState')
    const arid=field('arid'),far=contact?arid:field('farArid'),fire=field('burnt')
    const climate=field('climate'),shape=contact?null:field('shape')
    let ice=0,snow=0,desert=0,lava=0,clay=0,woods=0,pool=0,low=Infinity,high=-Infinity,hot=-Infinity
    for(let i=0;i<4*n;i+=4){
      if(contact&&!(local[i]>=0&&local[i+1]>=0&&local[i+3]>=0&&local[i+3]<=1&&
          arid[i+1]>=0&&arid[i+2]>=0&&fire[i]>=0&&climate[i+3]>=0))throw Error('Invalid floating cover')
      ice=Math.max(ice,local[i+1],coarse[i+1])
      snow=Math.max(snow,arid[i+2],far[i+2])
      desert=Math.max(desert,arid[i+1],far[i+1])
      lava=Math.max(lava,fire[i])
      clay=Math.max(clay,local[i])
      woods=Math.max(woods,climate[i+3])
      low=Math.min(low,local[i+3])
      high=Math.max(high,local[i+3])
      hot=Math.max(hot,climate[i+2])
      if(shape)pool=Math.max(pool,shape[i+3])
    }
    const level=contact?null:Number(mesh.name.split(' ')[1].split(':')[0])
    const k=contact?1:1/255
    const stats={ice:ice*k,snow:snow*k,desert:desert*k,lava:lava*k,clay:clay*k,woods:woods*k,
      pool:contact?null:pool,lowK:200+127.5*k*low,highK:200+127.5*k*high,hotK:contact?hot:200+.5*hot}
    if(!Object.values(stats).every(v=>v===null||Number.isFinite(v)))throw Error('Invalid cover '+mesh.name)
    const id=trace.packets.length
    trace.packets.push({id,mesh:mesh.uniqueId,name:mesh.name,n,level,contact,
      ordinary:contact?!!mesh.metadata?.contactRows:!!mesh.metadata?.relief&&level<4,...stats})
    cache.set(mesh,{state,parent,id,frame:trace.frames})
    return id
  }
  function poll(){
    let i=0
    while(i<queries.length){
      const {gl,q,row}=queries[i]
      if(!gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE))break
      row.passed=!!gl.getQueryParameter(q,gl.QUERY_RESULT)
      gl.deleteQuery(q)
      i++
    }
    if(i)queries.splice(0,i)
    trace.pending=queries.length
  }
  window.__alpinePoll=poll
  function install(scene){
    const first=scene.meshes.find(m=>m.getClassName()==='Mesh')
    if(!first)return
    let p=Object.getPrototypeOf(first)
    while(p&&!Object.hasOwn(p,'_draw'))p=Object.getPrototypeOf(p)
    if(!p)return
    const engine=scene.getEngine(),gl=engine._gl,draw=p._draw
    p._draw=function(sub){
      const log=window.__routeLog,contact=this.name==='Contact surface'
      if(!log||log.done||sub.indexCount<=3||this.getScene()!==scene||
          !contact&&(!this.name.startsWith('Ground ')||!log.frames.length))return draw.apply(this,arguments)
      const flags=engine._currentEffect?.defines??sub.effect?.defines??''
      if(!/^#define (TILED|CONTACT_GROUND)\s*$/m.test(flags))return draw.apply(this,arguments)
      let packet
      try{packet=inspect(this,contact)}catch(error){
        if(trace.errors.length<10)trace.errors.push(String(error))
        return draw.apply(this,arguments)
      }
      const row={packet,mode:log.frames.length?log.mode:'warm',index:log.frames.length,
        target:engine.currentRenderPassId===camera.renderPassId?'main':'side',count:sub.indexCount,
        variant:['ALPINE_TILE','DUNE_TILE','NO_DESERT_TILE','WARM_TILE'].find(k=>flags.includes('#define '+k))??'general',
        passed:null}
      trace.draws.push(row)
      const q=queries.length<2048&&gl.createQuery()
      if(!q)return draw.apply(this,arguments)
      gl.beginQuery(gl.ANY_SAMPLES_PASSED,q)
      try{return draw.apply(this,arguments)}finally{
        gl.endQuery(gl.ANY_SAMPLES_PASSED)
        queries.push({gl,q,row})
        trace.pending=queries.length
      }
    }
    installed=true
  }
  let handler=window.__beforeFlightFrame
  function before(sample,ctx){
    const result=handler?.(sample,ctx)
    trace.frames++
    camera=ctx.camera
    poll()
    if(!installed)install(camera.getScene())
    return result
  }
  Object.defineProperty(window,'__beforeFlightFrame',{configurable:true,get:()=>before,set:fn=>{handler=fn}})
}

export function summarizeAlpine(trace){
  const out={errors:trace.errors,pending:trace.pending,packets:trace.packets.length,groups:{}}
  for(const d of trace.draws){
    const p=trace.packets[d.packet],k=d.mode+'/'+d.target+'/'+(p.contact?'contact':'tile')
    const b=out.groups[k]??={draws:0,unknown:0,passed:0,ordinary:0,existing:0}
    b.draws++
    if(d.passed==null)b.unknown++
    if(!d.passed)continue
    b.passed++
    if(d.variant==='NO_DESERT_TILE')b.existing++
    if(!p.ordinary)continue
    b.ordinary++
    const plain=p.desert<=.075&&p.lava<=.016&&p.clay<=.016
    const clear=plain&&p.ice<=.295,light=clear&&p.snow===0
    const alpine=!p.contact&&light&&p.lowK>=272.5
    const tests={plain,clear,light,noCrack:clear&&p.lowK>=271.5,
      mild:light&&p.lowK>=271.5,warm:light&&p.lowK>=277.5,
      alpine,replaceable:alpine&&d.variant==='NO_DESERT_TILE',
      noPool:clear&&p.pool!==null&&p.pool<=5,noCrown:clear&&p.woods<=.012,
      cold:clear&&p.hotK<=262.5}
    for(const [key,yes] of Object.entries(tests))b[key]=(b[key]??0)+Number(yes)
  }
  return out
}

// An isolated trial. Preserve the existing NO_DESERT_TILE gate and its
// parent, regular-grid and readiness constraints. Never infer a missing
// parent from its provisional tile. farState.w holds a level, not kelvin.
export function permitsAlpine(own,far,permits){
  if(!own||!far)return false
  const {state,arid}=own,{farArid,farState}=far
  for(const a of [state,arid,farState,farArid,own.burnt])if(!(a instanceof Uint8Array))return false
  if(!permits('NO_DESERT_TILE',own,far))return false
  for(let i=0;i<state.length;i+=4)
    if(state[i+3]<145||state[i+1]>75||farState[i+1]>75||arid[i+2]||farArid[i+2])return false
  return true
}

// Keep the real annual mean. Between 272.5 and 277 K it still controls
// mounds, tundra, heath and frost boils. Do not touch the water channel
// or the dynamic mantle and chart overlays. Replace only zero expressions
// proved by the packet. Fail closed on unmapped changes to the shader.
export function alpineSource(text){
  if(!text.includes('lumenSurface(')||!text.includes('#ifdef NO_DESERT_TILE')||
     !text.includes('float yearly(){return 200.+127.5*lasting.w;}'))
    throw Error('Expected spliced geological material')
  const zero=[
    ['float oldIce=', 'glacial()'],
    ['Hewn(0.,', 'frozen(1.-n.y)'],
    ['float packed=', '(1.-.7*smoothstep(-.05,.2,clear))*smoothstep(.45,.9,dry.z)*(1.-smoothstep(276.,281.,biome.z))*(1.-smoothstep(.10,.24,1.-n.y))'],
    ['float supply=', 'dry.z'],
    ['float seep=', '(1.-smoothstep(268.,276.,biome.z))*(1.-snow)*smoothstep(.02,.4,dry.z)'],
    ['most=', '1.-smoothstep(268.,271.5,yearly())'],
    ['float polar=', '(1.-smoothstep(262.,272.,yearly()))*sat(1.5*dry.y)*(1.-sat(2.*lasting.z))'],
  ]
  for(const [prefix,expression] of zero){
    const old=prefix+expression
    if(text.split(old).length!==2)throw Error('Unexpected alpine expression '+old)
    text=text.replace(old,prefix+'0.')
  }
  if(text.split('yearly()<272.').length!==3)throw Error('Unexpected alpine lowland tests')
  return text.replaceAll('yearly()<272.','false')
}
