// Include wheelhouse and the real gauge, which are absent from the
// independent coachPanels fixture in namiGauge. Same whole-triangle
// sweep as wheelsetBench. No rendering dependencies.
import assert from 'node:assert/strict'
import {Works,library} from '../terrace/load.mjs'
const {fleet}=await library('../urban/fleet.ts')
const {nami}=await library('mobility/workshop/marqueNami.ts')
const {monocoque}=await library('mobility/motor/monocoque.ts')
const {coachPanels}=await library('mobility/workshop/marqueModels.ts')
const {vehicle,sides}=await library('../urban/fleet/schedule.ts')
const {steerLock}=await library('../motorpool/chassis.ts')
const check=(v,...message)=>assert(v,message.join(' '))
function clearance(car,theme,d,name){
  const mm = x => +(1000*x).toFixed(2)
  const plus = (a,b,t=1)=>[a[0]+t*b[0],a[1]+t*b[1],a[2]+t*b[2]]
  const diff = (a,b)=>plus(a,b,-1)
  const dot = (a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
  const vec = (g,i)=>g.pos.slice(3*i,3*i+3)
  const cos=Math.cos(steerLock),sin=Math.sin(steerLock)

  // Squared distance from the wheel pivot to a clipped convex polygon.
  // Test the interior as well as every edge to catch large floor sheets.
  function nearest(poly){
    const a=poly[0]
    let min=Infinity
    for(let i=0;i<poly.length;i++){
      const b=poly[i],c=poly[(i+1)%poly.length]
      const v=diff(c,b),t=Math.max(0,Math.min(1,-dot(v,b)/Math.max(1e-14,dot(v,v))))
      const p=plus(b,v,t)
      min=Math.min(min,dot(p,p))
      if(i<1||i+1===poly.length)continue
      const u=diff(b,a),w=diff(c,a)
      const aa=dot(u,u),ab=dot(u,w),bb=dot(w,w),d=aa*bb-ab*ab
      if(d<1e-16)continue
      const x=(-dot(a,u)*bb+dot(a,w)*ab)/d,y=(-dot(a,w)*aa+dot(a,u)*ab)/d
      if(x>=0&&y>=0&&x+y<=1){
        const hit=plus(plus(a,u,x),w,y)
        min=Math.min(min,dot(hit,hit))
      }
    }
    return Math.sqrt(min)
  }
  function clip(poly,n,h){
    const out=[]
    for(let i=0;i<poly.length;i++){
      const a=poly[i],b=poly[(i+1)%poly.length]
      const u=dot(a,n)-h,v=dot(b,n)-h
      if(u<=0)out.push(a)
      if((u<=0)!==(v<=0))out.push(plus(a,diff(b,a),u/(u-v)))
    }
    return out
  }

  // A point inside the rotating rigid tyre obeys BOTH the swept sphere
  // bound and |x| cos(lock) - |z| sin(lock) <= max axial displacement.
  // Split the two half-spaces at z=0 and clip each *whole* triangle.
  // Expand by 7 mm to cover all steering directions, not sampled poses.
  function steer(car,g,b,name){
    let gap=Infinity,examined=0; const sweeps=[]
    const margin=.007
    for(const z of b.axles)for(const s of sides){
      const p=[s*b.track,b.r,z]
      const [[from,end]]=car.uniforms.filter(([i,,v,u])=>s*car.g.pos[3*i]>0&&Math.abs(v+32+z)<1e-6&&Math.abs(u-b.r*.25)<1e-6)
      let half=0,radius=0
      for(let i=from;i<end;i++){
        const v=diff(vec(car.g,i),p)
        half=Math.max(half,Math.abs(v[0]))
        radius=Math.max(radius,Math.hypot(...v))
      }
      let closest=Infinity;const lim=radius+.12
      for(let i=0;i<g.idx.length;i+=3){
        const tri=[0,1,2].map(k=>diff(vec(g,g.idx[i+k]),p))
        if([0,1,2].some(k=>tri.every(v=>v[k]>lim)||tri.every(v=>v[k]<-lim)))continue
        for(const q of sides){
          let poly=clip(tri,[0,0,-q],0)
          for(const j of sides)poly=clip(poly,[j*cos,0,-q*sin],half+margin)
          if(!poly.length)continue
          const d=nearest(poly)-radius
          examined++
          if(d<margin&&d<gap)console.log(name,'tire clearance',s,z,i/3,mm(d),tri.map(v=>v.map(mm)))
          gap=Math.min(gap,d);closest=Math.min(closest,d)
        }
      }
      sweeps.push({side:s,z,ballMM:mm(radius),gap:mm(closest)})
    }
    check(gap>=margin,name,'entered wheel sweep',mm(gap))
    return {sweeps,examined}
  }

  const skin=new Works()
  const b=vehicle(skin,theme,4,d)
  monocoque({...b,ink:nami.ink,accent:nami.accent},nami.frame)
  coachPanels(b,11)
  return steer(car,skin.g,b,name)
}



for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')) for(const d of [0,1,2]){
 const car=new Works()
 fleet(car,theme,11,d)
 console.log(theme,d,JSON.stringify(clearance(car,theme,d,theme+'/'+d)))
}
