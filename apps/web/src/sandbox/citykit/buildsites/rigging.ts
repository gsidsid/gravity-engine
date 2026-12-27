import { metal } from '../../port/metalwork'
import { glazing } from './glazing'
import { splice } from './splice'
import { bone, bronze, chalk, coal, hazard, iron, sides, zinc, type Yard } from './yard'

const mesh = metal.grate(0x30373a)
const ram = metal.turned(0xa4a49a)
const ply = metal.grit(0x886645)

// On the west shaft the two crossheads pull the slipform upward.
// Above the dark shaft cover, keep a passage along the side of each
// jack line. Starter bars, the perimeter steel and lamps stay outside.
function climbingForm(q: Yard, y: number) {
  const {t,box,lod,fine,post,fleet,ice,dust} = q
  const x = -28, z = -5
  const steps = fine ? 16 : lod ? 12 : 8
  q.slab(coal,x,z,y+.171,10.55,15.58,.171,.81)
  for (const e of sides) {
    const a = x+e*4.04, b = z+e*4.65
    box(iron,a,y+.362,z,1.267,.504,15.27)
    box(mesh,x+e*6.432,y+.215,z,2.537,.306,15.68)
    box(q.coat,x+e*6.434,y+.401,z+e*6.24,2.174,.171,2.189)
    box(post,x,y+.963,b,10.411,.814,1.167)
    box(fleet,x,y+3.169,b,10.274,.527,.856)
    box(iron,x,y+3.438,b,10.476,.154,1.015)
    if (lod) {
      box(zinc,x,y+2.938,b,10.427,.17,1.066)
      for (const s of sides) {
        const p = x+6.442*e
        box(hazard,p,y+.379,z+s*4.49,2.37,.073,.392)
        box(iron,x,y+3.162,b+s*.434,5.776,.169,.061)
      }
      if (fine) for (let i=-4;i<=4;i++) {
        box(post,x+6.433*e,y+.399,z+i*1.186,2.366,.095,.123)
        box(zinc,x+i*.911,y+3.526,b,.127,.128,.276)
      }
    }
    for (const s of sides) {
      const p = z+s*4.65
      t.pipe(q.coat,[a,y+1.269,p],[a,y+2.245,p],.49,steps)
      t.pipe(ram,[a,y+2.164,p],[a,y+3.115,p],.291,steps)
      if (lod) {
        t.pipe(iron,[a,y+2.113,p],[a,y+2.312,p],.544,steps)
        box(coal,a,y+2.876,p,.88,.303,.832)
        box(chalk,a,y+3.157,p+s*.436,.68,.135,.092)
      }
      q.rod(post,[a,y+.541,p+s*2.46],[a,y+1.956,p+s*.227],.209,.273)
    }
  }
  // The infill immediately below the cover is a removable bundle of
  // welded grating. A winter lid overlaps it; a dust shield has louvers.
  box(mesh,x,y+.213,z,6.46,.183,12.714)
  if (ice) {
    for (const s of sides) {
      const a=x+s*1.596
      box(bone,a,y+.663,z,3.118,.789,7.921,.243)
      box(q.coat,a,y+1.067,z,1.809,.17,7.417)
      if (lod) for (const j of [-1,0,1]) box(zinc,a,y+1.133,z+2.736*j,2.06,.112,.272)
    }
  } else if (dust) {
    for (let j=-3;j<=3;j++) {
      const p=z+j*1.14
      box(j%2 ? q.coat : ply,x,y+.648,p,5.94,.817,.934)
      if (lod) box(post,x,y+1.088,p-.211,5.68,.171,.286)
    }
  } else {
    for (const s of sides) {
      const a=x+s*2.433
      t.pipe(bronze,[a,y+.546,z-5.675],[a,y+.546,z+5.675],.254,steps)
      for (const j of [-1,0,1])
        box(post,a,y+.574,z+j*3.31,.798,.652,.314)
    }
  }
  // Travel tie links join the two crossheads, leaving the control end
  // clear. A central lamp is shielded by the downward lip.
  for (const e of sides) {
    const a=x+2.547*e
    box(iron,a,y+3.639,z,.68,.384,11.71)
    if (lod) {
      box(zinc,a,y+3.873,z,.953,.126,11.91)
      box(q.coat,a,y+3.336,z+5.454,.684,.811,.736)
      box(chalk,a,y+3.111,z+5.808,.416,.164,.093)
    }
  }
}

// Reinforcement basket below the form. Leave the last two links open
// next to the setting jig, with the unbound bars visible at the far end.
function tyingBench(q: Yard, y: number) {
  const {box,post,lod,fine} = q
  const x = -2.06, z = 3.27
  for (const j of [-1,0,1]) {
    const a = x+j*6.74
    box(iron,a,y+.131,z,1.667,.262,4.57)
    box(post,a,y+.427,z,.793,.476,3.692)
    for (const s of sides) {
      box(q.coat,a,y+.929,z+s*1.617,.746,1.234,.437)
      if (lod) box(hazard,a,y+1.431,z+s*1.628,.785,.237,.512)
    }
  }
  for (const s of sides) {
    box(iron,x,y+.746,z+s*.946,17.25,.311,.496)
    for (const h of [.93,2.521])
      box(bronze,x,y+h,z+s*1.08,17.94,.142,.166)
    if (lod) box(q.joint,x,y+1.73,z+s*1.079,17.68,.11,.134)
  }
  const count = fine ? 17 : lod ? 11 : 6
  for (let i=0;i<count;i++) {
    const a=x-8.42+16.02*i/(count-1)
    const m=i >= count-2 ? zinc : post
    for (const e of sides) box(m,a,y+1.73,z+e*1.174,.097,1.776,.121)
    box(m,a,y+.907,z,.109,.117,2.397)
    if (i < count-2) box(m,a,y+2.588,z,.106,.121,2.386)
  }
  // Matching 15.2 m packs of forms are lowered into the lane between
  // the two cores, then fed alongside the pour from its short end.
  const a = -11.38, b = -12.818
  for (const s of sides) box(coal,a,y+.204,b+s*5.68,4.106,.408,.678)
  for (let j=0;j<3;j++)
    box(j === 1 ? bronze : ply,a,y+.721+j*.663,b,2.88,.663,15.2)
  for (const s of sides) {
    const p = b+s*5.776
    box(iron,a,y+1.372,p,3.26,2.211,.474)
    if (lod) {
      box(hazard,a,y+2.496,p,1.824,.171,.27)
      box(zinc,a+s*1.417,y+1.873,b,.134,.253,14.91)
    }
  }
}

export function rigging(q: Yard) {
  if (q.f === 105) glazing(q)
  else if (q.f === 103) splice(q)
  else {
    tyingBench(q,32.9)
    if (q.ice) q.g.heatedFloor(()=>climbingForm(q,71.4))
    else climbingForm(q,71.4)
  }
}
