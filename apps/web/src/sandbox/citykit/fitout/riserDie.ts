import { metal } from '../../port/metalwork'
import { Y, type V, type Coating } from '../../vessel/geometry'
import type { Bearing } from './supports'
import { cheek } from './pierSide'
import { iron, nickel } from './supportsKit'

const chip=metal.grit(0x654d3c),zinc=metal.satin(0x877b68),porcelain=metal.ceramic(0xc1b899)
const soot=metal.grit(0x303333),oxide=metal.grit(0x79432e)

// A service face is dimensioned from one of the two structural cheeks.
// Axis x runs out of the enclosure. Latches, contact pins and the
// recessed bore share this datum, including on the opposite hand.
export function riserDie(a:Bearing,s:number) {
  const {t}=a,side=cheek(a,s),{point,block,boss}=side
  const face:V=[s,0,0],r:V=[0,0,s]
  const turn=(m:Coating,y:number,z:number,ring:[number,number][],steps=12)=>
    t.turn(m,point(0,y,z),ring,steps,[face,Y,r])
  const captive=(x:number,y:number,z:number,k:number)=>{
    boss(nickel,x-k*.53,x+k*.25,y,z,k,6)
    block(iron,x+k*.32,y,z,k*1.19,k*.312,k*.224)
  }
  // Raised enamel has broken back to primer on the traffic side. A
  // softer oxide edge falls below the bare zinc. Both enter the skin.
  const peel=(x:number,y:number,z:number,u:number,w:number,wet=false)=>{
    const p=(i:number,j:number,d:number)=>point(x+.003*d,y+i*u,z+j*w)
    const l=p(.44,-.51,-.41),m=p(.39,-.213,.91),q=p(.51,.12,.71)
    const b=p(.16,-.12,1),e=p(.29,.47,-.5),tail=p(-.5,-.18,-.23)
    t.face([l,m,b],chip,face)
    t.face([m,q,b],zinc,face)
    t.face([b,q,e],wet?soot:chip,face)
    t.face([l,b,tail],wet?soot:oxide,face)
    t.face([tail,b,p(-.064,.014,.56)],chip,face)
  }
  // Enamel proof-of-service token with a punched keyway. The shape is
  // the fixture identity. A brass retaining pin sits on the free end.
  const token=(x:number,y:number,z:number,wet=false)=>{
    block(iron,x,y,z,.158,.091,.011)
    const p=(i:number,j:number,d:number)=>point(x+d,y+i,z+j)
    const contact=(i:number,j:number,k:number,l:number,m:Coating)=>{
      t.face([p(i,j,.004),p(i,l,.009),p(k,l,.009),p(k,j,.004)],m,face)
    }
    const ink=wet?metal.enamel(0x889e88):metal.enamel(0xc18a4f)
    contact(-.032,-.068,.032,-.029,ink)
    contact(.013,-.03,.031,.017,porcelain)
    contact(-.021,-.028,-.006,.006,porcelain)
    boss(zinc,x+.004,x+.012,y,z+.051,.016,8)
  }
  return {...side,turn,captive,peel,token}
}
