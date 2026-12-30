import { apronGrid } from '../citykit/apronGrid'
import { transfer } from '../citykit/letterpress/transfer'
import { thresholdPrint } from '../citykit/letterpress/threshold'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { Marking } from '../light/marks'
import { Apron } from '../port/apron/material.ts'
import { pressing } from '../berths/pressing'
import type { SurfacePrint } from '../port/mount'
import { type Site } from '../port/irradiance'
import { tile, tau } from '../port/kit'
import { random } from '../land/field'
import { plates, planCopper, apronLevel, workfaces, circuits } from './plan'
import { exchanges, receiverShadows } from './exchange'

function marks(slot: number, c: CanvasRenderingContext2D) {
  if (slot !== tile.terminal && slot !== tile.company && slot !== tile.sector) return
  c.save()
  c.fillStyle = slot === tile.company ? '#2c2c29' : '#e0d6c5'
  c.fillRect(0, 0, 256, 256)
  c.fillStyle = '#a44821'
  c.fillRect(0, 0, 7, 256)
  for (let i = 0; i < 3; i++) {
    const x = 24 + 12 * i
    c.beginPath()
    c.moveTo(x, 78)
    c.lineTo(x + 6, 78)
    c.lineTo(x - 2, 181)
    c.lineTo(x - 8, 181)
    c.fill()
  }
  c.fillStyle = slot === tile.company ? '#ecdcc0' : '#272826'
  transfer(c, slot === tile.terminal ? 'COPPER  17' : slot === tile.company ? 'SUNFORGE' : 'D 17',
    61, 174, 179, 96)
  c.restore()
}

export const copperFinish: Site = {
  name: 'COPPER',
  code: '17',
  extent: [1690, 1600, 680],
  obstacles: planCopper(),
  artwork: marks,
}

const halfX = 1655,
  halfZ = 1555
