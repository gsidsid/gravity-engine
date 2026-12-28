// Diagnostic interventions in one warmed tab. Never used in production.
// Every draw cut preserves scene traversal, resource uploads, state
// changes and clears. The additional lean control explicitly bypasses
// main-camera geometry dispatch after active mesh selection.
// Coverage is tracked at the GL boundary, below Babylon's draw counter.
export function recordCuts(arms) {
  const trace=window.__cuts={arms,errors:[],labels:{}}
  const methods=['drawElements','drawElementsInstanced','drawArrays','drawArraysInstanced']
  let installed=false, begin, finish
  function install({scene,lumen}){
    const engine=scene.getEngine(),gl=engine._gl
    const one=scene.meshes.find(m=>m.getClassName()==='Mesh')
    if(!one)throw Error('Cannot label meshes')
    const proto=Object.getPrototypeOf(one),draw=proto._draw,bind=lumen.bind
    const raw=methods.map(k=>gl[k]),viewport=gl.viewport
    // Read the viewport only once before the survey. Never get or flush
    // any GL state on the measurement path.
    let box=[...gl.getParameter(gl.VIEWPORT)],tiny=false,stage='',mesh,arm='',row
    const render=scene.render
    const manager=scene.renderingManager,dispatch=manager.render
    manager.render=function(...args){
      if(row&&arm==='lean'&&lumen.drawing&&engine._currentRenderTarget===lumen.targets?.main){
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
      if(m?.metadata?.city||m?.metadata?.cityEntry||m?.metadata?.streetInstances||
         m?.metadata?.cityShapes||/Port finish|Port face|District|Buildings|City |Distant port/i.test(material))return 'city'
      if(n.includes('Loose rock')||material.toLowerCase().includes('loose rock'))return 'rocks'
      if(n==='Open water')return 'water'
      if(/Woods|Grown (trees|plants)|Fir|Aspen|Lawn|Fallen wood|Dead wood|Meadow|Branch|Forest|Shrub|Bush|Tree|Foliage|Grass/i.test(n+' '+material))return 'plants'
      if(/Kestrel/.test(n+material))return 'vessel'
      return 'other'
    }
    const material=new WeakMap()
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
      stock:0,blank:1,lean:1,world:2,screen:4,cube:8,ground:16,forest:32,city:64,rocks:128,water:256,
      canopy:512,tiles:1024,contact:2048,rays:4096,shade:8192,air:16384,finish:32768,vessel:65536,
      landscape:16|32|64|128|256,offscreen:8|4,primary:131072,rest:262144,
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
        const flags=1|(screen?4|masks[stage]:2|(cube?8:primary?131072:0)|main[kind])
        const selected=!!(mask&flags)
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
      const key=arms[log.sequence]
      if(key!==arm)configure(key)
      stage=''
      row={arm,calls:0,indices:0,changed:0,work:0,bypasses:0,groups:{}}
    }
    finish=()=>{
      if(!row)return
      if(pin)setBox(false)
      const saved=row
      row=undefined
      return saved
    }
    installed=true
  }
  let before=window.__beforeFlightFrame,after=window.__afterFlightFrame
  function enter(...args){
    const sample=before?.(...args)
    if(sample&&installed)begin(window.__routeLog)
    return sample
  }
  function leave(f){
    if(!installed&&f.canvas.dataset.state==='ready')install(f)
    const log=window.__routeLog,at=log?.frames?.length
    const saved=finish?.()
    const result=after?.(f)
    if(log?.frames.length>at)log.frames[at].cut=saved
    return result
  }
  Object.defineProperty(window,'__beforeFlightFrame',{configurable:true,get:()=>enter,set:fn=>{before=fn}})
  Object.defineProperty(window,'__afterFlightFrame',{configurable:true,get:()=>leave,set:fn=>{after=fn}})
  addEventListener('webglcontextlost',()=>trace.errors.push('WebGL context lost'),true)
}
