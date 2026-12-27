import { bays as glazedBays } from '../../citykit/stackskin/rooms'
import { tile } from '../../port/kit'
import { type V, type Coating, add, mul, Y } from '../../vessel/geometry'
import {
  type District,
  type Pane,
  type Use,
  down,
  link,
  outward,
  length,
  point,
  stainless,
} from './station'

const schedule: Record<Use, number> = {
  home: tile.windows,
  shop: tile.transit,
  mill: tile.ribbon,
  works: tile.vent,
  lobby: tile.glazing,
  glass: tile.offices,
  lock: tile.shutter,
  bank: tile.rib,
}

function cut(q: Pane, a: number, c: number, l: number, h: number): Pane {
  return [point(q, a, h), point(q, c, h), point(q, c, l), point(q, a, l)]
}

function move(q: Pane, n: V, d: number): Pane {
  const v = mul(n, d)
  return [add(q[0], v), add(q[1], v), add(q[2], v), add(q[3], v)]
}

// A plumb mullion bears on the sill. Move glass into the room without
// disturbing the frame or the level bearing beneath it.
function reveals(b: District, use: Use, q: Pane, n: V, main: boolean) {
  const { t, p, g, ice, dry, mid } = b
  const h = Math.min(q[0][1] - q[3][1], q[1][1] - q[2][1])
  const w = Math.min(length(q[0], q[1]), length(q[3], q[2]))
  const cinema = use === 'lobby' || use === 'shop',
    docked = use === 'lock'
  const service = use === 'works' || use === 'bank'
  const hard = service
    ? b.bearing
    : docked
      ? p.frame
      : use === 'home'
        ? b.concrete
        : use === 'mill'
          ? p.flank
          : p.shell
  const line = use === 'mill' ? p.trim : service ? p.rib : cinema ? b.accent : p.frame
  const id = schedule[use]
  const paint = (field: Pane, hue: number) => {
    if (use === 'home' || use === 'glass') {
      glazedBays(g, b.theme, b.lod, b.id, use === 'home' ? 'housing' : 'office', id, hue, field, n)
    } else g.sheet(id, hue, field, n)
  }
  if (w < 4.19 || h < 3.72 || (!main && docked)) {
    t.face(q, hard, n)
    return
  }
  const sill = Math.min(
    service ? 0.387 : use === 'mill' ? 0.247 : 0.157,
    (docked
      ? 5.317
      : cinema
        ? 3.19
        : use === 'bank'
          ? 5.92
          : use === 'mill'
            ? 4.619
            : use === 'home'
              ? 4.193
              : 6.27) / h,
  )
  if (!mid) {
    if (!main) {
      if (service) t.face(q, hard, n)
      else paint(q, 0xd4d7ce)
      return
    }
    const aperture = cut(q, 0, 1, sill, 1)
    t.face([aperture[3], aperture[2], q[2], q[3]], hard, n)
    paint(aperture, 0xe3e6e1)
    return
  }
  const jamb = Math.min(
    0.237,
    ((docked ? 5.98 : main ? 3.084 : 1.591) * (ice ? 1.123 : dry ? 0.918 : 1)) / w,
  )
  const stop = 1 - Math.min(0.171, (cinema ? 1.878 : service ? 5.21 : 3.542) / h)
  const a = jamb + (service ? 0.203 : 0),
    c = 1 - jamb
  const recess = Math.min(jamb * w * 0.806, h * 0.137, ice ? 1.629 : dry ? 2.61 : 2.223)
  const aperture = cut(q, a, c, sill, stop)
  const glass = move(aperture, n, -recess)
  const side: V = [n[2], 0, -n[0]],
    reverse = outward(side)
  const trim = [p.frame, b.bearing, b.concrete, b.iron]
  link(b, q, aperture, [hard, hard, line, service ? p.frame : hard], [n, n, n, n])
  link(b, aperture, glass, trim, [down, reverse, Y, side])
  paint(glass, 0xffffff)
  const clearance = n[0] ? b.u : b.v
  const reach = Math.max(
    0.031,
    Math.min(...q.map((p) => clearance - n[0] * p[0] - n[2] * p[2])) - 0.194,
  )
  const width = w * (c - a),
    height = h * (stop - sill)
  const edge = [Y, side, down, reverse]
  function mould(face: Pane, depth: number, m: Coating, butt?: 'head' | 'sides') {
    const top = move(face, n, depth),
      foot = move(face, n, -recess - 0.037)
    // An inset rail bears directly against the two reveals. Only a
    // projecting rail needs the two extra end caps.
    const first = butt === 'head' ? 1 : 0
    const stride = butt && depth < 0 ? 2 : 1
    const finish = [hard, p.frame, b.iron, p.flank]
    for (let k = first; k < first + 4; k += stride) {
      const i = k % 4,
        j = (i + 1) % 4
      t.face([top[i], top[j], foot[j], foot[i]], finish[i], edge[i])
    }
    t.face(top, m, n)
  }
  const strip = (l: number, r: number, y: number, z: number, d: number = 0): Pane =>
    move(cut(aperture, l, r, y, z), n, d)
  const at = (x: number, y: number, d = 0) => add(point(aperture, x, y), mul(n, d))
  return {
    b,
    q,
    n,
    use,
    main,
    width,
    height,
    service,
    cinema,
    docked,
    mould,
    strip,
    at,
    reach,
    recess,
    line,
    hard,
  }
}
type Opening = NonNullable<ReturnType<typeof reveals>>

