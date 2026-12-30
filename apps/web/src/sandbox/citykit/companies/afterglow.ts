import { exhibit, switchPlate } from './transmission'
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

// The second exposure is one phosphor plate in alpha. Meter it in the
// same physical orientation as printedLight, once on installation.
// Stagger samples to avoid sampling a diagram at a single hatch phase.
function exposure(plate:Edition,row:number,w:number,h:number,index:number,count:number) {
  const id=[0,1,2,0,1,2,3,4,5,6,7,0][row]
  const [r,g,b]=colour(id)
  let red=0,green=0,blue=0
  for(let ix=0;ix<15;ix++)for(let iy=0;iy<12;iy++){
    const ax=(ix+(.5+iy%3)/3)/15,ay=(iy+(.5+ix%4)/4)/12
    const x=w>=h?(index+ax)/count:ax
    const y=1-(w>=h?ay:(index+ay)/count)
    let u:number,v:number
    if(h<3){
      const a=(x-.5)*w/Math.min(10.2,.43*w)
      if(Math.abs(a)>1){red+=r*.12;green+=g*.12;blue+=b*.12;continue}
      if(Math.abs(a)<.05)continue
      u=1544+496*(a<0?(a+1)/.95:(a-.05)/.95)
      v=(a<0?8:112)+88*Math.min(1,Math.max(0,.5+(y-.5)*h*.81))
    }else if(w<h){u=584+y*944;v=248-x*240}
    else {u=8+x*560;v=8+y*240}
    const a=plate.data[4*((row*256+Math.floor(v))*plate.width+Math.floor(u))+3]/255
    const t=a*(.59+.38*a),white=.74*a*a
    const spot=.024+t*(1-white)
    red+=r*spot+t*white;green+=g*spot+t*white*.953;blue+=b*spot+t*white*.83
  }
  const k=1/180
  const l=(.2126*red+.7152*green+.0722*blue)*k
  return luminous(red*k,green*k,blue*k,192/(.34+l))
}

// Give the air solver actual finite areas, so an intervening house
// cuts off the far halo and wet ground receives the same colour. Each
// emitter is stored once in the local coordinate system of the street.
export function afterglow(root:TransformNode,b:Batch,sites:readonly Projector[],plate:Edition,theme:PortTheme='alpine'){
  const pipeline=pipelineOf(root.getScene())
  if(!pipeline)return
  const records:number[]=[], sequence:number[]=[], reverse:number[]=[]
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
      sequence.push(row)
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
      if(power>0){
        const [other,p,q,v]=exposure(plate,a,w,h,t,n)
        sequence.push(a)
        reverse.push(b.spec[k+3],other*w*h/n,p,q,v)
        records.push(x+nz*u,y+(w>h?0:r),z-nx*u,w*h*power/n,red,green,blue,Math.min(w,h)*.38,nx,0,nz,0)
      }
    }
  }
  const source={root,count:0,data:new Float32Array(records.length)}
  const data=source.data
  pipeline.haze.local.add(source)
  const dispose=()=>pipeline.haze.local.delete(source)
  root.onDisposeObservable.addOnce(dispose)
  return {
    dispose,
    update(eye:Eye,night:number,seconds?:number,curve=0) {
      const m=curve?root.computeWorldMatrix(true).m:undefined
      let k=0
      for(let i=0;i<records.length;i+=EMBER){
        const d2=(eye.x-records[i])**2+(eye.y-records[i+1])**2+(eye.z-records[i+2])**2
        const reach=i<monumentEnd?6300:2320
        if(d2>=reach*reach)continue
        for(let t=0;t<EMBER;t++)data[k+t]=records[i+t]
        if(m){
          const x=data[k]*m[0]+data[k+2]*m[8]+m[12]
          const z=data[k]*m[2]+data[k+2]*m[10]+m[14]
          data[k+1]-=curve*(x*x+z*z)
        }
        if(seconds!==undefined){
          const row=sequence[i/EMBER]
          if(i<monumentEnd)data[k+3]*=.784+.342*exhibit(row,seconds)
          else{
            const j=5*((i-monumentEnd)/EMBER)
            const mix=switchPlate(row,seconds,reverse[j])
            if(mix>.0001){
              // Interpolate irradiance, then recover a unit-luma hue.
              const old=(1-mix)*data[k+3],next=mix*reverse[j+1]
              const energy=old+next
              for(let channel=0;channel<3;channel++)data[k+4+channel]=
                (old*data[k+4+channel]+next*reverse[j+2+channel])/Math.max(energy,1.e-8)
              // At the shutter midpoint the logo, frame and diffuser
              // remain live but the panel contributes much less light.
              data[k+3]=energy*(1-2.2*mix*(1-mix))
            }
          }
        }
        const fade=Math.min(1,3*(1-d2/(reach*reach)))
        data[k+3]*=fade*(.83+.17*night)
        k+=EMBER
      }
      source.count=k/EMBER
    }
  }
}
