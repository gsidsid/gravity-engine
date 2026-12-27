import { tile } from '../../port/kit'
import { formedTube, metal } from '../../port/metalwork'
import { letters } from '../../frontage/sign'
import { type Bank, type Cut, steel, edge, rock, black, iron, brass, warm, cold, sides } from './survey'
import type { Plot } from './plan'
import { highStreet } from './upper'
import { airlock, freight, caption } from './thresholds'

const glass = metal.glass(0x213641)

// The floor closes at the vehicle loop. A public entrance always gets a
// pedestrian lock, a freight entrance gets a roller gate, a separate man
// door and a throat deep enough to stand the tractor off the road.
function ground(b: Bank, p: Plot) {
  const { lower, detail, skin, counter, livery, lamp } = b.site
  const { l, r, centre, use } = p
  const H = lower - 4.2
  const goods = use === 'P' || use === 'G' || use === 'F'
  const q = goods ? Math.min((r - l) * 0.179, 13.4) : 5.73
  const u = centre + (r - l) * (p.east ? 0.114 : -0.114)
  const y = goods ? H - 2.95 : 5.81
  const tint = goods ? livery : skin
  const staff = p.east ? l + 6.31 : r - 6.31
  if (!detail) {
    for (const [a, c] of [
      [l, u - q],
      [u + q, r],
    ]) {
      const wide = c - a > 16
      b.cut(
        a,
        c,
        [
          [0, 11.63, iron],
          [1.07, 11.63, steel],
          [1.47, 10.48, counter],
          [H - 3.86, 10.48, rock],
          [H - 2.41, 12.32, iron],
          [H, 12.32, iron],
        ],
        1.2,
      )
      if (wide) {
        const left = staff > a && staff < c && p.east ? a + 11 : a + 1.29
        const right = staff > a && staff < c && !p.east ? c - 11 : c - 1.29
        if (right - left > 6) {
          b.panel(goods ? tile.vent : tile.ribbon, left, right, H - 7.79, H - 4.31, 10.54)
          b.stripe(steel, left, right, H - 8.12, H - 7.79, 10.56)
        }
      }
    }
    b.cut(
      u - q + 0.04,
      u + q - 0.04,
      [
        [0, 5.54, goods ? tile.hangar : glass],
        [y, 5.54, black],
        [y + 0.68, 13.2, tint],
        [y + 1.94, 13.2, steel],
        [y + 2.27, 8.94, iron],
        [H, 8.94, counter],
      ],
      1.2,
    )
    for (const s of sides) {
      const x = u + s * (q - 0.49)
      b.beam(tint, [x, 0, 10.84], [x, y + 0.87, 10.84], 3.99, 1.08)
      b.stripe(lamp, x - 0.13, x + 0.13, 0.46, 2.71, 12.879)
      b.lamp(x, y + 0.86, 13.31, lamp, 3.72)
    }
    b.stripe(lamp, u - q + 0.37, u + q - 0.37, y + 0.715, y + 1, 13.24)
    if (goods) freight(b, staff, 0, 14.65)
    else
      for (const s of sides) b.panel(tile.door, u + s * 1.185 - 1.13, u + s * 1.185 + 1.13, 0.09, 3.31, 5.63)
  } else {
    for (const s of sides) {
      const x = u + s * (q - 0.545)
      b.beam(steel, [x, 0, 12.916], [x, y + 0.79, 12.916], 0.149, 0.131)
      for (let j = 0; j < 3; j++) {
        const a = x - s * (0.864 + j * 0.982)
        b.pipe(iron, [a, 0, 13.69], [a, 1.162, 13.69], 0.126, 8)
        b.pipe(warm, [a, 0.836, 13.69], [a, 0.961, 13.69], 0.131, 8)
      }
      b.beam(black, [x, 0.031, 5.51], [x, y + 0.09, 5.51], 0.37, 0.54)
      b.beam(steel, [x, y + 0.24, 7.56], [x, y + 0.62, 12.43], 0.35, 0.4)
    }
    if (goods) {
      freight(b, staff, 0, 14.65)
      // A separate access hatch on the clear side of the loading door.
      airlock(b, staff + (p.east ? 6 : -6), 0, 11.66, 'F1')
    } else {
      b.beam(steel, [u, 0.01, 5.67], [u, 3.56, 5.67], 0.24, 0.148)
      b.beam(tint, [u - 2.6, 3.48, 6.12], [u + 2.6, 3.48, 6.12], 0.297, 1.24, 0.074)
      b.beam(cold, [u - 2.14, 3.29, 6.5], [u + 2.14, 3.29, 6.5], 0.13, 0.081)
    }
    caption(b, u, y + 1.462, 13.29, goods ? 2 : 0, 3.81)
  }
}

