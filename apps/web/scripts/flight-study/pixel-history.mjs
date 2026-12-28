// Offline falsification test. This function is also serialized into the capture
// page. No rendering, history filtering, colour search or nearest-good tap.
// Inputs use hidden-page.mjs layout and bottom-left origin. current.toOld maps
// current WORLD to old CLIP including site motion and the OLD projection jitter.
export function compareHistory(current,old){
  const finite=(v,n)=>v?.length===n&&Array.from(v).every(Number.isFinite)
  const close=(a,b)=>Math.abs(a-b)<=2e-5*Math.max(1,Math.abs(b))
  const check=(ok,what)=>{if(!ok)throw Error('Invalid history '+what)}
  check(new Uint8Array(Uint32Array.of(1).buffer)[0]===1,'depth byte order')
  function inspect({w,h,original,eye,sight:v,projection:p,near,far,logDepth,logarithmicDepth}){
    const size=w*h
    check(Number.isSafeInteger(w)&&w>0&&Number.isSafeInteger(h)&&h>0,'dimensions')
    check(original?.length===5&&original.every((a,i)=>a?.length===4*size&&
      (i===0?a instanceof Float32Array:a instanceof Uint8Array)),'attachments')
    check(finite(eye,3)&&finite(v,16)&&finite(p,16),'camera')
    check(!logDepth&&!logarithmicDepth&&Number.isFinite(near)&&near>0&&Number.isFinite(far)&&far>near&&
      p[0]>0&&p[5]>0&&[1,2,3,4,6,7,12,13,15].every(i=>p[i]===0)&&p[11]===-1&&
      close(p[10],-(far+near)/(far-near))&&close(p[14],-2*near*far/(far-near)),'perspective depth')
    // light/glsl.ts viewRay uses an orthonormal camera and standard RH depth.
    check(!v[3]&&!v[7]&&!v[11]&&v[15]===1,'view')
    for(let i=0;i<3;i++)for(let j=0;j<=i;j++)
      check(close(v[i]*v[j]+v[4+i]*v[4+j]+v[8+i]*v[8+j],i===j?1:0),'view rotation')
    const [drawn,normal,base,meta,packed]=original
    const depth=new Float32Array(packed.buffer,packed.byteOffset,size)
    const bits=new Uint32Array(drawn.buffer,drawn.byteOffset,4*size)
    for(let i=0;i<size;i++){
      if(!(depth[i]>=0&&depth[i]<=1))throw Error('Invalid history depth')
      for(let c=i*4;c<i*4+4;c++)if(!Number.isFinite(drawn[c]))throw Error('Invalid history emission')
    }
    return {drawn,normal,base,meta,depth,bits}
  }
  const a=inspect(current),b=inspect(old)
  const {w,h,sight:v,eye,projection:p,toOld:m}=current
  check(finite(m,16)&&Math.hypot(m[3],m[7],m[11])>0,'old clip transform')
  const counters=()=>({
    pixels:0,excluded:0,far:0,outside:0,oldSky:0,occluded:0,behind:0,otherClass:0,overlap:0,
    depthExact:0,depthTight:0,normal:0,rgb:0,rough:0,base:0,metal:0,sun:0,ao:0,meta:0,
    emission:0,material:0,all:0,loose1:0,loose4:0,
  })
  const total=counters()
  const kinds=['legacy','opaque','glazing','foliage','snow','liquid','froth','heated']
  const classes=Object.fromEntries([...kinds,'sky','ship','moving','restless'].map(k=>[k,counters()]))
  // As in passes.ts, a prelit overlay can have stale material bits UNDER it.
  // Site frame 0 alone is not object identity. It can also contain untracked
  // moving meshes. Visibility and byte matches are opportunities, never proof.
  function classify(code,z,alpha){
    if(!(code&7)&&z>=.999999)return classes.sky
    if(!(code&7)||alpha>.5)return classes.legacy
    const frame=code>>3
    if(frame===1)return classes.ship
    if(frame===31)return classes.restless
    return frame?classes.moving:classes[kinds[code]]
  }
  const metres=(z,f)=>f.near/(1-z+z*(f.near/f.far))
  const flags=new Uint8Array(w*h)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=y*w+x,k=i*4,z=a.depth[i],code=a.meta[k+3]
    const c=classify(code,z,a.drawn[k+3])
    c.pixels++
    if(c!==classes.opaque&&c!==classes.snow&&c!==classes.heated){c.excluded++;continue}
    if(z>=.9999995){c.far++;continue}
    flags[i]=1
    const d=metres(z,current)
    const vx=((2*x+1)/w-1+p[8])*d/p[0],vy=((2*y+1)/h-1+p[9])*d/p[5]
    // Inverse view rotation is its transpose. Babylon matrices multiply
    // column vectors here. The positive projected w is old axial depth.
    const X=eye[0]+v[0]*vx+v[1]*vy-v[2]*d
    const Y=eye[1]+v[4]*vx+v[5]*vy-v[6]*d
    const Z=eye[2]+v[8]*vx+v[9]*vy-v[10]*d
    const prior=m[3]*X+m[7]*Y+m[11]*Z+m[15]
    if(!(prior>=old.near&&prior<=old.far)){c.outside++;continue}
    const u=Math.floor(((m[0]*X+m[4]*Y+m[8]*Z+m[12])/prior+1)*old.w*.5)
    const t=Math.floor(((m[1]*X+m[5]*Y+m[9]*Z+m[13])/prior+1)*old.h*.5)
    if(!(u>=0&&u<old.w&&t>=0&&t<old.h)){c.outside++;continue}
    const j=t*old.w+u,l=4*j,raw=b.depth[j]
    if(raw>=.9999995||(!(b.meta[l+3]&7)&&raw>=.999999)){c.oldSky++;continue}
    // One temporal error unit from passes.ts. Distinguish a nearer blocker
    // in the old image from a background sample or newly arrived geometry.
    const gap=metres(raw,old)-prior,unit=.025+.018*prior
    if(gap<=-unit){c.occluded++;continue}
    if(gap>=unit){c.behind++;continue}
    if(code!==b.meta[l+3]||b.drawn[l+3]>.5){c.otherClass++;continue}
    c.overlap++
    flags[i]|=2
    if(Math.abs(gap)<.1*unit)c.depthTight++
    if(Math.fround((1-old.near/prior)/(1-old.near/old.far))===raw)c.depthExact++
    let n=0,r=0
    for(let q=0;q<4;q++){
      n=Math.max(n,Math.abs(a.normal[k+q]-b.normal[l+q]))
      if(q<3)r=Math.max(r,Math.abs(a.base[k+q]-b.base[l+q]))
    }
    const rough=Math.abs(a.base[k+3]-b.base[l+3])
    const metal=a.meta[k]===b.meta[l],sun=a.meta[k+1]===b.meta[l+1],ao=a.meta[k+2]===b.meta[l+2]
    const emission=a.bits[k]===b.bits[l]&&a.bits[k+1]===b.bits[l+1]&&
      a.bits[k+2]===b.bits[l+2]&&a.bits[k+3]===b.bits[l+3]
    if(!n)c.normal++
    if(!r)c.rgb++
    if(!rough)c.rough++
    if(!r&&!rough){c.base++;flags[i]|=4}
    if(metal)c.metal++
    if(sun)c.sun++
    if(ao)c.ao++
    if(emission)c.emission++
    if(!metal||!sun||!ao)continue
    c.meta++
    const worst=Math.max(n,r,rough)
    if(!worst){c.material++;flags[i]|=8}
    if(!emission)continue
    if(!worst){c.all++;flags[i]|=16}
    // Sensitivity only. RGBA8 normals encode two octahedral coordinates
    // split into high and low bytes. Raw byte tolerances are not angles.
    if(worst<=1){c.loose1++;flags[i]|=32}
    if(worst<=4){c.loose4++;flags[i]|=64}
  }
  for(const c of Object.values(classes))for(const name of Object.keys(total))total[name]+=c[name]
  const quads={groups:0,eligible:0,overlap:0,base:0,material:0,all:0,loose1:0,loose4:0}
  for(let y=0;y+1<h;y+=2)for(let x=0;x+1<w;x+=2){
    const i=w*y+x,bits=flags[i]&flags[i+1]&flags[i+w]&flags[i+w+1]
    quads.groups++
    if(bits&1)quads.eligible++
    if(bits&2)quads.overlap++
    if(bits&4)quads.base++
    if(bits&8)quads.material++
    if(bits&16)quads.all++
    if(bits&32)quads.loose1++
    if(bits&64)quads.loose4++
  }
  return {total,classes,quads}
}
