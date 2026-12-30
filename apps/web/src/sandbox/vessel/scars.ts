import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { partsOf } from '../simulation/airframe'
import type { Hardware, Triple } from '../simulation/schema'
import type { HullShape } from './shape'

// Damage on the skin of the ship. Every place takes the condition of the part that
// it belongs to, most on the side that the harm came from, and marks sit where the
// hull struck something. The coating decides how to expose the damage.

const partLimit = 24,
  markLimit = 8
export const scarUniforms = ['scarCount', 'scarLow', 'scarHigh', 'scarFrom', 'scarMark', 'scarHot']

export const scarFragment = /* wgsl */ `
uniform scarCount: f32;
uniform scarHot: f32;
uniform scarLow: array<vec4f,${partLimit}>;
uniform scarHigh: array<vec4f,${partLimit}>;
uniform scarFrom: array<vec3f,${partLimit}>;
uniform scarMark: array<vec4f,${markLimit}>;

struct Scar { damage: f32, hit: f32, soot: f32, bump: vec3f }
fn scarOf(at: vec3f, face: vec3f) -> Scar {
  var s: Scar;
  if (uniforms.scarCount<.5) { return s; }
  var total = 1e-9f;
  for (var i=0; i<min(${partLimit},i32(uniforms.scarCount)); i++) {
    let low = uniforms.scarLow[i];
    let high = uniforms.scarHigh[i];
    let d = max(max(low.xyz-at,at-high.xyz),vec3f(0.));
    let w = 1./(.03+dot(d,d));
    let side = .4+.6*smoothstep(-.5,.7,dot(face,uniforms.scarFrom[i]));
    let loss = vec2f(low.w,high.w);
    let signal = loss*mix(vec2f(side),vec2f(1.),loss*loss*loss);
    s.damage += signal.x*w*w;
    s.soot += signal.y*w*w;
    total += w*w;
  }
  s.damage /= total;
  s.soot /= total;
  for (var i=0; i<${markLimit}; i++) {
    let mark = uniforms.scarMark[i];
    if (mark.w<=0.) { break; }
    let q = (at-mark.xyz)/mark.w;
    let r = length(q);
    if (r>3.2) { continue; }
    let rays = mottling(q/max(.001,r)*6.+mark.xyz);
    let mid = mottling(at*3.1);
    s.hit = max(s.hit,1.-smoothstep(.2,1.25,r+(mid-.5)*.5));
    s.soot = max(s.soot,.9*(1.-smoothstep(.4,2.7,r+(rays-.5)*1.5+(mid-.5)*.6)));
    s.bump -= q*1.3*exp(-1.8*r*r)*(.5+mid);
  }
  return s;
}
`

/** What the outside of the ship shows. Undefined for a ship as built. */
export type Wounds = { hardware?: Pick<Hardware, 'parts' | 'marks'> }

export function createScars(material: ShaderMaterial) {
  const low = new Array<number>(partLimit * 4).fill(0),
    high = new Array<number>(partLimit * 4).fill(0),
    from = new Array<number>(partLimit * 3).fill(0),
    marks = new Array<number>(markLimit * 4).fill(0)
  let struck = false,
    heat = 0
  function send() {
    material.setArray4('scarLow', low).setArray4('scarHigh', high)
    material.setArray3('scarFrom', from).setArray4('scarMark', marks)
  }
  function place(hull?: HullShape) {
    partsOf(hull).forEach(({ points_m }, i) => {
      for (let k = 0; k < 3; k++) {
        low[4 * i + k] = Math.min(...points_m.map((p) => p[k]))
        high[4 * i + k] = Math.max(...points_m.map((p) => p[k]))
      }
    })
    send()
  }
  material.setFloat('scarCount', 0).setFloat('scarHot', 0)
  place()
  return {
    /** Follow a hull that was redrawn. */
    place,
    /** `dt` in seconds on the clock of the viewer, since a crash stops the one of the flight. */
    update(dt: number, wounds?: Wounds) {
      const { parts = [], marks: hits = [] } = wounds?.hardware ?? {}
      heat = hits.length ? (struck ? heat : 1) * Math.exp(-dt / 5) : 0
      struck = hits.length > 0
      const harmed = hits.length > 0 || parts.some((p) => p.damage > 0 || p.soot > 0)
      material.setFloat('scarCount', harmed ? parts.length : 0).setFloat('scarHot', heat)
      if (!harmed) return
      parts.forEach((p, i) => {
        low[4 * i + 3] = p.damage
        high[4 * i + 3] = p.soot
        const length = Math.hypot(...p.from)
        from.splice(3 * i, 3, ...(p.from.map((v) => (length > 0.01 ? v / length : 0)) as Triple))
      })
      marks.fill(0)
      hits.forEach((m, i) => marks.splice(4 * i, 4, ...m.at_m, m.size_m))
      send()
    },
  }
}
