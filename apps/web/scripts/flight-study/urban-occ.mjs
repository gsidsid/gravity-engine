// Playwright page.addInitScript(recordUrbanOcclusion,{sample:4}) in a
// plans-enabled city route. Observe actual opaque draws. Never skip a draw,
// alter the survey, read depth back, or use this page for frame timings.
export function recordUrbanOcclusion({sample=4,bins=1024}={}){
  const tau=2*Math.PI
  // Cylindrical angles around the actual eye. Each column must lie *inside*
  // a projected panel, including the margin at each endpoint. Keep holes
  // between levels open. Depth buckets give conservative upper bounds on
  // the radial distance of ALL surfaces contributing to an interval.
  function mask(pad,nearPlane){
    const scale=bins/tau
    const tiers=[256,1024,4096,6800].map(depth=>({depth,columns:new Array(bins)}))
    let inserted=0
    function add(ax,az,bx,bz,lower,upper){
      const a=Math.hypot(ax,az),b=Math.hypot(bx,bz)
      const cross=az*bx-ax*bz
      const near=Math.abs(cross)/Math.hypot(bx-ax,bz-az)-pad
      const far=Math.max(a,b)+pad
      if(!(near>nearPlane&&far<6800))return false
      lower+=pad;upper-=pad
      const lo=Math.max(lower/near,lower/far),hi=Math.min(upper/near,upper/far)
      if(!(hi>lo))return false
      const depth=Math.hypot(far,Math.max(Math.abs(lower),Math.abs(upper))+2*pad)
      const tier=tiers.find(t=>t.depth>=depth)
      if(!tier)return false
      const left=Math.atan2(ax,az),right=left+Math.atan2(cross,ax*bx+az*bz)
      const margin=Math.asin(pad/Math.min(a,b))
      const first=Math.ceil(scale*(Math.min(left,right)+margin))
      const end=Math.floor(scale*(Math.max(left,right)-margin))
      if(!(end>first))return false
      for(let i=first;i<end;i++){
        const j=(i+2*bins)%bins
        ;(tier.columns[j]??=[]).push([lo,hi])
      }
      inserted++
      return true
    }
    function finish(){
      let columns=0,segments=0
      // Small depth buckets also contribute to the more distant ones.
      for(let i=0;i<bins;i++){
        let prior=[]
        for(const tier of tiers){
          const own=tier.columns[i]
          if(!own){tier.columns[i]=prior;continue}
          const all=prior.concat(own).sort((a,b)=>a[0]-b[0])
          prior=[]
          for(const [lo,hi] of all){
            const last=prior.at(-1)
            if(last&&last[1]>=lo)last[1]=Math.max(last[1],hi)
            else prior.push([lo,hi])
          }
          tier.columns[i]=prior
        }
        if(prior.length)columns++
        segments+=prior.length
      }
      return {inserted,columns,segments}
    }
    function hidden(x,z,r,low,high){
      const d=Math.hypot(x,z),near=d-r-pad,far=d+r+pad
      if(!(near>0&&high>=low&&r>0))return false
      let tier
      for(const t of tiers){
        // For the same ray the reciprocal-depth separation is no less
        // than this radial bound. Require extra 24-bit depth precision.
        if(nearPlane*(1/t.depth-1/near)<8/2**23)break
        tier=t
      }
      if(!tier)return false
      const a=Math.atan2(x,z),e=Math.asin((r+pad)/d)
      const lo=Math.min((low-pad)/near,(low-pad)/far)
      const hi=Math.max((high+pad)/near,(high+pad)/far)
      const first=Math.floor((a-e)*scale),end=Math.ceil((a+e)*scale)
      if(!(end>first&&Number.isFinite(lo+hi)))return false
      for(let i=first;i<end;i++){
        const col=tier.columns[(i+bins)%bins]
        let covered=false
        for(const [bottom,top] of col){
          if(bottom>lo)break
          if(top>=hi){covered=true;break}
        }
        if(!covered)return false
      }
      return true
    }
    return {add,finish,hidden}
  }

  // No bounding boxes as occluders. Keep two real indexed triangles
  // with opposite shared edges, forming a full vertical rectangle. Their
  // order preserves the first triangle's exact winding for the GL check.
  function rectangles(p,indices){
    const out=[]
    for(let i=0;i+5<indices.length;i+=3){
      const a=indices[i]*3,b=indices[i+1]*3,c=indices[i+2]*3
      if(indices[i+3]*3!==a)continue
      let d,perimeter
      if(indices[i+5]*3===b){
        d=indices[i+4]*3
        perimeter=[a,d,b,c]
      }else if(indices[i+4]*3===c){
        d=indices[i+5]*3
        perimeter=[a,b,c,d]
      }else continue
      const same=(u,v)=>p[u]===p[v]&&p[u+2]===p[v+2]
      if(!same(perimeter[0],perimeter[1]))perimeter.push(perimeter.shift())
      const [u,v,w,t]=perimeter
      if(!same(u,v)||!same(w,t)||p[u+1]!==p[t+1]||p[v+1]!==p[w+1])continue
      const width=Math.hypot(p[u]-p[w],p[u+2]-p[w+2])
      const height=Math.abs(p[u+1]-p[v+1])
      if(!(width>2&&height>2))continue
      out.push({area:width*height,at:[a,b,c,d],ends:[u,w]})
      i+=3
    }
    return out.sort((a,b)=>b.area-a.area)
  }
  // Reject the entire stock if a vertex can move in the port shader.
  function rigid(uv){
    if(!uv?.length)return false
    for(let i=1;i<uv.length;i+=2)if(uv[i]<-1.87&&uv[i]>-3.45)return false
    return true
  }
  const flags=(defines,name)=>new RegExp('^#define '+name+'(?:\\s+1)?[ \\t]*$','m').test(defines)
  function opaque(mesh,defs){
    const m=mesh.metadata,material=mesh.material
    return m?.streetInstances&&m.daylight&&!m.cityEntry&&mesh.visibility===1&&
      !mesh.skeleton&&!mesh.morphTargetManager&&!mesh.isVerticesDataPresent('motorPhase')&&
      material?.backFaceCulling&&material.cullBackFaces&&!material.disableDepthWrite&&
      ['LUMEN','CITY_OPAQUE','CITY_COVER','THIN_INSTANCES'].every(k=>flags(defs,k))&&
      !/^#define (CLIPPLANE[0-9]*|ALPHATEST|MOTOR_TRACTION|LOGARITHMICDEPTH|BONES_VELOCITY)\b/m.test(defs)
  }
  function anchor(x,z){
    return Math.round(x*128)*33554432+Math.round(z*128)
  }
  function poses(){
    const map=new Map(),lists=[]
    function add(data,count,indices){
      const slot=lists.length
      lists.push({data,indices})
      for(let i=0;i<16*count;i+=16){
        const k=anchor(data[i+12],data[i+14])
        map.set(k,map.has(k)?-1:slot*2**28+i)
      }
    }
    function match(x,y,z,c,s){
      const k=anchor(x,z),j=map.get(k)
      if(!(j>=0))return 0
      const {data:m,indices}=lists[Math.floor(j/2**28)],i=j%2**28
      if(m[i+12]!==x||m[i+13]!==y||m[i+14]!==z||m[i]!==c||m[i+2]!==-s||
         m[i+8]!==s||m[i+10]!==c||m[i+5]!==1||m[i+1]||m[i+4]||m[i+6]||m[i+9])return 0
      map.delete(k)
      return indices
    }
    return {add,match}
  }
  if(typeof window==='undefined')return {mask,rectangles,opaque,rigid,poses}
  const report=window.__urbanOcclusion={sample,bins,frames:[],errors:[],ignored:{},sources:[]}
  const reject=key=>report.ignored[key]=(report.ignored[key]??0)+1
  const fail=e=>{if(report.errors.length<8)report.errors.push(String(e))}
  const stock=new WeakMap(),known=new Set()
  let context,camera,installed=false,wards,addresses
  function install(scene){
    const engine=scene.getEngine(),gl=engine._gl
    let frame,pass,now,guard,eye,clip,curve,chart,base,shapes,active
    function begin(){
      const log=window.__routeLog,index=log?.frames?.length
      if(!index||index%sample||log.done||!log.ready||!log.whole||scene.activeCamera!==camera)return
      const city=context.sounding?.site?.capital
      if(!city?.wards?.length||!context.readers?.building)throw Error('Need a plans-enabled city fixture')
      if(camera.mode!==0||camera.cameraRigMode||scene.activeCameras?.length||
         engine.useReverseDepthBuffer||!scene.useRightHandedSystem)throw Error('Unsupported camera or depth')
      if(wards!==city.wards){
        wards=city.wards
        addresses=new Map()
        for(let i=0;i<wards.length;i++){
          const [x,z]=wards[i],key=anchor(Math.fround(x),Math.fround(z))
          addresses.set(key,addresses.has(key)?-1:i)
        }
      }
      eye=camera.globalPosition
      clip=camera.getTransformationMatrix().m
      curve=.5/context.radius
      if(!(curve>0&&curve<.001&&camera.minZ>0))throw Error('Invalid body radius or depth')
      pass=engine.currentRenderPassId
      now=mask(1,camera.minZ)
      guard=mask(8,camera.minZ)
      shapes=poses()
      chart=base=null
      frame={index,mode:log.mode,near:camera.minZ,all:0,urban:0,skyline:0,base:0,panels:0,
        sourceCalls:0,sourceCopies:0,facing:0,wards:0,matched:0,unmapped:0,matchedSkyline:0,
        current:{wards:0,indices:0,houses:0},reserved:{wards:0,indices:0,houses:0},examples:[]}
    }
    function suitable(){
      return gl.isEnabled(gl.DEPTH_TEST)&&gl.getParameter(gl.DEPTH_WRITEMASK)&&
        [gl.LESS,gl.LEQUAL].includes(gl.getParameter(gl.DEPTH_FUNC))&&gl.getParameter(gl.DEPTH_BITS)>=24&&
        gl.isEnabled(gl.CULL_FACE)&&gl.getParameter(gl.CULL_FACE_MODE)===gl.BACK&&
        ![gl.SCISSOR_TEST,gl.BLEND,gl.RASTERIZER_DISCARD,gl.STENCIL_TEST,gl.POLYGON_OFFSET_FILL].some(x=>gl.isEnabled(x))
    }
    function draw(mesh,start,count,copies,mode){
      const indices=count*copies
      frame.all+=indices
      if(!mesh?.metadata?.streetInstances||!indices)return
      frame.urban+=indices
      const name=mesh.name,meta=mesh.metadata
      const bench=name.startsWith('Urban • distant street')
      const silhouette=!!meta.cityShapes
      if(silhouette)frame.skyline+=indices
      if(bench)frame.base+=indices
      if(!bench&&!silhouette&&!/^Urban • (street wall |profile |deck |street [0-9]|footing )/.test(name))return
      const defs=engine._currentEffect?.defines??''
      if(!opaque(mesh,defs))return reject('material')
      if(start!==0||mode!==0||count!==mesh.getTotalIndices()||copies!==mesh.thinInstanceCount)return reject('partial')
      const w=mesh.worldMatrixFromCache?.m,m=mesh._thinInstanceDataStorage?.matrixData
      if(!w||!m||m.length<16*copies||w[1]||w[4]||w[6]||w[9]||w[5]!==1||
        w[0]!==w[10]||w[2]!==-w[8]||Math.abs(w[0]**2+w[2]**2-1)>.00001)return reject('transform')
      if(!chart)chart=Array.from(w)
      if(chart.some((v,i)=>v!==w[i]))return reject('otherChart')
      if(bench){
        if(base)throw Error('Repeated distant base draw')
        base={m,count,copies}
        return
      }
      if(silhouette){
        if(!flags(defs,'CITY_SHAPES'))return reject('skylineLayout')
        shapes.add(m,copies,count)
        return
      }
      if(!suitable())return reject('depthOrRaster')
      const ccw=gl.getParameter(gl.FRONT_FACE)===gl.CCW
      const g=mesh.geometry
      let part=stock.get(g)
      if(!part){
        const p=mesh.getVerticesData('position')
        const list=p&&rigid(mesh.getVerticesData('uv'))?rectangles(p,mesh.getIndices()).slice(0,24):[]
        stock.set(g,part={p,list})
      }
      if(!part.list.length)return reject('noRectangle')
      const {p,list}=part
      frame.sourceCalls++
      frame.sourceCopies+=copies
      let contributed=false
      for(let i=0;i<copies*16;i+=16){
        if(m[i+1]||m[i+4]||m[i+6]||m[i+9]||!(m[i+5]>0))continue
        const x=w[0]*m[i+12]+w[8]*m[i+14]+w[12],z=w[2]*m[i+12]+w[10]*m[i+14]+w[14]
        if(Math.hypot(x-eye.x,z-eye.z)>5000)continue
        const xx=w[0]*m[i]+w[8]*m[i+2],xz=w[2]*m[i]+w[10]*m[i+2]
        const zx=w[0]*m[i+8]+w[8]*m[i+10],zz=w[2]*m[i+8]+w[10]*m[i+10]
        function point(j){
          const X=x+xx*p[j]+zx*p[j+2],Z=z+xz*p[j]+zz*p[j+2]
          const Y=w[13]+m[i+13]+m[i+5]*p[j+1]-curve*(X*X+Z*Z)
          const depth=clip[3]*X+clip[7]*Y+clip[11]*Z+clip[15]
          const u=(clip[0]*X+clip[4]*Y+clip[8]*Z+clip[12])/depth
          const v=(clip[1]*X+clip[5]*Y+clip[9]*Z+clip[13])/depth
          return {x:X-eye.x,y:Y-eye.y,z:Z-eye.z,u,v,depth}
        }
        for(const {at,ends} of list){
          frame.panels++
          const points=at.map(point),[a,b,c]=points
          const facing=(b.u-a.u)*(c.v-a.v)-(c.u-a.u)*(b.v-a.v)
          if(!(ccw?facing>1e-10:facing< -1e-10))continue
          const depth=Math.min(...points.map(p=>p.depth))
          if(!(depth>camera.minZ+1))continue
          frame.facing++
          const [left,right]=ends.map(e=>points[at.indexOf(e)])
          const l=points.filter(p=>p.x===left.x&&p.z===left.z)
          const r=points.filter(p=>p.x===right.x&&p.z===right.z)
          if(l.length!==2||r.length!==2)continue
          const lower=Math.max(Math.min(l[0].y,l[1].y),Math.min(r[0].y,r[1].y))
          const upper=Math.min(Math.max(l[0].y,l[1].y),Math.max(r[0].y,r[1].y))
          if(now.add(left.x,left.z,right.x,right.z,lower,upper))contributed=true
          const distance=Math.max(...points.map(p=>Math.hypot(p.x,p.y,p.z)))
          if(depth>camera.minZ+9+.055*distance)
            guard.add(left.x,left.z,right.x,right.z,lower,upper)
        }
      }
      if(contributed&&known.size<24&&!known.has(name)){
        known.add(name)
        report.sources.push({name,ccw,count,rectangles:list.length})
      }
    }
    function finish(){
      if(!frame)return
      frame.current.mask=now.finish()
      frame.reserved.mask=guard.finish()
      if(!base||!chart||!frame.skyline)throw Error('No mapped skyline and base pair '+JSON.stringify(report.ignored))
      const {address,building}=context.readers,city=context.sounding.site.capital
      const {m,count,copies}=base,w=chart,row=[],lot=[]
      const f=Math.fround
      for(let i=0;i<copies*16;i+=16){
        const x=m[i+12],z=m[i+14],j=addresses.get(anchor(x,z))
        if(!(j>=0)){frame.unmapped++;continue}
        const ward=wards[j],[cx,cz,u,v,y,d,c,s,start,n]=ward
        if(x!==f(cx)||z!==f(cz)||m[i+13]!==f(y)||m[i]!==f(c*(u/168))||m[i+2]!==f(-s*(u/168))||
            m[i+8]!==f(s*(v/102))||m[i+10]!==f(c*(v/102))||m[i+5]!==f(d/100)){frame.unmapped++;continue}
        // horizonBench occupies the full ward. Each silhouette terrace is
        // bounded by its lot in skyline/relief.ts. Count only exact XYZ/yaw
        // matches. No landmark, gallery or separate light is ever charged.
        const X=w[0]*x+w[8]*z+w[12],Z=w[2]*x+w[10]*z+w[14]
        let radius=Math.hypot(u,v),top=y,work=count,houses=0
        for(let j=start;j<start+n;j++){
          building(ward,address(city,j,row),lot)
          const a=f(lot[0]),b=f(lot[1])
          const cost=shapes.match(a,f(lot[4]),b,f(lot[6]),f(lot[7]))
          if(!cost)continue
          houses++
          work+=cost
          radius=Math.max(radius,Math.hypot(a-x,b-z)+Math.hypot(lot[2],lot[3]))
          top=Math.max(top,lot[4]+lot[5])
        }
        radius=radius*1.0001+1
        const sag=curve*(X*X+Z*Z),bend=curve*radius*(2*Math.hypot(X,Z)+radius)
        const args=[X-eye.x,Z-eye.z,radius,y-d+w[13]-eye.y-sag-bend,top+w[13]-eye.y-sag+bend]
        frame.wards++
        frame.matched+=houses
        frame.matchedSkyline+=work-count
        for(const [gate,bucket] of [[now,frame.current],[guard,frame.reserved]]){
          if(!gate.hidden(...args))continue
          bucket.wards++
          bucket.indices+=work
          bucket.houses+=houses
          if(gate===guard&&frame.examples.length<4)frame.examples.push({ward:j,houses,indices:work,bound:args})
        }
      }
      report.frames.push(frame)
    }
    scene.onBeforeDrawPhaseObservable.add(()=>{try{begin()}catch(e){frame=null;fail(e)}})
    scene.onAfterDrawPhaseObservable.add(()=>{
      if(!frame||engine.currentRenderPassId!==pass)return
      try{finish()}catch(e){fail(e)}finally{frame=base=chart=shapes=now=guard=null}
    })
    const first=scene.meshes.find(m=>m.getClassName()==='Mesh')
    let p=first&&Object.getPrototypeOf(first)
    while(p&&!Object.hasOwn(p,'_draw'))p=Object.getPrototypeOf(p)
    if(!p)throw Error('Missing Babylon draw')
    const send=p._draw,dispatch=engine.drawElementsType
    p._draw=function(){
      const prior=active
      active=this
      try{return send.apply(this,arguments)}finally{active=prior}
    }
    engine.drawElementsType=function(mode,start,count,copies){
      const result=dispatch.apply(this,arguments)
      if(frame&&engine.currentRenderPassId===pass&&scene.activeCamera===camera)
        try{draw(active,start,count,copies||1,mode)}catch(e){fail(e)}
      return result
    }
  }
  let handler=window.__beforeFlightFrame
  function before(sample,ctx){
    const value=handler?.(sample,ctx)
    context=ctx
    camera=ctx.camera
    if(!installed&&camera&&window.__routeLog?.ready){
      installed=true
      try{install(camera.getScene())}catch(e){fail(e)}
    }
    return value
  }
  Object.defineProperty(window,'__beforeFlightFrame',{configurable:true,get:()=>before,set:fn=>{handler=fn}})
}

