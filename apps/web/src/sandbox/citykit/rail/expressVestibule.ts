import { type Coating, type V, Y } from '../../vessel/geometry'
import { type Metro, boot, brushed, coal, cover, hands, nickel, safety, steel } from '../../urban/fleet/metroStock'
import { metal } from '../../port/metalwork'
import { aisleEdge, aisleHeight, doorStation, sillEdge, sillFlat, sillHeight } from './expressDoors'

const safetyGlass=metal.glass(0x243942)
const floor=metal.elastic(0x303438)
const polish=metal.satin(0x697a7a)
const warm=metal.optic(0xffe1af)
const rib=1.091

// The two doorways interrupt both belt pressings across the whole body.
// Roof, solebar and lintels transfer the load around the open vestibules.
export function cabinSides(m:Metro) {
  const {t}=m
  const a=doorStation+rib,b=doorStation-rib
  t.loft(m.skin,[
    [-10.068,.368,2.198,.117],[-9.851,.427,2.421,.116],[-a,.427,2.421,.116],
  ],[0,1.708,0])
  t.loft(m.skin,[[-b,.427,2.421,.116],[b,.427,2.421,.116]],[0,1.708,0])
  t.loft(m.skin,[
    [a,.427,2.421,.116],[9.811,.427,2.421,.116],[10.071,.357,2.193,.117],
  ],[0,1.708,0])
  // The glazed course seats in a 26 mm rebate in the partition.
  // The sill below it returns flush, so the two cut faces cannot lap.
  const outer=a+.026, inner=b-.026
  t.loft(m.beamCoat,[
    [-10.041,1.137,2.117,.088],[-9.843,1.19,2.251,.105],[-outer,1.19,2.251,.105],
  ],[0,3.059,0])
  t.loft(m.beamCoat,[[-inner,1.19,2.251,.105],[inner,1.19,2.251,.105]],[0,3.059,0])
  t.loft(m.beamCoat,[
    [outer,1.19,2.251,.105],[9.827,1.19,2.251,.105],[10.044,1.124,2.106,.088],
  ],[0,3.059,0])
  for(const hand of hands) vestibule(m,hand*doorStation)
}

// The old solebar reaches 1.379 m over the rail. A 40 mm tapered apron
// takes it out of the walking plane without raising the outer sill or
// extending the threshold beyond the reserved 5.445 m loading width.
function vestibule(m:Metro,x:number) {
  const {t,mid,fine}=m
  const base=1.254
  t.box(floor,[x,(aisleHeight+base)*.5,0],[2.208,aisleHeight-base,2*aisleEdge])
  t.box(steel,[x,3.951,0],[2.235,.169,4.981])
  t.box(boot,[x,3.873,0],[.561,.067,4.376])
  t.box(warm,[x,3.841,0],[.248,.038,4.184])
  for(const s of hands) {
    type Cut=[number,number,number,number,number]
    const tread=(d:number,h:number):Cut=>[d,(h-base)*.5,1.1,0,(h+base)*.5]
    t.loft(brushed,[tread(aisleEdge,aisleHeight),tread(sillFlat,sillHeight),
      tread(sillEdge,sillHeight)],[x,0,0],[[0,0,s],Y,[-s,0,0]])
    // The sealed air partitions run along the sides of the vestibule,
    // clear of the cross-car path and keyed into the cut belt ends.
    const face=(c:Coating,u:number,y:number,z:number,l:number,h:number,w:number)=>
      t.box(c,[x+s*u,y,z],[l,h,w])
    face(m.skin,1.091,2.607,0,.083,2.502,4.769)
    face(steel,1.04,2.638,0,.079,2.544,1.471)
    face(boot,.995,2.811,0,.067,1.281,1.043)
    face(safetyGlass,.953,2.816,0,.043,1.118,.939)
    face(m.trim,1.041,1.609,0,.045,.339,4.367)
    face(m.stripe,1.032,3.62,0,.061,.144,4.484)
    if(!mid)continue
    t.box(polish,[x,3.856,s*1.893],[.428,.072,.083])
    t.box(m.stripe,[x,1.393,s*2.168],[1.997,.012,.078])
    for(const q of hands) {
      const a:V=[x+s*.894,1.383,q*1.612]
      t.pipe(nickel,a,[a[0],3.906,a[2]],.036,fine?12:7)
      face(boot,1.044,2.471,q*1.128,.092,.586,.369)
      face(q===1?safety:polish,.989,2.551,q*1.128,.049,.272,.248)
      if(!fine)continue
      face(warm,.981,2.302,q*1.128,.051,.039,.204)
      face(boot,.96,3.551,q*1.612,.227,.089,.117)
      face(steel,.961,1.493,q*1.612,.216,.099,.121)
    }
  }
}

/** Reuse the unassigned second stock coordinate. Glazing UVs, engraved
 * legends, raw pigment and the first-coordinate heating mask stay intact.
 * The range includes both faces of a leaf and all its fittings. */
export function movingLeaf(m:Metro,hand:number,draw:()=>void) {
  const first=m.t.pos.length/3
  draw()
  const end=m.t.pos.length/3
  const prior=m.g.chartStock
  m.g.chartStock=(p,faces)=>{
    prior?.(p,faces)
    for(let i=first;i<end;i++)faces[4*i+1]=hand*.375
  }
}

/** Line-shop plug doors travel clear of the rain screen. All the
 * moving skins stay outside the static trim, even on Copper's hood. */
export function boarding(m:Metro,x:number,s:number) {
  const {t,mid,fine}=m
  const at=(u:number,h:number,d:number):V=>[x+u,h,s*d]
  cover(m,m.skin,at(0,4.167,2.494),2.384,.274,.299,.076)
  t.box(boot,at(0,4.018,2.495),[2.162,.055,.197])
  t.box(steel,at(0,4.109,2.637),[1.892,.11,.055])
  t.box(m.lamp,at(0,4.103,2.664),[1.773,.041,.033])
  for(const q of hands){
    const u=q*1.098
    t.box(coal,at(u,2.684,2.372),[.114,2.707,.249])
    t.box(m.lamp,at(u,3.613,2.493),[.039,.461,.031])
    // Hem of the inner seal and the foot-level guide are structural,
    // unlike the leaf edge itself. Neither sweeps across the opening.
    t.box(boot,at(u,2.682,2.422),[.149,2.635,.079])
    if(!mid)continue
    t.box(brushed,at(u,2.112,2.494),[.055,.723,.031])
    if(fine)for(const y of [1.936,2.293])t.box(steel,at(u,y,2.509),[.041,.091,.013])
  }
}
