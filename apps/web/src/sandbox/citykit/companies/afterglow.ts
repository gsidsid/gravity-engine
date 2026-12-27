import type {TransformNode} from '@babylonjs/core/Meshes/transformNode'
import type {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture'
import type {Capital} from '../../urban/chart'
import type {PortTheme} from '../../berths/reserve'
import type {Batch} from '../../urban/media/optics'
import type {Projector} from '../projectors/survey'
import {pipelineOf} from '../../light/pipeline'
import {EMBER} from '../../light/embers'
import {house} from './houses.ts'
import {hex} from './layout.ts'
import {type Edition, luminous, printedLight} from './phosphor.ts'

export const printing=new WeakMap<Capital,RawTexture>()
type Eye={x:number;y:number;z:number}
const colour=(id:number)=>{
  const rgb=hex(house(id).accent)
  return [16,8,0].map(k=>Math.pow(((rgb>>>k)&255)/255,2.2)*.87+.13)
}

// Give the air solver actual finite areas, so an intervening house
// cuts off the far halo and wet ground receives the same colour. Each
// emitter is stored once in the local coordinate system of the street.
export function afterglow(root:TransformNode,b:Batch,sites:readonly Projector[],plate:Edition,theme:PortTheme='alpine'){
  const pipeline=pipelineOf(root.getScene())
  if(!pipeline)return
  const records:number[]=[]
  for(const {x,y,z,height,width,id} of sites){
    const row=id==='tenrib'?1:id==='vaulsh'?2:0
    const [red,green,blue]=colour(row)
    const area=height*width
    const span=height/5
    // Broad low-intensity panels merge along the vertical axis. The
    // signed bank at the foot receives the most concentrated emission.
    for(let i=0;i<5;i++) {
      // The cold shelf already returns a lot of light from the snow.
      // The unshielded bases run at lower power here. Keep the optics
      // and illuminated words overhead at their original brightness.
      const output=theme==='ice'?(id==='vaulsh'?.46:.68):1
      const power=area*(i===0?27:i===4?12:21)*output
      records.push(x,y+span*(i+.5),z,...luminous(red,green,blue,power),Math.min(.48*span,.18*width),0,0,0,0)
    }
  }
  const monumentEnd=records.length
  // A cabinet consists of a planar sheet and four narrow folded sides.
  for(let i=0;i+7<b.p.length/3;i+=8){
    const j=i*3,k=i*4
    const w=b.spec[k],h=b.spec[k+1],a=b.spec[k+2]
    const nx=b.axis[j],nz=b.axis[j+2]
    const x=.5*(b.p[j]+b.p[j+6])+nx*.4
    const y=.5*(b.p[j+1]+b.p[j+7])
    const z=.5*(b.p[j+2]+b.p[j+8])+nz*.4
    const n=Math.min(4,Math.ceil(Math.max(w,h)/32))
    for(let t=0;t<n;t++){
      const r=((t+.5)/n-.5)*Math.max(w,h)
      const u=w>h?r:0
      const [power,red,green,blue]=printedLight(plate,a,w,h,t,n)
      if(power>0)records.push(x+nz*u,y+(w>h?0:r),z-nx*u,w*h*power/n,red,green,blue,Math.min(w,h)*.38,nx,0,nz,0)
    }
  }
  const source={root,count:0,data:new Float32Array(records.length)}
  const data=source.data
  pipeline.haze.local.add(source)
  const dispose=()=>pipeline.haze.local.delete(source)
  root.onDisposeObservable.addOnce(dispose)
  return {
    dispose,
    update(eye:Eye,night:number) {
      let k=0
      for(let i=0;i<records.length;i+=EMBER){
        const d2=(eye.x-records[i])**2+(eye.y-records[i+1])**2+(eye.z-records[i+2])**2
        const reach=i<monumentEnd?6300:2320
        if(d2>=reach*reach)continue
        for(let t=0;t<EMBER;t++)data[k+t]=records[i+t]
        const fade=Math.min(1,3*(1-d2/(reach*reach)))
        data[k+3]*=fade*(.83+.17*night)
        k+=EMBER
      }
      source.count=k/EMBER
    }
  }
}
