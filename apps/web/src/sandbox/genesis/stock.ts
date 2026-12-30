import { Constants } from '@babylonjs/core/Engines/constants'
import type { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine.js'
import { Buffer } from '@babylonjs/core/Buffers/buffer'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import { splice, spliced } from '../light/splice'
import type { Dryness, Gardener } from './grove'
import { stride } from './quads'
import { plantFrames } from './kinds'
import { natives } from './natives'
import { profiles, sproutQuads, tuft, tuftQuads } from './tuft'
import { inFrame, misses, turn } from './order'
import { cameraEdges } from './sight'
import { forms } from '../view/forms'
import { fading, grain, reach } from '../view/detail'
import type { Groundcover } from '../land/groundcover'

// Flowers, ferns and reeds stand by the hundred, too many to grow each one. A
// stock of grown plants, several of each kind, sits in a texture. Every place
// takes one of them, turns it, and gives its leaves a pattern of its own. The
// vertex shader fetches the corners. Two draws for the grown variants,
// one for tufts and one for the seed heads still visible beyond them.

/** Different plants of one kind. */
export const each = 7
/** Plants held, and the quads of one close up and further off. */
const held = 84
export const sizes = [
  { quads: 220, fine: true, to: 12, most: 90 },
  { quads: 60, fine: false, to: 34, most: 420 },
] as const
/** Texels of four numbers for each corner. */
const texels = 2
const tufts = { quads: tuftQuads, fine: false, most: 768 }
const tips = { quads: sproutQuads, fine: false, most: 4096 }
const step = 12
function instances(mesh: Mesh, list: Float32Array) {
  const stream = new Buffer(mesh.getScene().getEngine(), list, true, step, false, true)
  mesh.setVerticesBuffer(stream.createVertexBuffer('origin', 0, 4, step, true))
  mesh.setVerticesBuffer(stream.createVertexBuffer('detail', 4, 4, step, true))
  mesh.setVerticesBuffer(stream.createVertexBuffer('plot', 8, 4, step, true))
  return stream
}

/** The plant reads its actual corners from stock using gl_VertexIndex. Equal
 * dummy positions alone would still draw a real leaf. Repeat index zero so
 * the three invocations read precisely the same corner in the same row. */
export function seedHeadTriangle(mesh: Mesh) {
  mesh.setVerticesData('position', new Float32Array(9))
  mesh.setIndices(new Uint16Array([0, 0, 0]))
  // A single-row buffer leaves the real, larger stream cold on Metal.
  const data = new Float32Array(step * 192)
  data.set([0, 0, 0, 1, 0.5, 0.5, 0, 0, 0, 0, 64, 0])
  const stream = instances(mesh, data)
  mesh.forcedInstanceCount = 1
  mesh.onDisposeObservable.addOnce(() => stream.dispose())
}

// The next gather can be 1.5 m away. Ask ahead and don't release a
// layer until all pixels in that interval belong to its replacement.
const margin = 1.5, fineLimit = 17, bedLimit = 38, reedLimit = 53
export const stockReach = Math.max(reedLimit, bedLimit) + margin
const close = sizes[0].to, distant = sizes[1].to
const leavesUntil = forms.herb.forms[0].until
// Include the whole fade of a 30 cm herb. Quantize the prefetch range
// alone so a small lens movement doesn't invalidate a survey.
export const herbRange = () => Math.min(200, Math.max(72, Math.ceil(reach(0.4, forms.herb.forms[1].until) / 8) * 8))
const spanOf = profiles.map(([up, radius]) => Math.max(up, 2 * radius))
const plantPad = (far: number, span: number) => margin + 2 + turn * far + 1.7 * span
// heightOf in settle.ts scales a mature root by at most 1.1 × 1.12.
// Bound the same swaying tips as show(), including broad, low fronds.
export const stockPad = plantPad(stockReach, 1.24 * Math.max(...natives.map(({ tree, genome }, i) =>
  tree ? 0 : genome.height_m * spanOf[i])))

/** Turns the shader of a grown plant into one that draws from the stock. */
export const stocked = spliced(({ vertexSource, fragmentSource }) => ({
  vertexSource: splice(vertexSource, [
    [
      'attribute vec3 position,treeNormal;',
      'uniform highp usampler2D stock;attribute vec4 origin,detail,plot;uniform float meadowLayer,meadowLimit;varying float herbStart;vec3 position,treeNormal;vec4 trait;',
    ],
    ['attribute vec4 trait;', ''],
    ['attribute vec4 own;uniform sampler2D roots;vec4 origin,detail,form;', 'vec4 own,form;'],
    [
      'int slot=int(own.y*65535.+.5);',
      `ivec2 corner_=ivec2(gl_VertexIndex*${texels},int(plot.x+.5));
  uvec4 first_=texelFetch(stock,corner_,0),second_=texelFetch(stock,corner_+ivec2(1,0),0);
  position=uintBitsToFloat(first_.xyz);
  trait=vec4(uvec4(first_.w)>>uvec4(0u,8u,16u,24u)&255u)/255.;
  treeNormal=vec3(ivec3(uvec3(second_.x)<<uvec3(24u,16u,8u))>>24)/127.;
  own=vec4(unpackUnorm2x16(second_.y),unpackUnorm2x16(second_.z));
  // The same plant at another place has leaves of its own.
  own.x=floor(mod(own.x*65535.+.5+floor(detail.z*65535.),65536.))/65535.;
  int slot=int(own.y*65535.+.5);`,
    ],
    [
      'origin=texelFetch(roots,ivec2(slot,0),0);detail=texelFetch(roots,ivec2(slot,1),0);form=texelFetch(roots,ivec2(slot,2),0);',
      'form=vec4(1.,0.,0.,0.);',
    ],
    ['float angle=0.;', 'float angle=6.283185*fract(61.7*seed);'],
    ['vec3 q=position;', `vec3 q=position;
  if(meadowLayer>2.5)q.xz*=1.4+.5*smoothstep(35.,95.,length(eye));
  else if(meadowLayer>1.5)q.xz+=unpackSnorm2x16(second_.w)*32.*(1.-smoothstep(9.,18.,length(eye)));`],
    ['float near_=kindSeen(species,origin.w);', `float near_=clamp(abs(plot.w)/max(.000001,detailGrain*${leavesUntil}.),${fineLimit}.,${distant}.);`],
    [
      'if(form.w>0.)grow=shown=1.;',
      `// Pixel intervals [0,fine), [fine,coarse), [coarse,cover).
  float span_=abs(plot.w),pixels=span_/max(.000001,d*detailGrain);
  float outer=plot.w<0.?${reedLimit}.:${bedLimit}.;
  float remains_=smoothstep(${forms.herb.forms[1].until}.,${fading.from}.,pixels);
  float ready_=1.-smoothstep(.86*meadowLimit,meadowLimit,d);
  float cover_=max(shown,(1.-smoothstep(.77*outer,outer,d))*remains_)*ready_;
  float full_=clamp(span_/max(.000001,detailGrain*${forms.herb.forms[0].until}.),${close}.,${fineLimit}.);
  float fine_=plot.y>0.?plantArrival(plot.y-1.)*(1.-smoothstep(.75*full_,full_,d))*ready_:0.;
  float coarse_=max(fine_,plot.z>0.?plantArrival(plot.z-1.)*shown*ready_:0.);
  herbStart=meadowLayer<.5?0.:meadowLayer<1.5?fine_:coarse_;
  shown=meadowLayer<.5?fine_:meadowLayer<1.5?coarse_:cover_;
  if(meadowLayer>2.5){
    herbStart=cover_;
    shown=remains_*plantArrival(plot.y)*(1.-smoothstep(.82*plot.z,plot.z,d));
  }
  if(shown<=herbStart){gl_Position=vec4(2.,2.,2.,1.);return;}
  grow=1.;`,
    ],
  ]),
  fragmentSource: splice(fragmentSource, [
    ['varying float shown;', 'varying float shown,herbStart;'],
    ['if(grainAt(gl_FragCoord.xy)>=shown)discard;', 'float mask_=grainAt(gl_FragCoord.xy);if(mask_<herbStart||mask_>=shown)discard;'],
  ]),
}))

type Slot = { kind: number; used: number; ready: boolean; quads?: number; first?: number }

/** Seven packed words per corner, eight in a pair of texture samples. */
function unpack(data: ArrayBuffer, quads: number, to: Uint32Array) {
  const from = new Uint32Array(data)
  for (let v = 0; v < quads * 4; v++)
    to.set(from.subarray((v * stride) / 4, ((v + 1) * stride) / 4), v * texels * 4)
}

export function stock(
  scene: Scene,
  make: (mesh: Mesh) => ShaderMaterial,
  world: number,
  hire: Gardener,
  dry: Dryness = () => 0,
) {
  const engine = scene.getEngine() as WebGPUEngine
  const layers = [...sizes, tufts, tips].map(({ quads, fine, most }, layer) => {
    const width = quads * 4 * texels
    const fixed = layer >= sizes.length
    const mesh = new Mesh(layer === 3 ? 'Meadow seed heads' : fixed ? 'Meadow tufts' : fine ? 'Meadow plants' : 'Meadow plants further off', scene)
    // Babylon wants positions. The shader reads its own from the texture.
    mesh.setVerticesData('position', new Float32Array(quads * 12))
    const index = new Uint16Array(quads * 6)
    for (let q = 0; q < quads; q++)
      index.set([q * 4, q * 4 + 1, q * 4 + 2, q * 4, q * 4 + 2, q * 4 + 3], q * 6)
    mesh.setIndices(index)
    mesh.isPickable = false
    mesh.alwaysSelectAsActiveMesh = true
    mesh.metadata = { skipRadiance: true }
    const rows = fixed ? natives.length : held, data = fixed ? new Uint32Array(width * rows * 4) : null
    if (data) natives.forEach(({ tree }, i) => {
      if (tree) return
      const base = tuft(i, false, quads)
      const row = data.subarray(i * width * 4)
      unpack(base, quads, row)
      if (layer === 3) return
      const far = new Float32Array(base), near = new Float32Array(tuft(i, true))
      // The unused word of a corner carries how much its edges widen
      // close up. Only x and z vary, both in units of 1/1024 root heights.
      for (let v = 0; v < quads * 4; v++) {
        const k = v * stride / 4
        const x = Math.round((near[k] - far[k]) * 1024), z = Math.round((near[k + 2] - far[k + 2]) * 1024)
        row[v * 8 + 7] = (x & 65535) | (z << 16)
      }
    })
    const texture = new RawTexture(
      data,
      width,
      rows,
      Constants.TEXTUREFORMAT_RGBA_INTEGER,
      scene,
      false,
      false,
      Texture.NEAREST_SAMPLINGMODE,
      Constants.TEXTURETYPE_UNSIGNED_INTEGER,
    )
    texture.name = 'Meadow • stock'
    const list = new Float32Array(most * step)
    const stream = instances(mesh, list)
    mesh.setEnabled(false)
    const material = make(mesh)
    material.setTexture('stock', texture).setFloat('meadowLayer', layer)
    material.setFloat('meadowLimit', 64)
    mesh.material = material
    const slots: Slot[] = Array.from({ length: held }, () => ({ kind: -1, used: 0, ready: false }))
    return {
      mesh,
      material,
      texture,
      width,
      list,
      stream,
      slots,
      where: new Map<number, number>(),
      quads,
      fine,
      most,
    }
  })
  let clock = 0, retire = Infinity
  const births = new WeakMap<Float32Array, number>()
  let edges: Float64Array | undefined, lens = grain()
  const current = new Float64Array(12)
  const view = () => cameraEdges(scene.activeCamera, current)
  type Layer = (typeof layers)[number]
  /** The slot of a plant, if it has grown. Asks for it if not. */
  function find(l: Layer, species: number, n: number, height: number) {
    const kind = species * each + n
    let at = l.where.get(kind)
    if (at === undefined) {
      at = 0
      for (let i = 1; i < held; i++) if (l.slots[i].used < l.slots[at].used) at = i
      const s = l.slots[at]
      // All are in use, or this one is still on its way.
      if (s.used >= clock || (s.kind >= 0 && !s.ready)) return undefined
      if (s.kind >= 0) l.where.delete(s.kind)
      l.slots[at] = { kind, used: clock, ready: false }
      l.where.set(kind, at)
      const slot = at
      hire.ask(
        // Not the address of any plant that stands in the land.
        {
          id: kind,
          species,
          x: 90000 + 40 * n,
          z: 90000,
          height,
          fullness: 1,
          fine: l.fine,
          slot,
          quads: l.quads,
          world,
        },
        (g) => {
          const to = new Uint32Array(l.width * 4)
          unpack(g.data, g.quads, to)
          const texture = l.texture.getInternalTexture()
          if (texture) engine.updateTextureData(texture, to, 0, slot, l.width, 1)
          l.slots[slot].quads = g.quads
          l.slots[slot].ready = true
        },
      )
    }
    const s = l.slots[at]
    s.used = clock
    return s.ready ? at : undefined
  }
  return {
    meshes: layers.map((l) => l.mesh),
    get refresh() { return scene.getFrameId() >= retire || lens !== grain() || !inFrame({ edges }, { edges: view() }) },
    /** Records as in `scatter.ts`, those within reach of the camera. */
    show(
      plants: Iterable<Float32Array | number[]>,
      x: number,
      y: number,
      z: number,
      height: (species: number) => number,
      reeds?: ReadonlySet<ArrayLike<number>>,
      horizon?: Pick<Groundcover, 'reeds' | 'flowers'>,
    ) {
      clock++
      const frame = scene.getFrameId()
      retire = Infinity
      lens = grain()
      edges = view()?.slice()
      // Keep enough room for movement and rotation before the next list,
      // displacement between survey and terrain, and the swaying leaf tips.
      const off = (list: ArrayLike<number>, k: number, far: number) =>
        edges && misses(edges, list[k] - x, list[k + 1] - y, list[k + 2] - z,
          plantPad(far, list[k + 3] * spanOf[list[k + 7]]))
      const near: { list: ArrayLike<number>; k: number; far: number; wet: boolean }[] = []
      for (const list of plants) {
        const wet = !!reeds?.has(list), reach = (wet ? reedLimit : bedLimit) + margin
        for (let k = 0; k < list.length; k += 8) {
          const far = Math.hypot(list[k] - x, list[k + 1] - y, list[k + 2] - z)
          if (far < reach) near.push({ list, k, far, wet })
        }
      }
      near.sort((a, b) => a.far - b.far)
      const count = layers.map(() => 0)
      // Variant ownership follows the camera's position, independent of
      // heading. A turn cannot change a nearby stem into another variant.
      const occupied = [0, 0]
      const needed = [0, 0]
      let limit = near.length ? 64 : 0.01
      for (const { list, k, far, wet } of near) {
        if (count[2] >= tufts.most) {
          if (horizon) limit = Math.max(2, far - margin)
          break
        }
        const species = list[k + 7],
          n = Math.min(each - 1, Math.floor(list[k + 6] * each))
        const span = list[k + 3] * spanOf[species] * (wet ? -1 : 1)
        const grownTo = Math.abs(span) / (lens * leavesUntil)
        const fineTo = Math.min(fineLimit, Math.max(close, grownTo))
        const leavesTo = Math.min(distant, Math.max(fineLimit, grownTo))
        const first = (layer: number, slot?: number) => {
          if (slot === undefined) return 0
          const start = layers[layer].slots[slot].first ??= frame
          if (frame < start + plantFrames) retire = Math.min(retire, start + plantFrames)
          return start + 1
        }
        const fine = far < fineTo + margin && occupied[0] < sizes[0].most
          ? find(layers[0], species, n, height(species)) : undefined
        const full = first(0, fine)
        const needCoarse = !full || frame < full - 1 + plantFrames || far > 0.75 * fineTo - margin
        const coarse = needCoarse && far < leavesTo + margin && occupied[1] < sizes[1].most
          ? find(layers[1], species, n, height(species)) : undefined
        const leaves = first(1, coarse)
        const needTuft = needCoarse && (!leaves || frame < leaves - 1 + plantFrames || far > 0.75 * leavesTo - margin)
        if (fine !== undefined) occupied[0]++
        if (coarse !== undefined) occupied[1]++
        if (off(list, k, far)) continue
        const kind = species + dry(species, list[k], list[k + 2])
        const draw = (i: number, slot: number) => {
          const l = layers[i], at = count[i]++ * step
          if (i < 2) needed[i] = Math.max(needed[i], l.slots[slot].quads ?? l.quads)
          for (let c = 0; c < 8; c++) l.list[at + c] = list[k + c]
          l.list[at + 7] = kind
          l.list[at + 8] = slot
          l.list[at + 9] = full
          l.list[at + 10] = leaves
          l.list[at + 11] = span
        }
        if (fine !== undefined) draw(0, fine)
        if (coarse !== undefined) draw(1, coarse)
        if (needTuft) draw(2, species)
      }
      if (horizon) {
        const radius = herbRange(), per = 1 / (forms.herb.forms[1].until * lens)
        const l = layers[3]
        for (const patch of [horizon.flowers, horizon.reeds]) for (const list of patch) {
          const wet = patch === horizon.reeds
          const first = births.get(list) ?? frame
          if (first === frame) births.set(list, frame)
          for (let k = 0; k < list.length && count[3] < l.most; k += 8) {
            const d2 = (list[k] - x) ** 2 + (list[k + 1] - y) ** 2 + (list[k + 2] - z) ** 2
            // The active coarse shape covers the entire interval up close.
            if (d2 < Math.max(0, Math.min(0.86 * limit, 0.75 * fineLimit) - margin - 2) ** 2) continue
            const species = list[k + 7], span = list[k + 3] * spanOf[species]
            if (d2 > (span * per + margin + 2) ** 2) continue
            const end = Math.min(radius, reedLimit / Math.sqrt(Math.max(0.001, list[k + 6])))
            if (d2 > (end + margin + 2) ** 2 || off(list, k, Math.sqrt(d2))) continue
            const at = count[3]++ * step
            for (let j = 0; j < 7; j++) l.list[at + j] = list[k + j]
            l.list[at + 7] = species + dry(species, list[k], list[k + 2])
            l.list[at + 8] = species
            l.list[at + 9] = first
            l.list[at + 10] = end
            l.list[at + 11] = wet ? -span : span
          }
        }
      }
      layers.forEach((l, i) => {
        l.material.setFloat('meadowLimit', limit)
        l.mesh.setEnabled(count[i] > 0)
        if (!count[i]) return
        // The stock allocates a full row for each species. Don't shade
        // empty trailing quads that none of this draw's plants use.
        if (i < 2) l.mesh.subMeshes[0].indexCount = 6 * needed[i]
        l.stream.updateDirectly(l.list.subarray(0, count[i] * step), 0, count[i], false)
        l.mesh.forcedInstanceCount = count[i]
      })
      return count
    },
    dispose() {
      for (const l of layers) {
        l.stream.dispose()
        l.texture.dispose()
      }
    },
  }
}
