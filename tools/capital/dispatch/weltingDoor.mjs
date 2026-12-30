// Hosted. Sweep a submillimetre strip of the actual shell at window,
// door, vent and charge-cover heights; recheck each result from the two
// #222 cameras. Shared edges prove the seal is a cut, not a dark strip
// over the same steel. Test paint derivatives outside the physical lip.
import {Works,library} from '../terrace/load.mjs'
import assert from 'node:assert/strict'
const {fleet}=await library('../urban/fleet.ts')
const {sub,dot,cross,unit}=await library('../vessel/geometry.ts')
const fmt=x=>+x.toFixed(5)
const failures=[]
const check=(v,...why)=>{if(!v)failures.push(why)}
const key=p=>p.map(x=>Math.round(x*1e6)).join('/')
const pair=(a,b)=>[key(a),key(b)].sort().join(' ')
const position=(p,i)=>p.slice(i*3,i*3+3)
const cameras=[[[2.346,1.277,4.049],[0,.613,.163],.831],
  [[-2.792,1.834,-4.26],[0,.738,-.152],.792]]
function lens(q){
  const [eye,at,fov]=cameras[q>0?0:1]
  const f=unit(sub(at,eye)),r=unit(cross(f,[0,1,0])),u=unit(cross(r,f))
  const screen=p=>{
    const v=sub(p,eye),scale=382.5/Math.tan(.5*fov)/dot(v,f)
    return [scale*dot(v,r),scale*dot(v,u)]
  }
  return {eye,screen}
}
for(const theme of (process.env.THEMES??'alpine').split(','))for(const lod of [1,2]){
  const kit=new Works()
  fleet(kit,theme,17,lod)
  const {idx,pos,finish,tint}=kit.g
  const skin=[],jamb=[],boundaries=new Map()
  for(let i=0;i<idx.length;i+=3){
    const first=idx[i],[a,b,c]=idx.slice(i,i+3).map(j=>position(pos,j))
    const coat=finish[first*2+1]
    const seal=coat===67&&Math.abs(255*tint[first*4]-17)<.01&&Math.abs(255*tint[first*4+1]-24)<.01
    const maxX=Math.max(Math.abs(a[0]),Math.abs(b[0]),Math.abs(c[0]))
    if(maxX<.71)continue
    const lo=a.map((v,j)=>Math.min(v,b[j],c[j])),hi=a.map((v,j)=>Math.max(v,b[j],c[j]))
    const u=sub(b,a),v=sub(c,a),n=cross(u,v),det=n[0]
    const face={a,b,c,u,v,n,lo,hi,coat,seal,det}
    skin.push(face)
    if(lo[1]>.747||hi[1]<.178||hi[2]<-1.112||lo[2]>1.107)continue
    jamb.push(face)
    for(const [a,b] of [[face.a,face.b],[face.b,face.c],[face.c,face.a]]){
      const y=(a[1]+b[1])*.5,z=(a[2]+b[2])*.5
      if(y<.213||y>.682||z<-.734||z>1.003)continue
      const k=pair(a,b)
      if(!boundaries.has(k))boundaries.set(k,[])
      boundaries.get(k).push(seal?1:coat===69?2:0)
    }
  }
  let closed=0,rows=0,worst=1,visible=0,covers=0,vents=0
  const widths=[],screenWidths=[]
  for(const [k,list] of boundaries)if(list.includes(1)){
    check(list.length===2&&list.every(v=>v>0),theme,lod,'unseated edge',k,list)
    if(list.includes(2))closed++
  }
  check(closed>68,theme,lod,'missing cut perimeter',closed)
  for(const q of [-1,1]){
    const {eye,screen}=lens(q)
    const visibleFromEye=p=>{
      const ray=sub(eye,p)
      for(const {a,u,v,lo,hi} of skin){
        if(q>0?hi[0]<p[0]-1e-6:lo[0]>p[0]+1e-6)continue
        if(hi[1]<p[1]-1e-6||q>0&&hi[2]<p[2]-1e-6||q<0&&lo[2]>p[2]+1e-6)continue
        const l=cross(ray,v),d=dot(l,u)
        if(Math.abs(d)<1e-11)continue
        const s=sub(p,a),x=dot(l,s)/d
        if(x< -1e-6||x>1.000001)continue
        const r=cross(s,u),k=dot(ray,r)/d
        if(k< -1e-6||k+x>1.000001)continue
        const t=dot(v,r)/d
        if(t>.000016&&t<.99998)return false
      }
      return true
    }
    for(let j=0;j<32;j++){
      const y=.264+j*.0132
      const cut=jamb.filter(a=>a.a[0]*q>0&&a.lo[1]<=y&&a.hi[1]>=y&&Math.abs(a.det)>1e-11)
      function hit(z){
        let best,dist=0
        for(const f of cut){
          if(z<f.lo[2]-1e-7||z>f.hi[2]+1e-7)continue
          const {a,u,v,det}=f
          const i=((y-a[1])*v[2]-(z-a[2])*v[1])/det,h=(u[1]*(z-a[2])-u[2]*(y-a[1]))/det
          if(i< -1e-7||h< -1e-7||i+h>1.0000001)continue
          const x=q*(a[0]+i*u[0]+h*v[0])
          if(x>dist){best=f;dist=x}
        }
        return {best,p:[q*dist,y,z]}
      }
      function trace(from,to,test){
        const runs=[]
        let strip
        for(let n=0;from+n*.0004<=to;n++){
          const {best,p}=hit(from+n*.0004)
          if(!best||!test(best)){strip=null;continue}
          if(!strip){strip=[];runs.push(strip)}
          strip.push(p)
        }
        return runs
      }
      // The current GT's two hinge stiles stay vertical up to the
      // shoulder. Only the return at the window rail varies with height.
      for(const z of [-.626,.915]){
        const strips=trace(z-.022,z+.022,t=>t.seal)
        check(strips.length===1,theme,lod,'gap count',q,fmt(y),fmt(z),strips.map(x=>x.length))
        if(!strips.length)continue
        const points=strips[0],centre=points[points.length>>1]
        widths.push(.4*points.length)
        const start=screen(points[0]),end=screen(points.at(-1))
        screenWidths.push(Math.hypot(start[0]-end[0],start[1]-end[1]))
        rows++
        if(visibleFromEye(centre))visible++
      }
      if(q<0&&y>=.567&&y<=.639){
        const runs=trace(-1.006,-.786,t=>t.seal)
        check(runs.length===2&&runs.every(r=>r.length>=9),theme,lod,'charge cover',y,runs.map(r=>r.length))
        covers++
      }
      if(y>.397&&y<.536){
        const runs=trace(.927,1.058,t=>t.coat!==69)
        check(runs.some(r=>r.length>=55),theme,lod,'brake outlet',y,runs.map(r=>r.length))
        vents++
      }
      // Surface gradient outside the two 8 mm hems is checked without
      // ever assuming that clearcoat continues underneath a gasket.
      let last
      for(let i=0;i<=87;i++){
        const z=-1.071+i*.022
        const {best}=hit(z)
        check(best,theme,lod,'hole in skin',q,y,z)
        if(!best||best.coat!==69||Math.abs(z+.626)<.054||z>.874||(q<0&&z<-.749&&y>.51)){
          last=null;continue
        }
        const n=unit(best.n)
        if(last)worst=Math.min(worst,dot(last,n))
        last=n
      }
    }
  }
  const low=Math.min(...widths),high=Math.max(...widths)
  check(rows===128&&visible/rows>.86,theme,lod,'camera visibility',visible,rows)
  check(low>5&&high<13,theme,lod,'seal width',low,high)
  console.log({theme,lod,closed,rows,visible,covers,vents,sealMM:[fmt(low),fmt(high)],
    pixelWidth:[fmt(Math.min(...screenWidths)),fmt(Math.max(...screenWidths))],worstFaceCos:fmt(worst)})
}
console.log('flags',failures.length,failures.slice(0,12))
assert.equal(failures.length,0)
