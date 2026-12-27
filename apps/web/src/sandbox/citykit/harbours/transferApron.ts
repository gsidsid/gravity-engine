import { metal } from '../../port/metalwork'
import { type Yard, ink, sides, zinc } from '../../urban/admiralty/works'
import { type Coating, type V, Y } from '../../vessel/geometry'
import { lamp, pad } from '../fabric/armour'
import { paint } from './sill'

const floor = 134
const axis = -13
const rail = -641
const well = metal.elastic(0x1b2327)
const tread = metal.wheelpath(0x3d4545)
const chalk = metal.stripe(0xcec7ad)
const ochre = metal.stripe(0xc48a47)
const oxide = metal.enamel(0x795545)
const iron = metal.grit(0x737873)
const plate = metal.satin(0x535f60)
const drain = metal.grate(0x252e31)

// Heavy stock runs out of a lift onto a transverse transfer table. The
// table and all four lifts use the same 84 m gauge. Dark gaps between the
// treads and the shoulders expose the actual lower bed of the mechanism.
const gauge = 42
const throat = -692

// Sawtooth stop marks, cut at the same angle as the ends of the casings.
function stop(d: Yard, x: number, z: number, s: number, width: number, y: number, count: number) {
  for (let i = 0; i < count; i++) {
    const p = x + s * (i * 7.4 - 3.7 * (count - 1))
    const at = (a: number, b: number): V => [p + s * (a + b), y, z + b]
    const r = width * .5
    d.t.face([at(-1.79,-r),at(1.79,-r),at(1.79,r),at(-1.79,r)], i ? ochre : chalk, Y)
  }
}

// A traversing shoe rides the polished strip. The transverse dog is
// retracted on a clear route. Each status lens sits in its own dark slot.
function dog(d: Yard, x: number, z: number, s: number, engaged: boolean) {
  const p = x + s * (engaged ? -.91 : 1.56)
  d.box(plate,p,floor+.229,z,11.51,.126,13.37)
  d.box(engaged ? oxide : d.feature,p,floor+.298,z,9.96,.092,9.25)
  paint(d,engaged ? lamp : d.light,p,floor+.381,z,7.71,1.63)
  if (!d.mid) return
  for (const e of sides) {
    paint(d,ink,p,floor+.368,z+e*2.85,7.14,1.03)
    if (d.fine) for (const t of sides)
      d.box(zinc,p+t*3.88,floor+.315,z+e*5.485,1.42,.111,1.34,.045)
  }
}

// Folded end gates sit entirely behind the travel line. At a working
// berth two short transfer tongues bridge the joint to the higher rail
// on the table. All other routes end at an amber transverse buffer.
function gate(d: Yard, x: number, open: boolean) {
  d.box(well,x,floor+.077,throat+3.47,17,.154,6.94)
  if (open) {
    d.t.beam(zinc,[x,floor+.169,throat-5.4],[x,floor+.327,rail-41.76],.096,3.38)
  } else {
    d.box(plate,x,floor+.163,throat-1.21,3.37,.08,9.26)
    d.box(oxide,x,floor+.222,throat+3.73,14.36,.149,4.52)
    paint(d,lamp,x,floor+.341,throat+3.73,10.32,1.35)
  }
  if (d.mid) for (const s of sides) {
    const p = x+s*5.27
    d.box(d.lip,p,floor+.141,throat+.1,2.14,.134,open ? 10.6 : 2.6)
    if (open) paint(d,d.light,p,floor+.245,throat+.1,1.02,7.35)
  }
}

