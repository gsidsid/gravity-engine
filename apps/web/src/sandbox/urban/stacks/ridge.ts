import { Y } from '../../vessel/geometry'
import { tile } from '../../port/kit'
import { formedTube } from '../../port/metalwork'
import { label, legend } from '../../port/legends'
import { type Rig, charcoal, seal, sides, zinc } from './rooftop'

// Low ventilating roof lights over the market and print floors. The steep
// glass admits north light. The opposite, insulated leaf drains away from it.
// Garden ranges use two glazed slopes and a full-height planted enclosure.
export function lanterns(f: Rig, l: number, r: number) {
  const { use, p, site, g, t, d, box, press, front, at, u, v, roof, trim, glass } = f
  const width = r - l,
    c = (l + r) * 0.5,
    range = use === 'glass'
  const widthZ = 2 * d - 1.513
  const rows = range ? Math.ceil(widthZ / 8.6) : Math.ceil(widthZ / 6.17)
  const pitch = widthZ / rows
  const eave = range ? 1.998 : 0.756
  const high = site.ice ? 3.051 : range ? 2.916 : 2.755
  const low = eave - 0.193
  const base = 0.199 - d,
    edge = base + widthZ
  const crest = pitch * (range ? 0.49 : site.ice ? 0.594 : 0.783)
  const baseCoat = range ? glass : site.cheek
  press(
    l + 0.073,
    r - 0.073,
    [
      [base, -0.06],
      [base, low],
      [edge, low],
      [edge, -0.06],
    ],
    [baseCoat, seal, baseCoat],
    baseCoat,
  )
  const vents = range ? (site.copper ? site.chalk : glass) : roof
  const spans = Math.ceil(width / (range ? 3.7 : 5.506))
  for (let i = 0; i < rows; i++) {
    const z = base + pitch * i,
      ridge = z + crest,
      back = z + 0.086,
      end = z + pitch - 0.086
    press(
      l,
      r,
      [
        [back, low - 0.05],
        [back, eave],
        [ridge, high],
        [end, eave],
        [end, low - 0.05],
      ],
      [p.frame, vents, glass, p.frame],
      range ? glass : p.rib,
    )
    if (!site.lod) continue
    // A continuous ridge ventilator, with a downstand on the windward side.
    box(trim, c, high + 0.022, ridge, width + 0.119, 0.153, 0.247, 0.021)
    if (i) box(zinc, c, low + 0.015, z, width + 0.095, 0.164, 0.137)
    if (!site.fine) continue
    for (let k = 0; k <= spans; k++) {
      const x = l + 0.03 + ((width - 0.06) * k) / spans
      t.beam(zinc, at(x, eave, back), at(x, high, ridge), 0.091, 0.096)
      t.beam(p.frame, at(x, high, ridge), at(x, eave, end), 0.095, 0.099)
    }
    // Badlands ranges screen the sun-facing slope. The leeward glazing stays
    // exposed and has an independent white ridge cap in the ice climate.
    if (range && site.copper)
      for (const f of [0.21, 0.44, 0.67, 0.9]) {
        box(
          p.flank,
          c,
          eave + f * (high - eave) + 0.041,
          back + f * (ridge - back),
          width - 0.057,
          0.087,
          0.252,
        )
      }
  }
  if (!site.lod) return
  box(p.frame, c, low - 0.022, edge, width - 0.013, 0.147, 0.172)
  if (range) {
    box(p.dark, c, 0.155, edge - 0.022, width - 0.011, 0.36, 0.134)
    for (let i = 0; i <= spans; i++) {
      const x = l + 0.15 + ((width - 0.3) * i) / spans
      box(zinc, x, low * 0.5, edge + 0.011, 0.108, low + 0.113, 0.109)
    }
    const x = l + 0.15 + ((width - 0.3) * 0.5) / spans
    box(p.frame, x, 1.144, edge + 0.097, 1.74, 2.344, 0.264)
    g.sheet(tile.door, 0x909a99, front(x, 1.099, edge + 0.239, 1.465, 2.167), v)
    box(trim, x, 2.31, edge + 0.09, 1.929, 0.176, 0.777, 0.03)
    t.face(front(x, 2.321, edge + 0.487, 0.911, 0.059), site.paper, v)
    if (site.fine) {
      legend(t, label.interlock, at(x, 1.654, edge + 0.248), 0.883, 0.221, 0.2, u, Y)
      box(zinc, x, 0.037, edge + 0.314, 1.74, 0.136, 0.622, 0.022)
    }
  } else {
    // Two individual dampers near the end of the hall, accessible from the
    // walking strip. The remainder of the curb is solid.
    for (const s of sides) {
      const x = c + s * (width * 0.5 - 1.95)
      g.sheet(tile.vent, 0x858b88, front(x, 0.272, edge + 0.018, 2.47, 0.344), v)
      if (site.fine) box(p.rib, x, 0.469, edge + 0.072, 2.618, 0.065, 0.192)
    }
  }
}

