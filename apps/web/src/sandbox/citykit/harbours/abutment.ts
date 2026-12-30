import { metal } from '../../port/metalwork'
import { type Yard, ink, sides, zinc } from '../../urban/admiralty/works'
import { type V, type Axes, type Coating, X, Y, Z, add, mul, sub, unit } from '../../vessel/geometry'

const jacket = metal.enamel(0x344b49)
const iron = metal.carbon(0x303c41)
const channel = metal.carbon(0x20282c)
const brass = metal.turned(0x937151)
const copper = metal.enamel(0x87503c)
const liner = metal.satin(0x647275)
const pool = metal.optic(0xffcb93)

// The survey gives the bearing centres and a gauge in metres. Work in
// multiples of that gauge. Positive rise always points up through the
// top flange, and the front remains +Z on both knees of the fork.
function frame(d: Yard, a: V, b: V, w: number) {
  const axis = unit(sub(b,a)), hand = Math.sign(axis[0])
  const rise: V = [-axis[1]*hand,axis[0]*hand,0]
  const axes: Axes = [axis,rise,mul(Z,hand)]
  const length = Math.hypot(...sub(b,a))/w
  const at = (u: number, h: number, z: number): V => [
    a[0]+w*(u*axis[0]+h*rise[0]), a[1]+w*(u*axis[1]+h*rise[1]), a[2]+w*z,
  ]
  const block = (m: Coating, u: number, h: number, z: number, x: number, y: number, depth: number, cut = 0) =>
    d.t.box(m,at(u,h,z),[x*w,y*w,depth*w],cut*w,axes)
  return {d,at,axis,rise,block,w,length}
}
type Frame = ReturnType<typeof frame>

// An I section with folded lips. Cut back the broad face from .729 to
// .390, leaving the full original depth at each rolled flange. The two
// returns at ±.327 are horizontal in section. Only the end closures
// have to be split where the outline becomes concave.
function web({d,at,axis,rise,length}: Frame) {
  type Edge = [level: number, halfBreadth: number, metal: Coating]
  const profile: Edge[] = [
    [-.693,.547,d.spine],[-.511,.729,d.lip],[-.401,.729,iron],
    [-.327,.655,liner],[-.327,.471,channel],[-.246,.390,ink],
    [.246,.390,channel],[.327,.471,iron],[.327,.655,liner],
    [.401,.729,d.hull],[.511,.729,d.lip],[.693,.547,d.spine],
  ]
  for (let i = 1; i < profile.length; i++) {
    const [h,z,m] = profile[i-1], [k,q] = profile[i]
    for (const side of sides) {
      const normal = add(mul(rise,z-q),mul(Z,side*(k-h)))
      d.t.face([at(0,h,z*side),at(length,h,z*side),at(length,k,q*side),at(0,k,q*side)],m,normal)
      if (k === h) continue
      const u = side < 0 ? 0 : length
      d.t.face([at(u,h,-z),at(u,h,z),at(u,k,q),at(u,k,-q)],iron,mul(axis,side))
    }
  }
  for (const s of sides) {
    const h = s*.693
    d.t.face([at(0,h,-.547),at(0,h,.547),at(length,h,.547),at(length,h,-.547)],
      s < 0 ? d.spine : d.hull,mul(rise,s))
  }
}

// Two downcomers in the lower half of each recess. Their lower ends
// enter the pump saddle. Crossheads enclose both lines and seat in the
// web, leaving a free inspection slot between adjacent crossheads.
function drains(f: Frame, s: number, bays: number, pitch: number) {
  const {d,at,w,block,length} = f
  const steps = d.fine ? 16 : d.mid ? 10 : 7
  for (const j of sides) {
    const h = j < 0 ? -.195 : -.058
    const r = (j < 0 ? .057 : .042)*w
    const p = (u: number) => at(u,h,.542*s)
    d.t.pipe(j < 0 ? liner : brass,p(.76),p(length-.76),r,steps)
    if (d.fine) for (let i = 0; i < bays; i++) {
      const u = 1.46+(i+.24)*pitch
      d.t.pipe(j < 0 ? zinc : copper,p(u-.042),p(u+.042),r*1.16,12)
    }
  }
  for (let i = 0; i <= bays; i++) {
    const u = 1.46+i*pitch
    const end = i === 0 || i === bays
    block(end ? jacket : liner,u,-.126,.499*s,end ? .306 : .131,.302,.256)
    block(d.spine,u,.165,.506*s,end ? .283 : .104,.316,.279)
    if (!d.mid) continue
    block(end ? copper : d.lip,u,-.128,.629*s,end ? .276 : .116,.271,.059)
    block(d.hull,u,.16,.638*s,end ? .158 : .077,.287,.043)
    if (end) block(d.light,u,.184,.661*s,.066,.167,.039)
    if (d.fine) for (const j of sides)
      block(iron,u,-.128+.102*j,.661*s,end ? .214 : .071,.031,.026)
  }
}

