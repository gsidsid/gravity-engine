import { type Coating, type V, unit } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { type Shop, amber, boot, edge, mill, tape, zinc } from './steel'

const liner = metal.carbon(0x343939)
const dust = metal.grit(0x675646)
const trace = metal.turned(0x896145)
const porcelain = metal.ceramic(0xb3c3c0)
const basket = metal.grate(0x383f43)
const mouths = [-16,-8,0,8,16]
const splices = [-12.61,-5.17,5.36,13.28]
const half = (a: Shop) => a.ice ? .71 : a.dry ? .438 : .56
type Fold = [z: number, y: number, m: Coating]

// The bends are faceted before the alignment's instance shear. Split
// partial lengths at the same stations as the slab and its edge rail.
function run(a: Shop, l: number, r: number, z: number, y: number, rows: Fold[]) {
  const { t, side, curve, s } = a
  for (const [v,h,m] of rows) {
    const n = unit([0,v-z,s*(y-h)])
    const face = (i: number,j: number) => t.face(
      [side(i,y,z),side(j,y,z),side(j,h,v),side(i,h,v)],m,n,[n,n,n,n])
    let i = l
    if (curve) for (const {x} of curve.rows) {
      if (x >= r) break
      if (x > i) { face(i,x); i=x }
    }
    face(i,r)
    z=v
    y=h
  }
}

// The through lane ends at 11.931 m. The carrier is anchored into
// the heated invert outside the stripe. Its raised bars leave open
// channels, directing water through the shoe below each impact post.
export function receivers(a: Shop) {
  const { ice, dry, fine, t, side } = a
  const w = half(a), h = ice ? .022 : dry ? .035 : .029
  const skin = ice ? zinc : dry ? dust : mill
  for (const x of mouths) {
    const l = x-w, r = x+w
    // Both slopes are within the heated invert's normal cutoff even
    // at maximum bend. The landing stops before the hold-down screw.
    const nib=12.049+h*.749,shoulder=h*.686
    const nose:Fold[]=fine?[[nib,shoulder,skin],[12.049+h*1.206,h,ice?porcelain:edge]]:[[12.049+h,h,skin]]
    run(a,l,r,12.049,0,[...nose,[12.137,h,ice?edge:zinc],[12.137,0,liner]])
    for (const u of [l,r]) {
      const at = (z: number,y: number) => side(u,y,z)
      t.face([at(12.049,0),...nose.map(([z,h])=>at(z,h)),at(12.137,h),at(12.137,0)],
        liner,[u===l ? -1 : 1,0,0])
    }
    // A clear throat in the centre of the frost intake keeps the
    // heater pair out of the spray path. The rain rack has narrow
    // cast fingers. Grit traps have broad replaceable end cheeks.
    const n = ice ? (fine ? 6 : 4) : dry ? (fine ? 4 : 2) : (fine ? 8 : 4)
    const pitch = 2*w/n
    for (let i=0; i<n; i++) {
      const px = l+pitch*(i+.5)
      const width = dry ? pitch*.59 : ice ? pitch*.46 : pitch*.34
      const left=px-width*.5, right=px+width*.5
      // The shared ramp ends exactly where the fingers begin. The
      // invert closes the foot. Only four exposed faces per casting.
      const top=(v: number)=>[side(v,h,12.137),side(v,h,12.376)]
      const [inner,outer]=top(left),[a0,a1]=top(right)
      const b0=side(left,0,12.376),b1=side(right,0,12.376)
      // On the two outer receivers the 15.75 m bend row can pass
      // through a single finger. Match that facet in its cap and web.
      run(a,left,right,12.137,h,[
        [12.376,h,i===0||i===n-1 ? skin : ice ? porcelain : zinc],
        [12.376,0,mill],
      ])
      t.face([inner,outer,b0,side(left,0,12.137)],liner,[-1,0,0])
      t.face([a0,a1,b1,side(right,0,12.137)],liner,[1,0,0])
    }
    if (!fine) continue
    if (ice) {
      for (const u of [l+.209,r-.209])
        t.box(trace,side(u,.013,12.282),[.245,.011,.042])
    } else if (dry) {
      t.box(basket,side(x,.006,12.308),[2*w,.017,.122])
    } else {
      t.box(mill,side(x,.007,12.281),[2*w,.018,.024])
    }
    // The centre receiver lifts out for access to the collector.
    if (!x) for (const u of [l+.07,r-.07])
      t.pipe(edge,side(u,h-.004,12.11),side(u,h+.005,12.11),.016,6)
  }
}

// Re-entrant drainage slots. The return at the back is inside the
// casting, behind the kerb plane. Leave no uncut wall across a mouth.
function intake(a: Shop, x: number) {
  const { ice, dry, t, side, fine } = a
  const l=x-half(a), r=x+half(a)
  const depth = ice ? 12.581 : dry ? 12.513 : 12.608
  const h = ice ? .092 : dry ? .079 : .104
  const cap = ice ? zinc : dry ? dust : mill
  // Break the horizontal reveal where the water sheds. The folded
  // lip projects inside the mouth, above the open channel and clear
  // of the heating loop. Carry the side walls up behind that return.
  const undercut:Fold[]=fine?[
    [12.466,h,liner],[12.422,h-.011,cap],
    [12.397,h-.011,ice?trace:edge],[12.38,h,liner],
  ]:[[12.38,h,liner]]
  run(a,l,r,12.38,0,[
    [depth,.002,liner],[depth,h,boot],...undercut,[12.38,.119,cap],
  ])
  for (const u of [l,r]) {
    const at = (z: number,y: number) => side(u,y,z)
    t.face([at(12.38,0),at(depth,.002),at(depth,h),at(12.38,h)],
      cap,[u===l ? 1 : -1,0,0])
  }
  if (!fine) return
  if (ice) {
    // Two jacketed lengths run behind the water entry.
    for (const y of [.038,.073])
      t.box(trace,side(x,y,depth-.014),[r-l-.06,.017,.036])
  } else {
    const n=dry ? 2 : 3
    for (let k=1; k<=n; k++) {
      t.box(dry ? mill : zinc,side(l+(r-l)*k/(n+1),h*.5,12.416),
        [dry ? .048 : .026,h+.006,.044])
    }
  }
}

