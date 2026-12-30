import { webOf } from '../light/web'
import { Marking } from '../light/marks'
import { Matrix } from '@babylonjs/core/Maths/math.vector'
import { brine } from './arcticSnow'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { random } from '../land/field'
import type { Flux, Site } from './irradiance'
import { Apron } from './apron/material.ts'
import { tile, tau } from './kit'
import { sides } from './arcticSkin'
import { arcticBounds } from './arcticPlan'
import { pressing } from '../berths/pressing'

export const frostFinish: Site = {
  name: 'FROST',
  workshop: ['AIRLOCK', 'GANTRY', 'REFIT', 'DEICING'],
  code: '72',
  extent: [2190, 1860, 600],
  // The overhead train and the two arches are hollow. Only a narrow
  // volume above each occupied platform receives structural occlusion.
  obstacles: arcticBounds
    .filter(([, , , d, h]) => h !== 80 && h < 500 && d > 4)
    .map(([x, z, s, d, h]) => [x, z, s * 0.83, d * 0.83, Math.min(h, 60)]),
  artwork(slot, ctx) {
    if (slot !== tile.terminal && slot !== tile.company && slot !== tile.number) return
    ctx.fillStyle = slot === tile.number ? '#a8492f' : '#16232d'
    ctx.fillRect(0, 0, 256, 256)
    ctx.fillStyle = '#db7251'
    ctx.fillRect(10, 19, 123, 8)
    ctx.fillStyle = '#deebe7'
    ctx.fillRect(138, 19, 94, 8)
    const letter = (text: string, x: number, y: number, w: number, h: number) => {
      ctx.save()
      ctx.translate(x, y)
      ctx.font = '800 100px Helvetica Neue,Arial,sans-serif'
      ctx.scale(w / ctx.measureText(text).width, h / 73)
      ctx.fillText(text, 0, 0)
      ctx.restore()
    }
    if (slot === tile.number) {
      letter('72', 19, 178, 208, 131)
      letter('N   O   R   T   H', 19, 222, 184, 19)
    } else {
      letter('F R O S T', 11, 150, 225, 87)
      ctx.fillStyle = '#e4aa68'
      letter(slot === tile.terminal ? 'POLAR TERMINAL' : 'INDUCTION DIVISION', 11, 203, 218, 22)
    }
  },
}

const signal = '#c97746',
  white = '#d8d9cc',
  black = '#1f292e'
/** The deicing apron needs higher texel density than the surrounding
 * flight line. Give each threshold a separate print, with tyre paths and
 * service markings tied to the actual traffic channels. */
