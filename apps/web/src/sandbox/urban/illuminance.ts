// Read street lighting from the *installed* geometry, including light boxes,
// shop thresholds and fixtures authored for each planet. Do this once per
// prototype. At run time only its placements change.
import {Vector3} from '@babylonjs/core/Maths/math.vector'
import type {Mesh} from '@babylonjs/core/Meshes/mesh'
import type {TransformNode} from '@babylonjs/core/Meshes/transformNode'
import {Kindling, EMBER, placeEmbers, candelaOf} from '../light/embers'
import {pipelineOf} from '../light/pipeline'
import type {Lamp} from '../light/lamps'
import type {Lamp as Fitting} from '../port/kit'
import type {Prototype} from './batches'

export function sources(mesh:Mesh, fittings:readonly Fitting[]){
  const p=mesh.getVerticesData('position'),n=mesh.getVerticesData('normal')
  const face=mesh.getVerticesData('portFace'),paint=mesh.getVerticesData('color'),idx=mesh.getIndices()
  const panels=new Kindling(4.8)
  const mast=mesh.name?.includes('street lantern')
  const rows:number[]=[]
  if(p&&n&&face&&paint&&idx){
    for(let i=0;i<idx.length;i+=3){
      const k=idx[i]*4
      if(face[k+2]!==70)continue
      const a=idx[i]*3,b=idx[i+1]*3,c=idx[i+2]*3
      const ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2]
      const vx=p[c]-p[a],vy=p[c+1]-p[a+1],vz=p[c+2]-p[a+2]
      const dot=n[a]*(uy*vz-uz*vy)+n[a+1]*(uz*vx-ux*vz)+n[a+2]*(ux*vy-uy*vx)
      if(Math.abs(dot)<.00008)continue
      const rgb:[number,number,number]=[paint[k],paint[k+1],paint[k+2]]
      // Each lantern optic is an indexed quad. Read the two triangles
      // as a single aperture so a grid seam cannot bisect the lamp, or
      // combine the kerb lamp with the longer throw over the roadway.
      if(mast&&n[a+1]<-.99&&idx[i]===idx[i+3]){
        const far=idx[i+1]===idx[i+4]||idx[i+1]===idx[i+5]?b:c
        const x=(p[a]+p[far])*.5,y=(p[a+1]+p[far+1])*.5,z=(p[a+2]+p[far+2])*.5
        const area=Math.abs(dot),side=z<0
        // Wide-beam lanterns reduce drive current at the lower mounting
        // height. Aim the outboard optic up the lane and the low one
        // back over the footway. The shield cuts off light above it.
        const cap=(side?135:167)*y*y
        const cd=cap*(1-Math.exp(-area*(side?17800:32700)/cap))
        const forward=side?-.28:z>3?.247:.054
        const r=rgb[0]**2.2,g=rgb[1]**2.2,blue=rgb[2]**2.2
        const scale=1/Math.max(.005,.2126*r+.7152*g+.0722*blue)
        rows.push(x,y-.092,z,cd,r*scale,g*scale,blue*scale,
          Math.sqrt(area/Math.PI),0,-Math.sqrt(1-forward*forward),forward,0)
        i+=3
        continue
      }
      // A backlit panel many metres wide is not a concentrated arc lamp.
      const power=dot===0?0:Math.min(1,Math.max(...rgb))**2
      panels.add(p,a,dot>0?b:c,dot>0?c:b,rgb,(n[a+1]<-.52?16200:2150)*power)
    }
  }
  const bright=panels.take()
  for(let i=0;i<bright.length;i+=EMBER){
    const power=bright[i+3]
    if(power<12)continue
    const radius=bright[i+7],nx=bright[i+8],ny=bright[i+9],nz=bright[i+10]
    rows.push(bright[i]+nx*.074,bright[i+1]+ny*.074,bright[i+2]+nz*.074,
      14600*(1-Math.exp(-power/14600)),bright[i+4],bright[i+5],bright[i+6],radius,nx,ny,nz,0)
  }
  for(const {at,color,size,mode=0} of fittings){
    const r=((color>>16&255)/255)**2.2,g=((color>>8&255)/255)**2.2,b=((color&255)/255)**2.2
    const norm=1/Math.max(.005,.2126*r+.7152*g+.0722*b)
    const power=Math.min(14800,candelaOf(size))
    rows.push(...at,power*(mode<0?1:4),r*norm,g*norm,b*norm,.12,0,mode<0?-.91:0,0,Math.max(mode,0))
  }
  return rows.length?Float32Array.from(rows):undefined
}

