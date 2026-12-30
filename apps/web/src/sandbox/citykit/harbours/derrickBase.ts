import type { Yard } from '../../urban/admiralty/works'
import { X, Y, Z } from '../../vessel/geometry'
import { interval, type Volume } from './plan'
import { seat, coat, web, pier } from '../summits/section'
import { hood } from '../summits/duct'
import { casting } from '../summits/copperCast'
import { lower, lift } from './derrickLift'
import { trestle, trestleBoxes } from './derrickPiers'
import { armour, blue, brass, carbon, machined, oxide, run, side, steps, studs, soot, wear, webSteel,
  wheel, white, z0 } from './derrickStock'

const station=(s:number)=>z0+s*77
export function baseBoxes() {
  const out:Volume[]=[]
  for(const x of run){
    out.push(interval(x-7,x+7,-462,318,12,16.5))
    for(const z of [-451,307])out.push(interval(x-6.72,x+6.72,z-9.14,z+9.14,13,27))
    for(const s of [-1,1]){
      const z=station(s)
      out.push(interval(x-16.6,x+16.6,z-34,z+34,15.56,54))
      out.push(interval(x-25,x+25,z-23,z+23,38,lower+222))
    }
    // Keep the service route under the end truck clear between its legs.
    out.push(interval(x-22,x+22,z0-79,z0+79,128,219))
    out.push(...trestleBoxes(x))
    out.push(interval(x-61,x+61,z0-95,z0+95,lower+197,lower+253))
  }
  return out
}

function rail(d:Yard,x:number) {
  seat(d,webSteel,[x-6.89,x+6.89,12,13.35,-462,318],1.37)
  seat(d,carbon,[x-1.36,x+1.36,13.17,15.3,-461.65,317.65])
  seat(d,machined,[x-2.48,x+2.48,15.08,16.42,-461.46,317.46],.48)
  for(const q of [-1,1]){
    const z=q<0?-451:307
    seat(d,oxide,[x-5.93,x+5.93,13.16,25.13,z-5.44,z+5.44],1.24)
    const u=z-q*6.02
    seat(d,soot,[x-4.32,x+4.32,17.11,23.69,u-2,u+2],.67)
    seat(d,brass,[x-4.26,x+4.26,24.98,25.57,z-4.28,z+4.28],.84)
    if(!d.mid)continue
    const a=x+q*3.61
    for(let j=0;j<27;j++){
      const t=-428+j*27.37
      seat(d,ironClamp(j),[a-2.41,a+2.41,13.26,14.27,t-.91,t+.91],.34)
      if(d.fine)seat(d,machined,[a-.51,a+.51,14.18,14.74,t-.54,t+.54],.27)
    }
  }
}
const ironClamp=(j:number)=>j%6===1?wear:carbon

// Four equalising carriages with twenty flanged wheel assemblies. The
// outer frame picks up the real axle, leaving a view of the rail beneath.
function bogie(d:Yard,x:number,z:number) {
  // Allow 315 mm between flange tips, including each axle collar.
  const pitch=12.21
  for(let i=-2;i<=2;i++)wheel(d,x,21.63,z+pitch*i,5.24,true,carbon)
  for(const s of [-1,1]){
    const t=x+s*4.97
    side(d,webSteel,t,1.74,[[z-30,22.38],[z-26,18.38],[z+26,18.38],
      [z+30,22.38],[z+30,32.5],[z-30,32.5]])
    for(let i=-2;i<=2;i++){
      const j=z+pitch*i
      d.t.pipe(wear,[t,21.63,j],[t+s*2.83,21.63,j],2.77,steps(d))
      if(d.mid)d.t.pipe(machined,[t+s*2.66,21.63,j],[t+s*3.23,21.63,j],1.29,steps(d))
    }
    const u=x+s*8.47
    seat(d,blue,[u-2.92,u+2.92,24.14,32.95,z-23.45,z+23.45],1.97)
    seat(d,wear,[u-2.71,u+2.71,31.77,34.64,z-19.92,z+19.92],1.13)
    if(!d.mid)continue
    for(let i=-1;i<=1;i++){
      const j=z+12.27*i
      seat(d,i===0?oxide:armour,[u-1.47,u+1.47,34.47,35.45,j-4.63,j+4.63],.91)
    }
  }
  seat(d,carbon,[x-9.4,x+9.4,30.91,37.64,z-31.29,z+31.29],3)
  seat(d,wear,[x-14.36,x+14.36,37.13,42.43,z-27.91,z+27.91],2.67)
  for(const q of [-1,1]){
    const u=z+29.17*q
    seat(d,oxide,[x-5.16,x+5.16,26.64,33.76,u-3.41,u+3.41],1.48)
    const a=u+3.49*q
    coat(d,white,[x-2.61,x+2.61,28.84,29.49,a-.26,a+.26])
  }
}

