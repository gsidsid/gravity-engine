import { apronGrid } from '../citykit/apronGrid'
import { transfer } from '../citykit/letterpress/transfer'
import { thresholdPrint } from '../citykit/letterpress/threshold'
import { webOf } from '../light/web'
import { Matrix } from '@babylonjs/core/Maths/math.vector'
import { pipelineOf } from '../light/pipeline'
import type { Flux } from './irradiance'
import { PortFinish } from './finish'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { tau } from '../vessel/geometry'
import { random } from '../land/field'
import type { Slices } from '../view/slices'
import { InkPaint, Marking } from '../light/marks'
import { footprints, vehicles, pavementBounds } from './layout'
import { wholeDeck } from './weathering'

const ivory = '#d6d2c4',
  ochre = '#dda856',
  coal = '#1d2224',
  stop = '#a44631'

type Rect = [number, number, number, number]
type District = { world: Rect; atlas: Rect; zone: 'pad' | 'apron' | 'runway' | 'overrun' }

/** Disjoint physical rectangles and their print coordinates. Side streets
 * join both districts beyond each threshold. The overrun borrows a patch
 * of bare aggregate from the unmarked shoulder, then receives its stripes
 * and path scuffs in the material. */
export function landingSurface() {
  const { north, south, core } = pavementBounds
  const list: District[] = [{ world: [-74, -74, 148, 148], atlas: [0, 0, 1216, 1216], zone: 'pad' }]
  for (const s of [-1, 1]) {
    const depth = s < 0 ? -north : south
    const x = s < 0 ? -core : 74
    list.push({
      world: [-74, s < 0 ? -798 : 74, 148, 724],
      atlas: [s < 0 ? 1216 : 1632, 0, 416, 2048],
      zone: 'runway',
    })
    list.push({
      world: [x, -243, core - 74, 486],
      atlas: [s < 0 ? 0 : 608, 1216, 608, 832],
      zone: 'apron',
    })
    for (const z of [-798, 243])
      list.push({ world: [x, z, core - 74, 555], atlas: [1, 1, 3, 3], zone: 'overrun' })
    list.push({
      world: [-core, s < 0 ? -depth : 798, core * 2, depth - 798],
      atlas: [1, 1, 3, 3],
      zone: 'overrun',
    })
  }
  return list
}
type Point = [number, number]

/** A single sheet stores the unique paint and wear, with the pad receiving
 * the highest texel density. A separate UV set retains metre-scale relief. */
