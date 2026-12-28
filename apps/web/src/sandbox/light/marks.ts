import type { Material } from '@babylonjs/core/Materials/material'
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase'
import type { MaterialDefines } from '@babylonjs/core/Materials/materialDefines'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { Constants } from '@babylonjs/core/Engines/constants'
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer'
import type { Scene } from '@babylonjs/core/scene'
import { Ink, bar, bare, inkGLSL, letters, ring, pressurePrint, type Press, type Bounds, type Shape } from './ink'

type Point = [number, number]
type Six = [number, number, number, number, number, number]
const matrix = (m: DOMMatrix): Six => [m.a, m.b, m.c, m.d, m.e, m.f]
type Piece =
  { from: Point; to: Point; joined: boolean } | { at: Point; r: number; a: number; b: number }

/** #rrggbb and rgba(r, g, b, a), the two forms a canvas reports. */
function tint(style: unknown): [rgb: number, alpha: number] | undefined {
  if (typeof style !== 'string') return
  if (style[0] === '#') return [parseInt(style.slice(1, 7), 16), 1]
  const n = style.match(/[\d.]+/g)?.map(Number)
  if (n && n.length >= 3) return [(n[0] << 16) | (n[1] << 8) | n[2], n[3] ?? 1]
}

/** A four-sided shape whose sides da and bc run alike, corners in order. */
function slanted(a: Point, b: Point, c: Point, d: Point) {
  const half = (p: Point, q: Point): Point => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]
  const low = half(a, d),
    high = half(b, c)
  const wide = (Math.hypot(d[0] - a[0], d[1] - a[1]) + Math.hypot(c[0] - b[0], c[1] - b[1])) / 2
  const long = Math.hypot(d[0] - a[0], d[1] - a[1]) || 1,
    ax = (d[0] - a[0]) / long,
    az = (d[1] - a[1]) / long
  const dx = high[0] - low[0],
    dz = high[1] - low[1],
    rise = dz * ax - dx * az,
    lean = (dx * ax + dz * az) / (rise || 1)
  return {
    x: (low[0] + high[0]) / 2,
    z: (low[1] + high[1]) / 2,
    ax,
    az,
    hx: wide / 2,
    hy: Math.abs(rise) / 2,
    lean: Math.abs(lean) < 1e-6 ? 0 : lean,
  }
}

/** Draws a site's ground like the canvas it stands in for, but keeps every
 * shape in one of the paint colours as an outline. The canvas gets the bare
 * ground, a second one at half size the paint alone, for the far distance. */
export class Marking {
  readonly ctx: CanvasRenderingContext2D
  readonly ink: Ink
  readonly far: CanvasRenderingContext2D
  private base = new DOMMatrix()
  private clip: Bounds | undefined
  private pieces: Piece[] = []
  private readonly paint: Set<number>
  private readonly bareGround: CanvasRenderingContext2D
  private readonly anyText: boolean
  constructor(
    bareGround: CanvasRenderingContext2D,
    bounds: Bounds,
    paint: readonly string[],
    cell = 4,
    /** Lettering of any colour is paint too, for sheets of signs. */
    anyText = false,
  ) {
    this.anyText = anyText
    this.bareGround = bareGround
    const { width, height } = bareGround.canvas
    const small = document.createElement('canvas')
    small.width = width / 2
    small.height = height / 2
    this.far = small.getContext('2d', { willReadFrequently: true })!
    this.far.scale(0.5, 0.5)
    this.ink = new Ink(bounds, cell)
    this.paint = new Set(paint.map((c) => parseInt(c.slice(1, 7), 16)))
    this.ctx = new Proxy(bareGround, {
      get: (target, key) => {
        const own = this.own(key)
        if (own) return own
        const value = Reflect.get(target, key, target)
        if (typeof value !== 'function') return value
        if (/^(measure|get|create|is)/.test(String(key))) return value.bind(target)
        return (...args: unknown[]) => {
          Reflect.apply(Reflect.get(this.far, key, this.far), this.far, args)
          return Reflect.apply(value, target, args)
        }
      },
      set: (target, key, value) => {
        Reflect.set(this.far, key, value, this.far)
        return Reflect.set(target, key, value, target)
      },
    })
  }

  /** From here on, drawing units are site metres, inside these bounds. */
  zone(clip: Bounds) {
    this.base = this.bareGround.getTransform().inverse()
    this.clip = clip
  }

