import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import type { Part } from '../simulation/airframe'
import type { Triple } from '../simulation/schema'
import { finStump, wingStump } from './cuts'

// Wings and fins that bend: a little and evenly under every load, and for good close
// to the root when they are overloaded. The skin follows in the vertex shader, so a
// bend costs nothing to change.

const limit = 4
export const foldUniforms = ['foldRoot', 'foldOut', 'foldUp']
export const foldVertex = `
// Root with the length that bends, way to the tip with the reach across, and the way
// it bends with the angle.
uniform vec4 foldRoot[${limit}],foldOut[${limit}],foldUp[${limit}];
void fold(inout vec3 at,inout vec3 face){
  for(int i=0;i<${limit};i++){
    float a=foldUp[i].w;
    if(a<=0.)continue;
    vec3 o=foldOut[i].xyz,u=foldUp[i].xyz,q=at-foldRoot[i].xyz;
    float s=dot(q,o),h=dot(q,u),w=foldRoot[i].w;
    if(s<=0.||abs(h)>foldOut[i].w)continue;
    float t=min(s,w),b=a*t/w,d=s-t;
    float go=t-a*a*t*t*t/(6.*w*w)+d*cos(a),rise=a*t*t/(2.*w)+d*sin(a);
    at+=o*(go-sin(b)*h-s)+u*(rise+cos(b)*h-h);
    float x=dot(face,o),y=dot(face,u);
    face+=o*(x*cos(b)-y*sin(b)-x)+u*(y*cos(b)+x*sin(b)-y);
  }
}`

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
          ? [0, mean[1], side * (wingStump - 0.25)]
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
    /** `bends` in the order of the parts, `flex` the angle of the wings under load. */
    update(bends: (part: number) => Triple | undefined, flex: number) {
      let changed = false
      for (const f of list) {
        const wing = f.out[1] === 0
        const bend = bends(f.part)
        const axis = wing ? 1 : 2
        const lasting = bend?.[axis] ?? 0
        const all = lasting + (wing ? flex : 0)
        const angle = Math.abs(all) < 1e-4 ? 0 : Math.abs(all)
        const up: Triple = [0, 0, 0]
        up[axis] = all < 0 ? -1 : 1
        // The lasting bend is a kink, the springy one runs along the whole span.
        const width = 1.1 + 1.9 * (1 - Math.min(1, Math.abs(lasting) / Math.max(angle, 1e-4)))
        if (angle === f.angle && up[axis] === f.up[axis]) continue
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
