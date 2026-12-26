import type { Scene } from '@babylonjs/core/scene'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { PortFinish } from '../port/finish'
import type { Flux } from '../port/irradiance'
import { InkPaint, Marking } from '../light/marks'
import { noise } from './height'

const tau = 2 * Math.PI
type Point = [number, number]
const sand = '#989180',
  ink = '#272c2e',
  paint = '#dcd9c8',
  gold = '#dfac4f',
  rust = '#aa502e'
export const radius = 40
const limit = 128
// The launch disc, apron and approach strips share the geodetic datum.
// The chamfers leave room for the natural drainage channels at the ends.
const outline: Point[] = [
  [-128, -98],
  [-106, -118],
  [-23, -118],
  [-17, -128],
  [17, -128],
  [25, -122],
  [91, -122],
  [114, -99],
  [114, -48],
  [128, -32],
  [128, 82],
  [127, 101],
  [120, 107],
  [39, 107],
  [17, 128],
  [-17, 128],
  [-27, 114],
  [-88, 114],
  [-103, 99],
  [-103, 74],
  [-128, 49],
]
// The survey extends below the zero datum. Its visual cap must end
// exactly at the apron. Coplanar overdraw would otherwise cause broad
// precision artefacts when viewing the pad from a grazing angle.
export function basin(reach: number) {
  const positions: number[] = [],
    indices: number[] = []
  function strip(x: number, z: number, u: number, v: number, outer: number) {
    const i = positions.length / 3
    positions.push(x, 0, z, outer, 0, z, outer, 0, v, u, 0, v)
    indices.push(i, i + 1, i + 2, i + 2, i + 3, i)
  }
  for (let k = 0; k < outline.length; k++) {
    const [x, z] = outline[k],
      [u, v] = outline[(k + 1) % outline.length]
    if (z !== v) strip(x, z, u, v, Math.sign(v - z) * reach)
  }
  for (const s of [-1, 1]) {
    strip(-reach * s, 656 * s, -reach * s, reach * s, reach * s)
    for (const side of [-1, 1]) {
      const [start, end] = side === s ? [128, 656] : [656, 128]
      strip(17 * side, s * start, 17 * side, s * end, reach * side)
    }
  }
  return { positions, indices }
}
export function hardstand() {
  const positions: number[] = [],
    indices: number[] = [],
    uv: number[] = [],
    normals: number[] = []
  function point(x: number, z: number) {
    positions.push(x, 0, z)
    normals.push(0, 1, 0)
    uv.push(0.5 + x / (2 * limit), 0.5 + z / (2 * limit))
  }
  point(0, 0)
  outline.forEach(([x, z], i) => {
    point(x, z)
    indices.push(0, 1 + i, 1 + ((i + 1) % outline.length))
  })
  for (const sign of [-1, 1]) {
    const a = positions.length / 3
    point(-17 * sign, 128 * sign)
    point(17 * sign, 128 * sign)
    point(17 * sign, 656 * sign)
    point(-17 * sign, 656 * sign)
    indices.push(a, a + 1, a + 2, a + 2, a + 3, a)
  }
  return { positions, normals, indices, uv }
}

