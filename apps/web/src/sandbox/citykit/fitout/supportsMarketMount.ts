import type { Yard } from '../../urban/admiralty/works'
import type { Bay } from './supportsMarket'
import { warm } from '../transfers/lockwork.ts'
import { brass, gun, hands, iron, nickel, seal, steel } from './supportsKit.ts'

// Each operating kiosk has two load planes. The upper rail rests on
// the two 432 mm posts, the lower weather sill on the shop's display
// head. Leave the original lamp facing out under the lower return.
export function marketRail(d:Yard,b:Bay){
  const {x,w,q,y,z,length}=b
  const {box,fine}=d
  box(d.spine,x,3.309,.864,w-.042,.191,1.946)
  box(iron,x,4.771,1.056,w-.126,.203,2.217)
  box(warm,x,3.213,1.683,w-1.15,.034,.081)
  for(const k of hands){
    const u=q+k*length*.338
    const lo=y-.184,hi=4.808
    const a=1.626,c=z-.246
    box(steel,u,(hi+lo)*.5,(a+c)*.5,.181,hi-lo,c-a)
    if(fine){
      box(iron,u,4.669,1.936,.307,.187,.406)
      box(nickel,u,y-.019,z-.426,.298,.268,.231)
    }
  }
  if(d.dry)sunshade(d,b)
  else if(d.ice)radiator(d,b)
  else catchment(d,b)
}

// Junction boxes and a side trough feed a separate rain chain pocket.
// The underside is partly open, with a painted upper reveal behind it.
function catchment(d:Yard,{x,w,s}:Bay){
  const {box,t,fine}=d
  box(d.service,x,4.399,.411,w-.307,.646,.929)
  box(gun,x,4.579,1.301,w-.151,.239,1.849)
  box(d.lip,x,4.668,2.156,w-.013,.128,.237)
  const a=x+s*(w*.5-.231)
  t.pipe(brass,[a,3.332,1.787],[a,4.513,1.787],.082,fine?8:5)
  if(!fine)return
  box(seal,x,4.581,2.199,w-.258,.067,.137)
  box(iron,a,4.534,2.114,.337,.338,.367)
  for(const y of [3.548,4.291])box(steel,a,y,1.697,.219,.076,.332)
  box(gun,a,3.369,1.732,.269,.209,.256)
  for(const k of hands){
    const u=x+k*w*.362
    box(nickel,u,4.468,1.201,.093,.121,1.891)
    box(d.hull,u,4.51,2.135,.217,.146,.171)
  }
}

// Insulated return with a low, full-width exhaust and paired warm
// boots. Air comes out below the sign. The screws face the pavement.
function radiator(d:Yard,{x,w}:Bay){
  const {box,t,fine}=d
  box(gun,x,4.013,.721,w-.234,1.398,1.539)
  box(d.hull,x,4.619,1.639,w-.168,.192,1.097)
  for(const k of hands){
    const a=x+k*(w*.5-.349)
    box(d.alum,a,3.99,1.118,.557,1.361,1.828)
    if(!fine)continue
    box(seal,a,4.028,2.044,.453,1.042,.161)
    box(d.service,a,4.163,2.112,.353,.542,.133)
    box(d.light,a,4.169,2.18,.097,.385,.047)
    t.pipe(nickel,[a,3.69,2.112],[a,3.69,2.167],.084,7)
  }
  if(fine)for(let j=0;j<3;j++)
    box(j===1?d.lip:steel,x,3.493+j*.096,1.511,w-1.171,.042,.169)
}

// Short projecting cantilever beams carry the adjustable steel blades.
// Each pin axis is accessible outside the blades, behind the raised type.
function sunshade(d:Yard,{x,w}:Bay){
  const {box,t,fine}=d
  const n=fine?5:3
  for(let j=0;j<n;j++)
    box(j===n-1?d.feature:d.hull,x,4.397+.138*j/(n-1),.452+j*1.838/(n-1),w-.386,.249,.166)
  for(const k of hands){
    const a=x+k*(w*.5-.236)
    box(iron,a,4.499,1.148,.161,.431,2.487)
    const q=x+k*w*.372
    t.beam(d.lip,[q,3.368,.418],[q,4.439,1.489],.139,.181)
    box(iron,q,4.451,1.582,.259,.194,1.162)
    if(!fine)continue
    box(steel,a,4.426,2.337,.223,.351,.189)
    t.pipe(brass,[a,4.433,2.416],[a,4.433,2.469],.083,7)
    box(steel,q,3.43,.464,.227,.219,.318)
  }
}
