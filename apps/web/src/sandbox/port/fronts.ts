import { Vector3, Matrix } from '@babylonjs/core/Maths/math.vector'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { dot, type V } from '../vessel/geometry'
import { fittings, measuredFace, parts, type Elevation, type Opening, type Part } from './fenestration'
import { Works } from './kit'
import { instanceBounds } from './instanceBounds'
import { uploadWorks } from './upload'

// Adjacent rows usually belong to the same installed building. Keep the
// survey order, including ties at the 3,900 fitting limit.
function groups(survey: Opening[], radius: number) {
  const blocks = []
  for (let first = 0; first < survey.length; first += 64) {
    const end = Math.min(first + 64, survey.length)
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]
    for (let i = first; i < end; i++) {
      const { center, normal: n, side: s, up: u, width, height } = survey[i]
      // The exact test measures projections onto these three axes. Under
      // nonuniform scale they can be skew. Bound the squared projection
      // length from below using 2|ab| <= a²+b² on every cross term.
      const least = Math.min(dot(n,n), dot(s,s), dot(u,u))
        - Math.abs(dot(s,u)) - Math.abs(dot(n,s)) - Math.abs(dot(n,u))
      const reach = least > 0 ? (radius + .5 * Math.hypot(width,height)) / Math.sqrt(least) + .01 : Infinity
      for (let j = 0; j < 3; j++) {
        lo[j] = Math.min(lo[j], center[j] - reach)
        hi[j] = Math.max(hi[j], center[j] + reach)
      }
    }
    blocks.push({ first, end, lo, hi })
  }
  return blocks
}

/** Draws the window frames, louvres and doors nearest to the camera. */
export class Fronts {
  private survey:Opening[]=[]
  collect(source:Elevation[],matrices?:Float32Array){
    if(!source.length)return
    for(let i=0;i<(matrices?.length??1);i+=16)
      for(const wall of source)this.survey.push(measuredFace(wall,matrices,i))
  }
  build(root:TransformNode,material:StandardMaterial){
    if(!this.survey.length||!material)return
    const scene=root.getScene(), world=Matrix.Identity(), eye=new Vector3(), prior=new Vector3(Infinity,0,0)
    const stock=new Map<Part,{mesh:Mesh, data:Float32Array, count:number, bounds:ReturnType<typeof instanceBounds>}>()
    // Refill dynamic prefixes after a device rebuild even if the pilot
    // hasn't moved the metre normally needed to choose new fittings.
    const restored=scene.getEngine().onContextRestoredObservable.add(()=>{prior.x=Infinity})
    root.onDisposeObservable.addOnce(()=>restored.remove())
    const radius=155
    const blocks=groups(this.survey,radius)
    const frames=this.survey.map(face=>({face, distance:0}))
    function cull(f:Opening){
      const v:V=[eye.x-f.center[0],eye.y-f.center[1],eye.z-f.center[2]]
      const face=dot(v,f.normal)
      if(face< -4||face>radius)return Infinity
      return Math.hypot(Math.max(0,Math.abs(dot(v,f.side))-f.width/2),Math.max(0,Math.abs(dot(v,f.up))-f.height/2),face)
    }
    const near:typeof frames=[]
    return ()=>{
      if(!scene.activeCamera)return
      root.getWorldMatrix().invertToRef(world)
      Vector3.TransformCoordinatesToRef(scene.activeCamera.globalPosition,world,eye)
      if(Vector3.DistanceSquared(eye,prior)<1)return
      prior.copyFrom(eye)
      near.length=0
      for(const {first,end,lo,hi} of blocks){
        if(eye.y<lo[1]||eye.y>hi[1]||eye.x<lo[0]||eye.x>hi[0]||eye.z<lo[2]||eye.z>hi[2])continue
        for(let i=first;i<end;i++){
          const row=frames[i]
          row.distance=cull(row.face)
          if(row.distance<radius)near.push(row)
        }
      }
      if(!near.length&&!stock.size)return
      near.sort((a,b)=>a.distance-b.distance)
      for(const part of stock.values())part.count=0
      let remaining=3900
      for(const {face,distance} of near){
        if(remaining<=0)break
        const {center,side,up,normal}=face
        fittings(face,distance,(kind,x,y,z,w,h,d)=>{
          if(remaining--<=0)return
          let part=stock.get(kind)
          if(!part){
            const unit=new Works()
            parts[kind](unit)
            const mesh=uploadWorks(unit,material,root,'Architecture • '+kind+' • close')
            mesh.receiveShadows=true
            mesh.alwaysSelectAsActiveMesh=true
            mesh.metadata={gravityMobile:true,skipRadiance:true}
            stock.set(kind,part={mesh,data:new Float32Array(0),count:0,bounds:instanceBounds(mesh)})
          }
          const i=(part.count++)*16
          if(i>=part.data.length){
            const bigger=new Float32Array(Math.max(16*32,part.data.length*2))
            bigger.set(part.data)
            part.mesh.thinInstanceSetBuffer('matrix',bigger,16,false)
            part.data=bigger
          }
          const a=part.data
          for(let j=0;j<3;j++){
            a[i+j]=w*side[j]
            a[i+4+j]=h*up[j]
            a[i+8+j]=d*normal[j]
            a[i+12+j]=center[j]+side[j]*x+up[j]*y+normal[j]*z
          }
          a[i+15]=1
        })
      }
      for(const {mesh,count,bounds} of stock.values()){
        mesh.isVisible=!!count
        mesh.thinInstanceCount=count
        if(count){
          mesh.thinInstanceBufferUpdated('matrix')
          bounds(true)
        }
      }
    }
  }
}