function pavement(scene: Scene) {
  const n = 2048
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = n
  const marking = new Marking(
    canvas.getContext('2d', { willReadFrequently: true })!,
    [-limit, -limit, 2 * limit, 2 * limit],
    [paint, gold, ink, rust, '#a5a194', '#d6ceaf', '#d2c291', '#d0c196', '#afb2a7', '#7c847f'],
  )
  const c = marking.ctx
  c.translate(n / 2, n / 2)
  c.scale(n / 256, n / 256)
  marking.zone([-limit, -limit, 2 * limit, 2 * limit])
  function box(x: number, z: number, w: number, h: number, color: string) {
    c.fillStyle = color
    c.fillRect(x, z, w, h)
  }
  function path(w: number, color: string, ...points: Point[]) {
    c.beginPath()
    for (const [x, z] of points) c.lineTo(x, z)
    c.lineWidth = w
    c.strokeStyle = color
    c.stroke()
  }
  function arc(r: number, w: number, color: string, a = 0, b = tau) {
    c.beginPath()
    c.arc(0, 0, r, a, b)
    c.lineWidth = w
    c.strokeStyle = color
    c.stroke()
  }
  function circle(x: number, z: number, r: number, color: string) {
    c.beginPath()
    c.arc(x, z, r, 0, tau)
    c.fillStyle = color
    c.fill()
  }
  function label(s: string, x: number, z: number, w: number, h: number, color: string) {
    c.save()
    c.translate(x, z)
    c.font = '900 100px Arial, sans-serif'
    c.scale(w / c.measureText(s).width, h / 72)
    c.textAlign = 'center'
    c.fillStyle = color
    c.fillText(s, 0, 36)
    c.restore()
  }
  function stripes(x: number, z: number, n: number, l: number) {
    for (let i = 0; i < n; i++) path(0.39, gold, [x + i * 1.06, z], [x + i * 1.06 + 1.36, z - l])
  }
  box(-128, -128, 256, 256, sand)
  for (let j = -17; j < 17; j++)
    for (let i = -17; i < 17; i++) {
      const x = i * 8,
        z = j * 8
      const shade = ['#817e71', '#838278', '#8a877b', '#777972', '#848178', '#858477'][
        Math.floor(6 * noise(i, j))
      ]
      box(x, z, 8, 8, shade)
      path(0.127, '#2326299b', [x, z + 8], [x, z], [x + 8, z])
      path(0.107, '#f7e4bb50', [x + 0.15, z + 8], [x + 0.15, z + 0.15], [x + 8, z + 0.15])
      if (noise(i + 41, j) < 0.119) {
        const p = noise(i, j + 73) * 4
        path(
          0.119,
          '#2b272783',
          [x, z + p],
          [x + 1.42, z + p + 0.27],
          [x + 3, z + p - 0.31],
          [x + 4, z + p + 0.27],
          [x + 7.53, z + p - 0.36],
        )
      }
    }
  for (const sign of [1, -1]) {
    box(-17, 44, 34, 88, '#434546')
    for (const s of [-1, 1]) {
      box(s * 15.53 - 0.13, 44, 0.26, 86, paint)
      box(s * 16.2 - 0.1, 44, 0.2, 86, gold)
      box(s * 12.2 - 0.071, 60, 0.142, 68, '#a5a194')
      for (let i = 0; i < 4; i++) box(s * (3.8 + i * 2.49) - 0.924, 75, 1.848, 13.6, paint)
      for (let j = 0; j < 10; j++) {
        box(s * 18.8 - 0.546, 55 + j * 7, 1.092, 2.5, '#3b3b38')
        box(s * 18.8 - 0.398, 55.26 + j * 7, 0.796, 2.04, '#575957')
      }
    }
    for (let i = 0; i < 7; i++) box(-0.32, 50 + i * 12, 0.64, 6.8, paint)
    box(-15.5, 72, 31, 0.66, paint)
    label(sign > 0 ? '36' : '18', 0, 96, 11, 6.21, paint)
    box(43, -9.6, 88, 19.2, '#4e5150')
    for (const s of [-1, 1]) {
      box(43, s * 8.8 - 0.174, 87, 0.348, '#d6ceaf')
      box(43, s * 9.3 - 0.067, 87, 0.134, gold)
      box(43, s * 3.52 - 0.165, 87, 0.33, '#18171647')
      box(43, s * 2.77 - 0.293, 87, 0.586, '#18171638')
    }
    for (let j = 0; j < 11; j++) box(44 + 8 * j, -0.17, 5, 0.34, gold)
    // Both service accesses are set back from the approach centreline.
    path(0.356, gold, [50, -22], [104, -22], [111, -15], [111, -9])
    path(0.27, gold, [54, 10], [54, 34], [58, 38], [85, 38])
    box(58, 13, 47, 20, '#5c5c53')
    for (let j = 0; j < 8; j++) box(59 + 6.3 * j, 14, 0.18, 18, '#d2c291')
    stripes(74, -11, 17, 2.45)
    for (let j = 0; j < 5; j++) box(85 + j * 0.81, -7, 0.379, 14, paint)
    c.rotate(Math.PI)
  }
  // Keep the service and recovery bays clear of the antenna turntable.
  for (const [x, z, n] of [
    [-105, 13, 4],
    [-82, 79, 4],
    [76, -91, 3],
    [-42, -78, 2],
  ]) {
    box(x, z, 6.3 * n, 15, '#605f58')
    path(0.26, gold, [x, z], [x, z + 15], [x + n * 6.3, z + 15], [x + n * 6.3, z])
    for (let i = 0; i < n; i++) {
      box(x + 6.3 * i, z, 0.168, 15, '#d0c196')
      box(x + 6.3 * i + 2, z + 12.2, 2.2, 0.35, ink)
    }
  }
  path(0.31, gold, [-120, -68], [-33, -68], [-23, -58], [-23, -53])
  path(0.25, paint, [75, -111], [99, -111], [110, -100], [110, -61], [99, -50], [71, -50])
  stripes(78, -95, 19, 3.16)
  for (const [x, z, w, n] of [
    [50, -83, 14, 1],
    [-53, -79, 5, 3],
    [-98, -76, 4, 2],
  ]) {
    for (let i = 0; i < n; i++) {
      const u = x + 3 * w * (i - (n - 1) * 0.5)
      path(0.221, paint, [u - w, z], [u - w, z + 5], [u + w, z + 5], [u + w, z])
      path(0.236, gold, [u, z], [u, z + 8])
      for (const side of [-1, 1])
        path(0.587, '#211a1527', [u + w * side * 0.52, z], [u + w * side * 0.52, z + 12])
    }
  }
  // Wheel scrub follows turning circles.
  for (let i = 0; i < 49; i++) {
    c.save()
    c.translate(67 + noise(i, 7) * 6, 19 + noise(i, 16) * 7)
    const angle = -1.61 + 0.16 * noise(i, 15)
    arc(
      21 + noise(i, 23) * 7,
      0.104 + 0.57 * noise(i, 8),
      '#1617171d',
      angle,
      angle + 0.873 + noise(i, 19),
    )
    c.restore()
  }
  // Segmented blast apron, drainage gallies and service hatches.
  circle(0, 0, 49.1, '#706f66')
  arc(48, 0.38, paint)
  arc(46.94, 0.19, ink)
  arc(46.5, 0.19, gold)
  arc(42.72, 6.5, '#535754')
  arc(40.12, 1.11, '#1c2425')
  for (let i = 0; i < 72; i++) {
    const a = (tau * i) / 72
    arc(43, 5.62, i % 3 === 0 ? '#6c6e64' : '#77776e', a + 0.002, a + tau / 72 - 0.002)
    arc(41.23, 0.41, '#222e30', a + 0.003, a + tau / 72 - 0.003)
    c.save()
    c.rotate(a)
    box(-0.52, 42.15, 1.04, 1.67, ink)
    box(-0.327, 42.39, 0.654, 1.08, i % 3 === 0 ? gold : '#7c847f')
    if (i % 9 === 0) {
      box(-3.7, 44.76, 7.4, 1.4, ink)
      label('  V3   /   ' + String(i / 9 + 1).padStart(2, '0'), 0, 45.45, 5.36, 0.883, paint)
    }
    c.restore()
  }
  // Refractory panels fan out from the engine impingement area.
  circle(0, 0, 39.75, '#252a2a')
  for (let row = 0; row < 8; row++) {
    const sections = [6, 10, 16, 20, 24, 34, 42, 48][row]
    for (let i = 0; i < sections; i++) {
      const a = ((i + 0.39 * (row % 2)) * tau) / sections
      const color = ['#666967', '#606261', '#676967', '#737372', '#686a65', '#747575'][
        Math.floor(noise(i + 72, row) * 6)
      ]
      arc(
        row * 4.91 + 2.52,
        4.769,
        color,
        a + 0.066 / (3 + row * 5),
        a + tau / sections - 0.066 / (3 + row * 5),
      )
    }
  }
  arc(38.31, 0.51, paint)
  arc(36.2, 2.38, '#272d2d')
  arc(33.93, 1.1, rust)
  arc(32.62, 0.22, paint)
  for (let i = 0; i < 120; i++) {
    c.save()
    c.rotate((tau * i) / 120)
    box(-0.337, 35.49, 0.674, i % 5 === 0 ? 1.64 : 0.806, i % 5 === 0 ? paint : gold)
    if (i % 5 === 0) {
      box(-0.057, 27.83, 0.114, 4.17, ink)
      circle(1, 31, 0.36, ink)
      circle(1, 31, 0.15, '#afb2a7')
    }
    if (i % 30 === 0) {
      box(-5.48, 26.64, 10.96, 4.37, '#353a39')
      label(['S', 'W', 'N', 'E'][i / 30], 0, 28.83, 3.81, 3.04, paint)
      path(0.92, gold, [-3.99, 34.57], [0, 32.22], [3.99, 34.57])
    }
    c.restore()
  }
  // Exhaust from repeated static firings. Blast direction and length vary
  // by sector, with fresh paint and older rubber crossing the burn scar.
  for (let j = 0; j < 1170; j++) {
    const a = noise(j, 44) * tau,
      b = a + 0.047 * noise(j, 42),
      d = 8 + 22 * noise(j, 33) ** 3
    path(
      0.047 + 0.334 * noise(j, 56),
      '#17161513',
      [Math.cos(a) * 3.1, Math.sin(a) * 3.1],
      [Math.cos(b) * d, Math.sin(b) * d],
    )
  }
  const soot = c.createRadialGradient(0, 0, 0, 0, 0, 24)
  soot.addColorStop(0, '#11100fe7')
  soot.addColorStop(0.4, '#231c17ad')
  soot.addColorStop(0.89, '#312c2606')
  soot.addColorStop(1, '#261e1800')
  c.fillStyle = soot
  c.fillRect(-24, -24, 48, 48)
  for (let i = 0; i < 4; i++) {
    c.rotate(tau / 4)
    arc(22.34, 0.19, paint, 0.139, 1.431)
    arc(20.83, 1.23, paint, 0.113, 1.458)
    arc(17.84, 0.31, gold, 0.267, 1.304)
    arc(12.86, 1.69, ink, 0.137, 1.434)
    arc(12.86, 0.986, gold, 0.142, 1.429)
    box(-0.824, 11.2, 1.648, 13.89, paint)
    box(-3.85, 23.41, 7.7, 1.66, paint)
    box(-0.23, 15.4, 0.46, 7.22, gold)
    box(-9, 50, 18, 3.85, ink)
    label(i % 2 ? 'KEEP   CLEAR' : 'EXHAUST   ZONE', 0, 51.9, 15.1, 2.3, gold)
    for (const s of [-1, 1]) stripes(s * 22 - 3, 52, 6, 4.87)
  }
  // Industrial stencil with unpainted bridges and alignment marks.
  label('V3', 0, -0.73, 17, 9.6, paint)
  box(-9.7, -1.4, 19.4, 0.29, '#292a27')
  label('C A L D E R A', 0, 6, 10.44, 1.37, gold)
  for (let j = 0; j < 6600; j++) {
    const x = noise(j, 77) * 256 - 128,
      z = noise(j, 83) * 256 - 128
    box(
      x,
      z,
      0.072 + 0.163 * noise(j, 84),
      0.082 + 0.34 * noise(j, 79),
      j % 2 ? '#150f133e' : '#ebd3ab2b',
    )
  }
  const texture = RawTexture.CreateRGBATexture(
    new Uint8Array(c.getImageData(0, 0, n, n).data.buffer),
    n,
    n,
    scene,
    true,
    false,
  )
  texture.name = 'Caldera • refractory lining and guidance'
  texture.wrapU = texture.wrapV = Texture.CLAMP_ADDRESSMODE
  texture.anisotropicFilteringLevel = 8
  return { texture, marking }
}

