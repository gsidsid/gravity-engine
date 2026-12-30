// Read street lighting from the *installed* geometry, including light boxes,
// shop thresholds and fixtures authored for each planet. Do this once per
// prototype. At run time only its placements change.
import type { Shopfronts } from '../citykit/nightfall/shopfront'
import { appendSignLights } from '../citykit/companies/spectrum'
import { lanePools } from '../citykit/roadlights/spill'
import { fall } from '../land/curve'
import {Vector3} from '@babylonjs/core/Maths/math.vector'
import type {Mesh} from '@babylonjs/core/Meshes/mesh'
import type {TransformNode} from '@babylonjs/core/Meshes/transformNode'
import {Kindling, EMBER, placeEmbers, candelaOf} from '../light/embers'
import {pipelineOf} from '../light/pipeline'
import type {Lamp} from '../light/lamps'
import type {Lamp as Fitting} from '../port/kit'
import type {Prototype} from './batches'

export function sources(mesh:Mesh, fittings:readonly Fitting[],sills?:Shopfronts){
  const p=mesh.getVerticesData('position'),n=mesh.getVerticesData('normal')
  const face=mesh.getVerticesData('portFace'),paint=mesh.getVerticesData('color'),idx=mesh.getIndices()
  const uv=sills?mesh.getVerticesData('uv'):null
  let display=false
  const panels=new Kindling(4.8)
  const mast=mesh.name?.includes('street lantern')
  const lateral=mesh.name?.includes('street lantern flood/')
  const approach=mast&&mesh.name.includes('A1 street lantern approach/')
  const portal=/Interurban A1 (toll|security)\//.test(mesh.name)
  const rows:number[]=[]
  if(p&&n&&face&&paint&&idx){
    for(let i=0;i<idx.length;i+=3){
      const k=idx[i]*4
      if(face[k+2]!==70){
        // Cheap reject during the existing stock pass. The glazing reader
        // validates all four corners and the exact display zone once.
        if(!display&&uv&&face[k+2]===71&&Math.abs(uv[k/2]+7)<.5&&
          uv[k/2+1]>7&&uv[k/2+1]<10)display=true
        continue
      }
      const a=idx[i]*3,b=idx[i+1]*3,c=idx[i+2]*3
      const ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2]
      const vx=p[c]-p[a],vy=p[c+1]-p[a+1],vz=p[c+2]-p[a+2]
      const dot=n[a]*(uy*vz-uz*vy)+n[a+1]*(uz*vx-ux*vz)+n[a+2]*(ux*vy-uy*vx)
      if(Math.abs(dot)<.00008)continue
      const rgb:[number,number,number]=[paint[k],paint[k+1],paint[k+2]]
      // Each lantern optic is an indexed quad. Read the two triangles
      // as a single aperture so a grid seam cannot bisect the lamp, or
      // combine the kerb lamp with the longer throw over the roadway.
      if((mast||(portal&&Math.abs(dot)>.65&&p[a+1]>5.5))&&n[a+1]<-.99&&idx[i]===idx[i+3]){
        const far=idx[i+1]===idx[i+4]||idx[i+1]===idx[i+5]?b:c
        const x=(p[a]+p[far])*.5,y=(p[a+1]+p[far+1])*.5,z=(p[a+2]+p[far+2])*.5
        const area=Math.abs(dot),side=z<0
        // Wide-beam lanterns reduce drive current at the lower mounting
        // height. Aim the outboard optic up the lane and the low one
        // back over the footway. The shield cuts off light above it.
        // The low A1 banks work in pairs. Direct the outer light
        // in from the parapet, the inner out from the central rail.
        // Use the emitter height and surveyed wheel tracks for the aim.
        const cap=(approach?217:side?135:167)*y*y
        const cd=cap*(1-Math.exp(-area*(approach?24000:side?17800:32700)/cap))
        const reach=approach?(side?-1:1)*(Math.abs(z)>7?9.9:4.5)-z:0
        const forward=approach?reach/Math.hypot(reach,y-.092):side?-.28:lateral?.304:z>3?.247:.054
        const r=rgb[0]**2.2,g=rgb[1]**2.2,blue=rgb[2]**2.2
        const scale=1/Math.max(.005,.2126*r+.7152*g+.0722*blue)
        rows.push(x,y-.092,z,cd,r*scale,g*scale,blue*scale,
          Math.sqrt(area/Math.PI),0,-Math.sqrt(1-forward*forward),forward,lateral?-2:-1)
        i+=3
        continue
      }
      // A backlit panel many metres wide is not a concentrated arc lamp.
      const power=dot===0?0:Math.min(1,Math.max(...rgb))**2
      panels.add(p,a,dot>0?b:c,dot>0?c:b,rgb,(n[a+1]<-.52?16200:2150)*power)
    }
  }
  // The haze pass reserves radii below 13 cm for point markers with no
  // visible housing. A long, narrow diffuser can have a tiny equivalent
  // area. Its core is already drawn on the panel, behind the light sample.
  // Give such lights the extended-source fade without changing flux.
  const panelFloor=.131
  const bright=panels.take()
  for(let i=0;i<bright.length;i+=EMBER){
    const power=bright[i+3]
    if(power<12)continue
    const radius=Math.max(panelFloor,bright[i+7]),nx=bright[i+8],ny=bright[i+9],nz=bright[i+10]
    rows.push(bright[i]+nx*.074,bright[i+1]+ny*.074,bright[i+2]+nz*.074,
      14600*(1-Math.exp(-power/14600)),bright[i+4],bright[i+5],bright[i+6],radius,nx,ny,nz,0)
  }
  for(const {at,color,size,mode=0} of fittings){
    const r=((color>>16&255)/255)**2.2,g=((color>>8&255)/255)**2.2,b=((color&255)/255)**2.2
    const norm=1/Math.max(.005,.2126*r+.7152*g+.0722*b)
    const power=Math.min(14800,candelaOf(size))
    rows.push(...at,power*(mode<0?1:4),r*norm,g*norm,b*norm,mode<0?panelFloor:.12,0,mode<0?-.91:0,0,Math.max(mode,0))
  }
  appendSignLights(rows,mesh)
  if(!sills||!display)return rows.length?Float32Array.from(rows):undefined
  const fixtures=Float32Array.from(rows)
  if(!sills.register(mesh,fixtures))return rows.length?fixtures:undefined
  // A shop-only prototype has zero fixed lamps. Keep it in the same
  // survey, including when the mesh origin is far from the shop windows.
  const {center:c,extendSize:e}=mesh.getBoundingInfo().boundingBox
  let u=e.x+.35,v=e.y+.35,w=e.z+.35
  for(let k=0;k<fixtures.length;k+=EMBER){
    u=Math.max(u,Math.abs(fixtures[k]-c.x))
    v=Math.max(v,Math.abs(fixtures[k+1]-c.y))
    w=Math.max(w,Math.abs(fixtures[k+2]-c.z))
  }
  fixtureBounds.set(fixtures,{x:c.x,y:c.y,z:c.z,u,v,w})
  return fixtures
}