  private point(x: number, y: number): Point {
    const m = this.base.multiply(this.bareGround.getTransform())
    return [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f]
  }
  private get scale() {
    const m = this.base.multiply(this.bareGround.getTransform())
    return Math.sqrt(Math.abs(m.a * m.d - m.b * m.c))
  }
  private put(shape: Omit<Shape, 'rgb' | 'alpha'>, rgb: number, alpha: number) {
    const s = { ...shape, rgb, alpha } as Shape
    if (this.clip) {
      const [x, z, w, d] = this.clip
      if ('hx' in s && !s.lean && !s.outline && Math.min(Math.abs(s.ax), Math.abs(s.az)) < 1e-6) {
        // Straight bars end where their part of the site does.
        const along = Math.abs(s.ax) > 0.5
        const cut = (at: number, half: number, low: number, size: number) => {
          const a = Math.max(low, at - half),
            b = Math.min(low + size, at + half)
          return [(a + b) / 2, (b - a) / 2]
        }
        const [cx, ex] = cut(s.x, along ? s.hx : s.hy, x, w),
          [cz, ez] = cut(s.z, along ? s.hy : s.hx, z, d)
        if (ex <= 0 || ez <= 0) return
        s.x = cx
        s.z = cz
        s.hx = along ? ex : ez
        s.hy = along ? ez : ex
      } else if ('hx' in s && (s.x < x || s.z < z || s.x > x + w || s.z > z + d)) return
    }
    this.ink.add(s)
  }
  /** Records one drawing step, and runs it on the canvas it belongs to. */
  private lay(
    style: unknown,
    shapes: () => Omit<Shape, 'rgb' | 'alpha'>[] | undefined,
    draw: (c: CanvasRenderingContext2D) => void,
    always = false,
    traced = false,
  ) {
    const colour = tint(style)
    if (colour && (always || this.paint.has(colour[0]))) {
      const all = shapes() ?? []
      for (const s of all) this.put(s, ...colour)
      if (traced) this.trace(all)
      else draw(this.far)
      return
    }
    draw(this.bareGround)
    if (!colour || colour[1] < 1) return
    for (const s of shapes() ?? []) this.put(s, bare, 1)
    this.far.globalCompositeOperation = 'destination-out'
    draw(this.far)
    this.far.globalCompositeOperation = 'source-over'
  }

  /** Letters differ from those of the canvas, so the small picture gets the
   * recorded ones, or a word would shift when the picture takes over. */
  private trace(shapes: Omit<Shape, 'rgb' | 'alpha'>[]) {
    const c = this.far
    c.save()
    c.transform(...matrix(this.base.multiply(this.bareGround.getTransform()).inverse()))
    c.beginPath()
    for (const s of shapes as Shape[]) {
      if ('r' in s) {
        const mid = Math.atan2(s.az, s.ax),
          half = Math.min(s.half, Math.PI)
        c.moveTo(s.x + (s.r + s.w) * Math.cos(mid - half), s.z + (s.r + s.w) * Math.sin(mid - half))
        c.arc(s.x, s.z, s.r + s.w, mid - half, mid + half)
        c.arc(s.x, s.z, Math.max(0, s.r - s.w), mid + half, mid - half, true)
      } else {
        const corner = (u: number, v: number): Point => {
          const along = u * s.hx + s.lean * v * s.hy,
            across = v * s.hy
          return [s.x + along * s.ax - across * s.az, s.z + along * s.az + across * s.ax]
        }
        c.moveTo(...corner(-1, -1))
        c.lineTo(...corner(1, -1))
        c.lineTo(...corner(1, 1))
        c.lineTo(...corner(-1, 1))
      }
      c.closePath()
      // One shape at a time: strokes of a letter overlap and may turn either way.
      c.fill()
      c.beginPath()
    }
    c.restore()
  }