// The coupled western leaves share their caisson. East has independent
// doors, one reduced in stroke to accommodate the power return behind it.
function lift(d: Yard, x: number, depth: number, side: number, outer: boolean) {
  const paired = side < 0
  const z = throat - depth * .5
  const end = throat - depth
  if (!paired) pad(d,x,z,150,depth,floor,floor+.092,16,well,.038)
  const field = paired ? iron : outer ? d.lip : d.spine
  pad(d,x,z,70,depth-8,floor+.092,floor+.202,8.6,field,.047)
  // A split, replaceable tread lies over the cross beams. Different
  // strokes require different numbers of plates and different joint pitch.
  const leaves = paired ? 4 : outer ? 3 : 5
  const pitch = (depth-26)/leaves
  for (let j = 1; j < leaves; j++)
    paint(d,well,x,floor+.249,end+13+j*pitch,69.7,1.47)
  for (const s of sides) {
    const runner = x + s*gauge
    const high = paired && s === (outer ? 1 : -1)
    const cheek = x + s*60
    const face = high ? d.service : paired ? plate : iron
    pad(d,cheek,z,21,depth-22,floor+.092,floor+.208,7,face,.042)
    d.box(zinc,runner,floor+.138,z,3.77,.092,depth-9)
    const active = !paired && !outer
    gate(d,runner,active)
    dog(d,runner,end+(active ? 39 : 28),s,!active)
    dog(d,runner,throat-(active ? 22 : 35),s,!active)
    // The two sides of the white safety line skew across the end
    // mitres. Leave a full unmarked interruption at the service gate.
    const mark = high ? ochre : chalk
    paint(d,mark,cheek,floor+.269,z-9,2.56,depth-61)
    const a = cheek, b = end+21.5
    const slant = (u: number, v: number): V => [a+s*(u-v),floor+.269,b-v]
    d.t.face([slant(-1.28,0),slant(1.28,0),slant(1.28,13.36),slant(-1.28,13.36)],mark,Y)
    paint(d,ochre,x+27*s,floor+.277,throat-39,3.7,44)
    paint(d,ochre,x+s*18,floor+.277,throat-15.15,21.7,3.7)
    if (!d.mid) continue
    for (let j = 0; j < leaves; j++) {
      const u = end+13+(j+.5)*pitch
      paint(d,tread,x+s*13.4,floor+.224,u,7.35,pitch-3.67)
      paint(d,ink,cheek-s*4.78,floor+.251,u,2.71,9.31)
      paint(d,j === 0 ? lamp : d.dim,cheek-s*4.78,floor+.307,u,1.17,6.96)
      if (d.fine) for (const e of sides) {
        const socket = x+s*31.81
        d.box(d.lip,socket,floor+.224,u+e*4.26,3.27,.066,3.68,.022)
        paint(d,ink,socket,floor+.285,u+e*4.26,1.85,2.67)
      }
    }
  }
  stop(d,x,end+13.2,side,10.7,floor+.293,6)
  // A dark seam over the join between the two coupled hoist doors.
  if (paired && outer) {
    const joint = x+84
    d.box(d.service,joint,floor+.151,z,20.74,.118,depth-6)
    paint(d,drain,joint,floor+.246,z,9.47,depth-8)
    for (let i = -2; i <= 2; i++) {
      const p = z+i*28.4
      d.box(plate,joint,floor+.227,p,22.4,.108,6.36)
      paint(d,zinc,joint,floor+.327,p,15.8,1.84)
    }
  }
}

