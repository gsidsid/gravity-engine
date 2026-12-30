// Hosted geometry survey. Use the real fleet uploader preparation and
// compare against every opaque triangle ahead of a dipped-beam cell.
import assert from 'node:assert/strict'
import {Works,library} from '../terrace/load.mjs'
const {fleet}=await library('../urban/fleet.ts')
const {registerDye}=await library('mobility/workshop/dyes.ts')
const {cutLights}=await library('mobility/motor/transmission.ts')
const abs=Math.abs, sign=Math.sign, {min,max}=Math
let bodies=0,cells=0,hits=0,rays=0,triangles=0
const flags=[]
const concern=(...details)=>{if(flags.length<40)flags.push(details)}
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  for(const slot of [0,2,4,7,10,11,17])for(const detail of [0,1,2]){
    const w=new Works(),tag=theme+'/'+slot+'/'+detail
    fleet(w,theme,slot,detail)
    registerDye(w,slot)
    cutLights(w,slot,detail)
    const g=w.g,{pos:p,norm,idx}=g,{uv}=g.content()
    const band=i=>Math.floor((-uv[i*2+1]-4)*.5+.025)
    const lamp=i=>band(i)===5&&uv[2*i]<0
    const centres=new Map(),area=new Map()
    const owner=new Map()
    const find=i=>{
      if(!owner.has(i))owner.set(i,i)
      if(owner.get(i)===i)return i
      const a=find(owner.get(i));owner.set(i,a);return a
    }
    let lo=Infinity,signed=0
    for(let j=0;j<idx.length;j+=3){
      const a=idx[j],b=idx[j+1],c=idx[j+2]
      if(!lamp(a)&&!lamp(b)&&!lamp(c))continue
      for (const q of [a,b,c]) {
        if(!lamp(q)||norm[3*q+2]<.999||uv[q*2]<-.21001||uv[q*2]>-.01799||uv[q*2+1]<-15.00001||uv[q*2+1]>-13.99999)
          concern(tag,'mixed or wrong chart',q,uv[2*q],uv[2*q+1])
        lo=min(lo,p[3*q+2])
        owner.set(find(q),find(a))
      }
      const dx=p[3*b]-p[3*a],dy=p[3*b+1]-p[3*a+1]
      const ex=p[3*c]-p[3*a],ey=p[3*c+1]-p[3*a+1]
      const m=(dy*ex-dx*ey)*.5
      if(!(m>1e-11))concern(tag,'winding',m)
      if(m>0)area.set(a,(area.get(a)??0)+m)
      signed++
    }
    for (const [q] of owner) {
      const id=find(q)
      if(!centres.has(id))centres.set(id,{x:0,y:0,z:0,w:0,area:0})
      const c=centres.get(id)
      c.x+=p[3*q];c.y+=p[3*q+1];c.z=max(c.z,p[3*q+2]);c.w++;c.area+=area.get(q)??0
    }
    if(centres.size!==(slot===11?2:4))concern(tag,'projector count',centres.size)
    bodies++;cells+=centres.size;triangles+=signed
    const targets=[...centres.values()].map(v=>[v.x/v.w,v.y/v.w,v.z,v.area]).sort((a,b)=>a[0]-b[0])
    if(targets.length===0)continue
    const faces=[]
    for(let j=0;j<idx.length;j+=3){
      const a=idx[j],b=idx[j+1],c=idx[j+2]
      if(lamp(a)||max(p[3*a+2],p[3*b+2],p[3*c+2])<lo)continue
      const d={a,b,c,x:p[3*a],y:p[3*a+1],z:p[3*a+2]}
      d.dx=p[3*b]-d.x;d.dy=p[3*b+1]-d.y;d.dz=p[3*b+2]-d.z
      d.ex=p[3*c]-d.x;d.ey=p[3*c+1]-d.y;d.ez=p[3*c+2]-d.z
      faces.push(d)
    }
    let cover=0,oblique=0,core=0
    for(let j=0;j<targets.length;j++){
      const [x,y,z,m]=targets[j],pair=targets.at(-j-1)
      if(abs(x+pair[0])>.001||abs(y-pair[1])>.001||abs(z-pair[2])>.001||abs(m-pair[3])>1e-6||m<.00015)
        concern(tag,'left right asymmetry or small area',x,y,z,m,pair)
      for(const u of [-.727,-.268,0,.268,.727])for(const v of [-.085,0,.14]){
        let nearest=Infinity,wall
        for(const d of faces){
          const ax=d.x-x-u*(d.z-z),ay=d.y-y-v*(d.z-z)
          const bx=d.dx-u*d.dz,by=d.dy-v*d.dz,cx=d.ex-u*d.ez,cy=d.ey-v*d.ez
          const det=bx*cy-by*cx
          if(abs(det)<1e-14)continue
          const s=(cx*ay-cy*ax)/det,t=(by*ax-bx*ay)/det
          if(s<0||t<0||s+t>1)continue
          const h=d.z-z+s*d.dz+t*d.ez
          if(h<.00002||h>=nearest)continue
          nearest=h;wall=[d.x,d.y,d.z,band(d.a)]
        }
        if(nearest!==Infinity){
          hits++;if(abs(u)<.27&&v<=0){core++;concern(tag,'obstructed forward beam',x,u,v,nearest,wall)}
          else oblique++
        }
        rays++;cover++
      }
    }
    console.log(tag,JSON.stringify({rays:cover,cells:targets.length,signed,core,oblique,area:targets.map(t=>Math.round(t[3]*1e6))}))
  }
}
console.log({bodies,cells,rays,hits,triangles,flags})
assert.deepEqual(flags,[])
