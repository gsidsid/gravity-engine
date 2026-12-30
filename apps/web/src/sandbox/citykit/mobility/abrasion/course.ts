import type { Works } from '../../../port/kit'
import { type Coating, type V, Y } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import type { Bend } from '../ordinary/curvature'
import { roll, type Trace } from './places'

const hard=metal.wheelpath(0x191b1c),rubber=metal.wheelpath(0x27292a)
const hot=metal.asphalt(0x25292c),cold=metal.asphalt(0x474848)
const dust=metal.asphalt(0x5b4f43),mastic=metal.elastic(0x272624)
const mortar=metal.grit(0x3a3935)

type Strip=[left:number,right:number,coat:Coating]

/** Replace the lane between the two painted edges. Every band, even the
 * narrow crumbs of rubber, lies IN the surface and has no backing face.
 * Travel is left to right. Clip at the same bend rows as the guard. */
export function resurface(t:Works['g'],event:Trace,fine:boolean,centre:number,
  x0:number,x1:number,lo:number,hi:number,tar:Coating,track:Coating,
  offset:number,half:number,dry:boolean,curve?:Bend){
  const {seed,scar,hand:s,damage,freight}=event
  const r=(n:number)=>roll(seed,n)
  const first=s>0?x0:-x1,last=s>0?x1:-x0
  const wheel=(q:number)=>centre+q*offset
  const plain:Strip[]=[-1,1].map(q=>[wheel(q)-half,wheel(q)+half,track])
  function lay(a:number,b:number,p:Strip[],q:Strip[]=p){
    if(b<=a)return
    let x=a
    function cell(y:number){
      let z=lo,w=lo
      const m=(x-a)/(b-a),n=(y-a)/(b-a)
      const fill=(u:number,v:number,coat:Coating)=>{
        if(u>z||v>w){
          const points:V[]=[[x*s,0,z*s],[y*s,0,w*s]]
          if(v>w)points.push([y*s,0,v*s])
          if(u>z)points.push([x*s,0,u*s])
          t.face(points,coat,Y)
        }
        z=u;w=v
      }
      for(let i=0;i<p.length;i++){
        const [l,h,coat]=p[i],dl=q[i][0]-l,dh=q[i][1]-h
        fill(l+dl*m,l+dl*n,tar)
        fill(h+dh*m,h+dh*n,coat)
      }
      fill(hi,hi,tar)
      x=y
    }
    if(curve)for(const {x} of curve.rows)if(x>a&&x<b)cell(x)
    cell(b)
  }

  const scrub=scar==='scrub',patch=scar==='patch'
  const length=(last-first)*(scrub?.31+.42*r(10):patch?.108+.206*r(10):.122+.239*r(10))
  const space=last-first-length
  const start=first+space*(.12+.76*r(11)),end=start+length
  lay(first,start,plain)
  lay(end,last,plain)
  if(scrub){
    // Two distinct contact patches unload independently. The lead tyre
    // leaves an arc, the inside tyre lifts or skips during correction.
    const slide=damage==='dent'?1:r(12)<.5?-1:1
    const drift=.19+.182*r(13),correction=.06+.198*r(14)
    const gauge=(freight?.833:.779)+r(16)*.06
    const tread=(freight?.114:.08)+.028*r(17)
    const n=fine?19:10
    const section=(i:number,paint:number):Strip[]=>{
      const u=i/n,load=Math.sin(u*Math.PI)
      const mid=centre+slide*(drift*u*u-correction*Math.sin(Math.PI*u*(1.19+.23*r(15))))
      const bands:Strip[]=[]
      for(const hand of [-1,1]){
        const contact=mid+hand*gauge*(1-.033*u*u)
        const weight=.44+.62*load+.17*r(151+i*hand)
        const w=tread*weight
        const lift=roll(seed,219+hand*paint)<(hand===slide?.065:.176)
        const coat=lift?track:paint<=1||paint>n-3?rubber:hard
        if(fine){
          const margin=.049*weight
          bands.push([contact-w-margin,contact-w,track])
          if(freight){
            const rib=.023*weight
            bands.push([contact-w,contact-rib,coat],[contact-rib,contact+rib,track],
              [contact+rib,contact+w,lift?track:rubber])
          }else bands.push([contact-w,contact+w,coat])
          bands.push([contact+w,contact+w+margin,lift?tar:rubber])
        }else bands.push([contact-w,contact+w,coat])
      }
      return bands
    }
    for(let i=0;i<n;i++)lay(start+length*i/n,start+length*(i+1)/n,
      section(i,i),section(i+1,i))
    return
  }
  // A saw-cut trench over one wheel path or a sinuous hot-poured seal.
  // Leave the other path unbroken at the cut. Recycled aggregate varies
  // with the plant that supplied it and the age of the patch.
  const outside=r(18)<.61?1:-1
  const whole=plain[outside===1?0:1]
  const width=.301+.19*r(19)
  const chip=r(20)<.42?hot:dry?dust:cold
  const n=patch?(fine?7:4):(fine?16:8)
  function joint(i:number,paint:number):Strip[]{
    const u=i/n
    const use=patch?wheel(outside)+.095*(u-.5)+.036*(r(27+i)-.5):
      wheel(outside)-outside*(.21*Math.sin(4.8*u)+.14*(r(28+i)-.5))
    let bands:Strip[]
    if(patch){
      const w=width+.024*r(78+i)-(i===0||i===n?.118:0)
      const edge=i===0||i===n?.114:.048+.024*r(81+i)
      bands=[[use-w-edge,use-w,mastic],[use-w,use+w,chip],[use+w,use+w+edge,mastic]]
      if(fine&&r(177+paint)<.62)bands.push([use+w+edge,use+w+edge+.061,mortar])
    }else{
      const w=.027+.016*r(102+i)
      bands=[[use-.317,use-w,track],[use-w,use+w,mastic],[use+w,use+.317,track]]
    }
    if(outside===1)bands.unshift(whole)
    else bands.push(whole)
    return bands
  }
  for(let i=0;i<n;i++)lay(start+length*i/n,start+length*(i+1)/n,
    joint(i,i),joint(i+1,i))
}