type Point={x:number,y:number,z:number}
const limit=480,reach=327
type Extents={x:number,y:number,z:number,u:number,v:number,w:number}
const fixtureBounds=new WeakMap<Float32Array,Extents>()
/** Most city fittings use one compact, repeated prototype. Terminal
 * concourses, bridge sections and ring roads may instead share an
 * origin several kilometres outside the camera's light survey. Test
 * the actual fitting envelope before the individual 3D radius test. */
export function nearLights(x:number,z:number,eye:Point,lamps?:Float32Array,m?:Float32Array,i=0){
  if(Math.abs(x-eye.x)<=430&&Math.abs(z-eye.z)<=430)return true
  if(!lamps||!m)return false
  let b=fixtureBounds.get(lamps)
  if(!b){
    if(!lamps.length)return false
    let l=Infinity,r=-Infinity,d=Infinity,h=-Infinity,a=Infinity,f=-Infinity
    for(let j=0;j<lamps.length;j+=EMBER){
      l=Math.min(l,lamps[j]);r=Math.max(r,lamps[j])
      d=Math.min(d,lamps[j+1]);h=Math.max(h,lamps[j+1])
      a=Math.min(a,lamps[j+2]);f=Math.max(f,lamps[j+2])
    }
    b={x:(l+r)*.5,y:(d+h)*.5,z:(a+f)*.5,u:(r-l)*.5,v:(h-d)*.5,w:(f-a)*.5}
    fixtureBounds.set(lamps,b)
  }
  // Project the local box through the instance transform. Include
  // non-uniform scale and grade so distant outriggers are never lost.
  const dx=x-eye.x+b.x*m[i]+b.y*m[i+4]+b.z*m[i+8]
  const dz=z-eye.z+b.x*m[i+2]+b.y*m[i+6]+b.z*m[i+10]
  if(Math.abs(dx)>reach+b.u*Math.abs(m[i])+b.v*Math.abs(m[i+4])+b.w*Math.abs(m[i+8])||
     Math.abs(dz)>reach+b.u*Math.abs(m[i+2])+b.v*Math.abs(m[i+6])+b.w*Math.abs(m[i+10]))return false
  return Math.abs(m[i+13]-eye.y+b.x*m[i+1]+b.y*m[i+5]+b.z*m[i+9])<=
    reach+b.u*Math.abs(m[i+1])+b.v*Math.abs(m[i+5])+b.w*Math.abs(m[i+9])
}
export function streetLighting(root:TransformNode,sills?:Shopfronts){
 const pipe=pipelineOf(root.getScene())
 if(!pipe)return
 // Explicit opt-in for short shadows from architectural diffusers.
 // Vehicle lights and signals share the street table and radii.
 const set={root,data:new Float32Array(EMBER*limit),count:0,screenPools:true}
 const reflections:Lamp[]=Array.from({length:4},()=>({
   from:new Vector3(),to:new Vector3(),color:[0,0,0],radius:0,reach:0
 }))
 pipe.haze.local.add(set)
 for(const lamp of reflections)pipe.lamps.add(lamp)
 root.onDisposeObservable.addOnce(()=>{
   pipe.haze.local.delete(set)
   for(const lamp of reflections)pipe.lamps.delete(lamp)
 })
 const members:number[]=[],ranks:number[]=[],order:number[]=[]
 const bank=lanePools()
 const levels=new Float32Array(limit)
 const pooled=pipe.haze
 const house=new Float32Array(16)
 function survey(models:Iterable<Prototype>,eye:Point){
    sills?.start()
    members.length=0;order.length=0
    const within={eye,radius2:reach*reach}
    for(const {sources:emit,data,count,lightPlacements:lamps} of models){
      if(!emit)continue
      const display=sills?.lookup(emit)
      if(lamps){
        const {stakes,offsets}=lamps
        for(const i of offsets){
          const m=typeof stakes==='function'?house:stakes
          const j=typeof stakes==='function'?0:i
          if(typeof stakes==='function')stakes(house,0,i)
          if(emit.length)placeEmbers(emit,m,j,members,within)
          display?.(m,j,eye)
        }
        continue
      }
      for(let i=0;i<count;i+=16){
        if(!nearLights(data[i+12],data[i+14],eye,emit,data,i))continue
        if(emit.length)placeEmbers(emit,data,i,members,within)
        display?.(data,i,eye)
      }
    }
    for(let i=0;i<members.length;i+=EMBER){
      const x=members[i]-eye.x,y=members[i+1]-eye.y,z=members[i+2]-eye.z
      const d=x*x+y*y+z*z
      const toward=members[i+8]*x+members[i+9]*y+members[i+10]*z
      // A scaled-down cabinet can push the diffuser below the point
      // threshold again after placement. Keep true isotropic markers.
      if(members[i+7]<.13&&members[i+11]===0&&
        (members[i+8]||members[i+9]||members[i+10]))members[i+7]=.131
      const weight=toward>1?.18:1
      const score=members[i+3]*weight/(d+28)
      if(score<.002)continue
      ranks[i/EMBER]=score
      order.push(i)
    }
    order.sort((a,b)=>ranks[b/EMBER]-ranks[a/EMBER])
    set.count=Math.min(limit,order.length)
    for(let i=0;i<set.count;i++){
      const j=order[i]
      levels[i]=members[j+1]
      for(let k=0;k<EMBER;k++)set.data[i*EMBER+k]=members[j+k]
    }
    bank.survey(set.data,set.count,eye)
    sills?.reserve(set,order,ranks)
 }
 // The broad pool is diffuse. Retain the four nearest bright sources as
 // finite-radius emitters for specular highlights on wet metal and glass.
 function update(sun:number){
    sills?.restore(set)
    const m=root.computeWorldMatrix(true).m
    // The observer and survey stay in the flat chart. The lights must
    // follow the same curvature as the rendered deck. Always start from
    // the original surveyed height, even if the camera has not moved.
    const curve=fall(1)
    for(let j=0;j<set.count;j++){
      const i=j*EMBER,p=set.data[i],q=set.data[i+2]
      const x=p*m[0]+q*m[8]+m[12],z=p*m[2]+q*m[10]+m[14]
      set.data[i+1]=levels[j]-curve*(x*x+z*z)
    }
    const first=bank.light(reflections,m,curve,sun,pooled.active&&pooled.pools)
    const gain=(.012+.13*Math.max(0,Math.min(1,(.26-sun)/.32)))/179
    let k=0
    for(let i=first;i<reflections.length;i++){
      const lamp=reflections[i]
      for(;k<set.count*EMBER;k+=EMBER){
        const f=set.data
        if(f[k+11]<0||f[k+9]>.4||f[k+3]<250||f[k+7]>2.2)continue
        // The same horizontal chart rotation as the road and its
        // atmospheric emitters applies to the wet-surface highlights.
        const x=f[k],z=f[k+2]
        lamp.from.set(x*m[0]+z*m[8]+m[12],f[k+1]+m[13],x*m[2]+z*m[10]+m[14])
        lamp.to.copyFrom(lamp.from)
        const down=f[k+9]<-.91&&f[k+7]<.54
        lamp.shielded=down
        const axis=Math.hypot(f[k+8],f[k+10])
        // A long installed lens should reflect as a strip on the damp
        // road. Its horizontal beam direction preserves the mounting
        // angle through quarter turns and the city's placement.
        if(down&&axis>.035){
          const r=f[k+7]/axis
          const dx=(m[0]*f[k+8]+m[8]*f[k+10])*r
          const dz=(m[2]*f[k+8]+m[10]*f[k+10])*r
          lamp.from.x-=dx;lamp.from.z-=dz
          lamp.to.x+=dx;lamp.to.z+=dz
        }
        lamp.radius=Math.max(.17,f[k+7]*(down?.67:1))
        lamp.reach=Math.min(22,3+Math.sqrt(f[k+3])*(down?.215:.157))
        for(let j=0;j<3;j++)lamp.color[j]=gain*f[k+3]*f[k+4+j]
        break
      }
      if(k>=set.count*EMBER)lamp.reach=0
      k+=EMBER
    }
    sills?.light(set,m,curve,sun)
 }
 return {survey,update,sills}
}