// Paired dry coolers sit back to back around a deep air intake. Heated
// return goes under the stair-side cheek, cold supply leaves at the other
// end. The inspection gangway runs unobstructed along the front.
export function condenser(f: Rig, l: number, r: number) {
  const { site, p, g, t, box, d, u, v, press, at, plane, front, roof, trim } = f
  const w = r - l,
    x = (l + r) * 0.5,
    back = -d + 0.32
  const span = Math.min(10.8, 2 * d - 2.326)
  const z = back + span * 0.5,
    near = back + span
  const h = site.ice ? 2.662 : site.copper ? 2.201 : 2.452
  press(
    l + 0.51,
    r - 0.51,
    [
      [back + 0.385, -0.081],
      [back + 0.385, 0.952],
      [near - 0.405, 0.952],
      [near - 0.405, -0.081],
    ],
    [charcoal, p.frame],
    p.frame,
  )
  press(
    l,
    r,
    [
      [back + 0.77, 0.919],
      [back, h - 0.464],
      [back, h],
      [near, h],
      [near, h - 0.464],
      [near - 0.77, 0.919],
    ],
    [p.dark, trim, roof, p.rib, p.dark],
    p.frame,
  )
  if (!site.lod) return
  const fans = Math.max(2, Math.floor((w - 1.271) / 4.139))
  const spacing = (w - 1.271) / fans
  const radius = Math.min(spacing * 0.435, span * 0.34)
  box(seal, x, h + 0.034, z, w - 0.514, 0.109, radius * 2 + 0.362)
  for (let i = 0; i < fans; i++) {
    const cx = l + 0.6355 + (i + 0.5) * spacing
    if (site.fine) {
      t.pipe(zinc, at(cx, h + 0.056, z), at(cx, h + 0.225, z), radius, 14, radius - 0.072)
      g.sheet(tile.turbine, 0xabab9d, plane(cx, h + 0.235, z, radius * 1.28, radius * 1.28), Y)
      for (let k = -2; k <= 2; k++) {
        const reach = Math.sqrt(1 - k * k * 0.093) * radius
        box(p.frame, cx, h + 0.264, z + k * radius * 0.305, reach * 2, 0.088, 0.097)
      }
    } else g.sheet(tile.turbine, 0xb8b7ae, plane(cx, h + 0.101, z, radius * 2, radius * 2), Y)
  }
  const b = h - 0.464
  for (const s of sides) {
    const v00 = 0.392 - w * 0.5,
      v10 = w * 0.5 - 0.392
    const pos = (x: number, end: boolean) =>
      at(x, (end ? b : 0.919) + 0.007, z + s * (span * 0.5 - (end ? 0 : 0.77) + 0.025))
    g.sheet(
      tile.vent,
      0x96a39f,
      [pos(x + v00, true), pos(x + v10, true), pos(x + v10, false), pos(x + v00, false)],
      [v[0] * s, -0.36, v[2] * s],
    )
    if (site.fine)
      for (let i = 0; i <= fans; i++) {
        const cx = x + v00 + ((v10 - v00) * i) / fans
        t.beam(trim, pos(cx, false), pos(cx, true), 0.141, 0.138)
      }
  }
  for (const s of sides) {
    const x0 = x + s * (w * 0.5 - 1.522)
    if (!site.fine) {
      t.pipe(zinc, at(x0, 0.479, near - 0.623), at(x0, 0.479, near + 0.63), 0.211, 6)
      t.pipe(p.rib, at(x0, -0.042, near + 0.554), at(x0, 0.528, near + 0.554), 0.239, 6)
      continue
    }
    formedTube(
      t,
      s > 0 ? trim : zinc,
      [at(x0, 0.559, near - 0.564), at(x0, 0.559, near + 0.697), at(x0, -0.076, near + 0.697)],
      0.194,
      0.32,
      8,
    )
    t.pipe(p.frame, at(x0, 0.559, near - 0.072), at(x0, 0.559, near + 0.104), 0.256, 10)
    t.pipe(p.rib, at(x0, -0.017, near + 0.697), at(x0, 0.164, near + 0.697), 0.289, 10)
  }
  if (!site.fine) return
  box(seal, x, 0.482, near - 0.349, 2.431, 0.886, 0.233, 0.03)
  g.sheet(tile.service, 0xb3afb0, front(x, 0.457, near - 0.224, 2.277, 0.723), v)
  legend(t, label.isolation, at(x, 0.661, near - 0.219), 0.844, 0.211, 0.219, u, Y)
}