// The cores carry the reactions of both occupied streets clear of the
// traffic. The steel bracket under each way flares out to its actual
// bearing. Above the railway the rainscreen splits off a riser chase.
function buttress(b: Bank, p: Plot) {
  const { detail, depth, lower, interchange: h, livery, skin, theme, counter, lamp } = b.site
  const x = p.lift,
    m = p.use === 'F' || p.use === 'P' ? livery : counter
  const top = depth - (p.east ? 4.56 : 16.38)
  const z = p.use === 'R' || p.use === 'F' ? 26.81 : p.east ? 19.2 : 14.96
  if (!detail) {
    for (const [base, roof, foot, seat] of [
      [0, lower - 4.2, 14.63, 17.1],
      [lower, h - 4.2, 16.47, 20.75],
    ]) {
      b.pier(1.2, [
        [base, x - 6.3, x + 6.3, foot, rock],
        [base + 2.71, x - 6.3, x + 6.3, foot, iron],
        [base + 4.81, x - 4.9, x + 4.9, foot - 1.73, m],
        [roof - 5.23, x - 4.9, x + 4.9, foot - 1.73, counter],
        [roof, x - 6.71, x + 6.71, seat, iron],
      ])
      b.stripe(black, x - 2.56, x + 2.56, base + 5, roof - 5.29, foot - 1.673)
      b.stripe(lamp, x - 2.37, x - 1.99, base + 5, roof - 5.29, foot - 1.611)
    }
    b.pier(1.2, [
      [h, x - 5.19, x + 5.19, 13.41, iron],
      [h + 6.48, x - 5.19, x + 5.19, 13.41, counter],
      [h + 13.73, x - 6.72, x + 6.72, z, m],
      [top - 5.97, x - 6.72, x + 6.72, z, skin],
      [top, x - 5.62, x + 5.62, z - 4.21, steel],
      [top, x - 5.62, x + 5.62, 1.2, iron],
    ])
    b.stripe(black, x - 3.72, x + 3.72, h + 14.23, top - 6.39, z + 0.049)
    if (p.use === 'Q' || p.use === 'H') {
      b.stripe(glass, x - 3.04, x + 3.04, h + 14.48, top - 6.78, z + 0.091)
      const car = h + (top - h) * (p.east ? 0.46 : 0.711)
      b.cut(
        x - 2.91,
        x + 2.91,
        [
          [car, z, steel],
          [car + 0.87, z + 1.48, m],
          [car + 1.24, z + 1.48, tile.glazing],
          [car + 4.1, z + 1.48, skin],
          [car + 4.91, z + 1.48, iron],
          [car + 4.91, z, iron],
        ],
        z,
      )
      b.stripe(lamp, x - 2.79, x + 2.79, car + 4.24, car + 4.46, z + 1.54)
    } else {
      b.panel(tile.vent, x - 3.52, x + 3.52, top - 14.28, top - 6.79, z + 0.117)
      b.stripe(theme === 'ice' ? warm : cold, x - 2.4, x - 1.78, h + 15.46, top - 15.23, z + 0.13)
    }
  } else {
    for (const [base, roof, foot] of [
      [0, lower - 4.2, 14.63],
      [lower, h - 4.2, 16.47],
    ]) {
      b.panel(tile.service, x - 3.97, x - 0.33, base + 0.39, base + 2.43, foot + 0.035)
      b.panel(tile.vent, x + 0.34, x + 3.97, base + 0.39, base + 2.43, foot + 0.038)
      if (roof - base > 14)
        for (const s of sides)
          b.beam(
            brass,
            [x + s * 5.3, base + 3.11, foot - 0.87],
            [x + s * 5.3, roof - 1.81, foot - 0.87],
            0.57,
            1.78,
          )
    }
    for (const s of sides) {
      const u = x + s * 3.69
      formedTube(
        b.site.g.g,
        s < 0 ? steel : brass,
        [
          b.at(u, h + 15.39, z - 0.34),
          b.at(u, h + 15.39, z + 1.58),
          b.at(u, top - 7.91, z + 1.58),
          b.at(u, top - 7.91, z - 0.34),
        ],
        0.319,
        0.777,
        8,
      )
      for (let k = h + 17; k < top - 8.94; k += 7.61) {
        b.beam(iron, [u, k, z], [u, k, z + 1.55], 0.57, 0.86)
        b.pipe(edge, [u, k - 0.19, z + 1.58], [u, k + 0.19, z + 1.58], 0.41, 8)
      }
    }
  }
}

