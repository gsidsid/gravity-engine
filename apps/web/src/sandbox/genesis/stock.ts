import { Constants } from '@babylonjs/core/Engines/constants'
import type { Engine } from '@babylonjs/core/Engines/engine'
import '@babylonjs/core/Engines/Extensions/engine.rawTexture'
import '@babylonjs/core/Engines/Extensions/engine.dynamicTexture'
import { Buffer } from '@babylonjs/core/Buffers/buffer'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import { splice, spliced } from '../light/splice'
import { furthest, seenTo } from '../land/reach'
import type { Dryness, Gardener } from './grove'
import { fading, seen } from '../view/detail'
import { stride } from './pack'

// Flowers, ferns and reeds stand by the hundred, too many to grow each one. A
// stock of grown plants, several of each kind, sits in a texture. Every place
// takes one of them, turns it, and gives its leaves a pattern of its own. The
// vertex shader fetches the corners, so all of them are three draws.

/** Different plants of one kind. */
export const each = 7
/** Plants held, and the quads of one close up, further off, and as far as it
 * can be seen. `to` is in metres, for a plant of the usual height or less. */
const held = 84,
  usual = 0.4
export const sizes = [
  { name: 'Meadow plants', quads: 220, fine: true, to: 12, most: 90 },
  { name: 'Meadow plants further off', quads: 60, fine: false, to: 34, most: 360 },
  { name: 'Meadow plants far off', quads: 12, fine: false, to: furthest, most: 1500 },
] as const
/** Call `show` again after so many metres, or after a turn by that angle. */
export const step = 1.5,
  turn = 0.15
/** Texels of four numbers for each corner. */
const texels = 2

/** Turns the shader of a grown plant into one that draws from the stock. */
export const stocked = spliced(({ vertexSource, fragmentSource }) => ({
  vertexSource: splice(vertexSource, [
    [
      'attribute vec3 position,treeNormal;',
      'uniform highp usampler2D stock;uniform float sight;attribute vec4 origin,detail;attribute float plot;vec3 position,treeNormal;vec4 trait;',
    ],
    ['attribute vec4 trait;', ''],
    ['attribute vec4 own;uniform sampler2D roots;vec4 origin,detail,form;', 'vec4 own,form;'],
    [
      'int slot=int(own.y*65535.+.5);',
      `ivec2 corner_=ivec2(gl_VertexID*${texels},int(plot+.5));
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
    ['float near_=kindSeen(species,origin.w);', `float near_=min(${furthest.toFixed(1)},origin.w/(${fading.to.toFixed(1)}*sight))*(.55+.45*fract(detail.z*97.3));`],
  ]),
  fragmentSource,
}))

type Slot = { kind: number; used: number; ready: boolean }

export function stock(
  scene: Scene,
  make: (mesh: Mesh) => ShaderMaterial,
  world: number,
  hire: Gardener,
  dry: Dryness = () => 0,
) {
  const engine = scene.getEngine() as Engine
  const layers = sizes.map(({ name, quads, fine, most }) => {
    const width = quads * 4 * texels
    const mesh = new Mesh(name, scene)
    // Babylon wants positions. The shader reads its own from the texture.
    mesh.setVerticesData('position', new Float32Array(quads * 12))
    const index = new Uint16Array(quads * 6)
    for (let q = 0; q < quads; q++)
      index.set([q * 4, q * 4 + 1, q * 4 + 2, q * 4, q * 4 + 2, q * 4 + 3], q * 6)
    mesh.setIndices(index)
    mesh.isPickable = false
    mesh.alwaysSelectAsActiveMesh = true
    mesh.metadata = { skipRadiance: true }
    const texture = new RawTexture(
      new Uint32Array(width * held * 4),
      width,
      held,
      Constants.TEXTUREFORMAT_RGBA_INTEGER,
      scene,
      false,
      false,
      Texture.NEAREST_SAMPLINGMODE,
      Constants.TEXTURETYPE_UNSIGNED_INTEGER,
    )
    texture.name = 'Meadow • stock'
    const list = new Float32Array(most * 9)
    const stream = new Buffer(engine, list, true, 9, false, true)
    mesh.setVerticesBuffer(stream.createVertexBuffer('origin', 0, 4, 9, true))
    mesh.setVerticesBuffer(stream.createVertexBuffer('detail', 4, 4, 9, true))
    mesh.setVerticesBuffer(stream.createVertexBuffer('plot', 8, 1, 9, true))
    mesh.setEnabled(false)
    const material = make(mesh)
    material.setTexture('stock', texture)
    mesh.material = material
    const slots: Slot[] = Array.from({ length: held }, () => ({ kind: -1, used: 0, ready: false }))
    return {
      mesh,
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
  let clock = 0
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
          // Seven numbers for a corner in the packed plant, eight here.
          const from = new Uint32Array(g.data),
            to = new Uint32Array(l.width * 4)
          for (let v = 0; v < g.quads * 4; v++)
            to.set(from.subarray((v * stride) / 4, ((v + 1) * stride) / 4), v * texels * 4)
          const texture = l.texture.getInternalTexture()
          if (texture) engine.updateTextureData(texture, to, 0, slot, l.width, 1)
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
    /** Records as in `scatter.ts`, those within reach of the camera. */
    show(
      plants: Iterable<Float32Array | number[]>,
      x: number,
      y: number,
      z: number,
      height: (species: number) => number,
      /** Where the camera looks, and half the angle it sees, corners included. */
      gaze?: { x: number; y: number; z: number; cone: number },
    ) {
      clock++
      const near: { list: ArrayLike<number>; k: number; far: number; form: number }[] = []
      const pixel = seen().pixel,
        // A little wider than the picture, for a turn until the next call.
        edge = gaze ? Math.cos(Math.min(Math.PI, gaze.cone + turn * 1.5)) : -1
      for (const list of plants)
        for (let k = 0; k < list.length; k += 8) {
          const u = list[k] - x,
            v = list[k + 1] - y,
            w = list[k + 2] - z,
            far = Math.hypot(u, v, w)
          // Those at the feet stay, their shade reaches into the picture.
          if (far > seenTo(list[k + 3], list[k + 6], pixel) + step) continue
          if (gaze && far > 6 && u * gaze.x + v * gaze.y + w * gaze.z < edge * far) continue
          // A tall one is as large as a small one that stands nearer.
          const like = far / Math.max(1, list[k + 3] / usual)
          near.push({ list, k, far: like, form: sizes.findIndex((s) => like < s.to) })
        }
      near.sort((a, b) => a.far - b.far)
      const count = layers.map(() => 0)
      for (const { list, k, form } of near) {
        const species = list[k + 7],
          n = Math.min(each - 1, Math.floor(list[k + 6] * each))
        for (let i = form < 0 ? layers.length - 1 : form; i < layers.length; i++) {
          const l = layers[i]
          if (count[i] >= l.most) continue
          const slot = find(l, species, n, height(species))
          if (slot === undefined) continue
          const at = count[i]++ * 9
          for (let c = 0; c < 8; c++) l.list[at + c] = list[k + c]
          l.list[at + 7] += dry(species, list[k], list[k + 2])
          l.list[at + 8] = slot
          break
        }
      }
      layers.forEach((l, i) => {
        ;(l.mesh.material as ShaderMaterial).setFloat('sight', pixel)
        l.mesh.setEnabled(count[i] > 0)
        if (!count[i]) return
        l.stream.updateDirectly(l.list.subarray(0, count[i] * 9), 0, count[i], false)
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
