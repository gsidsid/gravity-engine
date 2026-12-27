import type { Scene } from '@babylonjs/core/scene'
import { hardware } from './surface'
import { Marking } from '../light/marks'
export { paint, flightPaint } from './paint'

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