  private outline(width: number) {
    const dash = this.bareGround.getLineDash()
    const w = width * this.scale
    const out: Omit<Shape, 'rgb' | 'alpha'>[] = []
    let gone = 0
    const span = dash.length ? dash[0] + dash[1] : 0
    this.pieces.forEach((p, i) => {
      const long =
        'r' in p ? p.r * Math.abs(p.b - p.a) : Math.hypot(p.to[0] - p.from[0], p.to[1] - p.from[1])
      const lay = (a: number, b: number, from = 0, to = 0) => {
        if (b - a < 1e-3) return
        if ('r' in p) {
          const d = Math.sign(p.b - p.a) / p.r
          out.push(ring(p.at, p.r, w, p.a + a * d, p.a + b * d))
        } else {
          const at = (s: number): Point => [
            p.from[0] + ((p.to[0] - p.from[0]) * s) / long,
            p.from[1] + ((p.to[1] - p.from[1]) * s) / long,
          ]
          out.push(bar(at(a), at(b), w, from, to))
        }
      }
      if (span) {
        for (let s = Math.floor(gone / span) * span; s < gone + long; s += span)
          lay(Math.max(0, s - gone), Math.min(long, s + dash[0] - gone))
      } else {
        const next = this.pieces[i + 1]
        lay(
          0,
          long,
          !('r' in p) && p.joined ? w / 2 : 0,
          next && !('r' in next) && next.joined ? w / 2 : 0,
        )
      }
      gone += long
    })
    return out
  }
  private pen: Point = [0, 0]
  private started = false
  private readonly rounded: { x: number; y: number; w: number; h: number; r: number }[] = []

  private own(key: string | symbol): unknown {
    const g = this.bareGround
    const both = (
      name: 'beginPath' | 'moveTo' | 'lineTo' | 'arc' | 'arcTo' | 'roundRect' | 'rect',
      args: unknown[],
    ) => {
      for (const c of [g, this.far]) (c[name] as (...a: unknown[]) => void)(...args)
    }
    switch (key) {
      case pressurePrint: {
        const stamp: Press = (stamps, fill) => this.lay(g.fillStyle, () => stamps.map(({x,y,width,height,outline}) => {
          const [cx,cz]=this.point(x,y)
          const [ex,ez]=this.point(x+width*.5,y)
          const [ux,uz]=this.point(x,y-height*.5)
          const hx=Math.hypot(ex-cx,ez-cz),hy=Math.hypot(ux-cx,uz-cz)
          const ax=(ex-cx)/hx,az=(ez-cz)/hx
          return {x:cx,z:cz,ax,az,hx,hy,lean:0,outline,inverted:ax*(uz-cz)-az*(ux-cx)<0}
        }),fill,true)
        return stamp
      }
      case 'beginPath':
        return () => {
          both('beginPath', [])
          this.pieces = []
          this.rounded.length = 0
          this.started = false
        }
      case 'moveTo':
        return (x: number, y: number) => {
          both('moveTo', [x, y])
          this.pen = this.point(x, y)
          this.started = true
        }
      case 'lineTo':
        return (x: number, y: number) => {
          both('lineTo', [x, y])
          const to = this.point(x, y)
          if (this.started) this.pieces.push({ from: this.pen, to, joined: this.pieces.length > 0 })
          this.pen = to
          this.started = true
        }
      case 'arc':
        return (x: number, y: number, r: number, a: number, b: number, back?: boolean) => {
          both('arc', [x, y, r, a, b, back])
          const at = this.point(x, y),
            p = this.point(x + Math.cos(a), y + Math.sin(a)),
            m = this.base.multiply(g.getTransform())
          const start = Math.atan2(p[1] - at[1], p[0] - at[0]),
            turn = m.a * m.d - m.b * m.c < 0 ? -1 : 1
          this.pieces.push({ at, r: r * this.scale, a: start, b: start + turn * (b - a) })
        }
      case 'roundRect':
        return (x: number, y: number, w: number, h: number, r: number) => {
          both('roundRect', [x, y, w, h, r])
          r = Math.min(r, w / 2, h / 2)
          this.rounded.push({ x, y, w, h, r })
          const c = [
            [x + r, y],
            [x + w - r, y],
            [x + w, y + r],
            [x + w, y + h - r],
            [x + w - r, y + h],
            [x + r, y + h],
            [x, y + h - r],
            [x, y + r],
          ].map(([a, b]) => this.point(a, b))
          const mid = [
            [x + w - r, y + r],
            [x + w - r, y + h - r],
            [x + r, y + h - r],
            [x + r, y + r],
          ].map(([a, b]) => this.point(a, b))
          const size = r * this.scale
          for (let i = 0; i < 4; i++) {
            this.pieces.push({ from: c[2 * i], to: c[2 * i + 1], joined: false })
            const p = c[2 * i + 1],
              q = c[(2 * i + 2) % 8],
              o = mid[i]
            const a = Math.atan2(p[1] - o[1], p[0] - o[0]),
              d = Math.atan2(q[1] - o[1], q[0] - o[0]) - a
            this.pieces.push({ at: o, r: size, a, b: a + Math.atan2(Math.sin(d), Math.cos(d)) })
          }
        }
      case 'fillRect':
        return (x: number, y: number, w: number, h: number) =>
          this.lay(
            g.fillStyle,
            () => [
              slanted(
                this.point(x, y),
                this.point(x, y + h),
                this.point(x + w, y + h),
                this.point(x + w, y),
              ),
            ],
            (c) => c.fillRect(x, y, w, h),
          )
      case 'stroke':
        return () =>
          this.lay(
            g.strokeStyle,
            () => this.outline(g.lineWidth),
            (c) => c.stroke(),
          )
      case 'fill':
        return () =>
          this.lay(
            g.fillStyle,
            () => {
              if (this.rounded.length)
                return this.rounded.flatMap(({ x, y, w, h, r }) => {
                  const k = this.scale,
                    body = [
                      bar(this.point(x, y + h / 2), this.point(x + w, y + h / 2), (h - 2 * r) * k),
                      bar(this.point(x + r, y + h / 2), this.point(x + w - r, y + h / 2), h * k),
                    ]
                  const corner = [
                    [x + r, y + r],
                    [x + w - r, y + r],
                    [x + r, y + h - r],
                    [x + w - r, y + h - r],
                  ]
                  return [
                    ...body,
                    ...corner.map(([a, b]) => ring(this.point(a, b), (r * k) / 2, r * k)),
                  ]
                })
              const disc = this.pieces[0]
              if (this.pieces.length === 1 && 'r' in disc) return [ring(disc.at, disc.r / 2, disc.r)]
              // Three sides drawn, the fourth closed by the fill.
              if (this.pieces.length === 3 && this.pieces.every((p) => 'from' in p)) {
                const sides = this.pieces as { from: Point; to: Point }[]
                return [slanted(sides[0].from, sides[0].to, sides[1].to, sides[2].to)]
              }
            },
            (c) => c.fill(),
          )
      case 'fillText':
        return (text: string, x: number, y: number, most?: number) =>
          this.lay(
            g.fillStyle,
            () => {
              const m = g.measureText(text)
              const squeeze = most && m.width > most ? most / m.width : 1
              const left = x - m.actualBoundingBoxLeft * squeeze,
                right = x + m.actualBoundingBoxRight * squeeze
              const top = y - m.actualBoundingBoxAscent,
                foot = y + m.actualBoundingBoxDescent
              const middle = this.point((left + right) / 2, (top + foot) / 2),
                east = this.point(right, (top + foot) / 2),
                high = this.point((left + right) / 2, top)
              return letters(
                text,
                middle,
                [east[0] - middle[0], east[1] - middle[1]],
                [high[0] - middle[0], high[1] - middle[1]],
              )
            },
            (c) => (most ? c.fillText(text, x, y, most) : c.fillText(text, x, y)),
            this.anyText,
            true,
          )
    }
  }
}