function* markings() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 2048
  const marking = new Marking(
    canvas.getContext('2d', { willReadFrequently: true })!,
    [-162, -1550, 324, 3100],
    [white, signal, '#d3a05d', '#deac53', '#dc8c54'],
  )
  const { ctx } = marking
  const rng = random(7783)
  const rect = (x: number, z: number, w: number, h: number, paint: string) => {
    ctx.fillStyle = paint
    ctx.fillRect(x, z, w, h)
  }
  const arc = (radius: number, w: number, paint: string, a = 0, b = tau) => {
    ctx.strokeStyle = paint
    ctx.lineWidth = w
    ctx.beginPath()
    ctx.arc(0, 0, radius, a, b)
    ctx.stroke()
  }
  const stencil = (txt: string, x: number, z: number, w: number, h: number, col = white) => {
    ctx.save()
    ctx.textAlign = 'center'
    ctx.fillStyle = col
    ctx.translate(x, z)
    ctx.font = '900 100px Arial,sans-serif'
    ctx.scale(w / ctx.measureText(txt).width, h / 72)
    ctx.fillText(txt, 0, 0)
    ctx.restore()
  }
  const stain = (x: number, z: number, r: number) => {
    const shade = ctx.createRadialGradient(x, z, 0, x, z, r)
    shade.addColorStop(0, '#0b151942')
    shade.addColorStop(1, '#16192100')
    ctx.fillStyle = shade
    ctx.fillRect(x - r, z - r, 2 * r, 2 * r)
  }
  function* pave(start: number, end: number) {
    // The threshold is machine-laid. Keep the pressure strip continuous,
    // with narrow drainage cuts where the vehicle lanes shed meltwater.
    // The shared concrete pass supplies the actual joint relief.
    rect(-162, start, 324, end - start, '#555e61')
    for (const s of sides)
      for (let j = -3; j <= 3; j++) {
        const z = j * 414
        for (const flank of sides) {
          const trench = z + flank * 19.47
          if (trench < start || trench > end) continue
          rect(s * 77.2, trench - 0.61, s * 77.4, 1.22, '#2b373b')
          rect(s * 77.2, trench - 0.18, s * 77.4, 0.36, '#142027')
          for (const x of [80.3, 88.8, 103.2, 115.5, 128.8, 143.2, 151.7]) {
            rect(x * s - 0.74, trench - 0.68, 1.48, 1.36, '#737a7a')
            rect(x * s - 0.41, trench - 0.39, 0.82, 0.78, black)
          }
        }
      }
    yield
    for (const s of sides) {
      rect(40 * s, start, 32 * s, end - start, '#535756')
      rect(39.4 * s, start, 0.54 * s, end - start, white)
      rect(38.6 * s, start, 0.21 * s, end - start, white)
      rect(45.4 * s, start, 0.54 * s, end - start, signal)
      for (const d of sides) {
        const lane = s * (116 + d * 20)
        rect(lane - 6.42, start, 12.84, end - start, '#373f44')
        for (const h of sides) rect(lane + h * 5.8, start, 0.261, end - start, white)
        for (let z = start; z < end; z += 11.32) rect(lane, z, 0.23, 5.84, '#d3a05d')
      }
      for (let z = start; z < end; z += 16) {
        rect(41 * s, z, 1.62 * s, 5.22, black)
        rect(46 * s, z + 0.63, 7.4 * s, 0.44, signal)
      }
      for (let j = -3; j <= 3; j++) {
        const z = j * 414
        if (z + 24 < start || z - 24 > end) continue
        rect(43 * s, z - 13.8, 119 * s, 27.6, '#626663')
        for (const d of sides) {
          rect(43 * s, z + d * 11.32, 119 * s, 0.278, white)
          rect(43 * s, z + d * 12.41, 119 * s, 0.492, signal)
          for (let k = 0; k < 12; k++)
            rect((79 + k * 1.691) * s, z + d * 8.9, 1.125 * s, 5.191 * d, white)
        }
        for (let k = 0; k < 15; k++) rect((48 + k * 7.67) * s, z - 0.347, 4.34 * s, 0.73, signal)
        for (let k = 0; k < 9; k++) rect((144 + k * 1.772) * s, z - 6.28, 0.83 * s, 12.17, white)
      }
    }
    // The outer roads are inbound for seal checks. Thermal probes sit
    // in a replaceable transverse cassette at each stopping position.
    for (const s of sides)
      for (const z of [-851, -28, 796]) {
        if (z + 46 < start || z - 46 > end) continue
        const x = 136 * s
        rect(x - 6.246, z - 7.118, 12.492, 14.236, '#293039')
        for (const d of sides) {
          rect(x + d * 5.83, z - 7.31, 0.29, 14.62, white)
          for (let j = 0; j < 5; j++) {
            rect(x + d * 4.15, z - 6.81 + j * 2.81, d * 1.397, 1.116, signal)
          }
          rect(x - 4.11, z + 6.39 * d, 8.22, 0.314, white)
          rect(x + 1.108 * d - 0.573, z - 27.363, 1.146, 47.471, '#0b10166b')
        }
        for (let j = 0; j < 19; j++) rect(x - 3.9, z - 6.173 + j * 0.673, 7.8, 0.19, '#13181c')
        for (let j = 0; j < 5; j++) rect(x - 3.117, z - 9.17 - j * 1.318, 6.234, 0.482, signal)
        stencil('HOLD', x, z - 23, 8.21, 3.431)
        rect(x - 3.341, z - 18.79, 6.682, 0.368, white)
      }
    for (let i = 0; i < (end - start) * 0.53; i++)
      stain((rng() - 0.5) * 276, start + rng() * (end - start), 1.17 + rng() * 13.71)
  }
  function* chips(z: number, h: number) {
    for (let i = 0; i < h * 43; i++) {
      if (i % 8192 === 0) yield
      const x = (rng() - 0.5) * 322
      rect(
        x,
        z + h * rng(),
        0.08 + 0.31 * rng(),
        0.1 + 1.15 * rng() ** 3,
        rng() > 0.72 ? '#e3d0ad50' : '#1221224d',
      )
    }
  }
  rect(0, 0, 2048, 2048, '#565e60')
  for (const [u, w, z, h] of [
    [0, 1120, -162, 324],
    [1120, 464, -1550, 1388],
    [1584, 464, 162, 1388],
  ]) {
    ctx.save()
    ctx.translate(u, 0)
    ctx.scale(w / 324, (u ? 2048 : 1120) / h)
    ctx.translate(162, -z)
    marking.zone([-162, z, 324, h])
    ctx.beginPath()
    ctx.rect(-162, z, 324, h)
    ctx.clip()
    yield* pave(z, z + h)
    if (!u) {
      arc(0, 87, black)
      for (let j = 0; j < 8; j++) {
        const r = (j + 0.5) * 5.15,
          n = 7 * (j + 1)
        for (let k = 0; k < n; k++) {
          const a = (tau * (k + j * 0.17)) / n
          arc(
            r,
            4.944,
            ['#42494b', '#5b6161', '#565957', '#4f5356'][Math.floor(rng() * 4)],
            a,
            a + tau / n - 0.131 / r,
          )
        }
      }
      for (let j = 0; j < 155; j++) {
        const theta = tau * rng(),
          radius = 39 * rng() ** 1.4
        stain(radius * Math.cos(theta), radius * Math.sin(theta), rng() * 11 + 1.34)
      }
      arc(45.42, 4.79, '#373d3e')
      arc(41.2, 1.77, white)
      arc(38.15, 1.314, signal)
      arc(28.8, 0.433, white)
      for (let i = 0; i < 48; i++) {
        ctx.rotate(tau / 48)
        rect(-1.43, 44.67, 2.86, 1.64, black)
        rect(-0.73, 45.16, 1.46, 0.572, '#deac53')
        if (i % 6 === 0) {
          rect(-1.437, 22.1, 2.866, 10.22, white)
          rect(-5.5, 32.23, 11.02, 1.91, white)
          rect(-0.293, 33.6, 0.586, 6.35, black)
        }
        if (i % 12 === 0) stencil('HOT ZONE', 0, 52, 20.62, 2.11)
      }
      for (const s of sides) {
        rect(-14.4, 17 * s, 28.8, 0.608 * s, signal)
        for (let j = 0; j < 5; j++) rect(-0.721, s * (65 + j * 20.75), 1.45, s * 12.16, white)
        stencil('72', s * 67, 4, 11.2, 8)
      }
      stencil('F R O S T', 0, -10.21, 24.8, 3.34)
      stencil('72', -0.95, 6.82, 20.83, 14.321)
      stencil('V T O L', 0, 13.87, 17.78, 3.27, '#dc8c54')
    } else {
      const s = z < 0 ? -1 : 1
      ctx.save()
      if (s === -1) ctx.rotate(Math.PI)
      for (let k = 168; k < 1328; k += 34.8) rect(-0.91, k, 1.81, 19.37, white)
      for (const v of [681, 893, 1041, 1225, 1310])
        for (const d of sides) {
          rect(d * 16.991, v, 6.268 * d, 33.53, white)
          rect(d * 26.981, v, 2.287 * d, 33.53, white)
        }
      for (const d of sides) {
        for (let j = 0; j < 8; j++) rect(d * (4.211 + j * 4.192), 1442, 2.682 * d, 35.26, white)
        for (let i = 0; i < 136; i++)
          rect(
            d * (4.71 + rng() * 9.84),
            797 + rng() * 418,
            0.151 + 0.468 * rng(),
            17 + 193 * rng(),
            '#0b131920',
          )
        for (let k = 0; k < 5; k++) rect(d * 4.217, 1493 + k * 10, 26.91 * d, 2.617, signal)
      }
      stencil(s > 0 ? '36' : '18', 0, 1401, 28.5, 36.11)
      rect(-39, 1481, 78, 2.67, white)
      ctx.restore()
    }
    yield* chips(z, h)
    ctx.restore()
  }
  yield
  return {
    marking,
    pixels: new Uint8Array(ctx.getImageData(0, 0, 2048, 2048).data.buffer),
  }
}

