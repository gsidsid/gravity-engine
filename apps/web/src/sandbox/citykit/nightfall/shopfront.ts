import type {Mesh} from '@babylonjs/core/Meshes/mesh'
import { EMBER } from '../../light/embers.ts'
import { roomLights, type Face } from '../../light/rooms.ts'
import { dusk } from '../roadlights/afterDark.ts'

type Point={x:number,y:number,z:number}
type V=Face['across']
type Table={data:Float32Array,count:number}
type Place=(matrix:Float32Array,offset:number,eye:Point)=>void
export type Shopfronts=ReturnType<typeof shopfronts>

// A display is already visible in the glass shader. Use its actual lit area
// to illuminate the pavement, without introducing a second visible bulb.
// No additional draw, sampler or street slots. Even a mall can occupy at
// most twenty of the existing 480 slots, none at the expense of road optics.
const capacity=20, far=76, clear=42
const smooth=(x:number)=>x<=0?0:x>=1?1:x*x*(3-2*x)
const mod=(x:number,n:number)=>x-n*Math.floor(x/n)
const f32=Math.fround
// Match the thin-instance offset in light/glass, including negative chart
// coordinates. The root moves as the player travels. It never seeds a room.
function seed(x:number,y:number,z:number){
  const tx=Math.floor(f32(x+.5)), tz=Math.floor(f32(f32(y+z)+.5))
  return (mod(tx,211)*13+mod(tz,199)*29)%401
}