export function toe(a: Shop, heel: number) {
  const { p, ice, dry, fine } = a
  let u = -18
  for (const x of mouths) {
    run(a,u,x-half(a),12.38,0,[[12.38,.119,p.frame]])
    intake(a,x)
    u=x+half(a)
  }
  run(a,u,18,12.38,0,[[12.38,.119,p.frame]])
  // Expansion bars run around the rolled nose but stop short of
  // the post footing. The first and last sections fit the stock cut.
  const plate = (x: number, y: number, body: Coating, fold: Coating) =>
    run(a,x,y,12.38,.119,[[12.421,.16,fold],[12.421,heel-.062,body],[12.483,heel,fold]])
  const sleeve=ice ? zinc : dry ? dust : mill
  u=-18
  for (let i=0; i<splices.length; i++) {
    const x=splices[i], d=fine ? .084 : .034
    plate(u,x-d,i%3===2 ? p.flank : p.rib,p.rib)
    if (fine) {
      plate(x-d,x-.02,sleeve,sleeve)
      plate(x+.02,x+d,sleeve,sleeve)
    }
    const slot=fine ? .02 : d
    plate(x-slot,x+slot,boot,liner)
    u=x+d
  }
  plate(u,18,p.rib,p.rib)
  a.line(p.frame,12.483,heel,13.04,heel)
}

// Joint plates sit on the underside and vertical web of the cap. Its
// upper 1.34 m shoulder stays continuous up to both survey cuts.
export function railJoints(a: Shop) {
  const { ice, dry, fine, t, side, bolt } = a
  const strap = ice ? porcelain : dry ? dust : zinc
  for (const x of splices) {
    const w = ice ? .496 : dry ? .338 : .414
    // The shoe grips the bottom of the flange. A sliding fastener
    // takes thermal movement along the axis of the polar rail.
    t.box(boot,side(x,1.236,12.639),[w+.09,.153,.071])
    t.box(strap,side(x,1.242,12.613),[w,.158,.055])
    if (!fine) continue
    t.box(mill,side(x,1.181,12.652),[w-.048,.052,.112])
    if (ice) {
      t.box(liner,side(x+.102,1.245,12.585),[.19,.068,.017])
      t.box(zinc,side(x+.125,1.245,12.575),[.082,.057,.012])
    } else if (dry) {
      t.box(zinc,side(x,1.219,12.581),[.061,.122,.019])
    } else {
      t.box(liner,side(x,1.295,12.578),[.331,.026,.022])
    }
    for (const d of [-1,1]) bolt(x+d*w*.291,1.245,ice && d===1 ? 12.57 : 12.586,.024)
  }
}

// Down-turned brow and opposing prismatic inserts. Only the angled
// faces are retroreflective and none are electric lamps. The mount
// straddles both hats on the open dust rail.
export function reflector(a: Shop, x: number) {
  const { ice, dry, fine, s, t, side, die } = a
  const base = ice ? porcelain : dry ? mill : zinc
  const rim = ice ? zinc : dry ? dust : mill
  const w = ice ? .59 : dry ? .444 : .516
  die(boot,x,.681,12.421,w*2+.088,.267,.166,.034)
  t.box(rim,side(x,.772,12.411),[2*w,.048,.092])
  const h = dry ? .113 : .089
  for (const hand of [-1,1]) {
    const i=x+hand*.051, j=x+hand*(w-.114)
    const l=side(i,.68-h/2,12.355), r=side(j,.68-h/2,12.413)
    const lt=side(i,.68+h/2,12.355), rt=side(j,.68+h/2,12.413)
    const n: V = [hand*.058,0,-s*Math.abs(j-i)]
    t.face([l,r,rt,lt],ice ? amber : tape,n)
    t.face([l,r,side(j,r[1],12.431),side(i,l[1],12.431)],liner,[0,-1,0])
    t.face([lt,rt,side(j,rt[1],12.431),side(i,lt[1],12.431)],base,[0,1,0])
    for (const end of [true,false]) {
      const u=end ? j : i
      t.face([end ? r : l,end ? rt : lt,side(u,lt[1],12.431),side(u,l[1],12.431)],
        liner,[end ? hand : -hand,0,0])
    }
    if (!fine) continue
    const q=x+hand*(w-.043)
    t.box(base,side(q,.678,12.414),[.072,.147,.034])
    a.bolt(q,.672,12.398,.016)
  }
  if (!fine) return
  t.box(mill,side(x,.684,12.39),[.092,.158,.109])
  t.box(base,side(x,.609,12.422),[2*w-.174,.022,.049])
}