function leg(d:Yard,x:number,z:number,fixed:boolean) {
  const s=Math.sign(z-z0),r=fixed?17.85:15.52
  seat(d,webSteel,[x-16.18,x+16.18,42.17,53.2,z-21,z+21],3.71)
  pier(d,fixed?blue:oxide,[x-r,x+r,52.97,fixed?218.74:205.38,z-16.46,z+16.46],3.8,1.48)
  for(const a of [-1,1]){
    const t=x+a*r
    seat(d,carbon,[t-2.31,t+2.31,57.47,201.46,z-13.28,z+13.28],1.47)
    const q=t+a*2.39
    seat(d,wear,[q-.71,q+.71,66.37,192.31,z-9.14,z+9.14],.42)
    if(!d.mid)continue
    for(let i=0;i<4;i++){
      const h=72.44+i*37.66
      seat(d,i===0?brass:blue,[q-1.19,q+1.19,h-2.87,h+2.87,z-10.12,z+10.12],.94)
    }
  }
  const v=z+16.46*s
  casting(d,armour,x,65.71,192.18,19.46,v-s*.38,v+s*4.3,4.46,.79)
  const y=v+s*4.43
  coat(d,carbon,[x-4.28,x+4.28,72.63,184.34,y-.42,y+.42],2.67)
  if(s>0)hood(d,x,181.16,y+.42,6.21)
  if(!d.mid)return
  for(const h of [77,119,167]){
    coat(d,wear,[x-3.46,x+3.46,h-4.34,h+4.34,y-.69,y+.69],.61)
    if(s>0)studs(d,x,h,y+.69,4.7,6.2)
  }
}

function rigid(d:Yard,x:number) {
  const head=lift(d,lower)
  // Full-depth V braces leave a real opening for vehicles at grade.
  seat(d,carbon,[x-14.33,x+14.33,128.41,139.97,z0-76.11,z0+76.11],3.61)
  for(const s of [-1,1]){
    const a=z0+s*64
    side(d,blue,x,21.21,[[z0+s*10-7.64,145],[z0+s*10+7.64,145],[a+7.64,199],[a-7.64,199]])
    if(s===1)side(d,webSteel,x,29.64,[[z0-11.46,134.4],[z0+11.46,134.4],[z0+11.46,144.11],
      [z0+5.62,149.95],[z0-5.62,149.95],[z0-11.46,144.11]])
    const z=station(s)
    for(const t of [-1,1]){
      const p=x+t*11.72
      const v=[[z0+s*10-1.74,145.61],[z0+s*10+1.74,145.61],[a+1.74,199.61],[a-1.74,199.61]] as [number,number][]
      side(d,wear,p,2.74,v)
    }
    for(const t of [-1,1]){
      const a=x+t*10
      const path:[number,number][]=[[a,197.48],[a+t*9,197.48],[a+t*48,236.48],[a,236.48]]
      web(head,webSteel,t>0?path:path.reverse(),z-11.04,z+11.04)
    }
  }
  seat(head,blue,[x-48.27,x+48.27,218.18,248.27,z0-93.11,z0+93.11],8.64)
  for(const s of [-1,1]){
    const v=x+s*38.21
    seat(head,wear,[v-4.74,v+4.74,246.33,251.93,z0-76.83,z0+76.83],1.37)
  }
}

function rocker(base:Yard,x:number) {
  // Thermal expansion of the long bridge is taken at this end. The
  // gudgeon pins have their own races, thrust pads and retaining keys.
  seat(base,webSteel,[x-17.12,x+17.12,169.13,184.7,z0-73,z0+73],3.73)
  const d=lift(base,lower)
  for(const s of [-1,1]){
    const v=z0+s*61.18
    const path:[number,number][]=[[x-16.11,197.51],[x+16.11,197.51],[x+28.33,209.73],
      [x+28.33,227.11],[x-28.33,227.11],[x-28.33,209.73]]
    web(d,carbon,path,v-24.72,v+24.72)
    seat(d,armour,[x-35.43,x+35.43,225.97,246.83,v-25.2,v+25.2],4.71)
    const n=d.fine?32:d.mid?24:16
    const f=v+s*23.84
    d.t.turn(blue,[x,219.16,f],[[0,15.22],[2.86,15.22],[4.43,13.65],[4.43,0]],n,[s>0?Z:[0,0,-1],X,s>0?Y:[0,-1,0]])
    d.t.pipe(wear,[x,219.16,f+s*4.16],[x,219.16,f+s*7.12],9.71,n)
    d.t.pipe(oxide,[x,219.16,f+s*6.91],[x,219.16,f+s*7.54],6.7,n)
    if(!d.mid)continue
    for(let i=0;i<8;i++){
      const u=x+11.6*Math.cos(i*Math.PI/4),y=219.16+11.6*Math.sin(i*Math.PI/4)
      d.t.pipe(machined,[u,y,f+s*4.28],[u,y,f+s*5.38],.78,12)
    }
  }
  seat(d,blue,[x-19.46,x+19.46,238.47,248.66,z0-62.82,z0+62.82],2.51)

}

export function towers(d:Yard) {
  for(const x of run){
    rail(d,x)
    for(const s of [-1,1]){
      const z=station(s)
      bogie(d,x,z)
      leg(d,x,z,x===run[0])
    }
    trestle(d,x)
    if(x===run[0])rigid(d,x)
    else rocker(d,x)
  }
}
