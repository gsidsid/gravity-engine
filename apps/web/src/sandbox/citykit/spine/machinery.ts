import { type Coating, type V } from '../../vessel/geometry'
import { up, down, ink } from '../../urban/admiralty/works'
import type { Bay } from './bays'

type Pocket = {
  f: Bay
  at: (x: number,y: number,z: number)=>V
  width: number
  height: number
  depth: number
}

/** A brake-formed sleeve, seated through the back of the well. Two
 * clipped edges remain visible under each transverse locking strap. */
function sleeve(p: Pocket,x: number,y: number,l: number,r: number,
  half: number,reach: number,m: Coating) {
  const {f,at,width}=p
  const {d,n}=f
  const bevel=Math.min(.347*half,.31*reach/width)
  const row=(u: number,v: number)=>[
    at(u-half,v,-.057),at(u-half,v,reach-bevel*width),at(u-half+bevel,v,reach),
    at(u+half-bevel,v,reach),at(u+half,v,reach-bevel*width),at(u+half,v,-.057),
  ]
  const a=row(x,l),b=row(y,r)
  d.t.face(a,ink,down)
  d.t.face(b,d.lip,up)
  d.quad(d.p.frame,a[0],b[0],b[1],a[1],f.opposite)
  d.quad(d.spine,a[1],b[1],b[2],a[2],n)
  d.quad(m,a[2],b[2],b[3],a[3],n)
  d.quad(d.lip,a[3],b[3],b[4],a[4],n)
  d.quad(d.p.frame,a[4],b[4],b[5],a[5],f.tangent)
}

/** Full-depth hood with a sloping pressure face and a closed lower
 * return. A side view shows a solid blade section instead of a card. */
function cowl(p: Pocket,x: number,y: number,a: number,b: number,
  reach: number,m: Coating) {
  const {at,f}=p
  const {d}=f
  const face=b-(b-a)*.328
  const row=(u: number)=>[
    at(u,a,0),at(u,a,reach*.782),at(u,face,reach),at(u,b,0),
  ]
  const l=row(x),r=row(y)
  d.quad(ink,l[0],r[0],r[1],l[1],down)
  d.quad(m,l[1],r[1],r[2],l[2],f.n)
  d.quad(d.lip,l[2],r[2],r[3],l[3],f.n)
  d.t.face(l,d.spine,f.opposite)
  d.t.face(r,d.p.frame,f.tangent)
}

function machinery(p: Pocket,kind: number) {
  const {f,width,height,depth}=p
  const {d,key}=f
  const {mid,fine}=d
  if(kind===2) {
    // Thick alternating intake cheeks. The stagger leaves one common
    // vertical route for the louvre linkage, outside the pressure path.
    const n=Math.max(2,Math.min(fine?10:mid?6:2,Math.round(height/(d.dry?8.76:6.12))))
    if(mid)sleeve(p,.105,.105,.019,.982,.052,depth*.531,d.service)
    for(let i=0;i<n;i++){
      const l=(i+.109)/n,r=(i+(i%3===1?.827:.67))/n
      const x=mid?.189:.059
      cowl(p,x,i%2?.84:.955,l,r,depth*(i%3===0?.86:.642),i%3===0?d.p.frame:d.spine)
    }
    return
  }
  const cold=d.ice
  const strength=depth*.637
  if(kind===1){
    // Lift path with inclined thrust frames, carried to the seam
    // between adjacent pressure floors. Windward stations have a
    // shield plate, while the valley frame exposes its guide shoes.
    sleeve(p,.223,.223,.017,.983,.136,strength,cold?d.lip:d.service)
    const total=mid?Math.max(2,Math.min(5,Math.round(height/22))):1
    for(let i=0;i<total;i++){
      const l=(i+.071)/total,r=(i+.943)/total
      const start=(i+key)%2?.468:.797,end=1.265-start
      sleeve(p,start,end,l,r,.093,depth*.532,d.spine)
    }
    if(cold&&mid)cowl(p,.326,.956,.598,.826,depth*.816,d.p.frame)
  } else {
    // Paired mains return to different levels. The thinner line crosses
    // a relief joint and the heavy line is held by a thrust bearing.
    sleeve(p,.304,.304,.016,.977,.174,strength,d.service)
    sleeve(p,.713,.713,.033,.966,.117,depth*.487,d.lip)
    if(mid){
      const at=(x: number,y: number,reach: number)=>p.at(x,y,reach)
      const h=Math.min(.036,1.187/height),index=(key%3)*.109+.313
      const a=at(.189,index-h,strength+.096),b=at(.413,index-h,strength+.096)
      const c=at(.413,index+h,strength+.096),e=at(.189,index+h,strength+.096)
      d.quad(d.p.frame,a,b,c,e,f.n)
      d.quad(d.lip,c,e,at(.189,index+h,strength),at(.413,index+h,strength),up)
      d.quad(ink,a,b,at(.413,index-h,strength),at(.189,index-h,strength),down)
      d.quad(d.spine,a,e,at(.189,index+h,strength),at(.189,index-h,strength),f.opposite)
      d.quad(d.spine,b,c,at(.413,index+h,strength),at(.413,index-h,strength),f.tangent)
    }
  }
  if(!mid)return
  const n=Math.max(1,Math.min(5,Math.round(height/19)))
  for(let i=0;i<n;i++){
    const h=Math.min(.126/n,1.538/height)/2
    const y=(i+(key%2?.273:.724))/n
    cowl(p,.041,.963,y-h,y+h,depth*.803,i===0?d.spine:d.p.frame)
    if(!fine)continue
    for(const x of [.109,.881]){
      const r=Math.min(.291,width*.042,h*height*.396)
      const a=p.at(x,y,depth*.632),b=p.at(x,y,depth*.921)
      d.t.pipe(d.lip,a,b,r,6)
    }
  }
}

