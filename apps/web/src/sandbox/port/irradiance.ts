import { finish } from '../view/slices'
import type { PracticalLight } from './practicals'
import { RawTexture3D } from '@babylonjs/core/Materials/Textures/rawTexture3D'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { Constants } from '@babylonjs/core/Engines/constants'
import type { Scene } from '@babylonjs/core/scene'
import type { Lamp } from './kit'
import { districts, footprints, type Footprint } from './layout'

// Site-local irradiance from fixed work lights. Warm and cool values are
// integrated separately. This is a broad diffuse term. Direct point-source
// optics and the moving task beams remain distinct. One filtered 3D sample
// per fragment, independent of the number of fixtures or active cameras.
export type Site = {
  name: string
  code: string
  extent: [halfX: number, halfZ: number, top: number]
  obstacles: readonly Footprint[]
  workshop?: readonly [string, string, string, string]
  artwork?: (slot: number, canvas: CanvasRenderingContext2D) => void
  wash?: string
  deck?: string
  roof?: string
}
export type Flux = { lock?:ReturnType<typeof import('../berths/operations').access>; local?:PracticalLight; texture?: RawTexture3D; time: number; climate: number; site?: Site }

const width = 266,
  height = 40,
  depth = 212
const index = (x: number, y: number, z: number) => 4 * (x + width * (y + height * z))
function grid(site?: Site) {
  if (!site) return { base: 0, step: 22, west: -2926, north: -2332 }
  const [x, z, h] = site.extent
  const step = Math.ceil(Math.max(site.name==='FROST'?36:35, (2 * x) / (width - 10), (2 * z) / (depth - 10), h / (height - 6)))
  return { base: -5 * step, step, west: -step * (width >> 1), north: -step * (depth >> 1) }
}
/** Sample the centre of each physical cell, including off-centre sites. */
export function lampGrid(site?: Site) {
  const { base, step, west, north } = grid(site)
  return {
    origin: [west - step * .5, base - step * .5, north - step * .5] as const,
    scale: [1 / (step * width), 1 / (step * height), 1 / (step * depth)] as const,
  }
}
export function bakeSite(...input: Parameters<typeof bakingSite>) {
  return finish(bakingSite(...input))
}
/** The same, piece by piece. */
export function* bakingSite(scene: Scene, lamps: readonly Lamp[], site?: Site) {
  let count = 0
  const { base, step, west, north } = grid(site)
  const cells = new Uint8ClampedArray(width * height * depth * 4)
  for (const {
    at: [x, y, z],
    size,
    color,
    mode,
  } of lamps) {
    if (mode === 1 || size < 1.99) continue
    if (++count % 128 === 0) yield
    const a = (x - west) / step,
      b = (y - base) / step,
      c = (z - north) / step
    const radius = Math.min(3.9, 1 + size * 4.61 / step)
    const channel = (color & 255) > color >> 16 ? 1 : 0
    const level = Math.min(235, 8.6 * size * size * Math.min(1, 15 / step)) * (channel ? 0.83 : 1)
    for (let k = Math.floor(c - radius); k <= c + radius; k++)
      for (let j = Math.max(0, Math.floor(b - radius)); j <= b + radius; j++)
        for (let i = Math.floor(a - radius); i <= a + radius; i++) {
          const d2 = ((a - i) ** 2 + (b - j) ** 2 + (c - k) ** 2) / (radius * radius)
          if (d2 > 1 || i < 0 || i >= width || j >= height || k < 0 || k >= depth) continue
          const r = index(i, j, k) + channel
          cells[r] += (level * (1 - d2) ** 2) / (1 + 5 * d2)
        }
  }
  // Coarse ambient occlusion near retaining walls and neighbouring buildings.
  // The giant assembly bay and launch complexes are hollow at grade.
  const hollow = new Set([districts.gate[0], ...districts.launch, ...districts.links])
  for (const envelope of site?.obstacles ?? footprints) {
    if (hollow.has(envelope)) continue
    const [x, z, u, v, h] = envelope
    if (h < 5) continue
    yield
    const a = (x - west) / step,
      c = (z - north) / step
    const reach = Math.min(37, 6 + 0.47 * h)
    for (let k = Math.floor(c - (v + reach) / step); k <= c + (v + reach) / step; k++)
      for (let i = Math.floor(a - (u + reach) / step); i <= a + (u + reach) / step; i++) {
        const dx = Math.max(0, step * Math.abs(i - a) - u)
        const dz = Math.max(0, step * Math.abs(k - c) - v)
        const d = dx * dx + dz * dz
        if (d >= reach * reach || i < 0 || i >= width || k < 0 || k >= depth) continue
        for (let j = 0; j < height && base + j * step < h + reach; j++) {
          const dy = Math.max(0, base + j * step - h, -base - j * step)
          const f = Math.max(0, 1 - (d + dy * dy) / (reach * reach))
          const id = index(i, j, k)
          cells[id + 2] = Math.max(cells[id + 2], (127 * f) / (1 + dy * 0.24))
          cells[id + 3] += 61 * f * f
        }
      }
  }
  yield
  const volume = new RawTexture3D(
    new Uint8Array(cells.buffer),
    width,
    height,
    depth,
    Constants.TEXTUREFORMAT_RGBA,
    scene,
    false,
    false,
    Texture.BILINEAR_SAMPLINGMODE,
  )
  volume.name = 'Terminal • work lights and structural proximity'
  volume.wrapU = volume.wrapV = volume.wrapR = Texture.CLAMP_ADDRESSMODE
  return volume
}

