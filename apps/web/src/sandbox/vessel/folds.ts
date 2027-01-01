import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import type { Part } from '../simulation/airframe'
import type { Level, Triple } from '../simulation/schema'
import { finStump, wingSpring } from './shape.ts'

// Wings and fins that bend: a little and evenly under every load, and for good close
// to the root when they are overloaded. The skin follows in the vertex shader, so a
// bend costs nothing to change.

const limit = 4
export const foldUniforms = ['foldRoot', 'foldOut', 'foldUp']
export const foldVertex = /* wgsl */ `
uniform foldRoot: array<vec4f,${limit}>;
uniform foldOut: array<vec4f,${limit}>;
uniform foldUp: array<vec4f,${limit}>;

// Mirror move() for the flexible part of the wing and the rigid tip.
fn fold(at: vec3f, face: vec3f) -> Skin {
  for (var i=0; i<${limit}; i++) {
    let a = uniforms.foldUp[i].w;
    if (a<=0.) { continue; }
    let o = uniforms.foldOut[i].xyz;
    let u = uniforms.foldUp[i].xyz;
    let q = at-uniforms.foldRoot[i].xyz;
    let s = dot(q,o);
    let h = dot(q,u);
    if (s<=0. || abs(h)>uniforms.foldOut[i].w) { continue; }
    let w = uniforms.foldRoot[i].w;
    let t = min(s,w);
    let b = a*t/w;
    let go = t-b*b*t/6.+(s-t)*cos(a)-sin(b)*h-s;
    let rise = .5*b*t+(s-t)*sin(a)+(cos(b)-1.)*h;
    let x = dot(face,o);
    let y = dot(face,u);
    let normal = face+o*((cos(b)-1.)*x-y*sin(b))+u*(y*(cos(b)-1.)+x*sin(b));
    return Skin(at+o*go+u*rise,normal);
  }
  return Skin(at,face);
}
`

type Fold = {
  part: number
  root: Triple
  out: Triple
  reach: number
  up: Triple
  angle: number
  width: number
}
const dot = (a: Triple, b: Triple) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

export function createFolds(material: ShaderMaterial) {
  let list: Fold[] = []
  function send() {
    const row = (of: (f: Fold) => number[]) =>
      Array.from({ length: limit }, (_, i) => (list[i] ? of(list[i]) : [0, 0, 0, 0])).flat()
    material.setArray4(
      'foldRoot',
      row((f) => [...f.root, f.width]),
    )
    material.setArray4(
      'foldOut',
      row((f) => [...f.out, f.reach]),
    )
    material.setArray4(
      'foldUp',
      row((f) => [...f.up, f.angle]),
    )
  }
  return {
    place(parts: readonly Part[]) {
      list = parts.flatMap((p, part) => {
        if (!p.lifting || p.hinge) return []
        const mean = [0, 1, 2].map((k) => p.points_m.reduce((s, v) => s + v[k] / p.points_m.length, 0))
        const span = (k: number) =>
          Math.max(...p.points_m.map((v) => v[k])) - Math.min(...p.points_m.map((v) => v[k]))
        const side = Math.sign(mean[2])
        const wing = span(2) > span(1)
        const foot = Math.min(...p.points_m.map((v) => Math.abs(v[2])))
        const root: Triple = wing
          ? [0, mean[1], side * wingSpring]
          : [0, finStump - 0.1, side * (foot + 0.5)]
        const out: Triple = wing ? [0, 0, side] : [0, 1, 0]
        return [
          {
            part,
            root,
            out,
            reach: wing ? 3 : 1.9,
            up: wing ? [0, 1, 0] : [0, 0, 1],
            angle: 0,
            width: 1,
          } satisfies Fold,
        ]
      })
      send()
    },
    /** Keep permanent bends after separation. Only an attached wing
     * responds to changes in the aircraft's lift. */
    update(parts: readonly Level[] | undefined, flex: number) {
      let changed = false
      for (const f of list) {
        const wing = f.out[1] === 0
        const state = parts?.[f.part]
        const axis = wing ? 1 : 2
        const lasting = state?.bend?.[axis] ?? 0
        const all = lasting + (wing && !state?.away ? flex : 0)
        const angle = Math.abs(all) < 1e-4 ? 0 : Math.abs(all)
        const up: Triple = [0, 0, 0]
        up[axis] = all < 0 ? -1 : 1
        // The lasting bend is a kink, the springy one runs along the whole span.
        const width = 1.1 + 1.9 * (1 - Math.min(1, Math.abs(lasting) / Math.max(angle, 1e-4)))
        if (angle === f.angle && up[axis] === f.up[axis] && width === f.width) continue
        Object.assign(f, { angle, up, width })
        changed = true
      }
      if (changed) send()
      return changed
    },
    /** Where a place of the ship goes, and a way that starts there. */
    move(at: Triple, way: Triple): [Triple, Triple] {
      for (const { root, out, reach, up, angle: a, width: w } of list) {
        const q = at.map((v, k) => v - root[k]) as Triple
        const s = dot(q, out),
          h = dot(q, up)
        if (!a || s <= 0 || Math.abs(h) > reach) continue
        const t = Math.min(s, w),
          b = (a * t) / w,
          d = s - t
        const go = t - (a * a * t ** 3) / (6 * w * w) + d * Math.cos(a) - Math.sin(b) * h - s
        const rise = (a * t * t) / (2 * w) + d * Math.sin(a) + Math.cos(b) * h - h
        const x = dot(way, out),
          y = dot(way, up)
        const dx = x * Math.cos(b) - y * Math.sin(b) - x,
          dy = y * Math.cos(b) + x * Math.sin(b) - y
        return [
          at.map((v, k) => v + out[k] * go + up[k] * rise) as Triple,
          way.map((v, k) => v + out[k] * dx + up[k] * dy) as Triple,
        ]
      }
      return [at, way]
    },
    /** Rigid turn about the root that stands in for a bend, for shadows. */
    turnOf(part: number) {
      const f = list.find((x) => x.part === part)
      return f && { root: f.root, out: f.out, up: f.up, angle: f.angle }
    },
  }
}