export function* iceSheet(scene: Scene, root: TransformNode, flux: Flux) {
  const { marking, pixels } = yield* markings()
  yield
  const image = RawTexture.CreateRGBATexture(pixels, 2048, 2048, scene, true, false)
  image.name = 'Frost • independent thresholds and pad 72'
  image.wrapU = image.wrapV = Texture.CLAMP_ADDRESSMODE
  image.anisotropicFilteringLevel = 8
  yield
  const relief = yield* brine(scene)
  const mat = new Apron('Frost • brine-cured landing field',scene,flux,image,{kind:'FROST', marking, shade:.29, salt:relief})
  mat.zOffset = -1.06
  mat.zOffsetUnits = -2.16
  const mesh = new Mesh('Frost • landing surface', scene)
  const { p, n, idx, uv, weather } = pressing('ice', 0.012)
  mesh.setVerticesData('position', new Float32Array(p))
  mesh.setVerticesData('normal', new Float32Array(n))
  mesh.setVerticesData('uv', new Float32Array(uv))
  mesh.setVerticesData('vergeProfile', new Float32Array(weather), false, 3)
  mesh.setIndices(idx)
  mesh.material = mat
  mesh.isPickable = false
  mesh.parent = root
  webOf(scene)?.fix(mesh, new Float32Array(Matrix.Identity().m), (_t, _index, out) => {
    out.r = out.g = out.b = 0.32
    out.rough = 0.8
  })
  return () => {
    mat.dispose()
    image.dispose()
    relief.dispose()
  }
}