type Four = [number, number, number, number]
/** What inkGLSL reads: the outlines, the small picture and two uniforms. */
export function inkTextures(scene: Scene, { ink, far }: Marking) {
  const { data, width, height, listAt, shapeAt } = ink.pack()
  const map = RawTexture.CreateRGBATexture(
    data,
    width,
    height,
    scene,
    false,
    false,
    Texture.NEAREST_SAMPLINGMODE,
    Constants.TEXTURETYPE_FLOAT,
  )
  map.name = 'Ground paint • outlines'
  const c = far.canvas,
    pixels = far.getImageData(0, 0, c.width, c.height).data
  for (let i = 0; i < pixels.length; i += 4)
    for (let k = 0; k < 3; k++) pixels[i + k] = (pixels[i + k] * pixels[i + 3]) / 255
  const small = RawTexture.CreateRGBATexture(
    new Uint8Array(pixels.buffer),
    c.width,
    c.height,
    scene,
    true,
    false,
  )
  small.name = 'Ground paint • far'
  small.wrapU = small.wrapV = Texture.CLAMP_ADDRESSMODE
  small.anisotropicFilteringLevel = 8
  const place: Four = [listAt, shapeAt, ink.cell, ink.margin],
    grid: Four = [ink.bounds[0], ink.bounds[1], ink.columns, ink.rows]
  return { map, small, place, grid }
}

/** Lays recorded paint over the diffuse colour of a flat ground material whose
 * mesh is drawn in site metres. ground: the usual shade of the bare surface as
 * a display value, so that soot on the bitmap also darkens the paint.
 * sheet: the marking is a sheet of signs of this size, found by its texture
 * coordinates. Signs are printed, so they keep their whole coat. */
