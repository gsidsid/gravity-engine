import { destination } from '../../citykit/products/label'
import type { PortTheme } from '../../berths/reserve'
import { commissions, type Ink } from './prints'

// The six labels share the city's stock. Light from the product is
// mixed from the exact two spot colours printed on its cabinet.
const paper={
  alpine:['#0a171b','#f3e8d6','#79d2c8','#edb577','#9ec8d9','#e3934c','#bcac85','#df6842',
    '#97c8b8','#ebc48e','#82bbcf','#d39458','#c7b98c','#d86444'],
  ice:['#0b141d','#e0e5e3','#91c2d5','#cf9e72','#8ec2e1','#deb471','#a9b3b8','#dd7952',
    '#89b6bc','#e6ae7b','#aac4d6','#e0ad7b','#c1c7ba','#de7357'],
  badlands:['#1b1211','#eee2c7','#8fbeb7','#de9253','#d8bf91','#e97840','#bca897','#ed6947',
    '#88b8b6','#dea66d','#cbaf88','#dd884c','#d5b487','#d56541'],
}

export function ink(theme: PortTheme, row: number): Ink {
  const stock = paper[theme]
  return { dark: stock[0], white: stock[1], cool: stock[2 + row * 2], warm: stock[3 + row * 2] }
}

function campaigns(theme:PortTheme){
  const [,clinical,repair,security]=destination[theme]
  return [
    [clinical,'BIOTECH   /   PHARMA',clinical,'PHARMACY'],
    [repair,'SHIP DRIVE REPAIR',repair,'DRY DOCK'],
    [security,'MUNITIONS   /   RESTRICTED',security,'LICENSED SALES'],
    [clinical,'PRESCRIPTION ONLY',clinical,'PHARMACY'],
    [repair,'DRIVE COMPONENTS',repair,'SHIP PARTS'],
    [security,'BONDED SUPPLIES',security,'RESTRICTED'],
  ]
}

type Brush = CanvasRenderingContext2D

// Fit the ink, rather than the font's variable em box, to the metal opening.
function lettering(
  g: Brush,
  words: string,
  x: number,
  baseline: number,
  width: number,
  height: number,
  color: string,
  face = '800 96px Arial, sans-serif',
) {
  g.save()
  g.font = face
  g.textBaseline = 'alphabetic'
  const box = g.measureText(words)
  const w = box.actualBoundingBoxRight + box.actualBoundingBoxLeft || box.width
  g.fillStyle = color
  g.translate(x, baseline)
  g.scale(width / Math.max(1, w), height / Math.max(1, box.actualBoundingBoxAscent))
  g.fillText(words, box.actualBoundingBoxLeft, 0)
  g.restore()
}

function insignia(g: Brush, ink: Ink, x: number, y: number, size: number) {
  g.save()
  g.translate(x, y)
  g.transform(size, 0, -0.45 * size, size, 0, 0)
  for (let j = 0; j < 3; j++) {
    g.fillStyle = j === 0 ? ink.warm : ink.white
    g.fillRect(0.47 + j * 0.63, 0, 0.41, 1)
  }
  g.restore()
}

function bed(g: Brush, ink: Ink, w: number, h: number, x: number, y: number) {
  g.fillStyle = ink.dark
  g.fillRect(0, 0, w, h)
  const wash = g.createRadialGradient(x, y, 0, x, y, 272)
  wash.addColorStop(0, ink.cool + '9d')
  wash.addColorStop(0.61, ink.cool + '38')
  wash.addColorStop(1, ink.dark + '00')
  g.fillStyle = wash
  g.fillRect(0, 0, w, h)
}

/** Six 256-texel rows. Each carries a panorama, a quarter-turned tall poster
 * and two shop legends. Eight quiet texels isolate the mip chains. */
export function* printPosters(theme: PortTheme) {
  const canvas = document.createElement('canvas')
  canvas.width = 2048
  canvas.height = 256
  const g = canvas.getContext('2d', { alpha: false, willReadFrequently: true })!
  // Raster each row before yielding. Deferred draw calls would otherwise
  // all execute in the last slice when the full canvas was read.
  const width = canvas.width,
    height = canvas.height * commissions.length
  const data = new Uint8Array(width * height * 4)
  const ads = campaigns(theme)
  const small = '600 64px Arial, sans-serif'
  for (const [i, draw] of commissions.entries()) {
    const paint = ink(theme, i)
    const { dark, cool, warm, white } = paint
    const [title, line, shop, sign] = ads[i]
    const face = i%3===1 ? 'italic 900 96px Arial, sans-serif' : i%3===2 ? '900 96px Arial Black, sans-serif' : '700 96px Arial, sans-serif'
    const wide = Math.min(247, 64 + title.length * 28)
    g.save()
    g.fillStyle = dark
    g.fillRect(0, 0, canvas.width, 256)
    g.save()
    g.translate(8, 8)
    g.beginPath()
    g.rect(0, 0, 560, 240)
    g.clip()
    bed(g, paint, 560, 240, 424, 120)
    insignia(g, paint, 34, 32, 13)
    lettering(g, destination[theme][0], 75, 44, 67, 9.2, cool, small)
    g.fillStyle=cool
    g.fillRect(157,39,118,1.8)
    g.fillStyle=warm
    for(let j=0;j<=i;j++)g.fillRect(157+7*j,35,3.3,10)
    g.fillRect(36,166,47,3.7)
    g.fillStyle=cool
    g.fillRect(86,167,193,1.7)
    lettering(g,i%3===2?'LICENSE REQUIRED':'SERVICE CONCESSION',37,218,134,6.1,cool,small)
    lettering(g, title, 34, 143, wide, i%3===1?68:60, white, face)
    lettering(g, line, 36, 194, line.length * 10.6, 12.5, warm, small)
    g.translate(425, 120)
    draw(g, paint,theme)
    g.restore()

    g.save()
    g.translate(584, 248)
    g.rotate(-Math.PI / 2)
    g.beginPath()
    g.rect(0, 0, 240, 944)
    g.clip()
    bed(g, paint, 240, 944, 124, 186)
    g.save()
    g.translate(120, 191)
    g.scale(1.19, 1.19)
    draw(g, paint,theme)
    g.restore()
    g.fillStyle=warm
    for(let j=0;j<=i;j++)g.fillRect(19+j*9,336,4.3,11)
    g.fillStyle=cool
    g.fillRect(18,352,199,2.3)
    insignia(g, paint, 18, 19, 12)
    lettering(g, destination[theme][0], 144, 30, 73, 9.2, white, small)
    g.save()
    g.translate(0, 880)
    g.rotate(-Math.PI / 2)
    lettering(g, title, 0, 191, Math.min(516, title.length * 113), 141, white, face)
    // Two edge rules read as a continuous optical fibre from a distance.
    g.fillStyle = cool
    g.fillRect(0, 216, 495, 2.5)
    g.fillStyle = warm
    g.fillRect(0, 216, 137, 2.5)
    g.restore()
    lettering(g, line, 27, 924, Math.min(186, 11 * line.length), 12, warm, small)
    g.restore()

    lettering(g, shop, 1548, 80, 478, 62, cool, small)
    lettering(g, sign, 1548, 177, 478, 50, white, small)
    g.fillStyle = cool
    g.fillRect(1544, 210, 244, 40)
    g.fillStyle = warm
    g.fillRect(1796, 210, 244, 40)
    g.restore()
    data.set(g.getImageData(0, 0, width, canvas.height).data, i * width * canvas.height * 4)
    yield
  }
  return { width, height, data }
}
