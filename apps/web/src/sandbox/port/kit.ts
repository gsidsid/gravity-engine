import { substanceOf } from '../light/port'
import { pipelineOf } from '../light/pipeline'
import { InkPaint, Marking } from '../light/marks'
import { transfer, type Relief } from './relief'
import { surveyFace, type Elevation } from './fenestration'
import type { Flux, Site } from './irradiance'
import '@babylonjs/core/Meshes/thinInstanceMesh'
import { plainFacades, PortFinish } from './finish'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import type { Scene } from '@babylonjs/core/scene'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Painter } from '../light/web'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import {
  type V,
  type Coating,
  Shell,
  along,
  sub,
  cross,
  dot,
  unit,
  mul,
  tau,
  Y,
} from '../vessel/geometry'
import { random } from '../land/field'
import { finish } from '../view/slices'

export const steel = 0x484e50,
  aluminium = 0x848783,
  concrete = 0x8b8779,
  cream = 0xcac3b3,
  oxide = 0x985333,
  safety = 0xb78948,
  carbon = 0x282e31,
  night = 0x14181a,
  glass = 0x426066,
  blue = 0x33454a
export const up = along([0, 0, 0], Y)
export type Lamp = { at: V; color: number; size: number; mode?: number }
export const tile = {
  metal: 1,
  door: 2,
  glazing: 3,
  rib: 4,
  roof: 5,
  number: 6,
  company: 7,
  shutter: 8,
  vent: 9,
  checker: 10,
  windows: 11,
  light: 12,
  workshop: 13,
  container: 14,
  service: 15,
  cladding: 16,
  armour: 17,
  offices: 18,
  ribbon: 19,
  hangar: 20,
  equipment: 21,
  grid: 22,
  deck: 23,
  platform: 24,
  sector: 25,
  terminal: 26,
  transit: 27,
  grating: 28,
  turbine: 29,
  orange: 30,
  ice: 31,
}
function* sheets(scene: Scene, site?: Site) {
  const canvas = document.createElement('canvas')
  const n = 1024
  canvas.width = n
  canvas.height = n * 2
  // Lettering is kept as outlines, eight texels of the sheet to the unit.
  const bare = canvas.getContext('2d', { willReadFrequently: true })!
  const marking = new Marking(bare, [0, 0, n / 8, n / 4], [], 4, true)
  bare.scale(8, 8)
  marking.zone([0, 0, n / 8, n / 4])
  bare.setTransform(1, 0, 0, 1, 0, 0)
  const c = marking.ctx
  const rng = random(483)
  function rect(x: number, y: number, w: number, h: number, color: string) {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  function lettering(str: string, x: number, y: number, w: number, h: number, col: string) {
    c.save()
    c.translate(x, y)
    c.font = '900 100px Arial, sans-serif'
    c.scale(w / c.measureText(str).width, h / 72)
    c.fillStyle = col
    c.fillText(str, 0, 0)
    c.restore()
  }
  rect(0, 0, n, n * 2, 'white')
  function paint(t: number, f: () => void) {
    c.save()
    c.translate((t % 4) * 256, Math.floor(t / 4) * 256)
    c.beginPath()
    c.rect(0, 0, 256, 256)
    c.clip()
    f()
    c.restore()
  }
  function ribs(step: number) {
    for (let x = 0; x < 256; x += step) {
      rect(x, 0, step, 256, rng() > 0.5 ? '#d3d1c8' : '#dbdad3')
      rect(x, 0, step * 0.33, 256, '#9fa09c')
      rect(x + step * 0.33, 0, 1.6, 256, '#e7e4db')
    }
  }
  function glazing() {
    for (let i = 0; i < 4; i++) {
      const x = i * 64
      const sky = c.createLinearGradient(0, 0, 0, 256)
      sky.addColorStop(0, '#465966')
      sky.addColorStop(0.368, i % 2 ? '#62777f' : '#48565c')
      sky.addColorStop(0.44, '#36494a')
      sky.addColorStop(0.94, '#1f2627')
      c.fillStyle = sky
      c.fillRect(x, 0, 64, 256)
      rect(x, 0, 4, 256, '#202528')
      rect(x + 3, 0, 1, 256, '#949288')
      if (i === 1 || i === 3) rect(x + 5, 176, 34, 71, '#1720218a')
      for (let k = 0; k < 6; k++) rect(x + 4 + k * 9, 59 + rng() * 32, 9, 60 + rng() * 45, '#2f3a3c77')
      if (i === 1) rect(x + 17, 44, 6, 192, '#06141b4f')
    }
    rect(0, 29, 256, 7, '#1c1d1f')
    rect(0, 242, 256, 11, '#1e2426')
  }
  paint(tile.metal, () => {
    rect(0, 0, 256, 256, '#cccac2')
    for (const y of [11, 238]) rect(0, y, 256, 2, '#b3b2a9')
  })
  paint(tile.door, () => {
    rect(0, 0, 256, 256, '#a7a8a4')
    rect(0, 222, 256, 34, '#878884')
    rect(0, 0, 256, 34, '#999992')
    for (let j = 0; j < 7; j++) {
      const x = 21 + j * 31
      rect(x, 59, 27, 5, '#4b5251')
      rect(x + 1, 60, 25, 3, '#2f393b')
      rect(x, 64, 27, 0.53, '#dfddd3')
    }
    rect(0, 246, 256, 8, '#5d6060')
  })
  paint(tile.glazing, glazing)
  paint(tile.rib, () => {
    ribs(22)
    for (const y of [16, 213]) rect(0, y, 256, 7, '#5e6466')
  })
  paint(tile.roof, () => {
    rect(0, 0, 256, 256, '#bbbcb5')
    for (const x of [9, 239]) {
      rect(x, 0, 7, 256, '#8d8d89')
      rect(x + 1, 0, 3, 256, '#b2b0a6')
      rect(x + 6, 0, 1, 256, '#d1cfc5')
    }
  })
  paint(tile.number, () => {
    rect(0, 0, 256, 256, '#484e50')
    lettering(site?.code ?? '04', 17, 182, 215, 134, '#e1dfcf')
    rect(19, 201, 113, 14, '#d86931')
    for (let i = 0; i < 12; i++) rect(146 + i * 7, 202, 4, 14, '#efecde')
  })
  paint(tile.company, () => {
    rect(0, 0, 256, 256, '#363c3e')
    rect(15, 42, 27, 126, '#bd542c')
    lettering(site?.name ?? 'RANGE', 51, 168, 188, 126, '#e1ddcb')
    lettering('F L I G H T    O P E R A T I O N S', 52, 211, 184, 23, '#d4cebf')
  })
  paint(tile.shutter, () => {
    for (let j = 0; j < 32; j++) {
      rect(0, j * 8, 256, 8, '#bfc1bc')
      rect(0, j * 8, 256, 2, '#5e6061')
    }
    rect(4, 0, 7, 256, '#34393a')
    rect(245, 0, 7, 256, '#34393a')
  })
  paint(tile.vent, () => {
    rect(0, 0, 256, 256, '#313738')
    for (let j = 0; j < 20; j++) {
      rect(12, j * 12 + 7, 232, 9, '#13181b')
      rect(12, j * 12 + 7, 232, 3, '#666960')
    }
    for (let j = 0; j < 6; j++) rect(10 + 46 * j, 8, 6, 231, '#656969')
  })
  paint(tile.checker, () => {
    rect(0, 0, 256, 256, '#d49631')
    c.transform(1, 0, -0.5, 1, 0, 0)
    for (let x = 0; x < 410; x += 62) rect(x, 0, 31, 256, '#252728')
  })
  paint(tile.windows, () => {
    glazing()
    for (const j of [0, 2, 3]) {
      const x = j * 64 + 7
      rect(x, 37, 46, 50, '#b68b4c60')
      rect(x + 4, 43, 36, 14, '#ffd596')
      rect(x + 8, 61, 24, 4, '#ffc97b')
      if (j === 0) rect(x, 84, 38, 102, '#d5b58762')
    }
  })
  paint(tile.light, () => rect(0, 0, 256, 256, '#ffdf9b'))
  paint(tile.workshop, () => {
    // Four narrow signboards share one cell. Use the room's function
    // instead of repeating a brand across every loading door.
    const captions = site?.workshop ?? ['DISPATCH', 'TELEMETRY', 'REPAIR', 'STORES']
    const plate = ['#263339', '#d7d4c7', '#a44e2d', '#334344']
    for (const [i, label] of captions.entries()) {
      const y = i * 64
      rect(0, y, 256, 64, plate[i])
      rect(12, y + 14, 14, 36, i === 2 ? '#e8c68b' : '#c5713f')
      lettering(label, 35, y + 47, 193, 30, i === 1 ? '#282f33' : '#e8e6d8')
      for (const x of [9, 245]) for (const dy of [9, 53]) rect(x, y + dy, 2, 2, '#9d988c')
      rect(35, y + 51, 196, 1, '#838076')
    }
  })
  paint(tile.container, () => {
    ribs(11)
    for (const x of [0, 237]) rect(x, 0, 19, 256, '#3c4344')
    rect(18, 0, 220, 10, '#666862')
    rect(18, 246, 220, 10, '#666862')
    rect(21, 39, 46, 21, '#ece9d5')
  })
  paint(tile.service, () => {
    rect(0, 0, 256, 256, '#9fa3a3')
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) {
        const a = i * 64 + 4,
          b = j * 64 + 4
        rect(a, b, 59, 59, '#313935')
        rect(a + 3, b + 4, 53, 51, '#d2cebd')
        rect(a + 7, b + 6, 19, 6, '#535757')
      }
  })
  function plate(x: number, y: number, w: number, h: number, base: string, edge: string) {
    rect(x, y, w, h, '#1c2023')
    rect(x + 1.8, y + 2.5, w - 3.6, h - 4.4, base)
    rect(x + 3, y + 2.6, w - 6, 1.24, edge)
    rect(x + 4.1, y + 4, 1.29, h - 9, edge)
    if (w > 18 && h > 12)
      for (const a of [x + 6, x + w - 9])
        for (const b of [y + 6, y + h - 9]) rect(a, b, 2.37, 1.83, '#292827')
  }
  paint(tile.cladding, () => {
    rect(0, 0, 256, 256, '#c6c3b9')
    rect(0, 202, 256, 54, '#bab9b0')
    rect(0, 205, 256, 1, '#aaa99f')
    rect(0, 206, 256, 1, '#d1cfc4')
    rect(18, 174, 9, 9, '#867564')
    for (let k = 0; k < 4; k++) rect(31, 174 + k * 2.24, k === 1 ? 11 : 17, 0.93, '#85857e')
  })
  paint(tile.armour, () => {
    rect(0, 0, 256, 256, '#262c2d')
    for (let j = 0; j < 3; j++) {
      const x = j * 85
      plate(x + 2, 0, 81, 183, '#aaa99f', '#cac5b4')
      plate(x + 2, 184, 81, 52, '#797973', '#a6a395')
      for (let i = 0; i < 7; i++) rect(x + 19, 148 + 3.7 * i, 48, 2.2, '#393b39')
      rect(x + 10, 19, 3, 110, '#73736c')
      rect(x + 68, 19, 3, 110, '#73736c')
      if (j === 0) rect(x + 13, 31, 55, 20, '#755b3e')
      for (let i = 0; i < 11; i++) rect(x + 7 + i * 6.68, 242, 3.79, 14, '#898578')
    }
  })
  paint(tile.offices, () => {
    rect(0, 0, 256, 256, '#22292c')
    for (let j = 0; j < 9; j++)
      for (let i = 0; i < 11; i++) {
        const x = 23.27 * i,
          y = j * 28.44
        rect(x, y, 21, 24.67, '#383e40')
        rect(x, y, 21, 17.83, '#151d22')
        rect(x + 1, y + 1, 19, 8.23, '#34434e')
        if (rng() > 0.46) {
          rect(x + 2, y + 2, 17.37, 12.83, rng() > 0.31 ? '#8e7653' : '#798685')
          rect(x + 3, y + 3, 15.39, 3.82, rng() > 0.27 ? '#ffcf78' : '#cde6e2')
          if (rng() < 0.32) rect(x + 5, y + 8, 4.5, 7, '#1d2424')
        }
        rect(x, y + 1, 1.7, 21, '#828474')
        rect(x, y + 19, 21, 1, '#6d7373')
      }
  })
  paint(tile.ribbon, () => {
    rect(0, 0, 256, 256, '#131b20')
    for (let i = 0; i < 19; i++) {
      const x = i * 13.52
      rect(x, 6, 11, 239, '#424b4c')
      rect(x + 1, 24, 10, 171, '#1f282d')
      rect(x + 1, 29, 10, 102, '#495d61')
      if (i % 7 !== 2 && rng() > 0.12) {
        const lit = i % 6 ? '#f6c982' : '#d4e7db'
        rect(x + 1, 37, 9, 35, lit)
        rect(x + 1, 112, 9, 8, lit)
        if (i % 4 === 2) rect(x + 4, 58, 3, 89, '#33393b')
      }
      rect(x + 1, 207, 11, 16, '#8b8a80')
    }
  })
  paint(tile.hangar, () => {
    rect(0, 0, 256, 256, '#353d40')
    for (let i = 0; i < 16; i++)
      plate(i % 2 ? 5 : 0, i * 16, 250, 16, i % 3 ? '#5e6667' : '#616463', '#93958e')
    for (const x of [0, 112, 139, 244]) {
      rect(x, 0, 10, 256, '#25282a')
      rect(x + 2, 0, 4, 256, '#7e8078')
      for (let j = 0; j < 23; j++) rect(x + 7, j * 11, 3, 7.2, '#ab8751')
    }
    lettering(site?.code ?? '04', 34, 163, 59, 61, '#d9c396')
  })
  paint(tile.equipment, () => {
    rect(0, 0, 256, 256, '#22262a')
    for (let j = 0; j < 5; j++)
      for (let i = 0; i < 5; i++) {
        const x = i * 51.2,
          y = j * 51.2
        plate(x, y, 49, 49, rng() > 0.51 ? '#666c6a' : '#474c4c', '#a7a497')
        const lo = i % 3 === 1 ? 19 : 36
        for (let k = 0; k < lo; k += 4) rect(x + 8, y + 7 + k, 33, 2.28, '#24272a')
        if (j % 2 === 1) rect(x + 6, y + 37, 24, 4.22, '#f7c46e')
      }
  })
  paint(tile.grid, () => {
    rect(0, 0, 256, 256, '#22272c')
    for (let j = 0; j < 12; j++)
      for (let i = 0; i < 4; i++) {
        const x = i * 64,
          y = j * 21.33
        rect(x + 3, y + 2, 55, 17, '#373f42')
        rect(x + 3, y + 1, 55, 2, '#717a7b')
        for (let k = 0; k < 6; k++) rect(x + 4 + k * 9, y + 4, 7, 12, '#191e21')
        if (rng() > 0.62) rect(x + 9, y + 5, 29, 2.77, '#ffd492')
      }
  })
  paint(tile.deck, () => {
    rect(0, 0, 256, 256, '#898b86')
    for (const x of [19, 236]) {
      rect(x, 0, 1.36, 256, '#c29e5a')
      for (let i = 0; i < 5; i++) rect(x - 1.5, 24 + i * 51, 4.4, 0.83, '#dfd7bd')
    }
  })
  paint(tile.platform, () => {
    rect(0, 0, 256, 256, '#6d706c')
    for (const j of [7, 245]) {
      rect(j, 5, 3, 246, '#dca350')
      rect(5, j, 246, 3, '#dca350')
    }
    for (let i = 0; i < 24; i++) {
      rect(25, 20 + i * 9, 1.8, 5, '#d8d5c9')
      rect(228, 20 + i * 9, 1.8, 5, '#d8d5c9')
    }
    for (const y of [25, 220]) for (let i = 0; i < 12; i++) rect(39 + i * 15, y, 8, 4, '#d8d4c7')
    lettering(site?.code ?? '04', 94, 149, 68, 49, '#d9d3bc')
  })
  paint(tile.sector, () => {
    rect(0, 0, 256, 256, '#202326')
    lettering('CARGO', 11, 164, 231, 91, '#e2d9b8')
    rect(12, 183, 116, 21, '#e69c43')
    for (let j = 0; j < 10; j++) rect(146 + j * 10, 183, 4, 20, '#bebbac')
  })
  paint(tile.terminal, () => {
    rect(0, 0, 256, 256, '#171e21')
    lettering(
      site ? [...site.name].join(' ') + '   ' + site.code : 'R A N G E   0 4',
      9,
      135,
      238,
      85,
      '#edf9ef',
    )
    lettering('S P A C E P O R T', 14, 206, 191, 45, '#e8b875')
    rect(219, 166, 24, 38, '#e4a343')
  })
  paint(tile.transit, () => {
    rect(0, 0, 256, 256, '#1d2529')
    for (let j = 0; j < 3; j++) {
      rect(0, 88 * j + 5, 256, 57, '#474e50')
      for (let i = 0; i < 8; i++)
        rect(i * 32 + 4, 88 * j + 14, 21, 21, rng() > 0.41 ? '#b6d6de' : '#303a40')
      rect(0, 88 * j + 63, 256, 9, '#ac6d37')
    }
  })
  paint(tile.grating, () => {
    rect(0, 0, 256, 256, '#101214')
    for (let i = 0; i < 21; i++) {
      rect(i * 12, 0, 4, 256, '#616768')
      for (let j = 0; j < 13; j++) rect(i * 12, j * 19, 11, 3, '#818284')
    }
  })
  paint(tile.turbine, () => {
    rect(0, 0, 256, 256, '#212729')
    c.translate(128, 128)
    for (let i = 0; i < 29; i++) {
      c.rotate(tau / 29)
      rect(-8, 26, 10, 90, '#868780')
      rect(2, 102, 12, 7, '#424849')
    }
    c.fillStyle = '#8b8f8c'
    c.beginPath()
    c.arc(0, 0, 19, 0, tau)
    c.fill()
  })
  paint(tile.orange, () => rect(0, 0, 256, 256, '#ffad53'))
  paint(tile.ice, () => rect(0, 0, 256, 256, '#badeeb'))
  yield
  if (site?.artwork) for (let i = 1; i < 32; i++) paint(i, () => site.artwork!(i, c))
  yield
  for (let i = 1; i < 30; i++) {
    if (i % 8 === 0) yield
    if (i !== tile.light)
      paint(i, () => {
        const dirt = c.createLinearGradient(0, 0, 0, 256)
        dirt.addColorStop(0, '#120f0c62')
        dirt.addColorStop(0.14, '#130f0804')
        dirt.addColorStop(0.73, '#34241103')
        dirt.addColorStop(1, '#2d1f1562')
        c.fillStyle = dirt
        c.fillRect(0, 0, 256, 256)
        for (let j = 0; j < 249; j++) {
          const t = rng(),
            x = rng() * 256
          rect(x, 0, 0.34 + t * 3, 7 + rng() ** 4 * 121, '#29180617')
          rect(x, 239 + rng() * 16, 0.38 + t * 3, -(rng() ** 2) * 47, '#35220c19')
        }
      })
  }
  yield
  const map = RawTexture.CreateRGBATexture(
    new Uint8Array(bare.getImageData(0, 0, n, n * 2).data.buffer),
    n,
    n * 2,
    scene,
    true,
    false,
  )
  map.name = 'Terminal • architectural sheet'
  // What glows or shines is worked out from the finished sheet, letters and all.
  bare.setTransform(1, 0, 0, 1, 0, 0)
  bare.drawImage(marking.far.canvas, 0, 0, n, n * 2)
  const albedo = new Uint8Array(bare.getImageData(0, 0, n, n * 2).data.buffer)
  yield
  cellMean.fill(0)
  for (let z = 0; z < n * 2; z += 4)
    for (let x = 0; x < n; x += 4) {
      const cell = ((x >> 8) + 4 * (z >> 8)) * 4,
        k = (z * n + x) * 4
      for (let i = 0; i < 3; i++) cellMean[cell + i] += (albedo[k + i] / 255) ** 2 / 4096
    }
  for (const lit of [tile.light, tile.orange, tile.ice]) cellMean[lit * 4 + 3] = 5
  for (const lit of [tile.windows, tile.offices, tile.ribbon, tile.transit])
    cellMean[lit * 4 + 3] = 0.25
  yield
  const emission = new Uint8Array((n * n) / 2),
    specular = new Uint8Array(emission.length)
  for (let z = 0; z < n / 2; z++)
    for (let x = 0; x < n / 4; x++) {
      const value = (x >> 6) + 4 * (z >> 6),
        k = (x + (z * n) / 4) * 4
      const t = (z * n + x) * 4 * 4
      const pane =
        value === tile.glazing ||
        value === tile.windows ||
        value === tile.offices ||
        value === tile.ribbon ||
        value === tile.transit
      const practical =
        value === tile.terminal ||
        value === tile.sector ||
        value === tile.equipment ||
        value === tile.grid
      const e =
        value === tile.light || value >= tile.orange
          ? 0.861
          : pane
            ? albedo[t] > 161
              ? 0.93
              : 0.273
            : practical && albedo[t] > 176
              ? 0.82
              : 0
      const gloss = pane ? 0.94 : value === tile.roof ? 0.455 : value === tile.door ? 0.362 : 0.258
      const strength = pane ? 0.51 : value === 0 ? 0.139 : value === tile.roof ? 0.245 : 0.092
      const loss = value === 0 ? 1 : 0.487 + (0.513 * albedo[t]) / 255
      for (let i = 0; i < 3; i++) {
        emission[k + i] = albedo[t + i] * e
        specular[k + i] = 255 * strength * loss * (0.93 + rng() * 0.07)
      }
      emission[k + 3] = 255
      specular[k + 3] = 255 * gloss
    }
  yield
  const lights = RawTexture.CreateRGBATexture(emission, n / 4, n / 2, scene, true, false)
  lights.name = 'Terminal • interior practicals'
  const finish = RawTexture.CreateRGBATexture(specular, n / 4, n / 2, scene, true, false)
  finish.name = 'Terminal • enamel, steel and glass'
  for (const t of [map, lights, finish]) {
    t.wrapU = t.wrapV = Texture.CLAMP_ADDRESSMODE
    t.anisotropicFilteringLevel = 4
  }
  return { map, lights, finish, marking }
}