/** Irradiance of the work lights alone, for surfaces shaded by the light stage. */
export const lampField = (site?: Site) =>
  place(
    String.raw`
  vec3 lumenLamps;
  {
    vec3 fieldUV=(siteP-vec3($west,$base,$north)+$half)/vec3($sx,$sy,$sz);
    vec4 field=texture(portFlux,fieldUV);
    lumenLamps=(vec3(1.,.52,.2)*field.r+vec3(.42,.72,1.)*field.g)*.55;
  }`,
    site,
  )
export const lightField = (site?: Site) =>
  place(
    String.raw`
  vec3 fieldUV=(siteP-vec3($west,$base,$north)+$half)/vec3($sx,$sy,$sz);
  vec4 field=texture(portFlux,fieldUV);
  float shelter=field.b*.38+field.a*.213;
  color.rgb*=1.-shelter*mix(1.,.41,smoothstep(.15,.76,color.g));
  vec3 sodium=vec3(1.,.488,.168),xenon=vec3(.378,.697,1.);
  vec3 bounce=sodium*field.r+xenon*field.g;
  color.rgb+=bounce*(baseColor.rgb*.599+vec3(.093));
`,
    site,
  )
function place(code: string, site?: Site) {
  const { base, step, west, north } = grid(site)
  return code
    .replace('$half', (step * 0.5).toFixed(1))
    .replace('$base', base + '.')
    .replace('$west', west + '.')
    .replace('$north', north + '.')
    .replace('$sx', step * width + '.')
    .replace('$sy', step * height + '.')
    .replace('$sz', step * depth + '.')
}

function ground(x: number, z: number) {
  const block = [...districts.westTerraces, ...districts.eastTerraces].find(
    ([a, b, w, d]) => Math.abs(x - a) < w && Math.abs(z - b) < d,
  )
  return block ? block[4] - 5 : 0
}
function origin([x, z]: number[]) {
  return 'vec3(' + [x, ground(x, z), z].map((n) => n.toFixed(2)).join(',') + ')'
}
const loading = String.raw`
  {
    vec3 d=siteP-@gate;
    if(abs(d.x)<145.&&abs(d.z)<251.&&d.y>-.5&&d.y<236.){
      float height=118.+26.*sin(.119*portTime);
      vec3 p=d-vec3(0.,height,0.);
      vec3 bulb=vec3(sign(p.x)*31.71,-7.,sign(p.z)*21.);
      vec3 ray=bulb-p;
      float lit=max(.13,dot(normalize(siteN),normalize(ray)));
      float work=lit*min(1.23,438./(dot(ray,ray)+57.));
      float beam=dot(normalize(ray),normalize(vec3(7.*sign(p.x),28.,7.*sign(p.z))));
      float sweep=.24+smoothstep(.64,.94,beam);
      float stage=1.-smoothstep(42.,86.,length(d.xz*vec2(.66,1.)));
      float shadow=stage*exp(-max(.0,d.y)*.127);
      color.rgb*=1.-.396*shadow;
      color.rgb+=(baseColor.rgb+.09)*vec3(1.,.539,.254)*1.63*work*sweep;
      vec3 f=vec3(abs(d.x)-59.,d.y-36.,abs(d.z)-27.);
      color.rgb+=vec3(.109,.307,.397)*max(0.,1.-.024*length(f))*max(.12,dot(-normalize(f),normalize(siteN)));
    }
  }`.replace('@gate', origin(districts.gate[0]))
const launch = districts.launch
  .map((f, i) =>
    String.raw`
  {
    vec3 p=(siteP-@origin)/@scale;
    if(abs(p.x)<153.&&abs(p.z)<192.&&p.y>-.5&&p.y<335.){
      p.x*=@sign;
      vec3 n=normalize(siteN)*vec3(@sign,1.,1.);
      float h=p.y-14.367;
      vec3 lamp=vec3(83.,131.+114.*sin(.061*portTime+@offset+sign(p.z)),29.943*sign(p.z));
      vec3 delta=lamp-vec3(p.x,h,p.z);
      float elevator=max(.22,dot(n,normalize(delta)))/(1.+dot(delta,delta)*.004);
      float level=76.+94.*(.5+.5*sin(.193*portTime+@offset));
      vec3 aim=vec3(-8.,level,4.);
      vec3 l=vec3(-126.,45.,-122.);
      vec3 r=vec3(p.x,h,p.z)-l;
      float alignment=dot(normalize(aim-l),normalize(r));
      float wash=smoothstep(.901,.998,alignment)*max(.0,dot(n,-normalize(r)));
      vec3 beacon=vec3(abs(p.x)-87.,h-22.,abs(p.z)-153.);
      float amber=1.-smoothstep(3.,49.,length(beacon));
      color.rgb+=(baseColor.rgb+.136)*(
        vec3(1.,.44,.14)*(1.712*elevator+.921*amber)+
        vec3(.504,.832,1.)*.89*wash);
    }
  }`
      .replace('@origin', origin(f))
      .replace('@scale', i ? '1.081' : '.93')
      .replaceAll('@sign', i ? '-1.' : '1.')
      .replaceAll('@offset', (i * 3).toFixed(2)),
  )
  .join('\n')
export const movingSpill = loading + launch
