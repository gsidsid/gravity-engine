import { type V, type Coating, tau, cross, mul, sub } from '../../../vessel/geometry'
import { sheet } from '../motor/die'
import { type Jig, lightCut, darkCut, graphite, satin, smoked, hardAnodised, voidCoat } from './rimTool'

// In the wide drawing a continuous recessed casting carries the light
// and dark facets of the six webs. Every tyre, lip and hub shares the
// same 24 angular stations. No gap can reveal the back of the well.
function silhouette(q: Jig) {
  const { b, turn, count, at, axis } = q
  turn(satin,[[.107,.252],[.115,.228]])
  const step = tau / count
  for (let i = 0; i < count; i++) {
    const a = step * i, c = a + step
    const coat = i % 4 === 1 ? (q.s > 0 ? satin : lightCut) : i % 4 === 2 ? (q.s > 0 ? lightCut : satin) : graphite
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

// A full landing behind the flange takes both fork tips. Both the
// tyre bead and the throat of the rolled guard meet this one barrel.
function barrel(q: Jig) {
  const { at, turn, fine } = q
  turn(darkCut,[[.107,.252],[.116,.248]])
  turn(lightCut,[[.116,.248],[.119,.244],[.119,.238]])
  turn(satin,[[.119,.238],[.115,.231]])
  turn(smoked,[[.115,.231],[.081,.224],[-.085,.224]])
  turn(graphite,[[-.085,.224],[-.091,.19],[-.1,.186],[-.085,.224]])
  if (fine) {
    // High on the well, between the split ends of two adjacent webs.
    const neck = at(.102,.228,tau/6)
    turn(voidCoat,[[0,.006],[.012,.006],[.012,0]],8,neck)
    turn(hardAnodised,[[.011,.0048],[.018,.0048],[.019,0]],6,neck,true)
  }
}

// One forging, split beyond the caliper into a broad traction web and
// a narrower return rib. The two sections share the entire fork throat
// at the root. No duplicate inner walls survive underneath the channel.
function webs(q: Jig) {
  const { fine, at, s } = q
  const leading = fine
    ? [lightCut,satin,darkCut,graphite,voidCoat,graphite]
    : [lightCut,satin,graphite,voidCoat,graphite]
  const trailing = fine
    ? [darkCut,lightCut,satin,graphite,voidCoat,graphite]
    : [darkCut,lightCut,graphite,voidCoat,graphite]
  const solid = leading.slice(0,-3).concat(trailing.slice(0,-1),leading.slice(-2))
  for (let i = 0; i < 6; i++) {
    const zero = (i+.5)*tau/6
    const cut = (x:number,r:number,yaw:number,span:number,slot=0) => {
      const atFace = (u:number,d:number) => at(x+d,r,zero+s*(yaw+span*u))
      const h = .164-slot, k = .164+slot
      // A narrow turned edge catches a glint. The trailing rib comes
      // back up through the same cutter line on the other side.
      const a = [atFace(-1,-.009),atFace(-.785,.0025)]
      if(fine)a.push(atFace(h-.224,.001))
      a.push(atFace(h,-.005),atFace(h,-.024),atFace(-.963,-.024))
      const c = [atFace(k,-.005),atFace(k+.189,.001)]
      if(fine)c.push(atFace(.819,.002))
      c.push(atFace(1,-.004),atFace(.967,-.024),atFace(k,-.024))
      const solid = a.slice(0,-3).concat(c.slice(0,-1),a.slice(-2))
      return {a,c,solid}
    }
    const root = cut(.094,.055,-.08,.395)
    const palm = cut(.104,.103,-.046,.259)
    const throat = cut(.114,.168,.036,.259)
    const landing = cut(.108,.235,.135,.359,.298)
    strip(q,root.solid,palm.solid,solid)
    if(fine){
      const crown = cut(.112,.141,-.006,.23)
      strip(q,palm.solid,crown.solid,solid)
      strip(q,crown.solid,throat.solid,solid)
    }else strip(q,palm.solid,throat.solid,solid)
    const bend = cut(.116,.199,.089,.308,.217)
    strip(q,throat.a,bend.a,leading)
    strip(q,bend.a,landing.a,leading)
    strip(q,throat.c,bend.c,trailing)
    strip(q,bend.c,landing.c,trailing)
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
  barrel(q)
  webs(q)
  hub(q)
}