// World-sized rolled-zinc and weathering detail. Frequency varies by axis:
// tall runnels on siding, fine pits at lap joints, broader washed patches in
// the paint. The alpha and green channels tilt the local highlight.
function* rolledSteel(scene: Scene) {
  const n = 512,
    rng = random(2147)
  const pixel = new Uint8ClampedArray(n * n * 4)
  const height = new Float32Array(n * n)
  const layer = (nx: number, ny: number, gain: number) => {
    const p = Float32Array.from({ length: nx * ny }, () => rng() - 0.5)
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const u = (i * nx) / n,
          v = (j * ny) / n,
          a = Math.floor(u),
          b = Math.floor(v),
          f = u - a,
          t = v - b
        const c = (a + 1) % nx,
          d = (b + 1) % ny
        height[j * n + i] +=
          gain *
          ((1 - t) * ((1 - f) * p[b * nx + a] + f * p[b * nx + c]) +
            t * ((1 - f) * p[d * nx + a] + f * p[d * nx + c]))
      }
  }
  layer(7, 6, 23)
  yield
  layer(25, 18, 22)
  yield
  layer(127, 10, 26)
  yield
  layer(256, 91, 17)
  yield
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const id = i + j * n
      const h = height[id],
        base = 4 * id
      pixel[base] = 128 + h + (rng() - 0.5) * 20
      pixel[base + 1] = 128 + (height[i + ((j + 1) % n) * n] - h) * 1.57 + (rng() - 0.5) * 10
      pixel[base + 2] = 128
      pixel[base + 3] = 128 + (height[((i + 1) % n) + j * n] - h) * 1.57 + (rng() - 0.5) * 10
    }
  yield
  const map = RawTexture.CreateRGBATexture(new Uint8Array(pixel.buffer), n, n, scene, true, false)
  map.name = 'Terminal • galvanized finish and wicking'
  map.wrapU = map.wrapV = Texture.WRAP_ADDRESSMODE
  map.coordinatesIndex = 1
  map.anisotropicFilteringLevel = 4
  return map
}

