import type { Scene } from '@babylonjs/core/scene'
import { hardware } from './surface'
import { Marking } from '../light/marks'
import type { Coating } from './geometry'

// Albedo, perceptual roughness and material response.
export const paint = {
  ice: [0xe7e8df, 0.48, 0],
  porcelain: [0xf7f3e9, 0.39, 0],
  grey: [0xb7c2c9, 0.5, 0],
  graphite: [0x313e4b, 0.5, 0.4],
  carbon: [0x1b212c, 0.6, 0.36],
  shadow: [0x0a0d13, 0.76, 0.1],
  rubber: [0x14191e, 0.68, 0],
  steel: [0x7b8996, 0.34, 0.82],
  nickel: [0xb6c3ca, 0.29, 0.88],
  tungsten: [0x504e50, 0.42, 0.73],
  copper: [0xb76e3d, 0.34, 0.8],
  bronze: [0xbd812e, 0.4, 0.68],
  amber: [0xf69f1b, 0.4, 0.18],
  hazard: [0xffc334, 0.41, 0.08],
  vermilion: [0xe65227, 0.44, 0],
  foil: [0xfab840, 0.35, 2],
  canopy: [0x122c47, 0.21, 3],
  solar: [0x1b305c, 0.32, 3.25],
  warm: [0xffbd5c, 0.32, 4],
  cyan: [0x71e4ff, 0.25, 4],
  lamp: [0xeaffff, 0.25, 4],
  neon: [0x54a8ff, 0.21, 5],
  plasma: [0x9eeaff, 0.26, 5],
  nav: [0xff4121, 0.31, 6],
  aqua: [0x39ffd5, 0.31, 6],
} as const satisfies Record<string, Coating>

// The shared construction swatches above also serve the lander and service
// equipment. Kestrel's exposed surfaces are separately selected and aged.
export const flightPaint = {
  ...paint,
  ice: [0xbfc2be, 0.469, 0.106],
  porcelain: [0xd6d5c9, 0.38, 0.082],
  grey: [0x929994, 0.55, 0.146],
  graphite: [0x262b30, 0.482, 0.48],
  carbon: [0x161a1d, 0.687, 0.26],
  shadow: [0x080908, 0.78, 0.068],
  steel: [0x808789, 0.34, 0.76],
  nickel: [0xbec3c0, 0.23, 0.88],
  polished: [0xd1cebf, 0.147, 0.93],
  tungsten: [0x524e4b, 0.42, 0.69],
  copper: [0x9c6341, 0.423, 0.72],
  bronze: [0x9e7345, 0.419, 0.62],
  amber: [0xb77c33, 0.448, 0.147],
  hazard: [0xcb9b51, 0.51, 0.178],
  vermilion: [0x913e2b, 0.5, 0.125],
  foil: [0xdba359, 0.397, 2],
  canopy: [0x0b171b, 0.134, 3],
  // A negative sign marks heat-bearing drive parts. Its magnitude is
  // the ordinary metallic response preserved by the reflection geometry.
  nozzleLip: [0x645849, 0.435, -0.79],
  nozzleLiner: [0x363334, 0.59, -0.59],
  nozzleCarbon: [0x191b20, 0.71, -0.32],
  // Values in (1,1.5) identify replaceable thermal-protection panels.
  tile: [0xc1c0b2, 0.584, 1.17],
  newTile: [0xd5d4c9, 0.492, 1.18],
  darkTile: [0x514f48, 0.657, 1.26],
  shield: [0x242420, 0.675, 1.31],
  ecru: [0xd2c8b5, 0.552, 0.136],
  zinc: [0x868278, 0.463, 0.43],
  nav: [0xfe582d, 0.36, 6],
  aqua: [0x82e7d1, 0.35, 6],
  cyan: [0xadd7e1, 0.31, 4],
  plasma: [0xb9e1fe, 0.29, 5],
  neon: [0x79a6d4, 0.24, 5],
} as const satisfies Record<string, Coating>

function markings() {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 1024
  const bare = canvas.getContext('2d', { willReadFrequently: true })!
  // Every label is kept as outlines. An eighth of the sheet's units is one of theirs.
  bare.scale(8, 8)
  const marking = new Marking(bare, [0, 0, 128, 128], ['#222523', '#d3ceb7', '#ba7a37'], 4, true)
  marking.zone([0, 0, 128, 128])
  bare.setTransform(1, 0, 0, 1, 0, 0)
  const c = marking.ctx
  const dark = '#222523',
    white = '#d3ceb7',
    gold = '#ba7a37'
  function type(text: string, x: number, y: number, h: number, w: number, color: string) {
    c.font = '900 ' + h + 'px Arial, sans-serif'
    c.fillStyle = color
    c.save()
    c.translate(x, y)
    c.scale(w / c.measureText(text).width, 1)
    c.fillText(text, 0, 0)
    c.restore()
  }
  function rect(x: number, y: number, w: number, h: number, color: string) {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  for (let i = 0; i < 8; i++) {
    c.save()
    c.translate(0, i * 128)
    if (i === 0 || i === 1) {
      const ink = i ? white : dark
      for (let j = 0; j < 3; j++) {
        const x = 14 + 35 * j
        c.fillStyle = j === 0 ? gold : ink
        c.beginPath()
        c.moveTo(x, 109)
        c.lineTo(x + 51, 18)
        c.lineTo(x + 78, 18)
        c.lineTo(x + 26, 109)
        c.fill()
      }
      type('KESTREL', 193, 85, 88, 781, ink)
      type('K07   •   ORBITAL HAULAGE   /    RCS EXCLUSION  3 m', 196, 111, 19, 719, ink)
      rect(928, 95, 48, 15, gold)
    } else if (i === 2) {
      type('K–07', 16, 110, 130, 380, dark)
      rect(447, 17, 9, 95, dark)
      type('DEEP SPACE', 491, 56, 51, 495, dark)
      type('T R A N S I T', 491, 109, 51, 491, dark)
    } else if (i === 3) {
      type('P–17   /   04', 18, 78, 96, 581, dark)
      type('LIFT HERE     •     LIMIT 40 kN    /    KG 2700', 21, 108, 28, 638, dark)
      rect(733, 15, 275, 96, dark)
      type('17', 767, 98, 94, 207, white)
    } else if (i === 4) {
      type('LH₂', 18, 109, 126, 287, dark)
      for (let j = 0; j < 12; j++) rect(355 + j * 20, 15, 6 + (j % 3) * 3, 98, dark)
      type('CRYOGENIC', 628, 58, 55, 375, dark)
      type('TANK  002', 628, 109, 50, 377, dark)
    } else if (i === 5) {
      type('SURVEY', 12, 112, 128, 630, white)
      type('01', 763, 112, 128, 233, gold)
    } else if (i === 6) {
      type('CAUTION', 16, 103, 101, 485, white)
      c.transform(1, 0, -0.45, 1, 55, 0)
      for (let j = 0; j < 8; j++) rect(530 + j * 59, 20, 30, 88, gold)
    } else {
      type('K–07', 16, 110, 130, 370, white)
      for (let j = 0; j < 29; j++) rect(440 + 19 * j, 16, 5 + ((j * 7) % 10), 96, white)
    }
    c.restore()
  }
  const data = c.getImageData(0, 0, canvas.width, canvas.height).data
  return { marking, pixels: new Uint8Array(data.buffer) }
}

export function finish(scene: Scene) {
  const { marking, pixels } = markings()
  const coat = hardware(scene, 'Kestrel • alloy and ceramic', pixels, false, marking)
  return {
    material: coat.material,
    update: coat.update,
    dispose: coat.dispose,
  }
}
