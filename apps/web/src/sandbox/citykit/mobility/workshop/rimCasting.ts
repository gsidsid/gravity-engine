import { type V, type Coating, tau, cross, mul, sub } from '../../../vessel/geometry'
import { sheet } from '../motor/die'
import { type Jig, lightCut, darkCut, graphite, satin, smoked, hardAnodised, voidCoat } from './rimTool'

// In the wide drawing a continuous recessed casting carries the light
// and dark facets of the six webs. Every tyre, lip and hub shares the
// same 24 angular stations. No gap can reveal the back of the well.
function silhouette(q: Jig) {
  const { b, turn, count, at, axis } = q
  turn(lightCut,[[.107,.252],[.115,.228]])
  const step = tau / count
  for (let i = 0; i < count; i++) {
    const a = step * i, c = a + step
    const coat = i % 4 === 1 ? satin : i % 4 === 2 ? darkCut : graphite
    sheet(b,coat,at(.115,.228,a),at(.115,.228,c),at(.092,.068,c),at(.092,.068,a),axis[0])
  }
  turn(darkCut,[[.092,.068],[.113,0]])
}

// Both roots of each web are buried in a turned land. Keep the milled
// leading facet distinct from the darker relief under its trailing edge.
function strip(q: Jig, a: V[], b: V[], coats: Coating[]) {
  // The handed section traversal determines the outward direction, even
  // on a concave highlight. A centroid test would flip the inner fillet.
  for (let i = 0; i < a.length; i++) {
    const k = (i + 1) % a.length
    const out = mul(cross(sub(b[i],a[i]),sub(a[k],a[i])),q.s)
    sheet(q.b,coats[i],a[i],a[k],b[k],b[i],out)
  }
}

function vanes(q: Jig) {
  const { s, at, turn, fine } = q
  // Turned retaining lip, rubbed bright on its outboard shoulder.
  turn(darkCut,[[.107,.252],[.117,.248]])
  turn(lightCut,[[.117,.248],[.119,.242],[.119,.232]])
  turn(smoked,[[.119,.232],[.112,.225],[.081,.224],[-.085,.224]])
  // Return the inboard bead to a rolled stone guard. Its 372 mm
  // clear bore still feeds the brake, while the lower slot looks into
  // the barrel instead of directly through the far side of the wheel.
  turn(graphite,[[-.085,.224],[-.091,.19],[-.1,.186],[-.085,.224]])
  // The inner shoulder is open to the brake. Twelve swept, staggered
  // bridges between the lands leave full-depth slots behind the lip.
  turn(smoked,[[.077,.201],[.108,.201],[.11,.198]])
  turn(satin,[[.11,.198],[.102,.185],[.082,.185]])
  if (fine) {
    // A recessed service valve occupies the land between two arms.
    const neck = at(.102,.192,tau/6)
    turn(voidCoat,[[0,.006],[.012,.006],[.012,0]],8,neck)
    turn(hardAnodised,[[.011,.0048],[.018,.0048],[.019,0]],6,neck,true)
  }
  const finish = [lightCut,smoked,darkCut,graphite,voidCoat,graphite]
  for (let i = 0; i < 12; i++) {
    const angle = (i+.5)*tau/12
    const row = (r: number, x: number, skew: number, spread: number) => {
      const v = (u: number,h: number) => at(h,r,angle+s*(skew+u*spread))
      return [v(-1,x-.006),v(-.787,x),v(.821,x),v(1,x-.004),v(1,.082),v(-1,.082)]
    }
    const a = row(.195,.104,-.049,.149)
    const c = row(.231,.115,.069,.156)
    if (fine) {
      const b = row(.213,.116,.024,.137)
      strip(q,a,b,finish)
      strip(q,b,c,finish)
    } else strip(q,a,c,finish)
  }
}

function webs(q: Jig) {
  const { fine, at, s } = q
  const finish = fine
    ? [darkCut,lightCut,darkCut,satin,smoked,graphite,voidCoat,graphite]
    : [lightCut,satin,smoked,graphite,voidCoat,graphite]
  for (let i = 0; i < 6; i++) {
    const angle = (i+.5)*tau/6
    const web = (x: number, r: number, skew: number, span: number) => {
      const p = (u: number,d: number) => at(x+d,r,angle+s*(skew+u*span))
      const end = [p(.76,-.003),p(1,-.009),p(.943,-.022),p(-.969,-.023)]
      const near = fine
        ? [p(-1,-.01),p(-.857,.001),p(-.54,.003),p(-.409,-.002)]
        : [p(-1,-.01),p(-.686,.002)]
      return near.concat(end)
    }
    const rows = [web(.09,.055,-.115,.367),web(.099,.093,-.062,.251)]
    if (fine) rows.push(web(.11,.143,.038,.188))
    rows.push(web(.114,.173,.086,.217),web(.104,.195,.1,.245))
    for (let j = 1; j < rows.length; j++) strip(q,rows[j-1],rows[j],finish)
  }
}

function hub(q: Jig) {
  const { fine, turn, at } = q
  const n = fine ? 30 : 18
  // The barrel is hollow. This spigot alone bears against the fixed
  // axle nose. Its outer face also carries the brake bell and webs.
  turn(graphite,[[-.068,.053],[-.011,.064],[.079,.066],[.092,.068]],n)
  turn(darkCut,[[.092,.068],[.1,.059],[.1,.034]],n)
  turn(smoked,[[.1,.034],[.107,.029],[.107,0]],n)
  if (!fine) return
  turn(hardAnodised,[[.105,.026],[.111,.024],[.111,.019],[.105,.016]],18)
  turn(voidCoat,[[.106,.016],[.113,.015],[.113,0]],9,q.centre,true)
  for (let i = 0; i < 6; i++) {
    const place = at(.099,.047,i*tau/6)
    turn(graphite,[[0,.01],[.003,.0095],[.003,0]],8,place)
    turn(lightCut,[[.002,.0069],[.008,.0069],[.009,0]],6,place,true)
  }
}

export function forging(q: Jig) {
  if (!q.mid) return silhouette(q)
  vanes(q)
  webs(q)
  hub(q)
}