export const coat = (rgb: number): Coating => [rgb, 0.66, 0.8]
/** Average colour and light of each sheet cell, for rays that meet it. */
export const cellMean = new Float32Array(32 * 4)
/** What rays see of a port mesh: its construction colour or the mean of its
 * sheet cell, with the light it gives off. */
export function portPaint(mesh: Mesh): Painter {
  const color = mesh.getVerticesData('color'),
    uv = mesh.getVerticesData('uv')!
  const metals = [0, 0, 0.75, 0.95, 0, 0, 0, 0]
  const rough = [0.85, 0.42, 0.45, 0.35, 0.9, 0.7, 0.06, 0.45]
  return (t, index, out) => {
    const a = index[t * 3]
    let r = 1,
      g = 1,
      b = 1
    if (color) {
      r = g = b = 0
      for (let j = 0; j < 3; j++) {
        const k = index[t * 3 + j] * 4
        r += color[k] / 3
        g += color[k + 1] / 3
        b += color[k + 2] / 3
      }
    }
    const u = uv[a * 2],
      v = uv[a * 2 + 1]
    if (u < -0.5) {
      const s = Math.min(7, Math.floor(-u - 0.5))
      out.metal = metals[s]
      out.rough = rough[s]
    } else if (u >= 0 && v >= 0) {
      const cell = (Math.min(3, Math.floor(u * 4)) + 4 * Math.min(7, Math.floor(v * 8))) * 4
      r *= Math.sqrt(cellMean[cell])
      g *= Math.sqrt(cellMean[cell + 1])
      b *= Math.sqrt(cellMean[cell + 2])
      out.glow = cellMean[cell + 3]
      const id = cell / 4
      if (id === 3 || id === 11 || id === 18 || id === 19 || id === 27) out.rough = 0.05
    } else if (v < -3.5 && v > -23.08) {
      const kind = Math.floor(0.5 * (-v - 4) + 0.025)
      if (kind === 3 || kind === 8) {
        r = g = b = 0.12
        out.rough = 0.05
      } else if (kind > 3) out.glow = 3
      else out.metal = kind === 1 ? 0.9 : 0
    }
    out.r = r
    out.g = g
    out.b = b
  }
}
// Unlabelled faces say what they are made of: u is -1 minus the substance.
class Fabric extends Shell {
  override vertex(p: V, n: V, paint: Coating, u = -1, v = -1) {
    return super.vertex(p, n, paint, u === -1 ? -1 - substanceOf(paint[0]) : u, v)
  }
}
export class Works {
  /** Mark unlabelled equipment faces for the close-range patina and keep
   * heated machinery free of roof-scale drifts. Preserve atlas decals. */
  smallEquipment = false
  relief?: Relief
  private geometry = new Fabric(true)
  get g() {
    return this.geometry
  }
  readonly lamps: Lamp[] = []
  readonly faces: Elevation[] = []
  private readonly uniforms: [number, number, number, number][] = []
  /** Use the blank part of atlas cell zero for a small local vertex mask.
   * The mask only touches the newly built member and does not require an
   * additional GPU attribute on every building in the terminal. */
  articulated(group: number, create: () => void, u = 0.09) {
    const offset = this.g.pos.length / 3
    create()
    this.uniforms.push([offset, this.g.pos.length / 3, group, u])
  }
  lamp(at: V, color = 0xffb366, size = 3, mode = 0) {
    this.lamps.push({ at, color, size, mode })
  }
  box(color: number, p: V, size: V, cut = 0) {
    this.g.box(coat(color), p, size, cut)
  }
  beam(color: number, a: V, b: V, w: number, h = w) {
    this.g.beam(coat(color), a, b, w, h)
  }
  pipe(color: number, a: V, b: V, r: number, n = 8, tip = r) {
    this.g.pipe(coat(color), a, b, r, n, tip)
  }
  sheet(id: number, color: number, p: V[], toward: V, row?: number) {
    const g = this.g
    const t = cross(sub(p[1], p[0]), sub(p[2], p[0]))
    const normal = unit(dot(t, t) > 1e-8 ? t : cross(sub(p[2], p[0]), sub(p[3], p[0])))
    const reverse = dot(normal, toward) > 0
    const m = coat(color)
    const n = reverse ? normal : mul(normal, -1)
    const i = g.pos.length / 3
    if (row === undefined && surveyFace(id, p, n)) this.faces.push({ at: i, id, p, normal: n })
    const top = row === undefined ? 0.025 : row * 0.25 + 0.018
    const bottom = row === undefined ? 0.975 : row * 0.25 + 0.232
    for (let j = 0; j < 4; j++)
      g.vertex(
        p[j],
        n,
        m,
        ((id % 4) + (j === 1 || j === 2 ? 0.98 : 0.02)) / 4,
        (Math.floor(id / 4) + (j < 2 ? top : bottom)) / 8,
      )
    if (reverse) g.idx.push(i, i + 2, i + 1, i + 2, i, i + 3)
    else g.idx.push(i, i + 1, i + 2, i + 2, i + 3, i)
  }
  face(
    id: number,
    x: number,
    y: number,
    z: number,
    width: number,
    h: number,
    s: number,
    col = 0xffffff,
    row?: number,
  ) {
    const r = s * width * 0.5
    this.sheet(
      id,
      col,
      [
        [x, y + h * 0.5, z + r],
        [x, y + h * 0.5, z - r],
        [x, y - h * 0.5, z - r],
        [x, y - h * 0.5, z + r],
      ],
      [s, 0, 0],
      row,
    )
  }
  roof(id: number, x: number, y: number, z: number, w: number, d: number, color = 0xffffff) {
    this.sheet(
      id,
      color,
      [
        [x - w / 2, y, z - d / 2],
        [x + w / 2, y, z - d / 2],
        [x + w / 2, y, z + d / 2],
        [x - w / 2, y, z + d / 2],
      ],
      Y,
    )
  }
  private fitted?: { divisor: number; center: V }
  /** Fit this batch to the visibility baker. Nothing may be added afterwards. */
  private fit() {
    if (this.fitted) return this.fitted
    const p = this.g.pos
    const lo: V = [Infinity, Infinity, Infinity],
      hi: V = [-Infinity, -Infinity, -Infinity]
    for (let i = 0; i < p.length; i++) {
      const j = i % 3
      lo[j] = Math.min(lo[j], p[i])
      hi[j] = Math.max(hi[j], p[i])
    }
    const divisor = Math.max(this.relief ? 0.04 : 1, Math.hypot(...sub(hi, lo)) / 29.1)
    const center: V = mul([hi[0] + lo[0], hi[1] + lo[1], hi[2] + lo[2]], 0.5)
    // Metric positions return before instancing. Broad towers and fine
    // equipment retain their own AO.
    for (let i = 0; i < p.length; i++) p[i] = (p[i] - center[i % 3]) / divisor
    return (this.fitted = { divisor, center })
  }
  /** Bake ahead on another thread, while others are built. */
  bake() {
    this.fit()
    this.g.bake()
  }
  upload(m: StandardMaterial, root: TransformNode, name: string, pavement = false) {
    return finish(this.build(m, root, name, pavement))
  }
  *build(m: StandardMaterial, root: TransformNode, name: string, pavement = false) {
    const scene = root.getScene()
    const { divisor, center } = this.fit()
    const p = this.g.pos
    // New-mesh observers run between loading slices. Finish the mesh,
    // its finish tags and the caller's placement buffers in the same slice.
    yield
    const mesh = yield* this.g.build(
      name + (pavement ? ' • pavement' : ' • launch facilities'),
      root,
      scene,
      m,
    )
    const local = mesh.getVerticesData('position')!
    for (let i = 0; i < p.length; i++) local[i] = p[i] * divisor + center[i % 3]
    mesh.setVerticesData('position', local)
    if (this.relief) transfer(mesh, this.relief)
    const tags = mesh.getVerticesData('uv')!
    if (this.uniforms.length || this.smallEquipment) {
      if (this.smallEquipment)
        for (let i = 0; i < tags.length; i += 2)
          if (tags[i] < 0) {
            tags[i] = 0.09
            tags[i + 1] = -1.8
          }
      this.smallEquipment = false
      for (const [start, end, group, u] of this.uniforms)
        for (let i = start; i < end; i++) {
          tags[i * 2] = u
          tags[i * 2 + 1] = group
        }
      this.uniforms.length = 0
      mesh.setVerticesData('uv', tags)
    }
    const paint = mesh.getVerticesData('color')!
    const secondary = mesh.getVerticesData('uv2')!
    let panel: Float32Array | undefined
    let optical = 0
    let plain = !pavement && !this.relief
    for (let i = 0; i < paint.length; i += 4) {
      const q = (i / 4) * 3
      const x = local[q],
        y = local[q + 1],
        z = local[q + 2]
      const light =
        (0.56 + 0.44 * paint[i + 3]) * (pavement ? 1 : 0.78 + 0.22 * Math.min(1, Math.max(0, y / 4.77)))
      for (let j = 0; j < 3; j++) paint[i + j] *= light
      paint[i + 3] = 1
      // Ordinary sheet UVs are nonnegative, bare metal uses -1. Lower
      // values tag moving equipment, crew, vehicles or custom pavement.
      if (plain && tags[i / 2 + 1] < -1) plain = false
      const stock = secondary[i / 2 + 1]
      if (stock === 75) {
        optical++
        paint[i + 3] = 0.32
      }
      if (stock >= 64) {
        panel ??= new Float32Array(paint.length)
        panel[i + 2] = stock
        panel[i + 3] = secondary[i / 2]
      }
      const horizontal = Math.abs(this.g.norm[q + 1]) > 0.61
      secondary[i / 2] = (horizontal ? x : x * 0.849 + z * 0.749) / 17.3
      secondary[i / 2 + 1] = (horizontal ? z : y) / 18.41
    }
    // Special stock and hardware need the full finish even without windows.
    if (plain && !panel) plainFacades.add(mesh)
    if (this.faces.length && !pavement) {
      panel ??= new Float32Array(paint.length)
      for (const { at, id, p, normal } of this.faces) {
        const side = dot(cross(sub(p[1], p[0]), sub(p[0], p[3])), normal) < 0 ? -1 : 1
        const w = Math.hypot(...sub(p[1], p[0])),
          h = Math.hypot(...sub(p[0], p[3]))
        for (let j = 0; j < 4; j++) {
          const i = 4 * (at + j)
          panel[i] = w
          panel[i + 1] = h
          panel[i + 2] = id
          panel[i + 3] = side * (1 + (at % 613))
        }
      }
    }
    if (optical) {
      if (optical * 4 !== paint.length) throw Error('Glazing must have its own draw order')
      mesh.hasVertexAlpha = true
    }
    if (panel) mesh.setVerticesData('portFace', panel, false, 4)
    mesh.setVerticesData('uv2', secondary)
    mesh.setVerticesData('color', paint)
    mesh.isPickable = false
    // Mesh buffers now own the coordinates, indices and finish data. Keep
    // the lamp list for the optical pass without pinning authoring arrays.
    this.geometry = new Fabric(true)
    this.fitted = undefined
    return mesh
  }
}