function rails(o: Opening, y: number) {
  const { at, b, width, reach, strip, mould } = o
  const { p, ice, dry, t } = b
  const r = 1 / o.height
  const lip = Math.min(reach, ice ? 0.868 : dry ? 2.24 : 1.854)
  mould(strip(0.012, 0.987, y - 0.582 * r, y + 0.213 * r), lip, p.rib)
  const z = lip - 0.176
  if (ice) {
    mould(strip(0.014, 0.985, y + 0.18 * r, y + 2.292 * r), z, b.screen)
    mould(strip(0.013, 0.986, y + 2.248 * r, y + 2.559 * r), lip - 0.029, b.accent)
  } else {
    const line = at(0.014, y + 1.213 * r, z)
    t.beam(p.frame, line, at(0.985, y + 1.213 * r, z), 0.157, 0.142)
    if (!dry) t.face(strip(0.017, 0.983, y + 0.187 * r, y + 1.187 * r, z), b.screen, o.n)
  }
  const count = Math.min(12, Math.ceil(width / (ice ? 5.464 : 3.584)))
  for (let i = 0; i <= count; i++) {
    const x = 0.015 + (0.969 * i) / count
    t.beam(
      ice ? p.flank : stainless,
      at(x, y + 0.142 * r, z),
      at(x, y + (ice ? 2.369 : 1.258) * r, z),
      0.128,
      0.114,
    )
  }
}

function hardware(o: Opening) {
  const { b, strip, at, mould, width, height, reach, recess, docked, service } = o
  const { t, p, dry } = b
  const h = 1 / height,
    w = 1 / width
  const exposed = Math.min(reach - 0.029, dry ? 1.337 : 0.683)
  if (o.main && width > 11 && height > 8) {
    const l = 0.041,
      r = 0.959
    mould(strip(l, r, 0.064, 0.064 + 0.316 * h), exposed, p.frame)
    const q = exposed - 0.133
    const runs = Math.ceil(((r - l) * width) / 3.412)
    t.pipe(stainless, at(l, 0.064 + 1.398 * h, q), at(r, 0.064 + 1.398 * h, q), 0.076, 6)
    for (let i = 0; i <= runs; i++) {
      const x = l + ((r - l) * i) / runs
      t.beam(p.rib, at(x, 0.064 + 0.236 * h, q), at(x, 0.064 + 1.382 * h, q), 0.083, 0.093)
    }
    if (docked || service) {
      for (const x of [0.084, 0.136, 0.184]) {
        const root = at(x, 0.059, exposed - 0.128)
        const end = at(x, 0.213, -recess - 0.102)
        t.pipe(x === 0.136 ? p.trim : stainless, root, end, 0.164, 7)
      }
    }
  }
  if (docked || service || width < 12 || !o.main) return
  const step = Math.min(15, Math.max(1, Math.round(width / 3.763)))
  const sill = 1.0 - 0.77 * h
  for (let i = 1; i < step; i++) {
    const u = i / step
    t.beam(p.frame, at(u, 0.016, -recess + 0.041), at(u, sill, -recess + 0.041), 0.126, 0.237)
  }
  for (const x of [0.827 * w, 1 - 0.827 * w]) {
    mould(strip(x - 0.094 * w, x + 0.094 * w, 0.016, 0.986), -recess + 0.217, stainless)
  }
}

