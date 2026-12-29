// Hosted only. Cast rays through the actual skin, checking the stop and
// turn optics from behind, along the fillet, and from both flanks. Measure
// induction depth at every blade and verify the bonnet centreline normals.
import assert from 'node:assert/strict'
import {Works,library} from '../terrace/load.mjs'
const {fleet}=await library('../urban/fleet.ts')
const {cross,dot,sub}=await library('../vessel/geometry.ts')
const {coupeLamps,coupeRails}=await library('mobility/workshop/coupePlan.ts')
const {coachPanels}=await library('mobility/workshop/marqueModels.ts')
const {vehicle}=await library('../urban/fleet/schedule.ts')
const at=(a,i)=>a.slice(i*3,i*3+3)
const f=a=>+a.toFixed(6)
const misses=[]
const check=(ok,...why)=>{if(!ok)misses.push(why)}
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  for(const mode of [0,1,2]){
    const w=new Works()
    fleet(w,theme,17,mode)
    const {norm,idx,pos,uv,finish}=w.g
    const near=[]
    for(let i=0;i<idx.length;i+=3){
      const [k,l,m]=idx.slice(i,i+3)
      const a=at(pos,k),b=at(pos,l),c=at(pos,m)
      if(Math.max(Math.abs(a[2]),Math.abs(b[2]),Math.abs(c[2]))<1.928)continue
      near.push({a,u:sub(b,a),v:sub(c,a),band:Math.floor((-4-uv[2*k+1])*.5+.001),
        n:at(norm,k),nr:at(norm,l),nc:at(norm,m),lo:Math.min(a[1],b[1],c[1]),hi:Math.max(a[1],b[1],c[1])})
    }
    const read=(base,out)=>{
      let result={at:-Infinity}
      for(const {a,u,v,n,nr,nc,band,lo,hi} of near){
        if(lo>base[1]+1e-7||hi<base[1]-1e-7)continue
        const p=cross(out,v),det=dot(p,u)
        if(Math.abs(det)<1e-10)continue
        const d=sub(base,a),x=dot(p,d)/det
        if(x< -1e-6||x>1.000001)continue
        const q=cross(d,u),y=dot(q,out)/det
        if(y< -1e-6||x+y>1.000001)continue
        const t=dot(q,v)/det
        if(t>result.at){
          // Match the material normal at the actual point on the lens.
          const N=n.map((v,j)=>(1-x-y)*v+x*nr[j]+y*nc[j])
          const len=Math.hypot(...N)
          result={at:t,band,n:N.map(v=>v/len)}
        }
      }
      return result
    }
    const lamp=[],bias=[],root=[],pitch=[],seams=new Map()
    let minAxis=1,head=0
    for(const side of [-1,1]){
      const r=.146,z=coupeLamps[3]+r
      for(const band of [6,9]){
        const hit=(origin,out)=>{
          const v=read(origin,out)
          lamp.push(v)
          check(v.band===band,theme,mode,'optical channel',origin,out,band,v)
          if(v.n)minAxis=Math.min(minAxis,dot(v.n,out))
          bias.push(Math.abs(v.at-r))
        }
        for(let j=0;j<=64;j++){
          const u=(j+.25)/65,a=u*Math.PI*.5
          hit([side*.764,band===6?.615+.028*u*u:.675+.015*u*u,z],
            [side*Math.sin(a),0,-Math.cos(a)])
        }
        for(const f of [.075,.24,.62,.85]){
          const y=band===6?.657+.016*f:.693+.002*f
          hit([side*.764,y,z+.041+.06*f],[side,0,0])
        }
        const v=read([side*(band===6?.53:.731),band===6?.622:.675,0],[0,0,-1])
        check(v.band===band&&Math.abs(v.at+coupeLamps[3])<.00001,theme,mode,'registration',v)
      }
      if(!mode)continue
      for(const x of [.195,.276,.367]){
        const heights=[]
        for(let j=0;j<175;j++){
          const y=.25+j*.001
          heights.push(read([side*x,y,0],[0,0,1]).at)
        }
        const lo=Math.min(...heights),hi=Math.max(...heights)
        const blades=heights.filter((z,j)=>z>2.169&&!(heights[j-1]>2.169)).length
        check(hi-lo>.019&&lo>2.14&&hi<2.18,theme,mode,'radiator core coverage',side,x,lo,hi)
        check(blades===(mode===2?6:4),theme,mode,'blade depth',side,x,blades)
        root.push(hi-lo)
        pitch.push(blades)
      }
    }
    // The centreline is an actual edge of each rolled half: X=0 to
    // its first transverse neighbour on the same Z and crown height.
    // A simple X=0 query also collects the trim above the emblem.
    const endpoints=new Set()
    for(let i=0;i<idx.length;i+=3){
      const corners=idx.slice(i,i+3)
      for(const j of corners){
        const [x,y,z]=at(pos,j)
        if(Math.abs(x)>.000001||z<1.2369||z>2.1571||y<.63||
          norm[3*j+1]<.32||finish[2*j+1]!==69)continue
        if(corners.some(k=>Math.abs(pos[3*k+2]-z)<1e-6&&Math.abs(pos[3*k+1]-y)<1e-6&&
          Math.abs(pos[3*k])>.095&&Math.abs(pos[3*k])<.165))endpoints.add(j)
      }
    }
    for(const i of endpoints){
      const z=pos[3*i+2],n=at(norm,i)
      head++
      const old=seams.get(z)
      if(old)check(dot(old,n)>.9999,theme,mode,'bonnet highlight break',z,old,n)
      else seams.set(z,n)
    }
    check(seams.size>=[9,18,25][mode]&&head===2*seams.size,theme,mode,'insufficient centreline',
      head,seams.size,[...seams.keys()])
    check(Math.max(...bias)<[.002,.00049,.00015][mode],theme,mode,'chord residual',Math.max(...bias))
    check(minAxis>[.986,.996,.998][mode],theme,mode,'reversed lens',minAxis)
    const gt=bodyFit(theme,mode)
    console.log({theme,mode,...gt,rays:lamp.length,maxSagitta:f(Math.max(...bias)),minAxis:f(minAxis),
      bonnet:seams.size,vanes:pitch,minimumDepth:mode?f(Math.min(...root)):null})
  }
}
console.log('coachlinegtProfile flags',misses.length,misses.slice(0,9))
assert.equal(misses.length,0)

