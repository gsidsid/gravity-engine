// Hosted only. Cast rays through the actual skin, checking the stop and
// turn optics from behind, along the fillet, and from both flanks. Measure
// induction depth at every blade and verify the bonnet centreline normals.
import assert from 'node:assert/strict'
import {Works,library} from '../terrace/load.mjs'
const {fleet}=await library('../urban/fleet.ts')
const {cross,dot,sub}=await library('../vessel/geometry.ts')
const {coupeLamps}=await library('mobility/workshop/coupePlan.ts')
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
    check(seams.size===[9,18,25][mode]&&head===2*seams.size,theme,mode,'insufficient centreline',
      head,seams.size,[...seams.keys()])
    check(Math.max(...bias)<[.002,.00049,.00015][mode],theme,mode,'chord residual',Math.max(...bias))
    check(minAxis>[.986,.996,.998][mode],theme,mode,'reversed lens',minAxis)
    console.log({theme,mode,rays:lamp.length,maxSagitta:f(Math.max(...bias)),minAxis:f(minAxis),
      bonnet:seams.size,vanes:pitch,minimumDepth:mode?f(Math.min(...root)):null})
  }
}
console.log('finishlineFit flags',misses.length,misses.slice(0,9))
assert.equal(misses.length,0)