export function shopfronts(glaze:(mesh:Mesh)=>readonly Face[]){
  const drawings=new WeakMap<Float32Array,Place>()
  const raw=new Float32Array(capacity*EMBER), saved=new Float32Array(capacity*EMBER)
  const rank=new Float64Array(capacity), floor=new Float64Array(capacity)
  const slots=new Int32Array(capacity)
  let count=0, native=0, applied=0

  function collect(eye:Point,x:number,y:number,z:number,cd:number,r:number,g:number,b:number,
    radius:number,nx:number,nz:number){
    const d2=(x-eye.x)**2+(y-eye.y)**2+(z-eye.z)**2
    if(d2>=far*far)return
    cd*=smooth((far-Math.sqrt(d2))/(far-clear))
    const score=cd/(d2+28)
    if(score<.002||(count===capacity&&score<=rank[count-1]))return
    // Bounded insertion, no district-wide candidate list or per-frame sort.
    let k=Math.min(count,capacity-1)
    while(k>0&&rank[k-1]<score)k--
    const end=Math.min(count,capacity-1)
    if(end>k){
      rank.copyWithin(k+1,k,end)
      raw.copyWithin((k+1)*EMBER,k*EMBER,end*EMBER)
    }
    rank[k]=score
    const j=k*EMBER
    raw[j]=x;raw[j+1]=y;raw[j+2]=z;raw[j+3]=cd
    raw[j+4]=r;raw[j+5]=g;raw[j+6]=b;raw[j+7]=radius
    raw[j+8]=nx;raw[j+9]=0;raw[j+10]=nz;raw[j+11]=0
    if(count<capacity)count++
  }

  function register(mesh:Mesh,fixtures:Float32Array){
    const displays=glaze(mesh).filter(f=>f.shop)
    if(!displays.length)return false
    // The chart is usually a rigid quarter turn, but some shop rows are
    // scaled. Both room grouping and pitch depend on the *placed* width.
    drawings.set(fixtures,(m,i,eye)=>{
      const x=m[i+12],y=m[i+13],z=m[i+14]
      let offset=-1
      for(const f of displays){
        const [a,h,b]=f.corner, [u,,v]=f.across
        const cy=y+a*m[i+1]+h*m[i+5]+b*m[i+9]
        if(Math.abs(cy-eye.y)>far+4)continue
        const cx=x+a*m[i]+h*m[i+4]+b*m[i+8]
        const cz=z+a*m[i+2]+h*m[i+6]+b*m[i+10]
        const ax=u*m[i]+v*m[i+8], az=u*m[i+2]+v*m[i+10]
        const dx=eye.x-cx,dz=eye.z-cz
        if(Math.abs(dx-ax*.5)>far+Math.abs(ax)*.5||Math.abs(dz-az*.5)>far+Math.abs(az)*.5)continue
        const width=Math.hypot(ax,az), height=f.up[1]*m[i+5]
        if(width<.85||height<.8||Math.abs(u*m[i+1]+v*m[i+9])>.01*width)continue
        // Across crossed with up is the shop's exterior normal. Never tilt
        // the lobe down: a tilted source leaks through its own lower wall.
        const nx=-az/width,nz=ax/width
        const front=smooth((dx*nx+dz*nz+4)/3)
        if(!front)continue
        if(offset<0)offset=seed(x,y,z)
        // Ask the room shader's CPU companion for only the lowest storey.
        // Row zero has the same hash, pitch and reveal as the full facade.
        const rise=height/Math.max(1,Math.floor(height/3.6+.5))
        const across:V=[ax,0,az],up:V=[0,rise,0]
        const wall:Face={id:f.id,shop:true,seed:f.seed,corner:[cx,cy,cz],across,up}
        for(const {at,color,area} of roomLights(wall,offset)){
          const [r,g,b]=color,lum=.2126*r+.7152*g+.0722*b
          const length=area/(rise*(rise>2.6?.8:.9))
          // A broad shop throws an elongated band. Split its flux across
          // its opening, with a soft roll-off for very bright display cases.
          const parts=length>5.5?2:1
          const radius=Math.max(.32,Math.min(1.52,.43*Math.min(rise,length/parts)))
          const cd=front*3500*(-Math.expm1(-2450*lum*area/(parts*3500)))
          for(let k=0;k<parts;k++){
            const along=((k+.5)/parts-.5)*length/width
            collect(eye,at[0]+nx*.105+ax*along,at[1],at[2]+nz*.105+az*along,
              cd,r/lum,g/lum,b/lum,radius,nx,nz)
          }
        }
      }
    })
    return true
  }

  function start(){count=applied=0}
  function lookup(key:Float32Array){return drawings.get(key)}

  // Fill vacant slots first. A full table can yield its faintest stationary
  // panels, in score order. Keep signals, marker points and lane optics.
  function reserve(set:Table,order:number[],ranks:number[]){
    native=set.count
    let tail=native-1
    for(let j=0;j<count;j++){
      const extra=native+j
      if(extra*EMBER<set.data.length){
        slots[j]=extra*EMBER
        floor[j]=.002
        continue
      }
      while(tail>=0&&(set.data[tail*EMBER+11]!==0||set.data[tail*EMBER+7]<.13))tail--
      if(tail<0){count=j;break}
      floor[j]=ranks[order[tail]/EMBER]
      slots[j]=tail--*EMBER
    }
  }

  // Restore the survey before specular ranking and curvature on the next
  // frame, also on dawn without a camera move. The four direct reflections
  // must never pick a display source as an unshielded point lamp.
  function restore(set:Table){
    set.count=native
    for(let j=0;j<applied;j++)if(slots[j]<native*EMBER){
      for(let k=0;k<EMBER;k++)set.data[slots[j]+k]=saved[j*EMBER+k]
    }
    applied=0
  }
  function light(set:Table,m:ArrayLike<number>,curve:number,sun:number){
    const level=dusk(sun)
    if(!level)return
    for(let j=0;j<count&&level*rank[j]>floor[j];j++){
      const to=slots[j],from=j*EMBER
      if(to<native*EMBER){
        for(let k=0;k<EMBER;k++)saved[from+k]=set.data[to+k]
      }else set.count++
      for(let k=0;k<EMBER;k++)set.data[to+k]=raw[from+k]
      const p=raw[from],q=raw[from+2]
      const x=p*m[0]+q*m[8]+m[12],z=p*m[2]+q*m[10]+m[14]
      set.data[to+1]=raw[from+1]-curve*(x*x+z*z)
      set.data[to+3]=raw[from+3]*level
      applied++
    }
  }
  return {register,lookup,start,reserve,restore,light}
}
