// Hosted only. SEN Sumi has three separate flat light guides on each
// side. Test all their end lands, internal butt joints and the blind
// housing radius, plus the original rear heater test across the fleet.
import {Works,library} from '../terrace/load.mjs'
import assert from 'node:assert/strict'
const {fleet}=await library('../urban/fleet.ts')
const {roadGlass}=await library('mobility/motor/roadGlass.ts')
assert.match(roadGlass,/if\(!flank&&!frontGlass&&compact\)/)
assert.match(roadGlass,/float heat=abs\(fract\(q\.y\*17\.\)/)
const {cross,dot,sub}=await library('../vessel/geometry.ts')
const flags=[]
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  for(const id of [0,4,10,11,12,13,14,17])for(const lod of (id===17?[0,1,2]:[2])){
    const w=new Works(),g=w.g
    const beam=g.beam.bind(g)
    let rods=0
    g.beam=(paint,a,b,x,y,...r)=>{
      if(x===.0031&&y===.0035&&a[2]<0&&b[2]<0)rods++
      return beam(paint,a,b,x,y,...r)
    }
    fleet(w,theme,id,lod)
    const {uv,pos}=g
    let rear=0
    for(let i=0;i<uv.length/2;i++){
      const u=uv[2*i],v=uv[2*i+1]
      if(u>.25&&u<.5&&v<=-10&&v>=-11&&pos[3*i+2]<-.2)rear++
    }
    if(rods||rear<4)flags.push([theme,id,lod,'rear screen',rods,rear])
    if(id!==17)continue
    const light=optics(g,theme,lod)
    console.log(theme,lod,{...light,rear,rods})
  }
}
console.log('sumiRails flags',flags.length,flags.slice(0,12))
assert.equal(flags.length,0)

