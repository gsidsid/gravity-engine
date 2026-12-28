// Diagnostic interventions in one warmed tab. Never used in production.
// Every draw cut preserves scene traversal, resource uploads, state
// changes and clears. The additional lean control explicitly bypasses
// main-camera geometry dispatch after active mesh selection.
// Coverage is tracked at the GL boundary, below Babylon's draw counter.
export function recordCuts(arms,{native=false}={}) {
  const trace=window.__cuts={arms,errors:[],labels:{}}
  const methods=['drawElements','drawElementsInstanced','drawArrays','drawArraysInstanced']
  let installed=false, begin, finish
  function install({scene,lumen,surface}){
    const engine=scene.getEngine(),gl=engine._gl
    const isolate=window.__isolateFlight
    isolate?.install(gl)
    const one=scene.meshes.find(m=>m.getClassName()==='Mesh')
    if(!one)throw Error('Cannot label meshes')
    const proto=Object.getPrototypeOf(one),draw=proto._draw,bind=lumen.bind
    const raw=methods.map(k=>gl[k]),viewport=gl.viewport
    // Read the viewport only once before the survey. Never get or flush
    // any GL state on the measurement path.
    let box=[...gl.getParameter(gl.VIEWPORT)],tiny=false,stage='',mesh,arm='',row
    const render=scene.render
    const manager=scene.renderingManager,dispatch=manager.render
    // In a frozen pass move the real chart origin but reuse the resident
    // tiles, visibility lists and weather. The output is invalid for image
    // or speed claims. Compare blank/frozen-blank to isolate update work
    // from the large changes in fragment coverage that occur under motion.
    const freeze=native||arms.some(key=>key.startsWith('frozen'))
    if(freeze){
      if(!surface?.update)throw Error('Missing active chart for suspension')
      let last
      const update=surface.update
      surface.update=function(...args){
        if(!row)return last=update.apply(this,args)
        const start=performance.now()
        row.updates++
        try{
          // Let the stock scheduler fully settle at the start of each
          // pass, including frame zero. Only timed intervals may freeze.
          if(!arm.startsWith('frozen')||!window.__routeLog?.frames.length)
            return last=update.apply(this,args)
          const sample=args[0],foot=args[6],point=sample.air?.environment?.offset_m
          const y=sample.craft.altitude_m+foot
          if(!last?.ground?.position||!point||!Number.isFinite(point[0]+point[1]+y))
            throw Error('No prior chart at requested pose')
          last.ground.position.set(-point[0],-y,-point[1])
          row.suspended++
          return last
        }finally{
          const end=performance.now()
          row.chartMs+=end-start
          if(native){row.chartStart=start;row.chartEnd=end}
        }
      }
    }
    // The transfer counters are kept outside the draw hooks. Workers can
    // publish between two renders, so record those separately as well.
    let gap
    const transfer=native||arms.includes('traffic')
    if(transfer){
      for(const [key,index,group] of [
        ['bufferData',1,'alloc'],['bufferSubData',2,'sub'],
        ['texImage2D',8,'image'],['texSubImage2D',8,'patch'],
        ['texImage3D',9,'volume'],['texSubImage3D',10,'slab'],
      ]){
        const original=gl[key]
        gl[key]=function(...args){
          const work=row?.traffic??gap
          if(!work)return original.apply(this,args)
          const start=performance.now()
          try{return original.apply(this,args)}finally{
            const elapsed=performance.now()-start
            let i=index
            if(key==='texImage2D'&&args.length===6)i=5
            if(key==='texSubImage2D'&&args.length===7)i=6
            const src=args[i],n=src?.byteLength
            let bytes=n??(key==='bufferData'&&typeof src==='number'?src:0)
            if(n&&args.length>i+1){
              const stride=src.BYTES_PER_ELEMENT??1,offset=args[i+1]??0
              bytes=args[i+2]?args[i+2]*stride:Math.max(0,n-offset*stride)
            }
            const value=work[group]??=[0,0,0,0,0]
            value[0]++;value[1]+=bytes;value[2]+=elapsed
            value[3]=Math.max(value[3],elapsed)
            if(n==null)value[4]++
          }
        }
      }
    }
    manager.render=function(...args){
      if(row&&(arm==='lean'||arm==='frozen-lean')&&lumen.drawing&&engine._currentRenderTarget===lumen.targets?.main){
        row.bypasses++
        return
      }
      return dispatch.apply(this,args)
    }
    scene.render=function(...args){
      if(!row)return render.apply(this,args)
      row.began=performance.now()
      try{return render.apply(this,args)}
      finally{row.ended=performance.now()}
    }
    const label=m=>{
      const n=m?.name||'',material=m?.material?.name||''
      if(n==='Canopy')return 'canopy'
      if(n==='Understory'||n==='Branch layers')return 'layers'
      if(n.startsWith('Ground ')||n==='Contact surface')return n==='Contact surface'?'contact':'tiles'
      // The direct launch and the capital share this material. Use the
      // survey flags before inferring anything from "Street" or "Port".
      if(native&&material==='Terminal • shell and glazing'){
        const a=m.metadata
        return a?.daylight||a?.streetInstances||a?.cityShapes||a?.cityEntry||a?.city||a?.district?'city':'terminal'
      }
      if(native&&(/^(Urban|District|Street|Port) • /.test(n)||material==='Industrial finishes'))return 'city'
      if(m?.metadata?.city||m?.metadata?.cityEntry||m?.metadata?.streetInstances||
         m?.metadata?.cityShapes||/Port finish|Port face|District|Buildings|City |Distant port/i.test(material))return 'city'
      if(n.includes('Loose rock')||material.toLowerCase().includes('loose rock'))return 'rocks'
      if(n==='Open water')return 'water'
      if(/Woods|Grown (trees|plants)|\bFir|Aspen|Lawn|Fallen wood|Dead wood|Meadow|Branch|Forest|Shrub|Bush|\bTree|Foliage|Grass/i.test(n+' '+material))return 'plants'
      if(/Kestrel/.test(n+material))return 'vessel'
      return 'other'
    }
    const material=new WeakMap(),labels=new WeakMap()
    function meshName(m){
      if(!m)return '-'
      let code=labels.get(m)
      if(code!==undefined)return code
      const a=m.metadata??{}
      const features=['daylight','streetInstances','cityShapes','cityEntry','city','district'].filter(k=>a[k])
      const list=trace.meshes??=[]
      code=list.push([m.material?.name??'',m.name,features])-1
      labels.set(m,code)
      return code
    }
    function family(m){
      const prior=material.get(m)
      if(prior)return prior
      const kind=label(m)
      if(m){
        material.set(m,kind)
        const list=trace.labels[kind]??=[]
        const entry=((m.material?.name||'')+' / '+m.name).slice(0,128)
        if(list.length<16&&!list.includes(entry))list.push(entry)
      }
      return kind
    }
    const stages={trace:'rays',gather:'rays',smooth:'rays',shade:'shade',cloudsOver:'air',shroud:'air',mingle:'air',
      mist:'air',resolve:'finish',shrink:'finish',grow:'finish',meter:'finish',film:'finish'}
    const masks={
      stock:0,traffic:0,frozen:0,'frozen-blank':1,'frozen-lean':1,blank:1,lean:1,world:2,screen:4,cube:8,ground:16,forest:32,city:64,rocks:128,water:256,
      canopy:512,tiles:1024,contact:2048,rays:4096,shade:8192,air:16384,finish:32768,vessel:65536,
      landscape:16|32|64|128|256,offscreen:8|4,primary:131072,rest:262144,terminal:524288,
    }
    const main={canopy:32|512,layers:32,plants:32,city:64,rocks:128,water:256,
      contact:16|2048,tiles:16|1024,vessel:65536,other:262144}
    let mask=0,pin=false,tracking=false
    function drawLabel(...args){
      const prev=mesh
      mesh=this
      try{return draw.apply(this,args)}
      finally{mesh=prev}
    }
    let effect
    function bindStage(name,...args){
      stage=stages[name]||''
      effect=bind.call(this,name,...args)
      return effect
    }
    function setBox(small){
      if(small===tiny)return
      tiny=small
      if(tiny)viewport.call(gl,0,0,1,1)
      else viewport.apply(gl,box)
    }
    function remember(x,y,w,h){
      box[0]=x;box[1]=y;box[2]=w;box[3]=h
      tiny=false
      return viewport.call(gl,x,y,w,h)
    }
    function intercept(index,original){
      const count=index<2?1:2,instances=index===1?4:index===3?3:0
      return function(...args){
        if(!row)return original.apply(this,args)
        const n=args[count]*(instances?args[instances]:1)
        const target=engine._currentRenderTarget
        const cube=target?.isCube||scene.metadata?.portCapture
        const primary=target===lumen.targets?.main||target?.isMulti&&target.textures?.length===5
        const screen=!mesh&&!primary&&!cube&&stage&&engine._currentEffect===effect
        const kind=screen?stage:family(mesh)
        const tag=(cube?'cube/':primary?'main/':screen?'screen/':'aux/')+kind
        const familyMask=kind==='terminal'?(primary&&!cube?masks.terminal:0):main[kind]
        const flags=1|(screen?4|masks[stage]:2|(cube?8:primary?131072:0)|familyMask)
        const selected=!!(mask&flags)||!!isolate?.intercept(
          cube?'cube':primary?'main':screen?'screen':'aux',kind,n)
        if(native){
          const dest=cube?'cube':primary?'main':screen?'screen':'aux'
          const tally=((row.meshes[dest]??={})[meshName(mesh)]??=[0,0,0,0])
          tally[0]++;tally[1]+=n;tally[2]+=instances?args[instances]:1;tally[3]+=selected?n:0
        }
        const stats=row.groups[tag]??=[0,0,0,0]
        stats[0]++;stats[1]+=n
        row.calls++;row.indices+=n
        if(selected){
          stats[2]++;stats[3]+=n
          row.changed++;row.work+=n
          if(!pin)return
        }
        if(pin)setBox(selected)
        return original.apply(this,args)
      }
    }
    const wrapped=raw.map((fn,i)=>intercept(i,fn))
    function configure(key){
      arm=key
      tracking=key!=='raw'
      pin=key.startsWith('tiny-')
      mask=tracking?masks[pin?key.slice(5):key]:0
      if(mask==null)throw Error('Unsupported arm '+key)
      proto._draw=tracking?drawLabel:draw
      lumen.bind=tracking?bindStage:bind
      for(const [i,k] of methods.entries())gl[k]=tracking?wrapped[i]:raw[i]
      // Restore normal viewport at every transition, including raw controls.
      if(pin)box=[...gl.getParameter(gl.VIEWPORT)]
      gl.viewport=pin?remember:viewport
    }
    begin=log=>{
      // A blank diagnostic can present hundreds of empty frames while the
      // terrain workers are still preparing the start. Keep the real draws
      // through the final warm turn. Frame zero starts the measured arm.
      const key=native?(log.start==null||log.done?'stock':arms[0]):
        window.__regions&&log.startup&&!log.startup.warm?'stock':arms[log.sequence]
      if(key!==arm)configure(key)
      isolate?.launch(log)
      stage=''
      row={arm,calls:0,indices:0,changed:0,work:0,bypasses:0,groups:{}}
      if(native){row.entered=performance.now();row.meshes={}}
      window.__regions?.begin(log,row)
      if(freeze)Object.assign(row,{chartMs:0,suspended:0,updates:0})
      if(transfer){row.traffic={};row.gap=gap??{}}
    }
    finish=()=>{
      if(!row)return
      window.__regions?.end()
      isolate?.submitted()
      if(pin)setBox(false)
      const saved=row
      row=undefined
      if(transfer)gap={}
      return saved
    }
    installed=true
  }
  let before=window.__beforeFlightFrame,after=window.__afterFlightFrame
  function enter(...args){
    const sample=before?.(...args)
    // The native observer never replaces the simulation sample. In
    // particular, leave the first flight tick and both zoom inputs live.
    if(native&&installed&&window.__live)begin(window.__live)
    else if(sample&&installed)begin(window.__routeLog)
    return sample
  }
  function leave(f){
    if(!installed&&f.canvas.dataset.state==='ready')install(f)
    if(installed)window.__regions?.observe(f,trace)
    const log=native?window.__live:window.__routeLog,at=log?.frames?.length
    const saved=finish?.()
    const result=after?.(f)
    if(log?.frames.length>at)log.frames[at].cut=saved
    else if(native&&log&&log.start==null&&log.before&&saved&&log.before!==log.paused?.at(-1)){
      log.before.cut=saved
      log.paused??=[]
      log.paused.push(log.before)
    }
    return result
  }
  Object.defineProperty(window,'__beforeFlightFrame',{configurable:true,get:()=>enter,set:fn=>{before=fn}})
  Object.defineProperty(window,'__afterFlightFrame',{configurable:true,get:()=>leave,set:fn=>{after=fn}})
  addEventListener('webglcontextlost',()=>trace.errors.push('WebGL context lost'),true)
}