export class InkPaint extends MaterialPluginBase {
  private readonly map: RawTexture
  private readonly small: RawTexture
  private readonly place: Four
  private readonly grid: Four
  private readonly sheet: readonly [number, number] | undefined
  private readonly runway: boolean
  constructor(
    material: Material,
    scene: Scene,
    marking: Marking,
    ground = 0.33,
    receiver?: readonly [number, number] | 'runway',
  ) {
    super(material, 'Ink', 129, { INK: true, INK_SHEET: false, INK_AIRFIELD: false }, true, true)
    this.sheet = receiver === 'runway' ? undefined : receiver
    this.runway = receiver === 'runway'
    const { map, small, place, grid } = inkTextures(scene, marking)
    this.map = map
    this.small = small
    this.place = place
    this.grid = grid
    this.ground = ground
  }
  private readonly ground: number
  override getClassName() {
    return 'InkPaint'
  }
  override prepareDefines(defines: MaterialDefines) {
    defines.INK = true
    defines.INK_SHEET = !!this.sheet
    defines.INK_AIRFIELD = this.runway
  }
  override getSamplers(samplers: string[]) {
    samplers.push('inkMap', 'inkFar')
  }
  override getUniforms() {
    return {
      ubo: [
        { name: 'inkGrid', size: 4, type: 'vec4' },
        { name: 'inkPlace', size: 4, type: 'vec4' },
        { name: 'inkGround', size: 1, type: 'float' },
      ],
      fragment: 'uniform vec4 inkGrid,inkPlace;uniform float inkGround;',
    }
  }
  override bindForSubMesh(ubo: UniformBuffer) {
    ubo.updateFloat4('inkGrid', ...this.grid)
    ubo.updateFloat4('inkPlace', ...this.place)
    ubo.updateFloat('inkGround', this.ground)
    ubo.setTexture('inkMap', this.map)
    ubo.setTexture('inkFar', this.small)
  }
  override dispose() {
    this.map.dispose()
    this.small.dispose()
  }
  override getCustomCode(stage: string): Record<string, string> {
    if (stage === 'vertex')
      return this.sheet
        ? {}
        : {
            CUSTOM_VERTEX_DEFINITIONS: 'varying vec2 inkAt;',
            CUSTOM_VERTEX_MAIN_END: 'inkAt=position.xz;',
          }
    const samplers = 'uniform highp sampler2D inkMap;\nuniform sampler2D inkFar;\n' + inkGLSL
    if (this.sheet)
      return {
        CUSTOM_FRAGMENT_DEFINITIONS: samplers,
        CUSTOM_FRAGMENT_UPDATE_DIFFUSE: `{
        bool painted=true;
        #if defined(CITY_COVER) && defined(PORT_FACE) && PORT_FINISH==3
          // Stock and glazing replace the paint with a measured material.
          painted=fitted.z<63.5&&vDiffuseUV.x>=-.5&&!portPane(vDiffuseUV);
        #endif
        vec4 coat=inkFor(vDiffuseUV*vec2(${this.sheet.map((n) => n.toFixed(1)).join()}),vDiffuseUV,painted);
        if(painted)baseColor.rgb=pow(pow(max(baseColor.rgb,vec3(0.)),vec3(2.2))*(1.-coat.a)+coat.rgb,vec3(1./2.2));
      }`,
      }
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: 'varying vec2 inkAt;\n' + samplers,
      CUSTOM_FRAGMENT_UPDATE_DIFFUSE: `{
        vec4 coat=inkPaint(inkAt,vDiffuseUV);
        if(coat.a>.002){
          vec3 below=pow(max(baseColor.rgb,vec3(0.)),vec3(2.2)),tone=coat.rgb/coat.a;
          float soot=clamp(dot(baseColor.rgb,vec3(.299,.587,.114))/inkGround,.35,1.08);
          #ifdef INK_AIRFIELD
            // On the airfield the old skid film is below the paint.
            tone*=mix(1.,soot,.51);
          #else
            tone*=mix(1.,soot,.75);
          #endif
          float left=coat.a*inkWear(inkAt,.5*(length(dFdx(inkAt))+length(dFdy(inkAt))));
          #if defined(LUMEN) && defined(INK_AIRFIELD) && PORT_FINISH==1
            // Signed, post-wear paint coverage, including the atlas
            // handover. Shared only with the active runway material.
            apronCoat=smoothstep(.02,.84,left);
          #endif
          baseColor.rgb=pow(mix(below,tone,left),vec3(1./2.2));
        }
      }`,
    }
  }
}
