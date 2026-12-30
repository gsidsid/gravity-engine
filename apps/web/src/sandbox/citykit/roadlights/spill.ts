import { EMBER } from '../../light/embers'
import type { Lamp } from '../../light/lamps'

// A row of six apertures on one beam used to spend the available
// specular lights on the first four lenses of the nearest mast.
// Build a finite strip along its real axis. Atmospheric scatter and
// diffuse pools still receive the individual directional apertures.
type Strip={
  apertures:Float64Array, faces:number, gap:boolean,
  x:number, y:number, z:number, dx:number, dz:number,
  lo:number, hi:number, power:number, rail:boolean, r:number, g:number, b:number, radius:number
}
const empty=():Strip=>({apertures:new Float64Array(6),faces:0,gap:false,x:0,y:0,z:0,dx:0,dz:0,lo:0,hi:0,power:0,rail:false,r:0,g:0,b:0,radius:0})
// A six-head expressway span has no emitter over the median. Recognise
// the installed centres, not the width, the flux or the kind of vehicle
// beneath them. The survey order can change and the section can stretch.
function divided(b:Strip){
  if(b.faces!==6||b.rail)return false
  const half=.5*(b.hi-b.lo),mid=.5*(b.lo+b.hi)
  if(half<.679*9.987||half>10.014)return false
  let mask=0
  for(const v of b.apertures){
    const station=(v-mid)*9.987/half,radial=Math.abs(station)
    const tier=radial<4.3075?0:radial<8.061?1:2
    if(Math.abs(radial-(tier===0?2.48:tier===1?6.135:9.987))>.028)return false
    mask|=1<<(tier+(station<0?3:0))
  }
  return mask===63
}

export function lanePools(){
  const banks=[empty(),empty(),empty(),empty()]
  let count=0

  function survey(data:Float32Array,n:number,eye:{x:number,y:number,z:number}){
    count=0
    // Entries are already sorted by apparent power. A negative beat
    // identifies a fixed downward street optic. Zero is a normal panel.
    for(let i=0;i<n*EMBER;i+=EMBER){
      if(data[i+11]>=0)continue
      const x=data[i],y=data[i+1],z=data[i+2],power=data[i+3]
      if(power<2100||y<eye.y-72||(x-eye.x)**2+(z-eye.z)**2>112*112)continue
      const a=data[i+8],b=data[i+10],length=Math.hypot(a,b)
      if(length<.01)continue
      // A transverse flood head has three lenses along the traffic axis,
      // all aimed inwards. The reflected strip follows the rail instead
      // of the beam. Keep the beam direction for atmospheric scattering.
      const across=data[i+11]<-1.5
      const dx=(across?b:a)/length,dz=(across?-a:b)/length
      let j=0,t=0
      for(;j<count;j++){
        const bank=banks[j],u=x-bank.x,v=z-bank.z
        if(bank.rail!==across||Math.abs(y-bank.y)>.38||Math.abs(bank.dx*dz-bank.dz*dx)>.049)continue
        if(Math.abs(u*bank.dz-v*bank.dx)>.69)continue
        t=u*bank.dx+v*bank.dz
        if(Math.max(bank.hi,t)-Math.min(bank.lo,t)<=23)break
      }
      if(j===count){
        if(j===banks.length)continue
        const bank=banks[count++]
        bank.x=x;bank.y=y;bank.z=z;bank.dx=dx;bank.dz=dz;bank.rail=across
        bank.lo=bank.hi=t=0
        bank.faces=0
        bank.power=bank.r=bank.g=bank.b=bank.radius=0
      }
      const bank=banks[j]
      if(bank.faces<6)bank.apertures[bank.faces]=t
      bank.faces++
      bank.lo=Math.min(bank.lo,t)
      bank.hi=Math.max(bank.hi,t)
      bank.power+=power
      bank.r+=power*data[i+4]
      bank.g+=power*data[i+5]
      bank.b+=power*data[i+6]
      bank.radius=Math.max(bank.radius,data[i+7])
    }
    for(let j=0;j<count;j++)banks[j].gap=divided(banks[j])
  }

  function light(lamps:Lamp[],m:ArrayLike<number>,curve:number,sun:number,pooled:boolean){
    // These slots can revert to ordinary shop and public lights.
    for(let j=0;j<lamps.length;j++)lamps[j].splitMedian=false
    const night=Math.max(0,Math.min(1,(.06-sun)/.114))
    if(!night)return 0
    // Keep a direct footprint when the atmosphere has no lamp atlas
    // yet. Once available its diffuse part supplies most of the fill.
    const scale=(pooled?.0036:.0061)*night
    for(let j=0;j<count;j++){
      const b=banks[j],lamp=lamps[j]
      const dx=b.dx*m[0]+b.dz*m[8],dz=b.dx*m[2]+b.dz*m[10]
      const x=b.x*m[0]+b.z*m[8]+m[12],y=b.y+m[13],z=b.x*m[2]+b.z*m[10]+m[14]
      const edge=.45*b.radius
      const u=x+dx*(b.lo-edge),v=z+dz*(b.lo-edge)
      const p=x+dx*(b.hi+edge),q=z+dz*(b.hi+edge)
      lamp.from.set(u,y-curve*(u*u+v*v),v)
      lamp.to.set(p,y-curve*(p*p+q*q),q)
      lamp.shielded=true
      lamp.splitMedian=b.gap
      lamp.radius=Math.max(.27,b.radius*.73)
      // The broad-beam rail optics must overlap even across a two-way
      // merge. Preserve their peak intensity and the shield cut-off.
      lamp.reach=Math.min(54,11.5+(b.rail?.181:.123)*Math.sqrt(b.power))
      lamp.color[0]=scale*b.r
      lamp.color[1]=scale*b.g
      lamp.color[2]=scale*b.b
    }
    return count
  }
  return {survey,light}
}
