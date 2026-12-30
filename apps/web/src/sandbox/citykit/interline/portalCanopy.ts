import { type Yard, ink, rib } from '../../urban/admiralty/works'
import { cast, lamp, slab } from '../fabric/armour'
import { returnWall } from '../harbours/reveal'
import { hands, steel } from './section'
import { bronze, grate, jade } from './portalFixtures'

// Raised between the two door pairs, with clear gaps at both of the lift
// heads and through the boarding signs. All mount into the gallery slab.
const bays=[21,31,53,75,97,107]

function freeze(d:Yard,x:number) {
  const {box,mid,fine}=d
  box(d.spine,x,7.123,0,8.842,1.023,7.037,.362)
  box(ink,x,6.502,0,8.311,.489,5.704,.455)
  box(jade,x,6.284,0,7.264,.134,2.36,.299)
  for(const s of hands){
    const shell=returnWall(d,x,0,s)
    slab(shell,[-2.735,6.439,2.582,2.208,[.934,.577,.223,.257]],-4.394,4.416,d.hull,.267)
    // Double heating slot on either side of the luminous centre panel.
    box(d.service,x,5.497,s*2.563,7.281,.587,1.412,.16)
    box(d.light,x,5.194,s*2.566,6.854,.122,.476)
    if(mid)box(d.feature,x,5.469,s*3.232,5.251,.139,.168)
    if(fine)for(let i=-2;i<=2;i++)box(steel,x+i*1.345,5.906,s*3.896,.527,.537,.299)
  }
}

function furnace(d:Yard,x:number) {
  const {box,t,mid,fine}=d
  box(grate,x,7.201,0,4.661,.728,5.047)
  box(d.hull,x,6.217,0,4.309,1.612,2.44,.321)
  box(ink,x,5.421,0,3.849,.381,1.773)
  if(mid)for(const j of hands)box(lamp,x,5.243,j*.541,3.357,.147,.318)
  for(const s of hands){
    box(d.feature,x,6.737,s*2.637,1.894,1.761,.674)
    t.beam(d.lip,[x,5.643,s*.741],[x,7.617,s*2.715],.484,.692)
    if(mid)t.pipe(cast,[x-.646,5.827,s*3.172],[x+.646,5.827,s*3.172],.721,12)
    if(fine)for(let i=-2;i<=2;i++)box(steel,x+i*.703,6.296,s*1.235,.263,1.033,.297)
  }
}

function louvre(d:Yard,x:number) {
  const {box,mid,fine}=d
  box(d.service,x,7.376,0,9.146,.539,7.53,.436)
  for(const s of hands){
    box(rib,x,6.592,s*2.478,8.46,1.377,.736)
    box(d.light,x,5.881,s*2.483,7.915,.136,.326)
  }
  const n=fine?9:mid?5:3
  for(let i=0;i<n;i++){
    const u=x+8*(i/(n-1)-.5)
    const h=.615+1.03*Math.abs(1-2*i/(n-1))
    box(i===0||i===n-1?d.alum:bronze,u,7.173-h*.5,0,.267,h,7.027)
  }
}

export function canopy(d:Yard) {
  const {box,dry,ice,mid}=d
  if(dry){
    for(const s of hands){
      const z=s*3.172
      d.t.pipe(bronze,[5.512,5.827,z],[122.442,5.827,z],.477,mid?10:6)
      for(const x of [6.2,39.5,64,88.5,121.75])box(steel,x,6.677,z,.686,1.854,1.134)
    }
  }else if(ice){
    for(const s of hands){
      box(d.service,64,7.144,s*3.666,117.317,.861,.568)
      box(jade,64,6.717,s*3.667,116.982,.133,.327)
    }
  }else{
    box(d.hull,64,7.192,0,117.492,.699,1.954)
    box(lamp,64,6.852,0,117.031,.169,1.319)
  }
  for(const x of bays){
    if(dry)furnace(d,x)
    else if(ice)freeze(d,x)
    else louvre(d,x)
  }
}