// Long rail channels are continuous beneath the carriage. Its two
// flanged wheelsets are the contacts between the bed and the table.
function traverse(d: Yard) {
  for (const s of sides) {
    const z = rail+s*26
    pad(d,axis,z,970,13.82,floor,floor+.1,5.36,well,.037)
    d.box(zinc,axis,floor+.139,z,954,.078,3.72)
    paint(d,ochre,axis,floor+.104,z+s*10.28,933,2.61)
    if (d.mid) paint(d,tread,axis,floor+.062,z-s*12.73,936,8.17)
    for (const end of sides) {
      const x = axis+end*466
      d.box(oxide,x,floor+.221,z,12.28,.158,11.37)
      paint(d,lamp,x,floor+.349,z,3.63,8.89)
      if (d.mid) for (let i = 0; i < 3; i++) {
        d.box(plate,x-end*(8+i*2.21),floor+.207,z,1.49,.123,9.38)
      }
    }
    if (d.mid) for (let j = -13; j <= 13; j++) {
      const x = axis+j*34
      if (Math.abs(j-5) < 2) continue
      d.box(plate,x,floor+.123,z,4.77,.084,10.42)
      if (d.fine) for (const e of sides)
        paint(d,zinc,x,floor+.202,z+e*3.6,2.95,1.32)
    }
  }
  // The working table waits at the long eastern dock. Neither the
  // emergency aisle nor the mechanical stops are under its running gear.
  const x = axis+168
  for (const s of sides) {
    d.box(ink,x,floor+.205,rail+s*26,106,.058,9.74)
    paint(d,chalk,x+s*97,floor+.107,rail,3.44,35)
  }
  pad(d,x,rail,129,88,floor+.234,floor+.301,14,well,.029)
  pad(d,x,rail,67,79,floor+.301,floor+.357,10,iron,.021)
  for (const s of sides) {
    const edge = x+s*55
    d.box(zinc,x+s*gauge,floor+.331,rail,3.77,.06,85)
    d.box(d.feature,edge,floor+.329,rail,11.41,.056,61)
    paint(d,d.light,edge,floor+.395,rail,3.18,42)
    stop(d,x,rail+s*29.44,s,8.75,floor+.394,5)
    if (d.mid) for (const end of sides)
      paint(d,drain,x+s*21.5,floor+.39,rail+end*10.23,9.18,17.8)
  }
  // Lighting is limited to gauge changes and brake racks.
  for (let j = -5; j <= 5; j++) {
    if (j === 2) continue
    const p = axis + j*84
    paint(d,j%2 ? ochre : chalk,p,floor+.117,rail,41.12,2.32)
    if (d.mid) for (const s of sides)
      paint(d,j%2 ? d.dim : lamp,p+s*28.2,floor+.145,rail,4.84,2.7)
  }
}

function aisle(d: Yard) {
  // A clear route from the middle bay. Two worn tyre paths pass between
  // the grated catch drains, stopping short of the traverser's sweeps.
  for (const s of sides) {
    const x = axis+61*s
    paint(d,tread,axis+17*s,floor+.058,-774,9.6,148)
    paint(d,chalk,x-10*s,floor+.082,-774,2.05,144)
    d.box(drain,x,floor+.058,-774,9.36,.116,151)
    for (let i = 0; i < 4; i++) {
      const z = -835+i*40
      d.box(plate,x,floor+.143,z,12.3,.119,6.47)
      paint(d,d.light,x,floor+.247,z,7.3,1.58)
      if (d.fine) for (const e of sides)
        paint(d,zinc,x+e*4.57,floor+.247,z,1.24,4.36)
    }
  }
  for (let j = 0; j < 5; j++) paint(d,chalk,axis,floor+.106,-837+j*24,1.72,12.91)
  paint(d,ochre,axis,floor+.091,-706,89.47,3.64)
  stop(d,axis,-717,1,9.61,floor+.142,9)
}

export function transferApron(d: Yard, s: number) {
  if (s < 0) {
    // Single shared foundations and access way for the two banks.
    pad(d,axis-252,-771,322,158,floor,floor+.092,19,well,.04)
    aisle(d)
    traverse(d)
  }
  lift(d,axis+s*168,158,s,false)
  lift(d,axis+s*336,s < 0 ? 158 : 114,s,true)
  // Service return behind the short stroke. The cable chase is split
  // into removable grilles and a separate panel for disconnection.
  if (s > 0) {
    const x = axis+336
    pad(d,x,-830,141,33,floor,floor+.139,9,d.service,.059)
    d.box(oxide,x-48,floor+.188,-830,31,.146,26)
    stop(d,x-48,-830,-1,8.47,floor+.321,3)
    d.box(drain,x+16,floor+.161,-830,91,.093,22)
    const count = d.fine ? 16 : d.mid ? 10 : 6
    for (let i = 0; i < count; i++) {
      const a = x+16+86*((i+.5)/count-.5)
      d.box(plate,a,floor+.224,-830,67/count,.118,20)
      if (d.mid) paint(d,ink,a,floor+.331,-830,21/count,13.36)
    }
  }
}
