import type { V } from '../../../vessel/geometry'
import { tau } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { mix, sheet } from '../motor/die'
import { type Jig, darkCut, graphite, lightCut, satin, smoked, voidCoat } from './rimTool'

// High-temperature powder finishes. Keep stock 64 reserved for the
// heater ceramic tags used by the smaller municipal coachworks.
const oxide = metal.amber(0xb34427)
const ochre = metal.amber(0xc48332)
const claret = metal.amber(0x98332d)
const rubbed = metal.satin(0x626669)

// A non-rotating upright and opposed jaws. At full lock their inside
// corners remain outside both edges of the 11 mm swept friction band.
// The return bridge passes above the rotor and inside the barrel.
export function upright(q: Jig) {
  const { b, s, z, t, r, mid, fine, axis, turn } = q
  const p = (x: number, y: number, v = 0): V => [s * (b.track + x), r + y, z + v]
  const root = -b.halfTyre - .53*r - .04
  if (!mid) {
    // Both ends are embedded in the low-distance body and hub.
    turn(graphite,[[root,.065],[-.057,.065]],6)
    return
  }
  t.pipe(graphite,p(root,0),p(-.057,0),.065,fine ? 16 : 10)
  const body = b.theme === 'badlands' ? ochre : b.theme === 'ice' ? claret : oxide
  t.beam(smoked, p(-.077,.052), p(-.047,.161), .022, .041)
  t.loft(graphite,[[-.057,.044,.032,.008],[-.032,.042,.035,.008]],p(0,.161),axis)
  t.loft(body,[[-.044,.011,.033,.004],[.043,.011,.034,.004]],p(0,.195),axis)
  const front = p(0,.164)
  t.loft(body, fine ?
    [[.031,.043,.038,.012],[.045,.043,.038,.012],[.054,.038,.032,.009]] :
    [[.031,.043,.038,.012],[.053,.038,.032,.009]],front,axis)
  if (!fine) return
  // Retaining strap and two dissimilar piston sizes. The strap is
  // recessed below the two heads and captive at both ends.
  t.box(smoked,p(.055,.164,-.017),[.006,.072,.008])
  for (const k of [-1,1]) {
    const radius = k < 0 ? .015 : .012
    const boss = p(.052,.163+k*.018,.005)
    turn(body,[[0,radius],[.005,radius],[.008,radius-.002]],10,boss)
    turn(darkCut,[[.008,radius-.002],[.008,0]],10,boss)
    turn(lightCut,[[.007,.007],[.009,.007],[.009,0]],6,boss,true)
  }
}

// Swept slots milled into the steel itself. Each end of a slot meets
// the undisturbed chord of the adjoining turned shoulder. Through the
// vanes the swept annulus and the black rotor bell remain distinct.
function grooves(q: Jig, count: number) {
  const { b, s, at, axis } = q
  const pitch = tau / count
  for (let i = 0; i < count; i++) {
    const a = i * pitch, c = a + pitch
    const u = at(.004,.174,a), v = at(.004,.174,c)
    const j = at(.004,.11,a), k = at(.004,.11,c)
    const bed = (f: number, low: boolean) =>
      at(low ? .0022 : .0041, .145, a + (f+s*.21)*pitch)
    let l = u, centre = bed(0,false), m = j
    for (const f of i % 3 ? [1] : [.102,.216,1]) {
      const end = mix(u,v,f), next = bed(f,f === .102), inside = mix(j,k,f)
      const coat = f < 1 ? smoked : rubbed
      sheet(b,coat,l,centre,next,end,axis[0])
      sheet(b,f < 1 ? voidCoat : darkCut,m,inside,next,centre,axis[0])
      l = end
      centre = next
      m = inside
    }
  }
}

export function rotor(q: Jig) {
  const { turn, fine, at } = q
  const n = fine ? 36 : 20
  turn(smoked,[[-.007,.061],[-.007,.174],[-.004,.179],[.002,.179],[.004,.174]],n)
  if (fine) grooves(q,n)
  else turn(satin,[[.004,.174],[.004,.11]],n)
  turn(graphite,[[.004,.11],[.011,.103],[.011,.068],[.004,.061],[-.007,.061]],n)
  if (!fine) return
  for (let j = 0; j < 8; j++) {
    const seat = at(.01,.094,tau*(j+.5)/8)
    turn(lightCut,[[0,.005],[.004,.005],[.005,0]],6,seat,true)
  }
}
