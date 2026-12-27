import { type V, Y } from '../../../vessel/geometry'
import { type Station, metal, plate, rect, rail, sides } from './sill'

const steel=metal.satin(0x7f8b85)
const bronze=metal.satin(0xa3815e)
const slate=metal.grit(0x3a4644)
const flint=metal.grit(0x485554)
const porcelain=metal.ceramic(0xcac5af)
const light=metal.optic(0xffdaa4)

// The two escalator flights share an inclined box girder and a median
// handrail. A 45-degree plan brings them to the sheltered end of the
// upper planter without interrupting the main cross-aisle.
export function escalator(d: Station, bottom: number, upper: number) {
  const {top,t,dark,leg,seal,mid,fine}=d
  const step=upper+.166-bottom-.119
  const y=bottom+.119, run=49.507, x=-16.777, z=96.644
  const at=(u:number,a:number,h:number):V=>[x-run*a+Math.SQRT1_2*u,
    y+step*a+h,z-run*a-Math.SQRT1_2*u]
  const c=Math.SQRT2*run/Math.hypot(step,Math.SQRT2*run)
  plate(top,rect(x-10.573,x+10.573,-z-9.136,-z+7.613,3.688),bottom-.327,y,
    steel,dark,.095)
  const h=y+step
  plate(top,rect(x-run-10.077,x-run+10.273,-z+run-7.628,-z+run+13.253,3.872),
    h-3.648,h-.037,steel,leg,.158,porcelain,seal)
  t.beam(slate,at(0,0,-1.891),at(0,1,-1.891),3.782*c,10.434,.267)
  for(const s of [-1,0,1]) {
    const u=s*5.198
    t.beam(s?porcelain:leg,at(u,-.011,.189),at(u,1.012,.189),
      3.206*c,s?.99:.739,.198)
    t.beam(dark,at(u,-.012,1.579),at(u,1.013,1.579),.593,s?1.146:.872,.102)
    const a=s?u-s*.466:.248
    t.beam(light,at(a,-.007,1.87),at(a,1.01,1.87),.151,.192)
    for(const q of [0,1]) {
      const h=q?-.793:0
      t.pipe(bronze,at(u,q,h-.776),at(u,q,2.127),.571,mid?10:6)
    }
  }
  for (const s of sides){
    const u=5.23*s
    t.beam(leg,at(u,.014,-2.154),at(u,.986,-2.154),2.528,1.663,.467)
    const a=6.033*s
    t.beam(bronze,at(a,.029,-1.978),at(a,.971,-1.978),.844,.263)
    if(mid)for(let i=1;i<8;i++){
      const q=i/8
      t.beam(slate,at(u,q,-3.113),at(u,q,1.671),.771,.873,.145)
      t.beam(light,at(a,q,-2.411),at(a,q,-1.547),.241,.23)
    }
    rail(top,[[x+2.347*s,-z-8.161],[x+2.347*s,-z-5.684]],1.078,y-.101,y+.092,bronze,leg)
  }
  if(!mid)return
  const n=fine?197:78
  for(let i=0;i<n;i++){
    const a=i/n, b=(i+1)/n
    const p=at(-4.787,a,step/n), q=at(4.787,a,step/n)
    t.face([at(-4.787,a,0),at(4.787,a,0),q,p],dark,[1,0,1])
    t.face([p,q,at(4.787,b,0),at(-4.787,b,0)],i%5?flint:steel,Y)
  }
}
