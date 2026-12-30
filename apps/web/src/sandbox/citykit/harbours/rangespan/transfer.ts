import { type Yard, sides, ink, rib } from '../../../urban/admiralty/works'
import { lamp, legend, pad, slab } from '../../fabric/armour'
import { fir, nickel, porcelain, sight, tread } from '../lofts/fabric'
import { returnWall } from '../reveal'
import { access, ice, lights, soot, strake } from './joinery'

// Four 20-riser flights from the platform to the upper lift lobby. A
// continuous folded steel pan and three landings survive at long range.
// Rises and runs are measured from the same walking surface as the cars.
function flights(d:Yard,walk:number,z:number) {
  const {box,t,mid,fine}=d
  const stations:[number,number,number,number,number,number][]=[]
  for(let i=0;i<4;i++){
    const x=2381.3+i*8.55, y=walk+i*3.4
    stations.push([x,.345,3.265,.087,y-.46,z],[x+6.4,.345,3.265,.087,y+2.94,z])
    if(!mid)continue
    for(let j=0;j<20;j++){
      const u=x+.16+.32*j,h=y+.17*(j+1)
      box(j===0?tread:ice,u,h-.181,z,.316,.362,6.635)
      if(fine)box(j%5===0?sight:nickel,u-.109,h-.004,z,.043,.033,6.49)
      if(j%4===0||j===19)for(const s of sides)
        box(fir,u,h+.518,z+3.1*s,.097,1.254,.096)
    }
    box(tread,x+7.475,y+3.2965,z,2.145,.207,6.651)
    for(const s of sides){
      const q=z+3.1*s
      t.pipe(nickel,[x,y+1.17,q],[x+6.4,y+4.57,q],.056,8)
      t.pipe(nickel,[x+6.4,y+4.57,q],[x+8.55,y+4.57,q],.056,8)
      box(fir,x+7.27,y+3.954,q,.098,1.291,.098)
    }
  }
  stations.push([2415.5,.345,3.265,.087,walk+13.14,z])
  t.loft(soot,stations)
}

// The enclosed crossing meets the east side of the upper metro turnout.
// Its underside clears a Glacier coach roof by nearly four metres.
// Through passengers can enter the lift directly from the level walk.
export function transfer(d:Yard,walk:number) {
  const {box,mid}=d
  const x=2429,z=-1102,h=walk+13.6
  pad(d,x,-1143,27,96,334.71,h,2.71,soot,.21)
  pad(d,x,-1143,22,92,h-.21,344.7,2.11,rib,.16)
  pad(d,x,-1143,26,94,344.51,346.62,2.81,porcelain,.31)
  for(const s of [-1,1] as const){
    const side=returnWall(d,x+s*11,-1143,s)
    lights(side,0,340.84,.21,51.77,5.37,true)
    side.box(strake,0,337.49,.13,56,.76,.97)
    side.box(sight,0,337.34,.63,49,.18,.19)
    if(mid)for(let i=-3;i<=3;i++)side.box(nickel,i*8.5,340.93,.44,.48,8.11,1.63)
  }
  pad(d,x,z,30,21,walk-.1,327.25,2.3,strake,.27)
  pad(d,x,z,28,19,326.91,345.17,2.1,d.spine,.28)
  pad(d,x,z,31,22,344.94,348.91,3.1,fir,.41)
  slab(d,[x,346.97,23,2.97,.59],-1091.15,-1090.76,ink,.12)
  legend(d,'METRO',x,346.97,-1090.737,14.93,2.16,sight)
  lights(d,x,336.15,-1092.28,19.66,13.1,true)
  box(lamp,x,326.63,-1091.42,21,.24,.57)
  flights(d,walk,z)
  if(!mid)return
  access(returnWall(d,x-14,z,-1),0,h,0,'L2')
  const entry=returnWall(d,x+15,z)
  for(const s of sides)access(entry,s*4.2,walk,0,'L1')
}
