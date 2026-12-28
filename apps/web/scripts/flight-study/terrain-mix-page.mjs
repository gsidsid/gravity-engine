// Isolated terminal-pose diagnostic, serialized by terrain-mix.mjs.
// Reuse recordAlpine's existing inspection of the actual bound cover arrays.
// Classify whole geometry using the same conservative extents as tile culling
// and illumination/contactRows. The shader's eye is taken before SHORE push.
export function packetRange(mesh,eye,contact,defines){
  const m=mesh.getWorldMatrix().m
  if(m[0]!==1||m[5]!==1||m[10]!==1||m[1]||m[2]||m[4]||m[6]||m[8]||m[9])return {}
  const info=mesh.getBoundingInfo(),box=info.boundingBox
  let {x:left,y:low,z:back}=box.minimumWorld,{x:right,y:high,z:front}=box.maximumWorld
  if(contact){
    const grid=mesh.metadata?.contactRows
    if(!grid||mesh.getIndices()!==grid.indices||mesh.getVertexBuffer('position')?.getData()!==grid.position)return {}
    const {east,south}=grid,base=grid.range(east[0],south[0])
    const bend=Number(defines.match(/^#define\s+BEND\s+(\S+)/m)?.[1])
    if(!base||!(bend>0))return {}
    left=east[0]+m[12];right=east[256]+m[12]
    back=south[0]+m[14];front=south[256]+m[14]
    const fall=(Math.max(left*left,right*right)+Math.max(back*back,front*front))*bend
    low=Math.min(base.low,box.minimum.y)+m[13]-fall*1.00001-1
    high=Math.max(base.high,box.maximum.y)+m[13]+1
  }else low=info.terrainFloor
  if(!(left<=right&&low<=high&&back<=front))return {}
  const {x,y,z}=eye
  const nearest=Math.hypot(Math.max(left-x,x-right,0),Math.max(low-y,y-high,0),Math.max(back-z,z-front,0))
  const farthest=Math.hypot(Math.max(x-left,right-x),Math.max(y-low,high-y),Math.max(z-back,front-z))
  if(!Number.isFinite(nearest+farthest))return {}
  return {nearest,farthest}
}

// Resolve a label only if each bit has a single witness and the terrain
// material matches the untouched scene. Both witnesses means a depth tie.
export function decodeMix(n,labels,read){
  const mask=new Int32Array(n)
  const all=read('terrain')
  const other=read('other')
  for(let i=0;i<n;i++)if(all[i])mask[i]=other[i]?-1:1
  for(let bit=1;bit<labels;bit*=2){
    const zero=read('zero',bit),one=read('one',bit)
    for(let i=0;i<n;i++){
      if(!!all[i]!==!!(zero[i]||one[i]))throw Error('Inconsistent winner mask at '+i)
      if(mask[i]>0&&one[i])mask[i]=zero[i]?-1:mask[i]+bit
    }
  }
  for(let i=0;i<n;i++)if(mask[i]>labels)throw Error('Nonexistent winner')
  return mask
}

export function mixCoverage(mask,depth,packets,w,h,lens,clip){
  const [a,b,c,d]=lens,[near,far]=clip
  if(!(a>0&&b>0&&near>0&&far>near&&Number.isFinite(c+d))||w*h!==mask.length||
    mask.length!==depth.length)throw Error('Invalid projection')
  const bins=[0,60,120,200,280,290,320,400,420,450,900,1150,1500,2800,3860,5390]
  const groups={}
  let terrain=0,ambiguous=0
  for(const p of packets){
    p.winners=0
    p.histogram=bins.map(()=>0)
  }
  for(let i=0;i<mask.length;i++){
    const code=mask[i]
    if(!code)continue
    if(code<0){ambiguous++;continue}
    const p=packets[code-1],z=depth[i]
    if(!p||!(z>=0&&z<1))throw Error('Missing winning depth')
    // Same reconstruction as light/glsl.ts with this frame's jitter.
    // Depth offset and SHORE can move a sample. Use this for histograms
    // only, never to certify static code removal.
    const x=((2*(i%w)+1)/w-1+c)*a,y=((2*Math.floor(i/w)+1)/h-1+d)*b
    const distance=near/(1-z+z*near/far)*Math.sqrt(1+x*x+y*y)
    let j=0
    while(j+1<bins.length&&distance>=bins[j+1])j++
    p.histogram[j]++
    p.min=Math.min(p.min??Infinity,distance)
    p.max=Math.max(p.max??0,distance)
    p.winners++
    terrain++
  }
  for(const p of packets){
    const kind=p.contact?'contact':'tile'
    const group=k=>{
      const row=groups[k]??={draws:0,winningDraws:0,winners:0,histogram:bins.map(()=>0)}
      row.draws+=p.calls
      row.winningDraws+=p.winners?p.calls:0
      row.winners+=p.winners
      for(let j=0;j<bins.length;j++)row.histogram[j]+=p.histogram[j]
    }
    group('terrain')
    group(kind)
    group(kind+'/'+p.variant)
    group(kind+'/'+p.band)
    const absent={
      frost:p.lowK>=277.5,
      ponds:!p.contact&&p.pool<=5,
      roof:p.woods<=.012||p.farthest<319,
      chart:!p.charted||p.nearest>401,
      gravel:p.nearest>291,
      close:p.nearest>421,
      near:p.nearest>2801,
      desert:p.desert<=.075&&p.lava<=.016&&p.clay<=.016,
      snowIce:p.ice<=.295&&p.snow===0,
    }
    p.absent=Object.keys(absent).filter(k=>absent[k])
    for(const k of p.absent)group(kind+'/without-'+k)
    if(absent.snowIce&&absent.desert&&absent.frost)group(kind+'/mild')
    if(absent.snowIce&&absent.desert&&absent.ponds)group(kind+'/dryAlpine')
    if(absent.roof&&absent.snowIce&&absent.desert&&absent.ponds&&absent.frost)group(kind+'/dryMildNoRoof')
  }
  if(!terrain)throw Error('No surviving terrain samples')
  return {bins,terrain,ambiguous,groups}
}

// Project the winning depth back to the same 257 x 257 nonuniform lattice
// as detail.ts. Account for the -2 unit contact offset and mark potentially
// unstable triangle assignments with a wider depth interval. This is a
// geometric model of 2 x 2 derivative groups, never a GPU invocation count.
export function contactQuads(mask,label,depth,w,h,lens,clip,basis,m,east,south){
  const n=east.length
  if(!basis||m[0]!==1||m[5]!==1||m[10]!==1||m[1]||m[2]||m[4]||m[6]||m[8]||m[9]||
      n<2||south.length!==n||mask.length!==w*h||depth.length!==w*h)return
  const [a,b,c,d]=lens,[near,far]=clip
  const locate=(axis,x)=>{
    let l=0,r=n-1
    if(!(axis[l]<=x&&x<=axis[r]))return -1
    while(r-l>1){
      const k=(l+r)>>1
      if(axis[k]<=x)l=k
      else r=k
    }
    return l
  }
  const triangle=(x,y)=>{
    const i=locate(east,x),j=locate(south,y)
    if(i<0||j<0)return -1
    const fx=(x-east[i])/(east[i+1]-east[i]),fy=(y-south[j])/(south[j+1]-south[j])
    return 2*(i+j*(n-1))+Number(fx+fy>1)
  }
  const x0=basis[12]-m[12],z0=basis[14]-m[14]
  const along=z=>near/(1-z+z*near/far)
  const ids=[],stable=[],histogram=[0,0,0,0,0]
  let total=0,outside=0,edges=0,quads=0,stableQuads=0,pixelQuads=0
  for(let y=0;y<h;y+=2)for(let x=0;x<w;x+=2){
    ids.length=stable.length=0
    let count=0
    for(let j=y;j<Math.min(y+2,h);j++)for(let i=x;i<Math.min(x+2,w);i++){
      const k=j*w+i
      if(mask[k]!==label)continue
      total++;count++
      const u=((2*i+1)/w-1+c)*a,v=((2*j+1)/h-1+d)*b
      const dx=u*basis[0]+v*basis[4]-basis[8],dz=u*basis[2]+v*basis[6]-basis[10]
      // D32F ulp near z=1. Wider than the expected contact offset.
      const center=depth[k]+2**-23,t=along(center),low=along(center-2**-22),high=along(center+2**-22)
      const id=triangle(x0+dx*t,z0+dz*t)
      if(id<0){outside++;continue}
      if(!ids.includes(id))ids.push(id)
      if(triangle(x0+dx*low,z0+dz*low)!==id||triangle(x0+dx*high,z0+dz*high)!==id){edges++;continue}
      if(!stable.includes(id))stable.push(id)
    }
    if(!count)continue
    histogram[ids.length]++
    quads+=ids.length
    stableQuads+=stable.length
    pixelQuads++
  }
  return {total,outside,edges,pixelQuads,quads,stableQuads,histogram,
    lanesPerSample:total?4*quads/total:0,lanesPerSampleWithoutEdges:total?4*stableQuads/total:0}
}

export function terrainMix({scene,lumen,group,engine,gl,report,draw,clear,read,original,next,pack,healthy,
  compareSurfaces,signature,state,w,h,all},packetRange,decodeMix,mixCoverage,inspect,omit,iterations,contactQuads){
  const camera=scene.activeCamera,eye=camera.globalPosition,clip=[camera.minZ,camera.maxZ]
  const lens=Array.from(lumen.lens)
  const stats=report.mix={lens,clip,eye:[eye.x,eye.y,eye.z],passes:0,rows:[],packets:[],ablations:[]}
  const test=(v,why)=>{if(!v)throw Error(why)}
  const parts=new Set(),swap=globalThis.__terrainSwap?.(gl,stats)
  let arm=-1
  let current,active=false,scan=false,index=0,kept=0,select=null
  for(const q of [group._opaqueSubMeshes,group._alphaTestSubMeshes]){
    for(const part of q.data.slice(0,q.length)){
      if(parts.has(part))continue
      parts.add(part)
      const render=part.render
      part.render=function(...args){
        const previous=current
        current=part
        try{return render.apply(this,args)}finally{current=previous}
      }
    }
  }
  const owners=[],byMesh=new Map(),packets=stats.packets
  function classify(label){
    if(label!=='CONTACT_GROUND'&&label!=='TILED')return -1
    const mesh=current.getMesh(),contact=label==='CONTACT_GROUND'
    if(byMesh.has(mesh))return byMesh.get(mesh)
    const defines=engine._currentEffect?.defines??current.effect?.defines??''
    test(defines.includes('#define '+label),'Incorrect program classification '+label)
    const p=inspect(mesh,contact)
    test(p.id===packets.length,'Unexpected cover cache hit')
    const variant=['ALPINE_TILE','DUNE_TILE','WARM_TILE','NO_DESERT_TILE'].find(s=>defines.includes('#define '+s))??'general'
    const range=packetRange(mesh,eye,contact,defines)
    const band=range.nearest>421?'far':range.farthest<319?'near':range.nearest==null?'unknown':'crossing'
    Object.assign(p,range,{variant,band,charted:defines.includes('#define CHARTED'),shore:defines.includes('#define SHORE'),calls:0})
    packets.push(p)
    byMesh.set(mesh,p.id)
    return p.id
  }
  for(const name of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){
    const send=gl[name]
    gl[name]=function(...args){
      if(!active)return send.apply(this,args)
      const k=index++,s=signature[k],{program,depth,write,enabled}=state()
      test(current&&s&&s[0]===name&&program?.id===s[1]&&depth===s[2]&&enabled===s[3]&&
        write===s[4]&&lumen.wide===s[5]&&s.length===6+args.length&&args.every((v,i)=>s[i+6]===v),'Changed stream at '+k)
      if(scan){
        const id=classify(program.label)
        if(id>=0){
          test(enabled&&write&&depth===gl.LEQUAL&&lumen.wide,'Unsupported terrain state')
          packets[id].calls++
          swap?.scan(k,packets[id])
        }
        owners.push({part:current,id})
      }
      test(owners[k]?.part===current,'Changed part at '+k)
      if(!select(owners[k].id))return
      kept++
      if(arm>=0)return swap.draw(k,arm,send,args)
      return send.apply(this,args)
    }
  }
  const raw=new Uint8Array(4*w*h),depth=new Uint32Array(original[4].buffer),trialDepth=new Uint32Array(next[4].buffer)
  const endpoint=new Float32Array(4)
  function replay(predicate,kind){
    clear(true)
    healthy()
    select=predicate
    index=kept=0
    active=true
    const start=performance.now()
    try{draw()}finally{active=false}
    const sent=performance.now()
    gl.readPixels(0,0,1,1,gl.RGBA,gl.FLOAT,endpoint)
    const elapsed=performance.now()-start
    test(index===signature.length,'Lost replay draws')
    stats.passes++
    if(kind==='control'||kind==='trial'){
      read(next)
      const delta=compareSurfaces(original,next)
      if(kind==='trial')return {elapsed,submit:sent-start,calls:kept,delta}
      test(!delta.some(Boolean),'Primed stock did not reproduce: '+delta.join(','))
    }else{
      if(kind==='mask'){
        gl.readBuffer(all[3])
        gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,raw)
        gl.readBuffer(all[0])
      }
      pack(next[4])
      healthy()
      for(let i=0;i<depth.length;i++)test(depth[i]===trialDepth[i],'Final depth changed on replay')
    }
    return {elapsed,submit:sent-start,calls:kept}
  }
  const full=()=>true
  scan=true
  replay(full,'control')
  scan=false
  test(packets.length&&packets.some(p=>!p.contact),'Missing tile packets')
  const matches=new Uint8Array(w*h)
  const mask=decodeMix(w*h,packets.length,(key,bit)=>{
    const criterion=key==='other'?id=>id<0:key==='terrain'?id=>id>=0:id=>id>=0&&!!(id&bit)===(key==='one')
    const {calls}=replay(criterion,'mask')
    const pass=new Uint8Array(w*h)
    let hits=0
    for(let i=0,j=3;i<pass.length;i++,j+=4){
      if(!raw[j])continue
      pass[i]=1
      hits++
      if(key==='terrain'){
        test(raw[j]===1||raw[j]===5,'Unexpected ground material')
        matches[i]=Number(raw[j]===original[3][j])
      }
    }
    stats.rows.push({key,bit,calls,hits})
    return pass
  })
  for(let i=0;i<mask.length;i++)if(mask[i]>0&&!matches[i])mask[i]=-1
  const z=new Float32Array(depth.buffer)
  Object.assign(stats,mixCoverage(mask,z,packets,w,h,lens,clip))
  if(contactQuads)for(const [mesh,id] of byMesh){
    const p=packets[id],grid=mesh.metadata?.contactRows
    if(p.contact&&p.ordinary&&p.winners&&p.farthest<1490&&grid?.east.length===257&&grid?.south.length===257)
      p.helpers=contactQuads(mask,id+1,z,w,h,lens,clip,camera.getWorldMatrix().m,
        mesh.getWorldMatrix().m,grid.east,grid.south)
  }
  replay(full,'control')
  function compare(log,position){
    swap.begin(log)
    log.winners=log.packets.reduce((n,i)=>n+packets[i].winners,0)
    test(log.winners&&log.calls,'No visible packets for shader trial')
    log.exact=true
    log.savings=[]
    const census=log.mode.endsWith('census')
    const rounds=census?1:iterations
    for(let i=0;i<=rounds;i++){
      const samples=[]
      log.samples.push(samples)
      const reverse=(i+position)%2===0
      for(const variant of i===0?[0,1]:reverse?[1,0,0,1]:[0,1,1,0]){
        arm=variant
        const s=replay(full,'trial')
        s.arm=variant?'trial':'clone'
        samples.push(s)
        test(s.delta[4]===0&&s.calls===signature.length,'Changed depth or draw count')
        if(!variant)test(!s.delta.some(Boolean),'Unmatched stock shader clone '+s.delta)
        else{
          if(s.delta.some(Boolean))log.exact=false
          if(log.mode==='no-hash')test(s.delta.slice(0,4).some(Boolean),'Zeroed terrain hash did not change the image')
          if(log.mode==='no-material'){
            for(let j=0;j<mask.length;j++){
              if(mask[j]>0&&log.packets.includes(mask[j]-1))
                test(next[3][j*4+3]===255,'Material bypass not reached')
            }
          }
          if(census){
            const counts=Object.fromEntries(log.flags.map(name=>[name,0]))
            test(!s.delta.slice(0,3).some(Boolean),'Census changed shading '+s.delta)
            let seen=0
            for(let j=0;j<mask.length;j++){
              if(mask[j]<=0||!log.packets.includes(mask[j]-1))continue
              const k=j*4,buf=next[3]
              test(buf[k+3]&128,'Missing diagnostic witness')
              seen++
              for(let b=0;b<log.flags.length;b++)if(buf[k+(b>>3)]&(1<<(b&7)))counts[log.flags[b]]++
            }
            test(seen===log.winners&&(!log.counts||JSON.stringify(counts)===JSON.stringify(log.counts)),
              'Changed diagnostic coverage')
            log.counts=counts
          }
        }
      }
      if(i&&!census){
        const [a,b,c,d]=samples
        log.savings.push((reverse?-1:1)*(a.elapsed+d.elapsed-b.elapsed-c.elapsed)/2)
      }
    }
    if(log.strict&&!log.exact){
      const first=log.samples.flat().find(s=>s.delta.some(Boolean))
      throw Error('Shader byte mismatch: '+first.delta.join(','))
    }
  }
  if(swap)for(const [i,log] of swap.trials.entries()){
    try{compare(log,i)}
    catch(error){log.error=String(error.stack||error).slice(0,1200)}
    finally{arm=-1;swap.end()}
    // Never carry a changed depth, program or GL error into another trial.
    // A broken candidate is reportable. A broken control stops the batch.
    healthy()
    replay(full,'control')
    log.restored=true
  }
  for(const key of omit){
    const yes=p=>key==='terrain'||key==='contact'&&p.contact||key==='tiles'&&!p.contact||
      key===p.variant||!p.contact&&key===p.band||key==='mild'&&p.absent.includes('frost')||
      key==='dry'&&p.absent.includes('ponds')
    const ids=new Set(packets.filter(yes).map(p=>p.id))
    const wins=packets.reduce((n,p)=>n+(ids.has(p.id)?p.winners:0),0)
    if(!wins){stats.ablations.push({key,wins});continue}
    const keep=id=>!ids.has(id),samples=[],savings=[]
    replay(keep,'timing')
    for(let i=0;i<iterations;i++){
      const pair=[full,keep,keep,full].map(f=>replay(f,f===full?'control':'timing'))
      const [a,b,c,d]=pair
      test(a.calls===d.calls&&b.calls===c.calls&&b.calls<a.calls,'No isolated omitted family')
      samples.push(pair)
      savings.push((a.elapsed+d.elapsed-b.elapsed-c.elapsed)/2)
    }
    stats.ablations.push({key,wins,samples,savings})
  }
}
