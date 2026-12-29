import { Constants } from '@babylonjs/core/Engines/constants'
import { MultiRenderTarget } from '@babylonjs/core/Materials/Textures/multiRenderTarget'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture'
import { Color4 } from '@babylonjs/core/Maths/math.color'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'

// Trees grown from the habit of each species: how branches leave the trunk,
// how long they get, how they droop with age and how sprays clothe them.
// Lengths are in heights of the tree, with the foot at the origin.

type P = [number, number, number]
export type Growth = { positions: number[]; indices: number[]; traits: number[]; normals: number[] }
type Habit = {
  /** Longest branch, and where the lowest living one leaves the trunk. */
  reach: number
  foot: number
  /** Height between whorls, and branches in each. */
  step: number
  ring: number
  /** Angle of the lowest and highest branches above level, in radians. */
  low: number
  high: number
  spray: number
  dense: number
}
const habits: readonly Habit[] = [
  { reach: 0.165, foot: 0.045, step: 0.0225, ring: 5, low: -0.42, high: 0.85, spray: 0.05, dense: 1 },
  { reach: 0.145, foot: 0.03, step: 0.0205, ring: 5, low: -0.16, high: 0.7, spray: 0.043, dense: 1.15 },
  { reach: 0.185, foot: 0.1, step: 0.03, ring: 4, low: -0.05, high: 0.95, spray: 0.052, dense: 0.8 },
]
/** Radius of each crown, for light that passes through it. */
export const crownReach = [0.165, 0.145, 0.185, 0.25] as const

