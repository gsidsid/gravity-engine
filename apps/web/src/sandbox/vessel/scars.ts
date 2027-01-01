import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { fracture } from './fracture.wgsl.ts'
import { glassContact, markLimit } from './windscreen.ts'
import { partsOf } from '../simulation/airframe'
import type { Hardware } from '../simulation/schema'
import type { HullShape } from './shape'

// Part wear and individual strikes stay in the axes in which the hull was
// built. Only worn regions and actual contacts occupy shader loop iterations.
const partLimit = 24
export const scarUniforms = ['scarCount', 'scarHits', 'scarLow', 'scarHigh', 'scarFrom', 'scarMark', 'scarWay']

export const scarFragment = /* wgsl */ `
uniform scarCount: f32;
uniform scarHits: f32;
uniform scarLow: array<vec4f,${partLimit}>;
uniform scarHigh: array<vec4f,${partLimit}>;
uniform scarFrom: array<vec4f,${partLimit}>;
uniform scarMark: array<vec4f,${markLimit}>;
uniform scarWay: array<vec4f,${markLimit}>;

${fracture}
struct Scar { damage: f32, hit: f32, soot: f32, bump: vec3f, chip: f32 }
fn scarOf(at: vec3f, face: vec3f, px: f32, hinge: f32, pane: bool) -> Scar {
  var s: Scar;
  if (uniforms.scarCount+uniforms.scarHits<.5) { return s; }
  for (var i=0; i<i32(uniforms.scarCount); i++) {
    let source = uniforms.scarFrom[i];
    // The fin and its rudder can occupy the same bounding box.
    if (source.w!=hinge) { continue; }
    let low = uniforms.scarLow[i];
    let high = uniforms.scarHigh[i];
    let d = max(max(low.xyz-at,at-high.xyz),vec3f(0.));
    let w = 1.-smoothstep(0.,.31,dot(d,d));
    if (w<=0.) { continue; }
    let side = .27+.73*smoothstep(-.55,.7,dot(face,source.xyz));
    let loss = vec2f(low.w,high.w);
    let signal = w*loss*mix(vec2f(side),vec2f(1.),loss*loss*loss);
    s.damage = max(s.damage,signal.x);
    s.soot = max(s.soot,signal.y);
  }
  for (var i=0; i<i32(uniforms.scarHits); i++) {
    let mark = uniforms.scarMark[i];
    // Negative radius identifies a direct glazing strike. A broad scuff
    // across the metal frame must not chip the adjacent or opposite pane.
    let size = max(.001,abs(mark.w));
    let q = (at-mark.xyz)/size;
    if (dot(q,q)>10.24) { continue; }
    let way = uniforms.scarWay[i];
    // The contact normal points into the skin. Leave the far side of a
    // thin wing intact. Oblique blows scrape along the tangent plane.
    let incidence = dot(face,way.xyz);
    let depth = (1.-smoothstep(.06,.48,incidence))*way.w;
    if (depth<=0.) { continue; }
    if (pane) {
      if (mark.w<0. && at.z*mark.z>0.) {
        let radius = min(.36,size*.33);
        let d = at-mark.xyz;
        if (dot(d,d)<radius*radius) {
          let across = cross(face,vec3f(1.,0.,0.));
          let u = across*inverseSqrt(max(.00001,dot(across,across)));
          let offset = vec2f(dot(d,u),dot(d,cross(face,u)));
          let chip = spall(offset/radius,px/radius,hash(mark.xy*73.));
          s.chip = max(s.chip,sqrt(depth)*chip);
        }
      }
      continue;
    }
    let slide = way.xyz-face*incidence;
    let p = q+way.xyz*dot(q,way.xyz)-.75*slide*dot(q,slide);
    let r = length(p);
    if (r>2.6) { continue; }
    let footprint = px/size;
    let mid = mix(mottling(at*3.1),.5,smoothstep(.07,.29,px));
    let rays = mix(mottling(p/max(.05,r)*6.+mark.xyz),.5,smoothstep(.03,.16,footprint));
    let cut = 1.-smoothstep(.08,.74,r+(rays-.5)*.41+(mid-.5)*.35);
    s.hit = max(s.hit,depth*cut);
    s.soot = max(s.soot,.68*depth*(1.-smoothstep(.29,1.89,r+(rays-.5)*.87+(mid-.5)*.51)));
    s.bump -= (p-face*dot(p,face))*1.81*exp(-4.7*r*r)*depth*(.63+mid);
  }
  return s;
}
`

/** What the outside of the ship shows. Undefined for a ship as built. */
export type Wounds = { hardware?: Pick<Hardware, 'parts' | 'marks'> }

export function createScars(material: ShaderMaterial) {
  const low = new Array<number>(partLimit * 4).fill(0),
    high = new Array<number>(partLimit * 4).fill(0),
    from = new Array<number>(partLimit * 4).fill(0),
    marks = new Array<number>(markLimit * 4).fill(0),
    ways = new Array<number>(markLimit * 4).fill(0)
  let boxes: { low: number[]; high: number[]; hinge: number }[]
  let shape: HullShape | undefined
  function place(hull?: HullShape) {
    shape = hull
    boxes = partsOf(hull).map(({ points_m, hinge }, i) => ({
      low: [0, 1, 2].map(k => Math.min(...points_m.map(p => p[k]))),
      high: [0, 1, 2].map(k => Math.max(...points_m.map(p => p[k]))),
      hinge: hinge ? i + 1 : 0,
    }))
  }
  function send() {
    material.setArray4('scarLow', low).setArray4('scarHigh', high).setArray4('scarFrom', from)
    material.setArray4('scarMark', marks).setArray4('scarWay', ways)
  }
  let count = 0, strikes = 0, changed = false
  function put(array: number[], i: number, xyz: readonly number[], value: number, factor = 1) {
    for (let k = 0; k < 4; k++) {
      const v = k === 3 ? value : xyz[k] * factor
      if (array[4 * i + k] === v) continue
      array[4 * i + k] = v
      changed = true
    }
  }
  material.setFloat('scarCount', 0).setFloat('scarHits', 0)
  place()
  send()
  return {
    place,
    update(wounds?: Wounds) {
      const parts = wounds?.hardware?.parts, hits = wounds?.hardware?.marks
      if (!parts && !hits && !count && !strikes) return
      let n = 0, m = 0
      if (parts) for (let i = 0; i < parts.length && i < boxes.length && n < partLimit; i++) {
        const p = parts[i]
        if (!(p.damage || p.soot)) continue
        const length = Math.hypot(...p.from)
        put(low, n, boxes[i].low, p.damage)
        put(high, n, boxes[i].high, p.soot)
        put(from, n++, p.from, boxes[i].hinge, length > .01 ? 1 / length : 0)
      }
      if (hits) for (const hit of hits) {
        if (hit.size_m <= 0 || m === markLimit) continue
        const damage = parts?.[hit.part]?.damage ?? 0
        put(marks, m, hit.at_m, glassContact(hit, shape) ? -hit.size_m : hit.size_m)
        put(ways, m++, hit.way, Math.min(1, .37 + damage * 1.4))
      }
      if (count !== n) material.setFloat('scarCount', n)
      if (strikes !== m) material.setFloat('scarHits', m)
      count = n
      strikes = m
      if (changed) send()
      changed = false
    },
  }
}