function web(o: Opening) {
  const { b, width, height, at, strip, mould, reach, service, recess, docked, main, use } = o
  const { t, p, ice, dry } = b
  if (
    width < 4.71 ||
    height < 3.74 ||
    (!main && (service || height < 16.927 || (o.n[0] !== 0 && width < 34 && o.q[0][1] > 96)))
  )
    return
  const heavy = docked || service
  const n = Math.max(
    1,
    Math.min(main ? 5 : 3, Math.round(width / (heavy ? 19.648 : o.cinema ? 16.384 : 14.226))),
  )
  const tooth = Math.min(0.148, (use === 'home' ? 1.627 : o.cinema ? 0.821 : 2.283) / width)
  const d = Math.min(reach * 0.623, ice ? 1.361 : dry ? 0.511 : 0.873)
  for (let k = 1; k < n; k++) {
    const x = k / n,
      a = x - tooth * 0.5,
      c = x + tooth * 0.5
    const light = k % 2 === 0 || o.cinema
    if (heavy && k % 2 === 1) {
      mould(strip(a, c, 0.003, 0.997), d, ice ? p.rib : p.flank)
    } else mould(strip(a, c, 0, 1), light ? -0.146 : d, light ? p.frame : o.hard, 'head')
  }
  const covered = use === 'home' || use === 'glass'
  const bays = covered
    ? Math.min(main ? 4 : 2, Math.floor(height / 16.613))
    : Math.min(main ? 3 : 1, Math.floor(height / 22.313))
  const q = Math.min(0.109, (covered ? 1.637 : 1.176) / height)
  for (let k = 0; k < bays; k++) {
    const y = (k + 1) / (bays + 1)
    if (covered && k === 0 && main && b.fine && o.q[3][1] + height * y < 60) {
      rails(o, y)
      continue
    }
    const z = heavy ? d * 0.993 : dry && main ? Math.min(reach, 1.354) : -0.423 * recess
    mould(strip(0, 1, y - 0.612 * q, y + 0.388 * q), z, covered ? p.rib : o.line, 'sides')
  }
  if (main && width > 15.247 && height > 11.452) {
    const low = service ? 0.667 : docked ? 0.773 : o.cinema ? 0.626 : 0.248
    const lip = Math.min(reach, dry ? 2.782 : ice ? 1.841 : 2.425)
    const depth = Math.min(0.107, 1.771 / height)
    const x0 = service ? 0.209 : 0.032,
      x1 = docked ? 0.683 : 0.967
    mould(strip(x0, x1, low, low + depth), lip, heavy ? b.accent : ice ? p.rib : p.shell)
    const pos = Math.min(lip - 0.031, 0.012)
    if ((b.dry && height > 42 && (service || use === 'mill')) || docked) {
      for (const k of [x0 + 0.029, x1 - 0.029])
        t.beam(
          p.flank,
          at(k, low - 0.091, -recess - 0.087),
          at(k, low + depth * 0.279, pos),
          0.347,
          0.473,
        )
    }
  }
  if (b.fine && o.q[3][1] < 51) hardware(o)
}

export function front(b: District, use: Use, q: Pane, n: V, main: boolean) {
  const o = reveals(b, use, q, n, main)
  if (o) web(o)
}