export function grow(species: number, seed = 7): Growth {
  let s = (seed * 7919 + species * 104729) >>> 0
  const random = () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const between = (a: number, b: number) => a + (b - a) * random()
  const out: Growth = { positions: [], indices: [], traits: [], normals: [] }
  const unit = (v: P): P => {
    const l = Math.hypot(...v) || 1
    return [v[0] / l, v[1] / l, v[2] / l]
  }
  const cross = (a: P, b: P): P => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
  const add = (a: P, b: P, k = 1): P => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
  const vertex = (p: P, n: P, trait: [number, number, number, number]) => {
    out.positions.push(...p)
    out.normals.push(...n)
    out.traits.push(...trait)
    return out.positions.length / 3 - 1
  }
  /** Round timber along a line of points. */
  function limb(points: P[], radii: number[], sides: number, tone: number) {
    let previous: number[] | undefined
    points.forEach((p, i) => {
      const along = unit(add(points[Math.min(points.length - 1, i + 1)], points[Math.max(0, i - 1)], -1))
      const a = unit(cross(along, Math.abs(along[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])),
        b = cross(along, a)
      const now: number[] = []
      for (let k = 0; k < sides; k++) {
        const t = (k * 2 * Math.PI) / sides
        const n = add([a[0] * Math.cos(t), a[1] * Math.cos(t), a[2] * Math.cos(t)], b, Math.sin(t))
        now.push(vertex(add(p, n, radii[i]), n, [0, tone, k / sides, i / points.length]))
      }
      if (previous)
        for (let k = 0; k < sides; k++) {
          const q = (k + 1) % sides
          out.indices.push(previous[k], previous[q], now[k], previous[q], now[q], now[k])
        }
      previous = now
    })
  }
  /** One flat spray of needles or leaves, bent under its own weight. */
  function spray(base: P, along: P, length: number, width: number, roll: number, sag: number, tone: number) {
    const side = unit(cross(along, Math.abs(along[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0])),
      face = cross(side, along)
    const wide = add([side[0] * Math.cos(roll), side[1] * Math.cos(roll), side[2] * Math.cos(roll)], face, Math.sin(roll))
    const normal = unit(cross(along, wide))
    if (normal[1] < 0) normal.forEach((v, i) => (normal[i] = -v))
    let last = -1
    for (let i = 0; i < 3; i++) {
      const t = i / 2
      const mid = add(base, along, length * t)
      mid[1] -= sag * t * t * length
      const k = vertex(add(mid, wide, -width / 2), normal, [1, tone * (0.82 + 0.3 * t), 0, t])
      vertex(add(mid, wide, width / 2), normal, [1, tone * (0.82 + 0.3 * t), 1, t])
      if (last >= 0) out.indices.push(last, last + 1, k, last + 1, k + 1, k)
      last = k
    }
  }
  if (species > 3) {
    // Shrubs: many stems from one root, clothed from the ground up.
    const juniper = species === 4
    const stems = juniper ? 15 : 19
    for (let i = 0; i < stems; i++) {
      const open = Math.sqrt((i + 0.4) / stems)
      const a = i * 2.4 + between(-0.25, 0.25)
      const end: P = [Math.cos(a) * open * between(0.42, 0.6), (juniper ? 1 : 0.94) * (1 - 0.52 * open * open) * between(0.8, 1.02), Math.sin(a) * open * between(0.42, 0.6)]
      const root: P = [Math.cos(a) * 0.05, -0.02, Math.sin(a) * 0.05]
      const at = (t: number): P => [
        root[0] + (end[0] - root[0]) * t ** 0.8,
        root[1] + (end[1] - root[1]) * t ** 1.25,
        root[2] + (end[2] - root[2]) * t ** 0.8,
      ]
      limb([0, 0.3, 0.65, 1].map(at), [0.02, 0.014, 0.008, 0.002].map((r) => r * between(0.8, 1.2)), 4, 0.6)
      const many = juniper ? 64 : 48
      for (let k = 0; k < many; k++) {
        const t = k === 0 ? 0.96 : 0.1 + 0.88 * random() ** 0.7
        const p = at(t),
          ahead = unit(add(at(Math.min(1, t + 0.05)), at(t - 0.05), -1))
        const b = k * 2.4
        const side = unit(cross(ahead, [Math.cos(b), 0.15, Math.sin(b)]))
        const way = unit(add(ahead, side, k === 0 ? 0.1 : between(0.6, 1.3)))
        const size = (juniper ? 0.085 : 0.07) * between(0.75, 1.3)
        const from = add(p, side, size * between(0, 0.9))
        spray(from, way, size, size * (juniper ? 0.7 : 0.8), between(-1.4, 1.4), 0.12, 0.6 + 0.4 * t * Math.min(1, 0.55 + Math.hypot(...p)) + between(-0.08, 0.08))
      }
    }
    return out
  }
  const lean = between(0, 6.28),
    sway = between(0.004, 0.012)
  const stem = (y: number): P => [
    Math.cos(lean) * sway * Math.sin(y * 5),
    y,
    Math.sin(lean) * sway * Math.sin(y * 4.1 + 0.6) - Math.sin(lean) * sway * Math.sin(0.6),
  ]
  const thick = species === 3 ? 0.0125 : 0.0105
  const top = species === 3 ? 0.9 : 0.995
  const heights = Array.from({ length: 12 }, (_, i) => (i / 11) ** 1.15 * top)
  limb(
    heights.map(stem),
    heights.map((y) => thick * (1 - y / (top + 0.01)) ** 0.8 * (1 + 0.55 * Math.max(0, 1 - y * 22)) + 0.0006),
    9,
    0.8,
  )

  if (species < 3) {
    const h = habits[species]
    let turn = 0
    for (let y = h.foot; y < 0.975; y += h.step * (1 - 0.45 * y) * between(0.8, 1.2)) {
      turn += 2.4
      const young = y ** 1.15
      const count = h.ring + (random() < 0.4 ? 1 : 0)
      for (let i = 0; i < count; i++) {
        const heading = turn + ((i + between(-0.28, 0.28)) * 2 * Math.PI) / count
        // Lower branches lose their tips and some die back.
        const worn = y < h.foot + 0.09 ? between(0.45, 0.95) : 1
        const length = (h.reach * 1.12 * (1 - y) ** 1.08 + 0.004) * (random() < 0.12 ? between(0.4, 0.7) : between(0.78, 1.16)) * worn
        const rise = h.low + (h.high - h.low) * young + between(-0.13, 0.13)
        const out_: P = [Math.cos(heading), 0, Math.sin(heading)]
        const at = (t: number): P => {
          const p = add(stem(y + between(0, 0.0001)), out_, length * t * Math.cos(rise))
          p[1] += length * (Math.sin(rise) * t + 0.3 * t * t * (1 - young) - 0.16 * Math.sin(Math.PI * t) * (1 - young))
          return p
        }
        const line = [0, 0.35, 0.7, 1].map(at)
        if (length > 0.035) limb(line, [0.0026, 0.0019, 0.0012, 0.0005].map((r) => r * (0.4 + length * 5)), 3, 0.62)
        const size = Math.min(h.spray, 0.011 + length * 0.46)
        const many = Math.max(1, Math.round((length / size) * 2.1 * h.dense))
        for (let k = 0; k <= many; k++) {
          const t = k === many ? 0.9 : 0.16 + (0.8 * (k + between(0, 0.7))) / many
          const tip = k === many
          const p = at(t),
            ahead = unit(add(at(Math.min(1, t + 0.08)), at(t - 0.08), -1))
          const side = unit(cross(ahead, [0, 1, 0]))
          const fork = tip ? between(-0.12, 0.12) : (k % 2 ? 1 : -1) * between(0.55, 1.05)
          const way = unit(add(ahead, side, fork))
          const grown = size * between(0.8, 1.2) * (tip ? 1.1 : 1.12 - 0.35 * t)
          spray(p, way, grown, grown * 0.82, between(-0.5, 0.5), 0.28 * (1 - young), 0.62 + 0.42 * t + between(-0.07, 0.07))
          // Short twigs stand up and hang down, so a branch has depth.
          if (!tip && random() < 0.55 * h.dense)
            spray(p, unit(add(way, [0, random() < 0.62 ? -1 : 0.8, 0], 0.75)), grown * 0.72, grown * 0.6, between(-1.4, 1.4), 0.2, 0.55 + 0.35 * t)
        }
      }
    }
    for (let i = 0; i < 5; i++) {
      const a = i * 2.4
      spray(stem(0.945 + 0.008 * i), unit([0.22 * Math.cos(a), 1, 0.22 * Math.sin(a)]), 0.04 - i * 0.003, 0.012, a, 0, 1.02)
    }
    return out
  }

  // Broadleaf: a bare lower stem, limbs that reach up, forking twice.
  const fork = (base: P, way: P, length: number, radius: number, level: number) => {
    const bend = unit(add(way, [between(-0.3, 0.3), 0.16, between(-0.3, 0.3)]))
    const mid = add(base, way, length * 0.5),
      end = add(mid, bend, length * 0.5)
    if (radius > 0.0008) limb([base, mid, end], [radius, radius * 0.72, radius * 0.45], level ? 3 : 5, 0.72)
    const children = level < 2 ? 4 : 0
    for (let i = 0; i < children; i++) {
      const a = i * 2.4 + between(0, 1.2)
      const side = unit(cross(bend, [Math.cos(a), 0.2, Math.sin(a)]))
      fork(i < 2 ? end : add(base, way, length * between(0.35, 0.5)), unit(add(bend, side, between(0.55, 0.95))), length * between(0.5, 0.68), radius * 0.48, level + 1)
    }
    if (level > 0)
      for (let i = 0; i < (level === 2 ? 4 : 2); i++) {
        const way_ = unit([bend[0] + between(-0.9, 0.9), bend[1] + between(-0.8, 0.5), bend[2] + between(-0.9, 0.9)])
        const from = add(mid, bend, length * 0.5 * random())
        const depth = Math.min(1, Math.hypot(from[0], from[2]) / 0.2)
        const size = between(0.036, 0.056)
        spray(from, way_, size, size * 0.86, between(-1.3, 1.3), 0.45, 0.66 + 0.36 * depth + between(-0.08, 0.08))
      }
  }
  for (let i = 0; i < 17; i++) {
    const t = i / 16
    const y = 0.3 + 0.53 * t
    const a = i * 2.4 + between(-0.3, 0.3)
    const rise = 0.42 + 0.75 * t
    const length = (0.17 - 0.075 * t) * (0.72 + 0.28 * Math.min(1, t * 5)) * between(0.85, 1.15)
    fork(stem(y), [Math.cos(a) * Math.cos(rise), Math.sin(rise), Math.sin(a) * Math.cos(rise)], length, 0.0042 * (1.15 - 0.5 * t), 0)
  }
  return out
}

/** Every species is photographed from eight sides at three heights. */
export const portrait = { across: 16, down: 6, sides: 8, tilts: [0, 0.56, 1.19], half: [0.3, 0.6], width: 128, height: 256 } as const

export type Portraits = { tone: BaseTexture; shape: BaseTexture; dispose: () => void }

/** Draw all views of all species into two pictures: tone, share of leaf,
 * depth and cover in one, the way the crown faces in the other. */
export function portraits(scene: Scene, shoots: BaseTexture): Portraits {
  const { across, down, sides, tilts, half, width, height } = portrait
  const size = { width: across * width, height: down * height }
  const target = new MultiRenderTarget('Woodland • portraits', size, 2, scene, {
    generateMipMaps: true,
    types: [Constants.TEXTURETYPE_UNSIGNED_BYTE, Constants.TEXTURETYPE_UNSIGNED_BYTE],
    samplingModes: [Constants.TEXTURE_TRILINEAR_SAMPLINGMODE, Constants.TEXTURE_TRILINEAR_SAMPLINGMODE],
    generateDepthBuffer: true,
  })
  target.onClearObservable.add((engine) => engine.clear(new Color4(0, 0, 0, 0), true, true, true))
  target.renderList = []
  target.ignoreCameraViewport = true
  const views = tilts.length * sides
  const vertexSource = `
precision highp float;
attribute vec3 position,treeNormal;attribute vec4 trait;
uniform float species;
varying vec3 facing;varying vec4 part;varying vec3 tile;
void main(){
  int k=gl_InstanceID;
  float az=6.2831853*float(k%${sides})/${sides}.,el=k/${sides}==0?${tilts[0].toFixed(3)}:k/${sides}==1?${tilts[1].toFixed(3)}:${tilts[2].toFixed(3)};
  vec3 d=vec3(cos(az)*cos(el),sin(el),sin(az)*cos(el)),right=vec3(sin(az),0.,-cos(az)),up=cross(d,right);
  vec3 c=position-vec3(0.,.5,0.);
  tile=vec3(dot(c,right)/${half[0]},dot(c,up)/${half[1]},dot(c,d));
  int index=int(species)*${views}+k;
  vec2 cell=vec2(index%${across},index/${across});
  // The side nearest the portrait camera is at the low end of WebGPU's [0,1] clip depth.
  gl_Position=vec4((cell+.5+.5*tile.xy)/vec2(${across}.,${down}.)*2.-1.,.5-.5*tile.z,1.);
  vec3 bulge=normalize(vec3(position.x,species<2.5?.16*length(position.xz)+.02:.9*(position.y-.6),position.z)+vec3(0.,.001,0.));
  facing=trait.x>.5?normalize(bulge+.6*treeNormal*sign(dot(treeNormal,bulge)+.001)):treeNormal;
  part=trait;
}`
  const fragmentSource = `
precision highp float;
varying vec3 facing;varying vec4 part;varying vec3 tile;
uniform float species;uniform sampler2D shoots;
layout(location=0) out vec4 tone;layout(location=1) out vec4 shape;
void main(){
  if(any(greaterThan(abs(tile.xy),vec2(.985))))discard;
  float leaf=0.,shade=part.y*.8;
  if(part.x>.5){
    vec4 twig=textureLod(shoots,vec2(part.z,(part.w+step(2.6,species))*.5),1.5);
    if(twig.a<.36)discard;
    leaf=twig.g/twig.a;shade=part.y*(.389+1.036*twig.r/twig.a);
  }
  tone=vec4(shade*.5,leaf,tile.z+.5,1.);
  shape=vec4(normalize(facing)*.5+.5,1.);
}`
  const meshes = [0, 1, 2, 3].map((species) => {
    const mesh = new Mesh('Portrait ' + species, scene)
    const g = grow(species)
    mesh.setVerticesData('position', g.positions)
    mesh.setVerticesData('treeNormal', g.normals, false, 3)
    mesh.setVerticesData('trait', g.traits, false, 4)
    mesh.setIndices(g.indices)
    const material = new ShaderMaterial('Portrait ' + species, scene, { vertexSource, fragmentSource }, {
      attributes: ['position', 'treeNormal', 'trait'],
      uniforms: ['species'],
      samplers: ['shoots'],
    })
    material.setFloat('species', species).setTexture('shoots', shoots)
    material.backFaceCulling = false
    mesh.material = material
    mesh.alwaysSelectAsActiveMesh = true
    mesh.forcedInstanceCount = views
    mesh.isVisible = false
    mesh.metadata = { skipRadiance: true }
    return { mesh, material }
  })
  let gone = false
  const clear = () => {
    for (const { mesh, material } of meshes.splice(0)) {
      mesh.dispose()
      material.dispose()
    }
  }
  const develop = scene.onBeforeRenderObservable.add(() => {
    if (!shoots.isReady() || !meshes.every(({ mesh, material }) => material.isReady(mesh, true))) return
    develop.remove()
    for (const { mesh } of meshes) mesh.isVisible = true
    target.renderList = meshes.map((m) => m.mesh)
    target.refreshRate = 0
    target.onAfterUnbindObservable.addOnce(() => {
      // Hidden at once, or the camera draws the whole sheet over this frame.
      for (const { mesh } of meshes) mesh.isVisible = false
      setTimeout(clear)
    })
    scene.customRenderTargets.push(target)
  })
  return {
    tone: target.textures[0],
    shape: target.textures[1],
    dispose() {
      if (gone) return
      gone = true
      develop.remove()
      clear()
      target.dispose()
    },
  }
}
