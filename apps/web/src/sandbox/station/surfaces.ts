import { hardware } from '../vessel/surface'
import type { Scene } from '@babylonjs/core/scene'
import { Marking } from '../light/marks'
import { Batch } from './geometry'

export const panel = 1,
  foil = 2,
  grille = 3,
  solar = 4,
  hazard = 5,
  designation = 6,
  cargo = 7
export const pane = 8,
  bearing = 9,
  placard = 10,
  machinery = 11
export const ice = 0xd8dace,
  enamel = 0xe8e5da,
  nickel = 0x9aa4a4,
  rib = 0x596164,
  graphite = 0x242f40
export const gasket = 0x111927,
  dark = 0x040810,
  ochre = 0xb76b32,
  honey = 0xd8a456
export const warm = 0xffdaa2,
  cool = 0xb9e1ec,
  arcLight = 0xfafeff

// Tile 0 is plain white. Other tiles multiply the vertex paint. The padded
// seams and hardware read at approach range and fade into mipmaps at a distance.
// Lettering and stripes are kept as outlines in the marking, a unit a texel.
function atlas() {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 1280
  const c = canvas.getContext('2d', { willReadFrequently: true })!
  const marking = new Marking(
    c,
    [0, 0, 1024, 1280],
    ['#101a24', '#df7415', '#151b23', '#28303c', '#263244', '#233142', '#da721b', '#314354', '#161e27'],
    4,
    true,
  )
  const sign = (x: number, y: number, w: number, h: number, color: string) => {
    marking.ctx.fillStyle = color
    marking.ctx.fillRect(x, y, w, h)
  }
  let seed = 10973
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  const rect = (x: number, y: number, w: number, h: number, color: string) => {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  rect(0, 0, 1024, 1024, '#fff')
  // Slanted stripes run past the sides of their tile. White takes them away
  // again next door, before anything else is drawn there.
  marking.ctx.save()
  marking.ctx.transform(1, 0, -0.5, 1, 256 + 128, 256)
  for (let x = -128; x < 292; x += 64) sign(x, 0, 32, 256, '#161e27')
  marking.ctx.restore()
  sign(0, 256, 256, 256, '#ffffff')
  sign(512, 256, 256, 256, '#ffffff')
  function cell(id: number, draw: () => void) {
    const g = marking.ctx
    g.save()
    g.translate((id % 4) * 256, Math.floor(id / 4) * 256)
    g.beginPath()
    g.rect(0, 0, 256, 256)
    g.clip()
    draw()
    g.restore()
  }
  function plate(x: number, y: number, w: number, h: number, base: string) {
    rect(x, y, w, h, '#717885')
    rect(x + 2, y + 2, w - 4, h - 4, base)
    rect(x + 3, y + 3, w - 6, 2, '#fff')
    for (const i of [x + 6, x + w - 9]) for (const j of [y + 7, y + h - 10]) rect(i, j, 3, 3, '#747d85')
  }
  cell(panel, () => {
    plate(0, 0, 256, 256, '#eceeef')
    plate(10, 9, 159, 79, '#fff')
    plate(171, 9, 75, 79, '#f2f3f4')
    plate(10, 90, 236, 157, '#fafafa')
    rect(27, 42, 23, 7, '#adb6bf')
    for (let x = 203; x < 233; x += 6) rect(x, 21, 3, 50, '#717987')
    rect(23, 215, 9, 11, '#9a5222')
    rect(36, 219, 38, 3, '#888e99')
    rect(36, 224, 26, 2, '#888e99')
  })
  cell(foil, () => {
    // Faceted gold multilayer insulation with staggered creases.
    for (let row = 0; row < 16; row++)
      for (let x = -8; x < 256; x += 16) {
        const y = row * 16,
          a = x + random() * 16,
          b = y + random() * 16
        for (let i = 0; i < 4; i++) {
          const p = [x, x + 16, x + 16, x, x],
            q = [y, y, y + 16, y + 16, y]
          const v = Math.floor(138 + random() * 117)
          c.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'
          c.beginPath()
          c.moveTo(a, b)
          c.lineTo(p[i], q[i])
          c.lineTo(p[i + 1], q[i + 1])
          c.fill()
        }
      }
    for (let i = 0; i < 256; i += 64) rect(i, 0, 2, 256, '#a8a59d')
  })
  cell(grille, () => {
    rect(0, 0, 256, 256, '#3d454b')
    for (let y = 7; y < 255; y += 12) {
      rect(6, y, 244, 8, '#171b22')
      rect(6, y, 244, 2, '#b9bcc0')
    }
    for (let x = 0; x < 256; x += 50) rect(x, 0, 4, 256, '#9298a0')
  })
  cell(solar, () => {
    rect(0, 0, 256, 256, '#657999')
    for (let y = 0; y < 256; y += 16)
      for (let x = 0; x < 256; x += 32) {
        rect(
          x + 1,
          y + 1,
          30,
          15,
          ['#233d7c', '#244889', '#1c3674', '#314980'][Math.floor(random() * 4)],
        )
        rect(x + 15, y + 1, 1, 15, '#49618c')
        rect(x + 1, y + 2, 30, 1, '#384e7e')
      }
    for (let y = 0; y < 256; y += 64) rect(0, y, 256, 2, '#a39979')
    rect(126, 0, 4, 256, '#b0b1a2')
  })
  cell(hazard, () => {
    rect(0, 0, 256, 256, '#ffb534')
  })
  cell(designation, () => {
    plate(0, 0, 256, 256, '#fafafa')
    const g = marking.ctx
    g.fillStyle = '#263244'
    g.font = '900 150px Arial, sans-serif'
    g.fillText('08', 39, 172)
    sign(36, 30, 180, 6, '#233142')
    sign(37, 193, 54, 21, '#da721b')
    for (let x = 99; x < 218; x += 6) sign(x, 193, 3, 21, '#314354')
  })
  cell(cargo, () => {
    plate(0, 0, 256, 256, '#dadddf')
    for (let i = 0; i < 8; i++) plate(i * 29 + 10, 14, 29, 228, '#f9f9f9')
    rect(35, 28, 47, 13, '#404958')
    rect(36, 45, 26, 4, '#343942')
  })
  cell(pane, () => {
    rect(0, 0, 256, 256, '#2a3c56')
    rect(18, 14, 220, 228, '#fdfdfa')
    rect(26, 26, 204, 30, '#eee8d5')
    rect(46, 0, 9, 256, '#454f64')
    rect(147, 155, 91, 83, '#bdc7cf')
    rect(45, 185, 181, 7, '#a4acb4')
  })
  cell(bearing, () => {
    plate(0, 0, 256, 256, '#eef2f7')
    rect(0, 23, 256, 15, '#585e68')
    rect(0, 49, 256, 8, '#899199')
    for (let i = 0; i < 4; i++) rect(30 + i * 55, 71, 22, 13, '#454d54')
    rect(0, 193, 256, 8, '#ced3da')
    rect(0, 208, 256, 25, '#454b4f')
  })
  // The board of the name is far wider than its tile. Its paint lies below the
  // sheet in the proportions of the board, or the letters would be stretched.
  {
    const wide = 860,
      g = marking.ctx
    g.save()
    g.translate(0, 1024)
    sign(0, 0, wide, 11, '#101a24')
    sign(0, 237, wide, 19, '#101a24')
    for (const x of [0, wide - 11]) sign(x, 0, 11, 256, '#101a24')
    sign(36, 27, wide - 72, 14, '#df7415')
    g.fillStyle = '#151b23'
    g.font = '900 160px Arial, sans-serif'
    g.fillText('MERIDIAN', 40, 172, 780)
    for (let i = 0; i < 38; i++) sign(43 + i * 20.5, 196, 9, 17, '#28303c')
    g.restore()
  }
  cell(placard, () => {
    rect(0, 0, 256, 256, '#f5f1eb')
  })
  cell(machinery, () => {
    rect(0, 0, 256, 256, '#293546')
    for (let s = 0; s < 4; s++) {
      rect(15, 17 + 57 * s, 227, 42, '#596071')
      rect(33, 21 + 57 * s, 177, 4, '#cab389')
      rect(33, 32 + 57 * s, 177, 5, '#b1b9c9')
      rect(65, 17 + 57 * s, 13, 43, '#353941')
      plate(108, 14 + 57 * s, 49, 47, '#d3d8dd')
      rect(190, 17 + 57 * s, 15, 43, '#31373e')
    }
  })
  // Paint loss follows the panel joints and handling edges. Keep the cell
  // grid, lamps and coarse navigation artwork legible on distant mip levels.
  for (const id of [panel, designation, cargo, machinery, bearing, placard]) {
    cell(id, () => {
      const seams = id === panel ? [8, 87, 89, 249] : id === bearing ? [23, 51, 207, 231] : [5, 249]
      for (const edge of seams)
        for (let i = 0; i < 114; i++) {
          const x = 256 * random(),
            w = 0.8 + random() ** 2 * 7,
            r = random()
          const y = edge + (random() - 0.5) * (0.81 + random() ** 3 * 24)
          rect(x, y, w, 0.45 + 1.7 * random(), r < 0.37 ? '#d7c9af59' : '#1d252d54')
          if (r > 0.87) rect(x, y + w * 0.6, w * 0.38, 0.72 + 6 * random(), '#61432e2c')
        }
      for (let j = 0; j < 12; j++) {
        const x = random() * 231
        const y = seams[j % seams.length]
        const fade = c.createLinearGradient(x, y, x, y + 34)
        fade.addColorStop(0, '#5743353d')
        fade.addColorStop(1, '#392a2200')
        c.fillStyle = fade
        c.fillRect(x, y, 1 + 7 * random(), 34)
      }
    })
  }
  // Baked contact shading keeps panel seams legible without a shadow pass.
  for (const id of [panel, foil, grille, designation, cargo, bearing, machinery])
    cell(id, () => {
      for (const vertical of [false, true]) {
        const shade = c.createLinearGradient(0, 0, vertical ? 0 : 256, vertical ? 256 : 0)
        shade.addColorStop(0, '#101820a8')
        shade.addColorStop(0.08, '#10182011')
        shade.addColorStop(0.45, '#10182000')
        shade.addColorStop(0.89, '#1018200a')
        shade.addColorStop(1, '#1018209a')
        c.fillStyle = shade
        c.fillRect(0, 0, 256, 256)
      }
    })
  return { marking, pixels: new Uint8Array(c.getImageData(0, 0, 1024, 1024).data.buffer) }
}

export function surfaces(scene: Scene) {
  const { marking, pixels } = atlas()
  return hardware(scene, 'station.porcelain', pixels, true, marking)
}

export function batches() {
  const hull = new Batch()
  return {
    hull,
    metal: new Batch(0.36, 0.72, hull),
    cells: new Batch(0.24, 3.25, hull),
    windows: new Batch(0.3, 4, hull),
    flash: new Batch(0.3, 6, hull),
  }
}
export type Parts = ReturnType<typeof batches>