// Lower trading floor. Leave the central trading hall's construction bay
// clear. A loading gallery and a residential stall use different sections.
function podium(b: Bank, p: Plot) {
  const { detail, lower: h, interchange, skin, livery, lamp, counter, theme, route } = b.site
  const { l, r, use, main } = p
  const top = interchange - 4.2
  const heavy = use === 'G' || use === 'F' || use === 'P'
  const split = l + (r - l) * (p.east ? 0.62 : 0.38)
  const port = p.east ? (split + r) / 2 : (l + split) / 2
  const left = p.east ? l : split + 0.71,
    right = p.east ? split - 0.71 : r
  const v = heavy ? 12.73 : 14.92
  const a = p.east ? split + 0.36 : l,
    c = p.east ? r : split - 0.36
  if (main) {
    if (!detail)
      b.cut(
        l,
        r,
        [
          [h, 15.2, iron],
          [top - 8.57, 15.2, counter],
          [top - 4.87, 16.4, tile.vent],
          [top, 16.4, rock],
        ],
        1.2,
      )
    return
  }
  const landing = h + Math.min(13.11, (top - h) * 0.36)
  const over = theme === 'badlands' ? 27.13 : theme === 'ice' ? 22.69 : 24.51
  const roof = top - (p.east ? 3.89 : 1)
  if (!detail) {
    const store: Cut[] = [
      [h, v, heavy ? tile.hangar : tile.transit],
      [h + 6.27, v, black],
      [h + 6.57, 17.6, counter],
      [landing, over - 1.72, heavy ? livery : skin],
      [landing + 1.92, over - 1.72, steel],
      [landing + 1.92, over - 4.47, heavy ? tile.vent : tile.ribbon],
      [roof - 3.42, over - 4.47, black],
      [roof - 2.39, over, heavy ? counter : skin],
      [roof - 0.36, over, steel],
      [roof, over - 0.69, iron],
      [roof, 1.2, iron],
    ]
    b.cut(left, right, store, 1.2)
    b.stripe(lamp, left + 1.3, right - 1.3, roof - 2.1, roof - 1.9, over + 0.045)
    b.cut(
      a,
      c,
      [
        [h, 10.13, iron],
        [h + 3.84, 10.13, machinery(use)],
        [h + 5.05, 11.71, heavy ? tile.vent : tile.glazing],
        [landing, 11.71, counter],
        [landing + 1.17, 14.59, livery],
        [top, 14.59, iron],
      ],
      1.2,
    )
    b.stripe(black, a + 0.89, c - 0.89, landing + 2.08, top - 0.9, 14.656)
    const hh = Math.min((c - a) * 0.33, (top - landing) * 0.58, 10.9)
    letters(
      b.site.g,
      route,
      b.at(port, (landing + top) / 2 + 0.61, 14.75),
      b.right,
      [0, -1, 0],
      hh,
      theme === 'ice' ? 0xffaa53 : 0xd3e9d8,
      true,
    )
    b.lamp(port, h + 4.32, 14.01, lamp, 3.39)
    if (heavy) freight(b, port, h, 14.19)
  } else {
    if (heavy) freight(b, port, h, 14.19)
    else airlock(b, port, h, 10.16, 'A1')
    for (let x = left + 2.1; x < right - 1.1; x += 6.7) {
      b.beam(iron, [x, h + 6.45, 16.98], [x, landing - 0.05, over - 1.45], 0.49, 0.38)
      b.beam(lamp, [x - 0.31, h + 6.31, 17.82], [x + 0.31, h + 6.31, 17.82], 0.25, 0.39)
      b.beam(steel, [x, landing + 1.64, over - 4.16], [x, roof - 2.68, over - 4.16], 0.21, 1.24)
    }
    b.beam(edge, [left, landing + 1.92, over - 1.79], [right, landing + 1.92, over - 1.79], 0.13, 0.16)
    if (!heavy) {
      b.pipe(edge, [left, landing + 3.12, over - 1.87], [right, landing + 3.12, over - 1.87], 0.079, 7)
      for (let x = left; x <= right; x += 3.72)
        b.beam(iron, [x, landing + 1.92, over - 1.87], [x, landing + 3.14, over - 1.87], 0.15, 0.128)
    }
  }
}
function machinery(use: Plot['use']) {
  return use === 'F' || use === 'P' ? brass : steel
}

export function neighbourhood(b: Bank, p: Plot) {
  ground(b, p)
  buttress(b, p)
  podium(b, p)
  highStreet(b, p)
}