export function architecture(scene: Scene, flux: Flux) {
  return finish(fitting(scene, flux))
}
/** The same, piece by piece. */
export function* fitting(scene: Scene, flux: Flux) {
  const { map, lights, finish, marking } = yield* sheets(scene, flux.site)
  const relief = yield* rolledSteel(scene)
  const create = (name: string, layer = 0) => {
    const m = new StandardMaterial(name, scene)
    new PortFinish(m, layer ? 'street' : 'metal', flux)
    m.diffuseTexture = map
    new InkPaint(m, scene, marking, 1, [marking.ink.bounds[2], marking.ink.bounds[3]])
    m.emissiveTexture = lights
    m.specularTexture = finish
    m.useGlossinessFromSpecularMapAlpha = true
    m.specularPower = 102
    m.detailMap.texture = relief
    m.detailMap.isEnabled = !pipelineOf(scene)
    m.detailMap.diffuseBlendLevel = layer ? 0.72 : 0.34
    m.detailMap.bumpLevel = layer ? 0.45 : 0.24
    if (layer) {
      // Sampled relief and markings stay separate from the geodetic
      // contact patch, even at a kilometre's grazing depth.
      m.zOffset = -0.65 * layer
      m.zOffsetUnits = -1.37 * layer
    }
    return m
  }
  const m = create('Terminal • shell and glazing')
  const apron = create('Terminal • earthworks', 1)
  const street = create('Terminal • transverse lanes', 2)
  return {
    material: m,
    apron,
    street,
    dispose() {
      m.dispose()
      apron.dispose()
      street.dispose()
      map.dispose()
      lights.dispose()
      finish.dispose()
      relief.dispose()
    },
  }
}
export { tau }