function* paint() {
  const c = document.createElement('canvas')
  c.width = c.height = 2048
  const { north, south, core } = pavementBounds
  // Each chart has a 1.4 texel bleed margin in the installed mesh.
  // Prime that border and the unmarked overrun with dry aggregate.
  const ground = c.getContext('2d', { willReadFrequently: true })!
  ground.fillStyle = '#484846'
  ground.fillRect(0, 0, c.width, c.height)
  const marking = new Marking(
    ground,
    [-core, north, 2 * core, south - north],
    [
      ivory,
      ochre,
      coal,
      stop,
      '#f6d187',
      '#d2cabe',
      '#bd9d5d',
      '#a4a191',
      '#96907b',
      '#a36b43',
      '#756347',
    ],
  )
  const { ctx } = marking
  const rng = random(727)
  const list = landingSurface()
  function* zone(world: Rect, atlas: Rect, draw: Slices<void>) {
    const [x, y, w, h] = world,
      [a, b, u, v] = atlas
    ctx.save()
    ctx.translate(a + 1.4, b + 1.4)
    ctx.scale((u - 2.8) / w, (v - 2.8) / h)
    ctx.translate(-x, -y)
    marking.zone(world)
    ctx.beginPath()
    ctx.rect(x, y, w, h)
    ctx.clip()
    yield* draw
    ctx.restore()
  }
  function box(x: number, y: number, w: number, h: number, color: string) {
    ctx.fillStyle = color
    ctx.fillRect(x, y, w, h)
  }
  function line(w: number, color: string, ...pts: Point[]) {
    ctx.beginPath()
    for (const [x, z] of pts) ctx.lineTo(x, z)
    ctx.lineWidth = w
    ctx.strokeStyle = color
    ctx.stroke()
  }
  function arc(x: number, z: number, r: number, w: number, color: string, a = 0, b = tau) {
    ctx.beginPath()
    ctx.arc(x, z, r, a, b)
    ctx.lineWidth = w
    ctx.strokeStyle = color
    ctx.stroke()
  }
  function stencil(text: string, x: number, z: number, w: number, h: number, color = ivory) {
    ctx.save()
    ctx.translate(x, z)
    ctx.fillStyle = color
    transfer(ctx, text, 0, 0, w, h, 'middle')
    ctx.restore()
  }
  function stain(x: number, z: number, r: number, color: string) {
    const f = ctx.createRadialGradient(x, z, 0.14 * r, x, z, r)
    f.addColorStop(0, color)
    f.addColorStop(1, color.slice(0, 7) + '00')
    ctx.fillStyle = f
    ctx.fillRect(x - r, z - r, 2 * r, 2 * r)
  }
  function pavement(x: number, z: number, w: number, h: number) {
    box(x, z, w, h, '#6d6e6a')
    for (let k=0;k<w*h/125;k++) {
      const u=x+w*rng(),v=z+h*rng()
      stain(u,v,3+11*rng(),rng()>.41?'#3d403d16':'#cdbda417')
    }
  }
  function* scuff(x: number, z: number, w: number, h: number, n: number) {
    for (let i = 0; i < n; i++) {
      if (i % 4096 === 0) yield
      const a = x + w * rng(),
        b = z + h * rng()
      box(
        a,
        b,
        0.047 + rng() * 0.24,
        0.054 + rng() ** 3 * 1.16,
        rng() < 0.61 ? '#15151a57' : '#e4d5ad37',
      )
    }
  }
  // Tire paths turn off the runway toward the two marked taxiways.
  function rubber(x: number, z: number, way: number) {
    for (let j = 0; j < 24; j++) {
      const r = 16 + rng() * 11,
        lane = 5 + rng() * 9
      const d = way * (lane + r)
      const wobble = rng() * 3
      ctx.beginPath()
      ctx.moveTo(x + way * lane, z + r + 43 + wobble)
      ctx.arcTo(x + way * lane, z + wobble, x + d, z + wobble, r)
      ctx.lineTo(x + way * 74, z + wobble)
      ctx.lineWidth = 0.125 + rng() * 0.682
      ctx.strokeStyle = '#1c181412'
      ctx.stroke()
    }
  }
  // Irregular patches of mineral dust and rubber bloom confined to the
  // actual areas subject to service traffic and heat.
  function* drift(x: number, z: number, sx: number, sz: number, count: number) {
    for (let i = 0; i < count; i++) {
      if (i % 64 === 0) yield
      const u = x + sx * rng(),
        v = z + sz * rng()
      const r = 1.8 + rng() ** 2 * 16
      stain(u, v, r, rng() > 0.35 ? '#1514112b' : '#d9cb9322')
      for (let j = 0; j < 5; j++)
        stain(u + (rng() - 0.5) * r, v + (rng() - 0.5) * r, 0.36 + rng() * r * 0.43, '#27231914')
    }
  }
  function* pad() {
    // Heat-resistant brick panels, ablative replacements, tether sockets
    // and drainage channels surround a heavily used touchdown target.
    arc(0, 0, 44, 6, '#4f514e')
    arc(0, 0, 45.3, 0.283, ochre)
    arc(0, 0, 42.72, 1.124, coal)
    arc(0, 0, 40.312, 3.111, '#a36b43')
    arc(0, 0, 39.664, 0.32, ivory)
    arc(0, 0, 38.739, 0.711, '#2d3030')
    for (let i = 0; i < 96; i++) {
      ctx.rotate(tau / 96)
      box(-1.21, 42.18, 2.43, 0.671, '#676966')
      for (let j = 0; j < 6; j++) box(-1.106 + j * 0.411, 42.21, 0.202, 0.58, coal)
      if (i % 3 === 0) box(-0.661, 39.913, 1.321, 1.68, ivory)
    }
    for (let k = 0; k < 7; k++) {
      const n = (k + 1) * 9,
        r = (38.411 * (k + 0.5)) / 7
      for (let j = 0; j < n; j++) {
        const a = ((j + 0.31 * (k % 2)) * tau) / n
        arc(0, 0, r, 5.489, '#1d2225', a, a + tau / n)
        arc(
          0,
          0,
          r,
          5.339,
          ['#535455', '#595958', '#676666', '#504f4e', '#585858'][Math.floor(rng() * 5)],
          a + 0.002,
          a + tau / n - 0.002,
        )
      }
    }
    yield
    stain(0, 0, 28, '#221f1ce1')
    for (let i = 0; i < 136; i++) {
      const a = rng() * tau,
        r = rng() ** 1.6 * 20
      stain(r * Math.cos(a), r * Math.sin(a), 2.17 + rng() * 9, '#15140e36')
    }
    yield
    arc(0, 0, 32.273, 0.32, '#a4a191')
    arc(0, 0, 34.942, 1.39, coal)
    arc(0, 0, 34.924, 0.757, ochre)
    arc(0, 0, 21.904, 0.311, ivory)
    arc(0, 0, 23.713, 1.431, ivory)
    arc(0, 0, 12.615, 1.158, coal)
    arc(0, 0, 12.602, 0.616, ochre)
    for (let i = 0; i < 8; i++) {
      ctx.rotate(tau / 8)
      box(-0.93, 18.484, 1.86, 9.133, ivory)
      box(-3.711, 26.177, 7.422, 1.439, ivory)
      box(-0.213, 20.718, 0.426, 7.267, '#756347')
      box(-2.112, 28.551, 4.224, 1.988, coal)
      box(-1.809, 28.745, 3.618, 1.534, stop)
      for (let j = 0; j < 4; j++) box(-1.456 + 0.851 * j, 28.838, 0.322, 1.342, '#f6d187')
      for (const s of [-1, 1]) {
        box(s * 8.217, 31.8, 0.428, 5.97, coal)
        box(s * 8.7, 32, 0.284, 5.77, ivory)
      }
      if (i % 2) stencil('KEEP   CLEAR', 0, 48.416, 14.1, 1.937)
    }
    stencil('04', 0, 0.032, 15.427, 10.688, '#d2cabe')
    // Stop the two dark release slots outside the stencil. Opaque
    // pavement laid over either figure also erases its far picture.
    for (const s of [-1, 1]) box(s * 8.943 - .141, -4.736, .282, 9.472, '#423e3a')
    for (let i = 0; i < 157; i++) {
      const a = rng() * tau,
        r = 4 + 23 * rng()
      stain(r * Math.cos(a), r * Math.sin(a), 1.311 + rng() * 4.19, '#2421142b')
    }
  }
  function* shoulder() {
    box(-74, -74, 148, 148, '#484846')
    for (const s of [-1, 1]) {
      box(38 * s, -74, 36 * s, 148, '#52524f')
      box(41 * s, -74, 0.57 * s, 148, '#908678')
      box(38 * s, -74, 0.48 * s, 148, ivory)
      box(37 * s, -74, 0.17 * s, 148, ivory)
      for (const d of [-1, 1]) {
        box(39 * s, 59 * d, 36 * s, 15 * d, '#52524f')
        for (let i = 0; i < 4; i++) box((43 + i * 2) * s, 41 * d, 0.37 * s, 6.67 * d, ochre)
        stain(s * 59, d * 59, 14, '#15141237')
      }
      for (let j = 0; j < 6; j++) {
        box(s * (48.5 + 4.14 * j), -0.37, 2.77 * s, 0.74, ochre)
        box(-0.42, s * (48.5 + 4.14 * j), 0.84, s * 2.67, ivory)
      }
      for (const d of [-1, 1]) {
        box(-73.99, 15.443 * d, 148, 0.253 * d, ochre)
        box(-73.99, 16.317 * d, 148, 0.185 * d, ivory)
      }
    }
    yield* drift(-74, -74, 148, 148, 108)
    yield* pad()
    yield* scuff(-74, -74, 148, 148, 16911)
  }
  function* runway(s: number) {
    ctx.save()
    if (s < 0) ctx.rotate(Math.PI)
    box(-74, 74, 148, 724, '#494948')
    for (const d of [-1, 1]) {
      box(38 * d, 74, 36 * d, 724, '#505052')
      box(41 * d, 74, 33 * d, 724, '#5a5952')
      box(49 * d, 254, 25 * d, 544, '#736f61')
      for (let j = 0; j < 46; j++) {
        const z = 74 + j * 16
        box(d * 37.5, z, 0.23 * d, 14.4, '#17181891')
        if (j % 9 === 0) box(-36, z, 72, 13.87, '#1b1b1b1c')
      }
      box(68 * d, 74, 6 * d, 724, '#69665d')
      box(38 * d, 74, 0.614 * d, 702, ivory)
      box(37 * d, 74, 0.217 * d, 702, ivory)
      box(41 * d, 74, 0.215 * d, 720, ochre)
      for (let j = 0; j < 28; j++) {
        const z = 74 + 25.2 * j
        line(0.344, '#bd9d5d', [d * 41, z], [d * 49, z + 9])
        box(62.1 * d, z, 0.44 * d, 17, '#96907b')
        box(38.6 * d, z, 0.89 * d, 1.48, '#17191b')
        box(31 * d, z, 1.422 * d, 2.32, '#74746d')
      }
      for (let i = 0; i < 7; i++) box((4.8 + i * 4.24) * d, 729, 2.514 * d, 32, ivory)
      for (const z of [364, 476, 604, 685]) {
        box(17.32 * d, z, 5.33 * d, 24.5, ivory)
        box(24.46 * d, z, 1.94 * d, 24.5, ivory)
      }
      for (let i = 0; i < 54; i++) {
        const x = d * (3.37 + rng() ** 1.223 * 9.61),
          z = 391 + 292 * rng()
        line(0.209 + 0.66 * rng(), '#18181a2c', [x, z], [x + (rng() - 0.5) * 1.61, z + 41 * rng()])
      }
      for (const z of [105, 218]) {
        box(37 * d, z - 10, 37 * d, 20, '#545553')
        line(0.434, ochre, [d * 74, z], [d * 29, z])
        arc(
          d * 29,
          z + 19,
          19,
          0.42,
          ochre,
          d > 0 ? Math.PI : 1.5 * Math.PI,
          d > 0 ? 1.5 * Math.PI : tau,
        )
        line(0.318, ivory, [d * 74, z - 9], [d * 37, z - 9])
        line(0.318, ivory, [d * 74, z + 9], [d * 37, z + 9])
        rubber(0, z, d)
      }
      for (let j = 0; j < 22; j++) {
        const x = d * (5.13 + rng() * 8),
          z = 219 + rng() * 353
        line(0.31 + rng() * 0.57, '#18171219', [x, z], [x + 0.062, z + 43 + rng() * 74])
      }
      yield* drift(40 * d, 74, 17 * d, 724, 78)
      yield
    }
    for (let z = 83; z < 652; z += 37.5) box(-0.686, z, 1.372, 19.237, ivory)
    box(-38.761, 763.38, 77.522, 1.92, ivory)
    yield* drift(-38, 74, 76, 724, 169)
    yield* scuff(-74, 74, 148, 724, 9973)
    ctx.restore()
    thresholdPrint(ctx, s > 0 ? '36' : '18', 0, s * 693, s > 0 ? -1 : 1, 22, 25, ivory)
  }
  function* apron(s: number) {
    ctx.save()
    if (s < 0) ctx.scale(-1, 1)
    pavement(74, -243, 171, 486)
    yield
    for (let i = 0; i < 9; i++) {
      const z = -226 + i * 56
      stain(151, z, 16 + rng() * 21, '#1d1f2054')
      stain(192, z, 31, '#2d221b56')
    }
    box(86, -243, 21, 486, '#494946')
    box(86, -243, 0.44, 486, ivory)
    box(106.4, -243, 0.45, 486, ivory)
    for (let i = 0; i < 62; i++) box(96.6, -242 + i * 7.81, 0.44, 4.786, ochre)
    for (const z of [-218, -105, 0, 105, 218]) {
      const end = s === 1 && z === -218 ? 132 : 136
      box(74, z - 10, end - 74, 20, '#545553')
      for (const d of [-1, 1]) {
        box(74, z + d * 9, end - 74, d * 0.49, ivory)
        box(108, z + d * 13, end - 108, 0.463 * d, ochre)
        for (let j = 0; j < 8; j++) box(107 + j * 0.97, z + d * 4.974, 0.65, 4.16, ivory)
      }
      for (let x = 74; x < end; x += 6.8) box(x, z - 0.32, 3.92, 0.64, ochre)
      arc(108, z + 11, 11, 0.32, ochre, Math.PI, Math.PI * 1.5)
      arc(108, z - 11, 11, 0.32, ochre, 0.5 * Math.PI, Math.PI)
      for (let j = 0; j < 11; j++) {
        const y = rng() * 9 - 4.5
        line(0.343, '#1717123b', [78, z + y], [122, z + y + 0.35], [166, z + y + 1])
      }
    }
    for (const z of [-165, -63, 44, 155]) {
      ctx.save()
      ctx.translate(115, z)
      for (let i = 0; i < 6; i++) {
        box(0, i * 7.36, 18, 0.34, ivory)
        if (i % 2 === 0) box(14.67, i * 7.36 + 2.57, 2.73, 1.33, ochre)
      }
      box(18, 0, 0.32, 37, ivory)
      ctx.restore()
    }
    for (let i = 0; i < 86; i++) {
      const x = 85 + rng() * 22,
        z = rng() * 411 - 235
      line(
        0.117 + rng() * 0.75,
        '#15131019',
        [x, z],
        [x + 0.5, z + 15],
        [x + 0.71, z + 23 + rng() * 33],
      )
    }
    yield
    for (const [a, z] of vehicles)
      if (a * s > 0) {
        const x = a * s
        stain(x, z, 7.6, '#28231664')
        for (const d of [-1, 1]) line(0.574, '#241f1772', [x + d, z - 10], [x + d, z + 5])
        for (let j = 0; j < 14; j++)
          stain(x + (rng() - 0.5) * 4, z + 4 * rng(), 0.213 + rng() * 0.98, '#1816146a')
      }
    yield* drift(74, -243, 171, 486, 321)
    yield* scuff(74, -243, 171, 486, 10051)
    yield
    // Ground contact is shared by the hard sun and soft sky occlusion.
    for (const [a, z, rx, rz, height] of footprints)
      if (a * s > 0) {
        const x = a * s,
          u = rx * 0.886,
          v = rz * 0.886
        if (height < 5) stain(x, z, 3.68, '#1819154e')
        const size = Math.min(8, height * 0.41)
        for (let j = 0; j < 8; j++) {
          const f = (j / 7 - 0.25) * size
          box(x - u - f, z - v - f, 2 * u + 2 * f, 2 * v + 2 * f, '#17171813')
        }
      }
    // Drainage and aggregate strips break up the concrete perimeter.
    box(238, -243, 0.826, 486, '#292e2b')
    box(239, -243, 6, 486, '#6e6855')
    for (const d of [-1, 1]) {
      box(74, d * 235, 166, d * 0.726, '#242725')
      box(74, d * 236, 171, d * 7, '#666355')
      yield* drift(74, d * 235, 171, d * 8, 37)
    }
    ctx.restore()
  }
  for (const { zone: role, world, atlas } of list) {
    yield
    if (role === 'pad') yield* zone(world, atlas, shoulder())
    if (role === 'runway') yield* zone(world, atlas, runway(Math.sign(world[1])))
    if (role === 'apron') yield* zone(world, atlas, apron(Math.sign(world[0])))
  }
  yield
  return { list, marking, pixels: new Uint8Array(ctx.getImageData(0, 0, 2048, 2048).data.buffer) }
}

