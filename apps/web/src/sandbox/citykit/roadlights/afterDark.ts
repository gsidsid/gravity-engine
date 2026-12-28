import type { Scene } from '@babylonjs/core/scene'
import type { Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector'
import type { Effect } from '@babylonjs/core/Materials/effect'
import type { Ward } from '../../urban/chart'
import type { Air } from '../../light/haze'
import { fall } from '../../land/curve'
import type { activeColumn } from '../glazing/air'

// The sky has already projected the apparent, topocentric lunar position
// into the camera world's axes. Do not approximate it as opposite the sun
// or advance a second clock. A ringed-world or hidden sky publishes none.
const moons=new WeakMap<Scene,{disk:Vector4,frame:number}>()
export function projectMoon(scene:Scene,disk:Vector4){
  let entry=moons.get(scene)
  if(!entry)moons.set(scene,entry={disk,frame:0})
  entry.disk=disk
  entry.frame=scene.getFrameId()
}
const sat=(v:number)=>Math.min(1,Math.max(0,v))
const cubic=(v:number)=>sat(v)**2*(3-2*sat(v))
export function dusk(sunHeight:number){
  return cubic((.018-sunHeight)/.137)
}

// The visual brightness curve of the lunar disk is strongly peaked at
// full phase. Phase angle in degrees, followed by extinction at the
// apparent altitude and the same cloud and precipitation as the lamps.
export function moonStrength(sun:Pick<Vector3,'x'|'y'|'z'>,d:Pick<Vector4,'x'|'y'|'z'|'w'>,
    air:Pick<Air,'cloud'|'precipitation'|'sunshine'>){
  if(d.y<=0||d.w<=0||sun.y>=.018)return 0
  const cos=Math.min(1,Math.max(-1,-(sun.x*d.x+sun.y*d.y+sun.z*d.z)))
  const angle=Math.acos(cos)*180/Math.PI
  const phase=Math.pow(10,-.4*(.026*angle+4e-9*angle**4))*cubic((180-angle)/17)
  const zenith=Math.exp(.15*(1-1/Math.max(.01,d.y)))
  const clouds=(1-.97*sat(air.cloud)**2.4)*(1-.85*sat(air.precipitation))
  const size=Math.min(1.35,(d.w/.00453)**2)
  // Scene units after dark adaptation, still weaker than one kerb lamp.
  return .041*dusk(sun.y)*phase*zenith*size*clouds*sat(air.sunshine)
}

// A cloud deck sees districts, not individual windows. Keep four broad
// source volumes in the local chart, measured from built area, activity
// and street elevation. They retain their positions as blocks stream out.
type Quarter={x:number,y:number,z:number,weight:number,xx:number,zz:number}
export function districts(wards:readonly Ward[]){
  const q:Quarter[]=Array.from({length:4},()=>({x:0,y:0,z:0,weight:0,xx:0,zz:0}))
  for(const w of wards){
    const [x,z,u,v,h]=w
    if(!w[9]||Math.abs(x)>24500||Math.abs(z)>24500)continue
    const s=q[+(x>0)+2*+(z>0)]
    const mass=Math.min(u*v*4,900*w[9]+3300)
    s.x+=x*mass;s.z+=z*mass;s.y+=h*mass
    s.xx+=x*x*mass;s.zz+=z*z*mass;s.weight+=mass
  }
  const total=q.reduce((a,b)=>a+b.weight,0)
  return q.map(({x,y,z,xx,zz,weight})=>{
    const s=1/Math.max(1,weight)
    const spread=(xx+zz)*s-(x*x+z*z)*s*s
    const radius=Math.max(1050,Math.min(9100,Math.sqrt(Math.max(0,spread))*1.41))
    return {x:x*s,y:y*s,z:z*s,radius,power:Math.sqrt(weight/Math.max(1,total))}
  })
}

export const eveningNames=['lunar','urbanNight','afterglow','wardSky','wardPower']
export class Evening {
  private readonly sky=new Float32Array(16)
  private readonly energy=new Float32Array(4)
  readonly disk=new Float32Array(4)
  readonly scattering=new Float32Array(4)
  private readonly tint=new Float32Array(4)
  measure(scene:Scene,sun:Vector3,air:Air,share:number,column:ReturnType<typeof activeColumn>){
    const value=(column?.amount??0)*dusk(sun.y)*sat(share)
    const m=moons.get(scene)
    this.scattering[0]=value
    this.disk[3]=0
    if(!column||value<=0)return
    const theme=column.theme
    const vapor=.32+.68*sat(6500/Math.max(1,air.sight_m))
    this.scattering[1]=3.912/Math.max(5,air.sight_m)
    this.scattering[2]=sat(air.cloud)
    this.scattering[3]=sat(air.precipitation)
    if(m&&scene.getFrameId()-m.frame<=2){
      const d=m.disk
      this.disk[0]=d.x;this.disk[1]=d.y;this.disk[2]=d.z
      this.disk[3]=column.amount*sat(share)*moonStrength(sun,d,air)
    }
    // White shop lamps, sodium discharge and sky return from snow all
    // contribute. The colour is linear. Preserve the dark zenith.
    this.tint[0]=theme==='ice'?.71:theme==='alpine'?.99:1.21
    this.tint[1]=theme==='ice'?.96:theme==='alpine'?.821:.722
    this.tint[2]=theme==='ice'?1.24:theme==='alpine'?.708:.447
    this.tint[3]=.0085+.012*vapor+.014*sat(air.cloud)
    const transform=column.root.getWorldMatrix().m
    for(let i=0;i<4;i++){
      const a=column.centres[i],j=4*i
      if(!a){this.energy[i]=0;this.sky[j+3]=1;continue}
      const x=a.x*transform[0]+a.z*transform[8]+transform[12]
      const z=a.x*transform[2]+a.z*transform[10]+transform[14]
      this.sky[j]=x
      this.sky[j+1]=a.y+transform[13]+225-fall(Math.hypot(x,z))
      this.sky[j+2]=z
      this.sky[j+3]=1/a.radius
      this.energy[i]=a.power
    }
  }
  bind(effect:Effect,trace=false) {
    effect.setFloat4('lunar',this.disk[0],this.disk[1],this.disk[2],this.disk[3])
    const haze=this.scattering
    effect.setFloat4('urbanNight',haze[0],haze[1],haze[2],haze[3])
    if(trace||!haze[0])return
    effect.setFloat4('afterglow',this.tint[0],this.tint[1],this.tint[2],this.tint[3])
    effect.setFloatArray4('wardSky',this.sky)
    effect.setFloat4('wardPower',this.energy[0],this.energy[1],this.energy[2],this.energy[3])
  }
}