type Point={x:number,y:number,z:number}
const limit=480
// Dense streets can have thousands of eligible lamps. Keep the worst of
// the 480 winners at the root. On ties later survey addresses lose first,
// exactly as in the complete stable sort, including at the cutoff itself.
function strongest(order:number[],ranks:number[]){
  const compare=(a:number,b:number)=>ranks[b/EMBER]-ranks[a/EMBER]||a-b
  if(order.length>limit){
    const sink=(i:number,item:number)=>{
      for(let child=2*i+1;child<limit;child=2*i+1){
        if(child+1<limit&&compare(order[child],order[child+1])<0)child++
        if(compare(item,order[child])>=0)break
        order[i]=order[child]
        i=child
      }
      order[i]=item
    }
    for(let i=(limit>>1)-1;i>=0;i--)sink(i,order[i])
    for(let i=limit;i<order.length;i++)if(compare(order[i],order[0])<0)sink(0,order[i])
    order.length=limit
  }
  order.sort(compare)
}
/** A lamp or its wet reflection can remain visible past the edge of a wall. */
export function nearLights(x:number,z:number,eye:Point){
  return Math.abs(x-eye.x)<=430&&Math.abs(z-eye.z)<=430
}
export function streetLighting(root:TransformNode){
 const pipe=pipelineOf(root.getScene())
 if(!pipe)return
 const set={root,data:new Float32Array(EMBER*limit),count:0}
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
 const house=new Float32Array(16)
 function survey(models:Iterable<Prototype>,eye:Point){
    members.length=0;order.length=0
    const within={eye,radius2:327*327}
    for(const {sources:emit,data,count,lightPlacements:lamps} of models){
      if(!emit)continue
      if(lamps){
        const {stakes,offsets}=lamps
        if(typeof stakes==='function'){
          for(const i of offsets){
            stakes(house,0,i)
            placeEmbers(emit,house,0,members,within)
          }
        }else for(const i of offsets)placeEmbers(emit,stakes,i,members,within)
        continue
      }
      for(let i=0;i<count;i+=16){
        if(!nearLights(data[i+12],data[i+14],eye))continue
        placeEmbers(emit,data,i,members,within)
      }
    }
    for(let i=0;i<members.length;i+=EMBER){
      const x=members[i]-eye.x,y=members[i+1]-eye.y,z=members[i+2]-eye.z
      const d=x*x+y*y+z*z
      const toward=members[i+8]*x+members[i+9]*y+members[i+10]*z
      const weight=toward>1?.18:1
      const score=members[i+3]*weight/(d+28)
      if(score<.002)continue
      ranks[i/EMBER]=score
      order.push(i)
    }
    strongest(order,ranks)
    set.count=order.length
    for(let i=0;i<set.count;i++){
      const j=order[i]
      for(let k=0;k<EMBER;k++)set.data[i*EMBER+k]=members[j+k]
    }
 }
 // The broad pool is diffuse. Retain the four nearest bright sources as
 // finite-radius emitters for specular highlights on wet metal and glass.
 function update(sun:number){
    const m=root.computeWorldMatrix(true).m
    const gain=(.012+.13*Math.max(0,Math.min(1,(.26-sun)/.32)))/179
    let k=0
    for(const lamp of reflections){
      for(;k<set.count*EMBER;k+=EMBER){
        const f=set.data
        if(f[k+9]>.4||f[k+3]<250||f[k+7]>2.2)continue
        // The same horizontal chart rotation as the road and its
        // atmospheric emitters applies to the wet-surface highlights.
        const x=f[k],z=f[k+2]
        lamp.from.set(x*m[0]+z*m[8]+m[12],f[k+1]+m[13],x*m[2]+z*m[10]+m[14])
        lamp.to.copyFrom(lamp.from)
        const down=f[k+9]<-.91&&f[k+7]<.54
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
 }
 return {survey,update}
}