// Protected service lights alternate with shuttered access panels.
// Keep the unlit end of the gallery deep, under a projecting rain rail.
function gallery(f: Frame, s: number, bays: number, pitch: number, left: boolean) {
  const {d,block} = f
  const hatch = left ? 0 : bays-1
  for (let i = 0; i < bays; i++) {
    const u = 1.46+(i+.5)*pitch, span = pitch-.342
    const access = i === hatch
    block(access ? jacket : d.glass,u,.148,s*.428,span,.237,.135)
    block(iron,u,.278,s*.489,span+.015,.053,.211)
    block(access ? pool : d.light,u-.13*span,.066,s*.501,span*.623,.032,.052)
    if (!d.mid) continue
    block(d.lip,u,.272,s*.598,span-.037,.032,.036)
    if (access) {
      const a = u-.18*span
      block(iron,a,.166,s*.5,.49,.19,.093)
      for (const j of sides)
        block(d.lip,a+j*.11,.164,s*.549,.194,.165,.036)
      block(copper,u+.252*span,.165,s*.503,.266,.166,.074)
      if (d.fine) for (let j = 0; j < 4; j++)
        block(channel,u+.252*span,.118+.031*j,s*.542,.194,.012,.028)
    } else {
      for (let j = -2; j <= 2; j++) {
        const p = u+span*j*.179
        block(j === 0 ? liner : iron,p,.164,s*.506,.032,.163,.052)
        if (d.fine) block(d.dim,p+.061,.221,s*.495,.078,.01,.018)
      }
    }
    if (!d.fine) continue
    // Inspection guard, with seams at the crossheads.
    block(zinc,u,.119,s*.613,span-.056,.017,.021)
    for (const j of [-1,0,1])
      block(iron,u+j*span*.436,.116,s*.554,.019,.092,.14)
  }
}

// Forged end bearing. Leave the original seat, maximum section and
// collar dimensions, recess the centre casting for two thrust keys.
function shoe(d: Yard, c: V, w: number, top: boolean) {
  const {t,mid,fine} = d
  const at = (x: number, y: number, z: number): V => add(c,[x*w,y*w,z*w])
  t.loft(jacket,[
    [-.779*w,.821*w,.791*w,.28*w],[-.615*w,.985*w,.955*w,.346*w],
    [.615*w,.985*w,.955*w,.346*w],[.779*w,.821*w,.791*w,.28*w],
  ],c,[Z,X,Y])
  if (mid) {
    t.box(d.lip,at(0,.236,0),[2.039*w,.19*w,2.036*w],.041*w)
    t.box(d.feature,at(0,.412,0),[2.031*w,.067*w,2.025*w])
  }
  for (const s of sides) {
    t.loft(channel,[
      [.756*w,.668*w,.344*w,.113*w],[.819*w,.668*w,.344*w,.113*w],
      [.842*w,.645*w,.321*w,.10*w],
    ],at(0,-.246,0),[mul(Z,s),X,mul(Y,s)])
    for (const j of sides)
      t.box(d.lip,at(j*.438,-.232,s*(mid ? .862 : .891)),[.238*w,.51*w,.178*w],mid ? .046*w : 0)
    t.box(iron,at(0,-.227,s*.868),[.538*w,.284*w,.136*w])
    t.box(top ? pool : d.light,at(0,-.188,s*.935),[.346*w,.053*w,.07*w])
    if (!mid) continue
    for (const j of sides) {
      const x = j*.438
      t.box(iron,at(x,-.244,s*.946),[.109*w,.322*w,.04*w])
      for (let k = -1; k <= 1; k++) {
        const y = -.244+k*.103
        t.box(top ? zinc : brass,at(x,y,s*.962),[.131*w,.046*w,.021*w])
        if (fine)
          t.pipe(channel,at(x,y,s*.97),at(x,y,s*.979),w*.014,6)
      }
    }
    t.box(d.spine,at(0,-.441,s*.851),[.515*w,.073*w,.045*w])
    if (fine) for (let j = -2; j <= 2; j++)
      t.box(zinc,at(.091*j,-.435,s*.875),[.049*w,.044*w,.032*w])
  }
}

export function abutment(d: Yard, a: V, b: V, w: number) {
  const f = frame(d,a,b,w)
  const clear = f.length-2.92
  const bays = Math.max(2,Math.round(clear/2.25)), pitch = clear/bays
  web(f)
  for (const s of sides) {
    drains(f,s,bays,pitch)
    gallery(f,s,bays,pitch,b[0]<a[0])
  }
  shoe(d,a,w,false)
  shoe(d,b,w,true)
}