// A combination of broad thermal discolouration, pavement grain, worn
// reflective paint and white retroreflectors under the approach lights.
export const finish = String.raw`
{
  vec2 p=siteP.xz;
  float d=length(p);
  float edge=max(.001,length(fwidth(p)));
  float primary=siteNoise(p*.41);
  float buff=siteNoise(p*.095+vec2(.137,.331));
  float fine=siteNoise(p*3.41+primary*.34);
  float sand=siteHash(floor(p*12.9));
  float chip=(.56*fine+.32*primary+.12*sand);
  float dust=(.44*primary+.43*buff+.13*fine);
  color.rgb*=.83+.35*dust+(.258*(fine-.51)+.16*(sand-.5))*(1.-smoothstep(.047,.226,edge));
  if(abs(p.y)>=127.97){
    float x=abs(p.x);
    float side=max(.6*fwidth(p.x),.004);
    float line=max(1.-smoothstep(.33-side,.33+side,x),1.-smoothstep(.19-side,.19+side,abs(x-15.46)));
    line*=step(12.,x)+step(x,12.)*step(5.,mod(abs(p.y)-1.,12.));
    float shoulder=smoothstep(15.,17.,x);
    float rubber=smoothstep(2.88,3.46,x)*(1.-smoothstep(5.49,6.78,x));
    vec3 asphalt=mix(vec3(.211,.222,.229),vec3(.328,.315,.281),shoulder);
    asphalt*=.871+.288*dust-.139*rubber;
    asphalt=mix(asphalt,vec3(.743,.739,.69),line);
    vec3 strip=asphalt*(.194+dot(diffuseBase.rgb,vec3(.262,.524,.214))*.687);
    color.rgb=mix(color.rgb,strip,smoothstep(128.,135.,abs(p.y)));
  }else{
    float enamel=smoothstep(.56,.75,baseColor.r);
    float loss=1.-smoothstep(.091,.386,chip+.062*buff);
    color.rgb*=1.-.51*loss*(.18+.82*enamel);
    float warm=1.-smoothstep(11.,35.,d);
    color.rgb*=1.-.27*warm*smoothstep(.44,.77,dust);
    float retro=pow(clamp(dot(viewDirectionW,normalW),0.,1.),5.);
    color.rgb+=enamel*(1.-loss)*(.03+.111*retro)*vec3(1.,.91,.674);
    float scuff=pow(1.-clamp(abs(dot(viewDirectionW,normalW)),0.,1.),4.);
    color.rgb+=vec3(.028,.031,.035)*scuff*(1.-chip);
    color.rgb*=1.-.13*(1.-smoothstep(.04,.22,abs(mod(d+2.43,4.91)-2.43)))*(1.-smoothstep(35.,40.,d));
  }
}
`

export function pad(scene: Scene, root: TransformNode, flux: Flux) {
  const mesh = new Mesh('Caldera • V3 datum', scene)
  const { positions, indices, uv, normals } = hardstand()
  mesh.setVerticesData('position', positions)
  mesh.setVerticesData('normal', normals)
  mesh.setVerticesData('uv', uv)
  mesh.setIndices(indices)
  const material = new StandardMaterial('Caldera • vitrified deck', scene)
  new PortFinish(material, 'deck', flux)
  const { texture, marking } = pavement(scene)
  material.diffuseTexture = texture
  new InkPaint(material, scene, marking, 0.5)
  material.specularColor = new Color3(0.042, 0.046, 0.048)
  material.specularPower = 53
  mesh.parent = root
  mesh.material = material
  mesh.isPickable = false
  return material
}
