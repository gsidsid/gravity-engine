import { type Yard, sides, ink, zinc } from '../../urban/admiralty/works'
import { pad, weld } from '../fabric/armour'
import type { Lane } from '../summits/glacierPlan'
import { marine, basalt, cold, nickel, rescue, sodium } from '../summits/section'
import { type Span, lip, steel } from './condenserSteel'
import { plant } from './condenserPlant'

// The pair of caissons in the service lane comes up through a shoe
// between the two longitudinal rails. The long and heavy lanes have
// outside supports. Visible aprons only wrap the inboard side of each
// caisson so their lower faces stay within the narrower keel survey.
function bearing(d:Yard,{id,x,p,low,base}:Span) {
  if(id===3)return
  const s=id===1?1:-1,a=x+s*(p-49.186)
  const z=id===1?-455:-311.112,w=id===1?165.839:67.83
  pad(d,a,z,96.277,w,base+1.636,base+22.85,11.818,d.spine,1.841)
  pad(d,a-s*4.86,z+.38,91.319,w-8.319,low-12.837,low+.48,9.426,marine,1.66)
  for(const e of sides){
    const t=z+e*(w*.5-7.336)
    d.box(basalt,a+s*16.417,(low+base)*.5,t,49.33,low-base-18.747,13.672,1.931)
    d.box(nickel,a+s*41.298,(low+base)*.5,t,4.62,low-base-23.382,9.861)
  }
}

// The underside carries two accessible thermal spines. Pipe shoes,
// exchange plates and sight lights follow the actual bearing breaks.
// Each illuminated block is physically keyed into the carrier web.
function underside(d:Yard,{id,x,base,v}:Span,s:number) {
  const {box,t,mid,fine}=d
  const lo=id===3&&s>0?-558.721:lip+58.717
  const hi=v-117.249,z=(lo+hi)*.5,h=hi-lo
  const a=x+s*48.362,y=base+9.727
  const n=Math.max(1,Math.round(h/107)),r=fine?16:mid?10:8
  box(marine,a-s*2.312,base+15.076,z,33.83,6.55,h+33.317)
  t.pipe(id===1?weld:nickel,[a,y,lo-6.294],[a,y,hi+6.17],6.32,r)
  box(basalt,a-s*13.82,base+9.337,z,8.638,8.164,h+18.389)
  for(let i=0;i<=n;i++){
    const b=lo+i*h/n
    pad(d,a,b,41.71,12.016,base+1.487,base+18.171,3.219,marine,.833)
    box(ink,a,base+1.917,b,34.512,2.172,7.368)
    box(i%3?id===1?cold:sodium:d.dim,a,base+1.053,b,23.71,1.012,3.732)
    if(mid)for(const e of sides){
      const q=a+e*17.477
      t.pipe(weld,[q,base+.12,b],[q,base+2.231,b],1.729,8)
    }
    if(!i||!mid)continue
    const c=b-.5*h/n
    t.pipe(rescue,[a,y,c-3.16],[a,y,c+2.843],7.267,r)
    if(!fine)continue
    for(let j=-2;j<=2;j++){
      const q=c+j*h/(n*7.421)
      box(weld,a-s*13.772,base+5.51,q,6.572,1.277,4.98)
      box(zinc,a-s*13.913,base+4.881,q,4.187,.669,1.384)
    }
  }
}

// The cargo bed, launch marks, upper clamps and nose remain in way().
// This assembly closes the full structural depth from base to the
// underside of that bed, using the two collision sections in quarry.
export function condenser(d:Yard,l:Lane,v:number,low:number,base:number) {
  const {x,u,id}=l,k=u+44
  const b:Span={x,id,k,p:k-38,v,low,base}
  steel(d,b)
  bearing(d,b)
  for(const s of sides)underside(d,b,s)
  plant(d,b)
}