function optics(g,theme,mode){
    const {uv,pos,norm,idx,finish}=g
    const check=(ok,...issue)=>{if(!ok)flags.push(issue)}
    const at=(a,i)=>a.slice(i*3,i*3+3),{abs,min,max}=Math
    const guide=[
      {band:6,y:.709,h:.019*.748*.82,x:[.173,.257,.359,.654]},
      {band:9,y:.709,h:.019*.37*.82,x:[.681,.789]},
      {band:6,y:.605,h:.019*.518*.82,x:[.359,.654,.681,.789]},
    ]
    const path=new Map(),used=new Set()
    let vertices=0,seams=0
    for(let i=0;i<uv.length/2;i++){
      const [x,y,z]=at(pos,i),band=Math.floor((-4-uv[2*i+1])*.5)
      if(z>-1.95||![6,9].includes(band))continue
      const a=guide.find(v=>v.band===band&&abs(y-v.y)<.016),q=Math.sign(x)
      check(a&&abs(z+2.205)<1e-7,theme,mode,'guide datum',x,y,z,band)
      if(!a)continue
      const t=(abs(x)-a.x[0])/(a.x.at(-1)-a.x[0]),h=Math.sign(y-a.y),ix=a.x.findIndex(p=>abs(p-abs(x))<1e-7)
      check(ix>=0&&abs(abs(y-a.y)-a.h)<1e-7,theme,mode,'guide edge',x,y,z)
      const n=at(norm,i),u=(uv[2*i]-.018)/.192
      check(abs(t-u)<1e-7&&-n[2]>.999999,theme,mode,'chart alignment',x,y,t,u,n)
      const key=[q,a.y,band,ix,h].join('/')
      const old=path.get(key)
      if(old){
        check(dot(n,old.n)>.999999&&abs(u-old.u)<1e-7,theme,mode,'guide seam',key)
        old.count++;seams++
      }else path.set(key,{n,u,count:1})
      used.add(i);vertices++
    }
    // Count covered triangles as well as authored vertices; an unindexed
    // or reversed quad must not fulfil a guide.
    let area=0,tri=0
    for(let i=0;i<idx.length;i+=3){
      if(!used.has(idx[i]))continue
      const ids=idx.slice(i,i+3)
      const [a,b,c]=ids.map(j=>at(pos,j)),n=cross(sub(c,a),sub(b,a))
      check(ids.every(j=>used.has(j))&&n[2]<-1e-7,theme,mode,'guide orientation',a,b,c,n)
      area-=.5*n[2];tri++
    }
    const wanted=guide.reduce((k,a)=>k+4*a.h*(a.x.at(-1)-a.x[0]),0)
    check(tri===28&&vertices===56&&seams===16&&abs(area-wanted)<1e-7,theme,mode,'coverage',vertices,seams,tri,area,wanted)
    for(const q of [-1,1])for(const a of guide)for(const h of [-1,1])for(let j=0;j<a.x.length;j++){
      const key=[q,a.y,a.band,j,h].join('/')
      check(path.get(key)?.count===(j===0||j+1===a.x.length?1:2),theme,mode,'butt joint',key)
    }
    const near=[]
    for(let i=0;i<idx.length;i+=3){
      const [k,l,m]=idx.slice(i,i+3)
      const a=at(pos,k),b=at(pos,l),c=at(pos,m)
      if(Math.max(Math.abs(a[2]),Math.abs(b[2]),Math.abs(c[2]))<1.928)continue
      near.push({a,u:sub(b,a),v:sub(c,a),band:Math.floor((-4-uv[2*k+1])*.5+.001),
        mat:finish[2*k+1],n:at(norm,k),nr:at(norm,l),nc:at(norm,m),lo:Math.min(a[1],b[1],c[1]),hi:Math.max(a[1],b[1],c[1])})
    }
    const read=(base,out)=>{
      let result={at:-Infinity}
      for(const {a,u,v,n,nr,nc,band,mat,lo,hi} of near){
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
          result={at:t,band,mat,n:N.map(v=>v/len)}
        }
      }
      return result
    }

    const lamp=[],bias=[],root=[],pitch=[],bonnet=new Map()
    let minAxis=1,head=0,blind=0,shadow=0
    for(const side of [-1,1]){
      for(const guideLane of guide){
        const {x,y,h,band}=guideLane
        for(let i=0;i<=78;i++)for(const u of [-.88,0,.88]){
          const a=side*(x[0]+(x.at(-1)-x[0])*(i+.25)/79)
          const v=read([a,y+h*u,0],[0,0,-1])
          lamp.push(v)
          check(v.band===band,theme,mode,'hidden optical channel',a,y+h*u,band,v)
          minAxis=min(minAxis,-(v.n?.[2]??1))
          bias.push(abs(v.at-2.205))
        }
        for(const j of [-1,1])for(let i=0;i<23;i++){
          const a=x[0]+(x.at(-1)-x[0])*(i+.354)/23
          const v=read([side*a,y+j*h*1.56,0],[0,0,-1])
          check(![6,9].includes(v.band)&&v.at>2.16&&v.at<2.20499,theme,mode,'guide rebate',side*a,y,j,v)
          shadow++
        }
      }
      // Formerly luminous corner: the new switchback is unlit, held
      // in a bezel with a 74 mm outside radius and recessed dark bed.
      for(let i=0;i<69;i++)for(const y of [.605,.709]){
        const a=(i+.411)/69*Math.PI*.5
        const w=read([side*.789,y,-2.131],[side*Math.sin(a),0,-Math.cos(a)])
        check(![6,9].includes(w.band)&&w.at>.039&&w.at<.077,theme,mode,'receiver corner',y,a,w)
        blind++
      }
      for(const x of [.656,.667,.679]){
        const w=read([side*x,.709,0],[0,0,-1])
        check(![6,9].includes(w.band)&&w.at<2.20499&&w.at>2.167,theme,mode,'cutoff',x,w)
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
      const old=bonnet.get(z)
      if(old)check(dot(old,n)>.9999,theme,mode,'bonnet highlight break',z,old,n)
      else bonnet.set(z,n)
    }
    check(bonnet.size>=[9,18,25][mode]&&head===2*bonnet.size,theme,mode,'insufficient centreline',
      head,bonnet.size,[...bonnet.keys()])

    check(max(...bias)<1e-7&&minAxis>.999999,theme,mode,'departure from planar datum',max(...bias),minAxis)
    return {vertices,seams,area,lamps:lamp.length,maxBias:max(...bias),minAxis,blind,shadow,
      folds:bonnet.size,vanes:pitch,minimumDepth:mode?min(...root):null}
}