/** A chamfered opening with its own pressure liner. Walls are drawn
 * around the opening. The pocket, not a black overlay, casts the shadow.
 * The station parameter keeps the machine inside with a reverse taper. */
export function machineRoom(f: Bay,kind: number,paint: Coating) {
  const {d,w,h,key,station,n}=f
  const x=key%2===1?.119:.216,y=key%2===1?.789:.881
  const base=h*(kind===2?.216:.112),head=h*(kind===1?.832:.924)
  const span=(y-x)*w
  const cut=Math.min(span*.139,(head-base)*.117,4.31)
  const dx=cut/w
  const depth=Math.min(span*(d.dry?.429:.346),h*.264,kind===2?8.12:11.44)
  const rim=(q: number,z: number)=>{
    const a=x+q/w,b=y-q/w,l=base+q,r=head-q
    const s=cut-(2-Math.SQRT2)*q
    return [station(a+s/w,l,z),station(b-s/w,l,z),station(b,l+s,z),station(b,r-s,z),
      station(b-s/w,r,z),station(a+s/w,r,z),station(a,r-s,z),station(a,l+s,z)]
  }
  const outline=[station(0,0),station(1,0),station(1,h),station(0,h)]
  const mouth=rim(0,0),inner=d.mid?rim(cut*.412,cut*.412):mouth
  const width=span-2*cut,height=head-base-2*cut
  const at=(u: number,t: number,z: number)=>station(x+dx+width*u/w,base+cut+t*height,depth-z)
  const rear=[at(0,0,0),at(1,0,0),at(1,1,0),at(0,1,0)]
  for(let i=0;i<4;i++){
    const j=(i+1)%4,k=2*i
    const coat=i===2?d.spine:paint
    d.quad(coat,outline[i],outline[j],mouth[k+1],mouth[k],n)
    d.t.face([outline[j],mouth[k+1],mouth[2*j]],coat,n)
    d.quad(i===0?d.lip:d.p.frame,inner[k],inner[k+1],rear[j],rear[i],n)
    d.t.face([inner[k+1],inner[2*j],rear[j]],ink,n)
  }
  if(d.mid)for(let i=0;i<8;i++){
    const j=(i+1)%8
    d.quad(i===4?ink:i%2?d.spine:d.lip,mouth[i],mouth[j],inner[j],inner[i],n)
  }
  d.t.face(rear,ink,n)
  machinery({f,at,width,height,depth},kind)
}