function concrete(scene: Scene) {
  const n = 512,
    pixels = new Uint8Array(n * n * 4),
    rng = random(623)
  for (let i = 0; i < n * n; i++) {
    const stone = rng() - .5
    pixels[4 * i] = 128 + stone * 58 + 3 * Math.sin(i * 0.0031)
    pixels[4 * i + 1] = 128 + stone * 32
    pixels[4 * i + 2] = 128
    pixels[4 * i + 3] = 128 + (rng() - .5) * 34
  }
  const texture = RawTexture.CreateRGBATexture(pixels, n, n, scene, true, false)
  texture.name = 'Apron • worn aggregate and drainage'
  texture.wrapU = texture.wrapV = Texture.WRAP_ADDRESSMODE
  texture.coordinatesIndex = 1
  texture.anisotropicFilteringLevel = 8
  return texture
}

export function* paving(scene: Scene, root: TransformNode, flux: Flux) {
  const { list, pixels, marking } = yield* paint()
  yield
  const diffuse = RawTexture.CreateRGBATexture(pixels, 2048, 2048, scene, true, false)
  diffuse.name = 'Apron • runway, threshold and cradle'
  diffuse.wrapU = diffuse.wrapV = Texture.CLAMP_ADDRESSMODE
  diffuse.anisotropicFilteringLevel = 8
  const surface = new StandardMaterial('Apron • reinforced pavement', scene)
  new PortFinish(surface, 'deck', flux)
  surface.diffuseTexture = diffuse
  new InkPaint(surface, scene, marking, 0.33, 'runway')
  surface.specularColor = new Color3(0.059, 0.061, 0.067)
  surface.specularPower = 37
  surface.zOffset = -0.68
  surface.zOffsetUnits = -1
  yield
  const grit = concrete(scene)
  surface.detailMap.texture = grit
  surface.detailMap.isEnabled = !pipelineOf(scene)
  surface.detailMap.diffuseBlendLevel = 0.694
  surface.detailMap.bumpLevel = 0.43
  const positions: number[] = [],
    normals: number[] = [],
    uv: number[] = [],
    uv2: number[] = [],
    indices: number[] = [],
    solid: number[] = []
  for (const {
    world: [x, z, w, h],
    atlas: [a, b, l, m],
  } of list) {
    const id = positions.length / 3
    for (const v of [z, z + h]) {
      for (const u of [x, x + w]) {
        positions.push(u, 0.012, v)
        normals.push(0, 1, 0)
        uv.push(
          (a + 1.4 + ((u - x) / w) * (l - 2.8)) / 2048,
          (b + 1.4 + ((v - z) / h) * (m - 2.8)) / 2048,
        )
        uv2.push(u / 28, v / 23)
      }
    }
    const quad = [id, id + 1, id + 3, id, id + 3, id + 2]
    indices.push(...quad)
    if (wholeDeck(x + w / 2, z + h / 2, w / 2, h / 2)) solid.push(...quad)
  }
  const mesh = new Mesh('Apron • landing surface', scene)
  const web = webOf(scene)
  if (web) {
    mesh.setVerticesData('position', new Float32Array(positions))
    mesh.setIndices(solid)
    web.fix(mesh, new Float32Array(Matrix.Identity().m), (_t, _index, out) => {
      out.r = out.g = out.b = 0.56
      out.rough = 0.8
    })
  }
  const faces = apronGrid(positions, indices, [normals,3], [uv,2], [uv2,2])
  mesh.setVerticesData('position', new Float32Array(positions))
  mesh.setVerticesData('normal', new Float32Array(normals))
  mesh.setVerticesData('uv', new Float32Array(uv))
  mesh.setVerticesData('uv2', new Float32Array(uv2))
  mesh.setIndices(faces)
  mesh.material = surface
  mesh.parent = root
  mesh.isPickable = false
  return () => {
    surface.dispose()
    diffuse.dispose()
    grit.dispose()
  }
}