const pixels = 3072
// Colours that are laid on as paint. Everything else is the ground itself.
const paints = [
  '#9a7547',
  '#be875a',
  '#b19b82',
  '#dfc7a1',
  '#c2975e',
  '#bdac91',
  '#ba805e',
  '#f9e1b5',
  '#c69058',
  '#7cacaf',
  '#c3854f',
  '#d1c5a6',
  '#a69d8a',
  '#cabcab',
  '#d6ac72',
  '#99836e',
  '#d7c8aa',
  '#efce9e',
  '#b4a78d',
  '#967448',
  '#bfa074',
  '#bab2a1',
  '#e2dfce',
  '#b69873',
  '#d4cdb6',
  '#c3beac',
  '#dbd6c8',
  '#beb49b',
  '#d4cbb5',
  '#d7bc79',
  '#c5bfae',
  '#a78254',
  '#928677',
  '#d7d0af',
]
function* pavement() {
  const rng = random(713239)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = pixels
  const marking = new Marking(
    canvas.getContext('2d', { willReadFrequently: true })!,
    [-halfX, -halfZ, 2 * halfX, 2 * halfZ],
    paints,
  )
  const c = marking.ctx
  c.fillStyle = '#9a8975'
  c.fillRect(0, 0, pixels, pixels)
  c.translate(pixels / 2, pixels / 2)
  c.scale(pixels / (2 * halfX), pixels / (2 * halfZ))
  marking.zone([-halfX, -halfZ, 2 * halfX, 2 * halfZ])
  function round(
    x: number,
    z: number,
    w: number,
    d: number,
    r: number,
    color: string,
    stroke?: number,
  ) {
    c.beginPath()
    c.roundRect(x - w, z - d, 2 * w, 2 * d, r)
    if (stroke) {
      c.strokeStyle = color
      c.lineWidth = stroke
      c.stroke()
    } else {
      c.fillStyle = color
      c.fill()
    }
  }
  function line(x: number, z: number, u: number, v: number, w: number, color: string) {
    c.beginPath()
    c.moveTo(x, z)
    c.lineTo(u, v)
    c.lineWidth = w
    c.strokeStyle = color
    c.stroke()
  }
  function letter(word: string, x: number, z: number, size: number, tint = '#d4cbb5') {
    c.fillStyle = tint
    transfer(c, word, x, z, word.length * .607 * size, size * .8, 'centre')
  }
  // Set large works into the yard by their actual loading and heat
  // clearances. The drive-through solar fields are unsealed gravel.
  // Separate foundations should never read as a grid of parking stalls.
  for (const [name, rows] of Object.entries(plates)) {
    if (name === 'heliostat' || name === 'flume' || name === 'conveyor') continue
    yield
    const hot = name === 'receiver' || name === 'lift'
    const freight = name === 'sheds' || name === 'dispatch'
    const plant = name === 'reactor' || name === 'kiln' || name === 'ore'
    for (const [x, z, w, d] of rows) {
      if (!hot && !freight && !plant) continue
      const reach = hot ? 22 : freight ? 13 : 9
      const pad = hot ? '#726458' : freight ? '#796f65' : '#907c6a'
      round(x, z, w + reach, d + reach, reach + 7, pad)
      round(x, z, w + 2, d + 2, 10, '#2b211c56')
      if (!hot) continue
      round(x, z, w + 16, d + 16, 18, '#be875a', 1.32)
      for (const side of [-1, 1])
        for (let j = -d + 10; j < d; j += 13)
          line(x + side * (w + 8), z + j, x + side * (w + 15), z + j - 4, 2.11, '#be875a7a')
    }
  }
  // Keep the spine clear. Individual berths acquire their own burn marks
  // and wayfinding. Lengths below are in site metres, including the gaps.
  for (const [i, [x, z, n, m, dx, dz]] of workfaces.entries()) {
    yield
    const u = x + (n - 1) * dx * 0.5,
      v = z + (m - 1) * dz * 0.5
    round(u, v, n * dx * 0.5, m * dz * 0.5, 4, i % 2 ? '#413f3f' : '#524945')
    round(u, v, n * dx * 0.5, m * dz * 0.5, 4, '#b19b8277', 1.61)
    for (let r = 0; r < m; r++)
      for (let j = 0; j < n; j++) {
        const a = x + dx * j,
          b = z + dz * r
        if ((r % 5 === 3 && m > 6) || (j % 6 === 4 && n > 9)) {
          if (j % 6 === 4 && n > 9) line(a, b - 4, a, b + 6, 1, '#dfc7a168')
          else line(a - 5, b, a + 4, b, 1, '#dfc7a168')
          continue
        }
        for (const s of [-1, 1]) {
          line(
            a + s * dx * 0.41,
            b - 7,
            a + s * dx * 0.41,
            b + 7,
            0.89,
            r % 2 ? '#c2975ebc' : '#bdac917a',
          )
          line(a + s * dx * 0.41, b + 7, a + s * dx * 0.22, b + 7, 0.96, '#ba805ec2')
        }
        if (rng() > 0.4) round(a - 1, b, dx * 0.361, 7, 3, '#110e0d28')
      }
    letter('0' + (i + 1), x, z - 2, 6.5, '#f9e1b590')
  }
  for (const {
    gate: [x, z, u, v],
    field,
  } of exchanges) {
    c.save()
    c.translate(x, z)
    c.rotate(-Math.atan2(u, v))
    const accent = ['#c69058', '#7cacaf', '#c3854f', '#d1c5a6'][field]
    round(0, -28, 73, 68, 16, '#323134')
    round(0, -28, 73, 68, 16, '#a69d8a', 1)
    round(0, 15, 16.6, 51, 3, '#3c3d40')
    round(0, -13, 13.5, 17, 2, '#27292a')
    for (const side of [-1, 1]) {
      line(side * 0.78, -33, side * 0.78, 57, 0.8, accent)
      line(side * 13.6, -26, side * 13.6, 57, 1.31, '#cabcab')
      for (let n = 0; n < 11; n++) {
        const y = 27 - 5.07 * n
        line(side * 14, y, side * 17.5, y - 2.7, 1.28, '#d6ac72')
      }
      for (let n = 0; n < 6; n++) {
        const y = -5 - 4 * n
        line(side * 1.7, y, side * 13, y, 0.62, '#99836e')
      }
      for (const track of [-1, 1]) {
        const a = 5.7 * side + 1.38 * track
        line(a, 63, a, -25, 1.65, '#1413125b')
        line(a + track * 0.15, 15, a + track * 0.12, -5, 0.91, '#1717175f')
        const tip = 16 - side * 6
        line(side * 6.4, tip, side * 6.4 + track * 3.3, tip + side * 4.5, 1.27, '#d7c8aa')
      }
      line(side * 1.46, 0.5, side * 13, 0.5, 1.6, '#efce9e')
      letter('G' + (field + 1), side * 30, 21, 12, accent)
      for (let n = 0; n < 3; n++)
        line(side * 21, 23 + 3 * n, side * (37 - 3 * n), 23 + 3 * n, 1, '#b4a78d')
    }
    c.restore()
  }
  yield
  for (const [index, [ring]] of circuits.entries()) {
    const { x, z, width: w, depth: d, radius: r } = ring
    round(x, z, w, d, r, '#25272b', 10)
    round(x, z, w, d, r, '#434448', 8.92)
    for (const s of [-1, 1]) round(x, z, w + s * 4.15, d + s * 4.15, r + s * 4.15, '#967448', 0.82)
    c.setLineDash([9, 31])
    round(x, z, w, d, r, index === 3 ? '#bfa074' : '#bab2a1', 0.55)
    c.setLineDash([])
  }
  yield
  round(0, 0, 46.8, 1350, 22, '#4b4947')
  for (const s of [-1, 1]) {
    line(43 * s, -1340, 43 * s, 1340, 1.94, '#e2dfce')
    line(38 * s, -1340, 38 * s, 1340, 0.93, '#b69873')
    for (let i = 0; i < 32; i++) {
      const z = s * (59 + i * 40.1)
      // The aim point and the threshold bars have separate clear
      // fields. Stop the centre sequence before either die.
      if (Math.abs(z) + 16 < 1170) line(0, z, 0, z + 16 * s, 1.76, '#d4cdb6')
      line(34 * s, z, 39 * s, z, 1.47, '#c3beac')
      if (i % 4 === 2) line(-32, z, -16, z, 4.51, '#d4cdb6')
    }
    // Preserve the ten threshold keys, paired about the landing axis.
    for (const hand of [-1, 1]) for (let j = 0; j < 5; j++) {
      const x = hand * (5.82 + j * 6.47)
      line(x, 1285 * s, x, 1326 * s, 2.81, '#dbd6c8')
    }
    for (let j = 0; j < 10; j++) line(s * 82, j * 22 - 121, s * 98, j * 22 - 110, 2.33, '#beb49b')
  }
  for (let i = 0; i < 96; i++) {
    const x = 43 * (rng() - 0.5),
      z = rng() * 2350 - 1175
    line(x, z, x + rng() - 0.5, z + 74 * rng(), 1.2, '#251d1640')
  }
  // Inbound from the negative-Z end, the 17 crew look south.
  // Keep the old horizontal fit, stretch along the approach alone.
  thresholdPrint(c, '17', 0, -1214, 1, 49 * 1.214, 64, '#d4cbb5', 49 * .8)
  thresholdPrint(c, '35', 0, 1214, -1, 49 * 1.214, 64, '#d4cbb5', 49 * .8)
  function circle(r: number, w: number, color: string) {
    c.strokeStyle = color
    c.beginPath()
    c.arc(0, 0, r, 0, tau)
    c.lineWidth = w
    c.stroke()
  }
  circle(35, 14, '#302e2d')
  circle(36, 6, '#845d39')
  circle(38.8, 1.55, '#d7bc79')
  circle(32.6, 1.45, '#c5bfae')
  circle(23, 0.9, '#a78254')
  for (let i = 0; i < 24; i++) {
    c.rotate(tau / 24)
    line(32, 0, i % 3 ? 35 : 40, 0, i % 3 ? 0.93 : 1.61, i % 3 ? '#928677' : '#d7d0af')
  }
  // The centre pad is read vertically through the cockpit floor.
  // Fill the clear inner ring for the coarser foundry atlas.
  c.fillStyle = '#d4cbb5'
  transfer(c, '17', 0, 0, 28.7, 18.8, 'middle')
  yield
  receiverShadows(c)
  yield
  return { marking, bitmap: new Uint8Array(c.getImageData(0, 0, pixels, pixels).data.buffer) }
}
export const copperSheet: SurfacePrint = function* (scene, root, flux) {
  const { marking, bitmap } = yield* pavement()
  yield
  const diffuse = RawTexture.CreateRGBATexture(bitmap, pixels, pixels, scene, true, false)
  diffuse.name = 'Copper • blast paint and lane markings'
  diffuse.wrapU = diffuse.wrapV = Texture.CLAMP_ADDRESSMODE
  diffuse.anisotropicFilteringLevel = 12
  const stone = new Apron('Copper • pressure tiles',scene,flux,diffuse,{ kind:'COPPER', marking, shade:.3 })
  stone.zOffset = -1.26
  stone.zOffsetUnits = -2
  const mesh = new Mesh('Copper • pressure apron', scene)
  const { p, n, idx, uv, weather } = pressing('badlands', apronLevel)
  const faces = apronGrid(p, idx, [n,3], [uv,2], [weather,3])
  mesh.setVerticesData('position', new Float32Array(p))
  mesh.setVerticesData('normal', new Float32Array(n))
  mesh.setVerticesData('uv', new Float32Array(uv))
  mesh.setVerticesData('vergeProfile', new Float32Array(weather), false, 3)
  mesh.setIndices(faces)
  mesh.material = stone
  mesh.isPickable = false
  mesh.parent = root
  return () => {
    stone.dispose()
    diffuse.dispose()
  }
}