export function summarizeUrbanOcclusion(trace){
  const modes={}
  if(!trace?.frames?.length||trace.errors?.length)return {error:'Incomplete observation',detail:trace?.errors,ignored:trace?.ignored}
  for(const row of trace.frames){
    const m=modes[row.mode]??={frames:0,all:0,urban:0,skyline:0,base:0,wards:0,matched:0,matchedSkyline:0,
      unmapped:0,facing:0,current:0,reserved:0,currentWards:0,reservedWards:0,currentPanels:0,reservedPanels:0}
    m.frames++
    for(const key of ['all','urban','skyline','base','wards','matched','matchedSkyline','unmapped','facing'])m[key]+=row[key]
    for(const k of ['current','reserved']){
      m[k]+=row[k].indices
      m[k+'Wards']+=row[k].wards
      m[k+'Panels']+=row[k].mask.inserted
    }
  }
  for(const m of Object.values(modes)){
    m.matchShare=m.matchedSkyline/m.skyline
    m.maxTheoretical=m.skyline+m.base
    m.reservedStreetShare=m.reserved/m.urban
    m.reservedAllShare=m.reserved/m.all
  }
  return {modes,ignored:trace.ignored,limits:'Submitted indices across sampled main passes, not GPU timings or guaranteed production savings. Lower-cost implementation and paired image parity still required.'}
}