// Shoot from the loaded sidewall through the actual pressings. This
// checks the whole liner arch, not only the chosen Y at the centre of
// the tyre. Station counts are independent of the arc tessellation.
function bodyFit(theme,mode){
  const w=new Works()
  const b=vehicle(w,theme,0,mode)
  coachPanels(b,17)
  const {idx,pos,finish,norm}=w.g
  const skin=[],byWheel=[]
  for(let i=0;i<idx.length;i+=3){
    const [a,b,c]=idx.slice(i,i+3)
    const p=at(pos,a),q=at(pos,b),r=at(pos,c)
    const band=finish[2*a+1]
    const lo=p.map((v,k)=>Math.min(v,q[k],r[k]))
    const hi=p.map((v,k)=>Math.max(v,q[k],r[k]))
    const tri={p,v:sub(q,p),w:sub(r,p),n:at(norm,a),m:at(norm,b),k:at(norm,c),band,lo,hi}
    // The two physical jambs replace the old continuous steel. Only
    // accept the verified rubber stock on those two narrow strips; a
    // missing triangle, a gap or a different coating still fails.
    const rubber=band===67&&Math.abs(255*w.g.tint[4*a]-17)<.01&&Math.abs(255*w.g.tint[4*a+1]-24)<.01
    const jamb=rubber&&(lo[2]>-.738&&hi[2]<-.589||lo[2]>.84&&hi[2]<1.049)
    if((band===69||jamb)&&hi[1]>.287&&lo[1]<.682&&lo[2]<1.1&&hi[2]>-1.1)skin.push(tri)
    if(hi[1]>.342&&lo[1]<.768&&Math.max(-lo[2],hi[2])>1.079&&Math.max(-lo[0],hi[0])>.783)byWheel.push(tri)
  }
  const contact=(a,u,faces,axis,last=true)=>{
    let d=last?-Infinity:Infinity,normal
    for(const tri of faces){
      const {lo,hi,p,v,w,n,m,k}=tri
      if(axis.some(x=>a[x]<lo[x]-1e-7||a[x]>hi[x]+1e-7))continue
      const g=cross(u,w),det=dot(g,v)
      if(Math.abs(det)<1e-11)continue
      const r=sub(a,p),j=cross(r,v)
      const x=dot(r,g)/det,y=dot(u,j)/det,t=dot(w,j)/det
      if(x< -1e-6||y< -1e-6||x+y>1.000001||t<.312||(last?t<=d:t>=d))continue
      d=t
      const raw=n.map((z,i)=>z+(m[i]-z)*x+(k[i]-z)*y)
      normal=raw.map(v=>v/Math.hypot(...raw))
    }
    return {d,normal}
  }
  const lips=[],walls=[]
  let minimum=1
  for(const q of [-1,1]){
    for(const hub of b.axles){
      for(let j=0;j<47;j++){
        const t=Math.PI*(j+.237)/47
        const a=[q*.799,b.r,hub],u=[0,Math.sin(t),Math.cos(t)]
        const {d}=contact(a,u,byWheel,[0],false)
        check(d>.374&&d<=.3811,theme,mode,'arch',q,hub,f(t),f(d))
        lips.push(d)
      }
    }
    for(const h of [.364,.512,.615]){
      let prev
      const span=[]
      for(let i=0;i<=87;i++){
        const z=-1.071+i*.022
        const {d,normal}=contact([0,h,z],[q,0,0],skin,[1,2])
        check(d>.723&&d<.962&&normal&&normal[0]*q>.53,theme,mode,'sidewall',q,h,f(z),d,normal)
        if(normal&&prev)minimum=Math.min(minimum,dot(normal,prev))
        prev=normal
        span.push(d)
      }
      walls.push(Math.max(...span)-Math.min(...span))
    }
  }
  const sagitta=.381-Math.min(...lips)
  check(sagitta<[.0036,.0011,.00047][mode],theme,mode,'hem deviation',sagitta)
  check(Math.min(...walls)>.034,theme,mode,'flat door draw',walls)
  check(minimum>[.73,.849,.919][mode],theme,mode,'highlight discontinuity',minimum)
  // Check the new structure has not left the old opaque back cards
  // under the glass. Shoot both ways inside-out at multiple depths.
  const panes=[]
  for(const j of [2,3])for(const q of [-1,1]){
    const a=coupeRails[j-1],c=coupeRails[j]
    for(const u of [.30,.54,.69]){
      const h=(a,c)=>a+(c-a)*u
      const y=.5*(h(a[1],c[1])+h(a[4],c[4]))
      const z=.5*(h(a[0],c[0])+h(a[3],c[3]))
      const x=.5*(h(a[2],c[2])+h(a[5],c[5]))
      panes.push([q,y,z,x])
    }
  }
  const audit=[]
  for(let i=0;i<idx.length;i+=3){
    const [a,b,c]=idx.slice(i,i+3)
    const p=at(pos,a),q=at(pos,b),r=at(pos,c)
    const lo=p.map((v,k)=>Math.min(v,q[k],r[k]))
    const hi=p.map((v,k)=>Math.max(v,q[k],r[k]))
    const uv=w.g.uv
    const panel=Math.floor((-4-uv[2*a+1])*.5)
    if(hi[1]<.912||panel===3)continue
    audit.push({p,v:sub(q,p),w:sub(r,p),n:at(norm,a),m:at(norm,b),k:at(norm,c),lo,hi})
  }
  for(const [q,y,z,x] of panes){
    const {d}=contact([0,y,z],[q,0,0],audit,[1,2])
    check(d<x-.077,theme,mode,'glazing backed',q,y,z,d,x)
  }
  return {...terminal(w.g,theme,mode),bare:idx.length/3,archRays:lips.length,worstHem:f(sagitta),minDoorDraw:f(Math.min(...walls)),
    minCos:f(minimum),clearPanes:panes.length}
}
// Project a broadside ray through each bumper cross-section. Disjoint
// silhouettes below the headlight indicate floating trim or a misplaced
// curtain. Sample both directions as well as the service fascia.
function terminal(g,theme,mode){
  const {idx,pos}=g,scans=[]
  for(const z of [-1,1])for(const h of [.229,.248,.271,.308,.364,.423,.459,.483,.558,.622,.659]){
    const slices=[]
    for(let i=0;i<idx.length;i+=3){
      const p=at(pos,idx[i]),q=at(pos,idx[i+1]),r=at(pos,idx[i+2])
      if(Math.max(p[2]*z,q[2]*z,r[2]*z)<1.96)continue
      if(h>Math.max(p[1],q[1],r[1])||h<=Math.min(p[1],q[1],r[1]))continue
      const seams=[]
      for(const [a,b] of [[p,q],[q,r],[r,p]]){
        if((a[1]>=h)===(b[1]>=h))continue
        const u=(h-a[1])/(b[1]-a[1])
        seams.push(z*(a[2]+(b[2]-a[2])*u))
      }
      if(seams.length===2)slices.push([Math.min(...seams),Math.max(...seams)])
    }
    let end=1.96,worst=0
    for(const [lo,hi] of slices.sort((a,b)=>a[0]-b[0])){
      if(lo>end&&hi>1.963)worst=Math.max(worst,lo-end)
      end=Math.max(end,hi)
    }
    scans.push(worst)
    check(worst<.001&&end>2.044,theme,mode,'bumper gap',z,h,worst,end)
  }
  return {slices:scans.length,airGap:f(Math.max(...scans))}
}
