import type { Car } from '../../../urban/fleet/schedule'
import type { V } from '../../../vessel/geometry'
import { brake, diode } from '../../../motorpool/shop'
import { metal } from '../../../port/metalwork'
import { press } from './pressingDie'
import { black, obsidian, orange, red } from './die'

type Rib=[number,number,number,number]
const amber=metal.glass(0x834116),smoke=metal.glass(0x411c21)
const sleeve=metal.satin(0x777777),lip=metal.turned(0xc4baa2)

// The carrier is swept around its centre line in the lamp plane.
// The socket and both dark lands return through the back plate. The
// illuminated section owns its faces, right up to the two lens seals.
function guide(b:Car,s:number,q:number,track:Rib[],radius:number,turn=false){
  const {mid,nose}=b
  const sections=track.map(([x,y,nx,ny])=>{
    const p=(w:number,d:number):V=>[q*(x+w*nx),y+w*ny,s*(nose-d)]
    return [p(-radius-.006,.063),p(-radius-.005,.016),p(-radius-.003,.008),
      p(-radius,.005),p(radius,.005),p(radius+.003,.008),p(radius+.005,.016),
      p(radius+.006,.063)]
  })
  const hand=s*q
  if(mid){
    press(b,black,sections,hand,0,1)
    press(b,turn?amber:s>0?sleeve:smoke,sections,hand,1,2)
    press(b,turn?orange:s>0?lip:red,sections,hand,2,3)
    press(b,turn?orange:s>0?lip:red,sections,hand,4,5)
    press(b,obsidian,sections,hand,5,7)
  }else{
    const simple=sections.map(r=>[r[0],r[3],r[4],r[7]])
    press(b,black,simple,hand,0,1)
    press(b,black,simple,hand,2,3)
  }
  for(let j=1;j<sections.length;j++){
    const a=sections[j-1],c=sections[j]
    b.rig.skin(turn?0xffa431:s>0?0xe3f2ff:0xff2a19,[a[3],c[3],c[4],a[4]],
      [0,0,s],turn?9:s>0?diode:brake)
  }
  for(const i of [0,track.length-1]){
    const r=sections[i],[,,nx,ny]=track[i]
    const k=i?1:-1
    b.t.face(mid?r:[r[0],r[3],r[4],r[7]],s>0?sleeve:smoke,[q*k*ny,-k*nx,0])
  }
}

// One parking guide per side curls around the optics. The white
// element returns at the *inner* end of the headlamp. At the back
// the upper stop and its low running light form a single square hook.
// Fixed beam and halo centres are at x = ±.552 m in all three draws.
export function rivaSignal(b:Car,s:number,q:number){
  const front=s>0,n=b.fine?6:b.mid?3:1
  const curve=(x:number,y:number,angle:number,r:number):Rib[]=>{
    const ribs:Rib[]=[]
    for(let j=0;j<=n;j++){
      const a=(angle+j/n)*Math.PI*.5
      const u=Math.sin(a),v=Math.cos(a)
      ribs.push([x+r*u,y+r*v,u,v])
    }
    return ribs
  }
  if(front){
    guide(b,s,q,[[.307,.571,-1,0],...curve(.332,.6078,-1,.025),
      [.667,.6328,0,1]],.0095)
  }else{
    guide(b,s,q,[[.172,.677,0,1],...curve(.634,.655,0,.022),
      ...curve(.634,.64,1,.022),[.407,.618,0,-1]],.01)
  }
  const x=front?.735:.733
  guide(b,s,q,[[x,front?.658:.674,1,0],[x,front?.574:.583,1,0]],.017,true)
}
