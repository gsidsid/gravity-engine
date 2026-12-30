import { metal } from '../../port/metalwork'
import { bone, chalk, coal, hazard, iron, rope, sides, zinc, type Yard } from './yard'

const steel = metal.satin(0x818787)
const mill = metal.grit(0x72574a)

// A sister of the suspended truss lies on its back in the eastern
// frame. The lower panel is complete. Leave the last two webs off the
// upper panel so its locating shoes and the empty diagonals show.
function jig(q: Yard, y: number) {
  const {box,rod,lod,fine,post,fleet} = q
  const x = 42.16, z = -.77
  for (const e of sides) {
    const b = z+2.73*e
    box(coal,x,y+.156,b,21.62,.312,.794)
    box(iron,x,y+.346,b,20.7,.18,.683)
    for (const s of sides) {
      const a = x+6.916*s
      box(iron,a,y+.442,b,.953,.383,.926)
      box(post,a,y+1.603,b,.388,1.913,.416)
      if (lod) {
        box(hazard,a,y+.617,b+e*.418,.61,.741,.237)
        box(zinc,a,y+1.032,b+e*.289,.404,.167,.571)
        if (fine) for (const j of sides)
          box(coal,a+j*.132,y+1.126,b+e*.432,.086,.074,.172)
      }
    }
    for (const j of [-1,0,1]) {
      const a = x+j*8.82
      box(post,a,y+.449,b,.674,.306,1.248)
      if (lod) box(q.coat,a,y+.657,b+e*.49,.476,.529,.243)
    }
    for (const h of [.757,2.423]) box(fleet,x,y+h,b,18.2,.426,.44)
    // One mobile end clamp feeds the partially assembled chord.
    const p = x+e*9.76
    box(q.coat,p,y+.586,b,.81,.918,1.136,lod ? .134 : 0)
    box(zinc,p-e*.464,y+.769,b,.497,.278,.296)
    if (lod) box(chalk,p,y+1.052,b,.171,.073,.802)
  }
  for (const [h,count] of [[.757,4],[2.423,2]]) {
    for (const e of sides) box(post,x+e*8.82,y+h,z,.386,.389,5.524)
    for (let i=0;i<count;i++) {
      const a=x-8.84+i*4.42, s=i%2 ? -1 : 1
      rod(post,[a,y+h,z+s*2.72],[a+4.42,y+h,z-s*2.72],i%2 ? .249 : .271,.317)
      if (lod) box(steel,a,y+h+.21,z+s*2.611,.839,.104,.8)
    }
  }
  if (!lod) return
  // Bands over two pre-cut diagonals on the material side of the table.
  for (const s of sides) {
    box(mill,x+s*2.04,y+.107,z+5.51,.493,.214,2.51)
    box(post,x,y+.338,z+5.51+s*.38,7.02,.299,.375)
    box(hazard,x+s*2.04,y+.416,z+5.51,.214,.293,1.562)
  }
  if (fine) for (let j=-2;j<=2;j++)
    box(zinc,x+j*2.169,y+.341,z-3.099,.791,.077,.163)
}

// The rear part of the top chord is already sheeted. Land each end on
// a transverse beam, including the stepped, single-bay leading edge.
function sheeting(q: Yard) {
  const {box,lod,fine,dust,ice} = q
  const end = 57.36, pitch = 68.72/6
  const y = 114.656
  for (let j=0; j<6; j++) {
    const bays = j < 4 ? 2 : 1
    const width = pitch*bays
    const x = end-width*.5, z = -24.62+j*2.18
    box(j%3 ? steel : q.post,x,y+.092,z,width+.362,.184,2.14)
    box(dust ? mill : ice ? bone : zinc,x,y+.202,z-.86,width+.303,.157,.243)
    if (lod) {
      for (const s of sides)
        box(steel,x,y+.207,z+.24+s*.34,width+.292,.149,.213)
      if (fine) for (let k=0;k<=bays;k++) {
        const a = end-k*pitch
        box(iron,a,y+.242,z,.147,.142,2.02)
        box(zinc,a,y+.325,z+.77,.101,.054,.102)
      }
    }
  }
}

// Pull line for the lifts travels around a horizontal winch on the
// slipform. At the front fairlead it turns into a covered shaft.
function winch(q: Yard, y: number) {
  const {box,t,lod,fine,post,ice,dust} = q
  const x = 14.63, z = -11.74, h = y+1.965
  const n = fine ? 24 : lod ? 16 : 10
  q.slab(iron,x,z+.37,y+.235,12.71,6.94,.235,.744)
  t.pipe(rope,[x-2.544,h,z],[x+2.544,h,z],1.12,n)
  t.pipe(steel,[x-3.45,h,z],[x+3.64,h,z],.434,n)
  for (const s of sides) {
    t.pipe(dust ? q.coat : hazard,[x+2.44*s,h,z],[x+2.654*s,h,z],1.331,n)
    const a = x+3.05*s
    box(post,a,y+1.227,z,.563,2.106,2.056,lod ? .179 : 0)
    box(hazard,a,y+2.347,z,.66,.319,1.437)
    for (const j of sides)
      q.rod(q.coat,[a,y+.209,z+j*2.846],[a,y+1.974,z+j*.536],.277,.358)
    if (lod) {
      t.pipe(coal,[a+s*.239,h,z],[a+s*.476,h,z],.521,n)
      t.pipe(zinc,[a+s*.429,h,z],[a+s*.597,h,z],.326,n)
    }
  }
  box(q.coat,x+4.82,y+1.386,z,2.73,2.461,2.56,lod ? .374 : 0)
  box(iron,x+4.82,y+1.485,z+1.264,1.9,1.27,.166)
  if (lod) for (let j=-2;j<=2;j++) box(zinc,x+4.82,y+1.498+j*.207,z+1.346,1.664,.08,.156)
  if (fine) for (let i=-7;i<=7;i++) {
    const p = x+i*.31
    t.pipe(i%3 ? iron : steel,[p-.036,h,z],[p+.036,h,z],1.138,n)
  }
  // Actual rim above the deck and overlapping, rain-shedding covers.
  const b = -5.31
  q.slab(coal,x,b,y+.191,7.56,4.51,.191,.379)
  for (const s of sides) {
    box(steel,x+s*2.11,y+.33,b,3.24,.313,4.02)
    box(q.coat,x+s*1.32,y+.549,b-1.35,.434,.762,.93)
    q.rod(rope,[x+s*.87,h-1.066,z+.086],[x+s*.87,y+.685,b-1.38],.123)
    q.rod(rope,[x+s*.87,y+.685,b-1.38],[x+s*.378,y+.174,b-.876],.137)
    if (lod) box(hazard,x+s*2.12,y+.489,b+.982,2.36,.087,.359)
  }
  t.pipe(zinc,[x-1.44,y+.752,b-1.351],[x+1.44,y+.752,b-1.351],.162,n)
  if (ice || dust) {
    // A closed polar gearbox and an open, screened desert sunshade.
    const a = x+4.812
    box(ice ? bone : mill,a,y+2.773,z,3.472,.49,dust ? 4.678 : 3.23,lod ? .162 : 0)
    if (ice) for (const j of sides) box(bone,a+j*1.416,y+1.379,z,.257,2.394,2.893)
  }
}

export function splice(q: Yard) {
  jig(q,107.151)
  sheeting(q)
  if (q.ice) q.g.heatedFloor(()=>winch(q,128.4))
  else winch(q,128.4)
}
