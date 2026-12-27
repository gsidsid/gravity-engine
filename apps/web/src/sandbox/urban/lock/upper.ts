import { tile } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { letters } from '../../frontage/sign'
import { type Bank, type Cut, steel, edge, black, iron, brass, warm, cold, sides } from './survey'
import { airlock, caption } from './thresholds'
import { machineRoom, gantry } from './works'
import type { Plot } from './plan'

const obsidian = metal.glass(0x273643),
  lilac = metal.optic(0xdf8af7)

// The bridge is a hollow interval between two discrete buildings. The
// battered sills, window line and roof are a single sloping extrusion.
// Only the ends penetrate the supporting cheeks of the two concourses.
function transfer(b: Bank, l: number, r: number, y: number, rise: number, z: number) {
  const { detail, skin, livery, lamp, theme } = b.site
  const t = b.site.g.g
  const profile: Cut[] = [
    [-0.82, z - 6.9, iron],
    [-0.82, z - 1.1, livery],
    [0, z, livery],
    [0.84, z, edge],
    [1.16, z - 0.396, obsidian],
    [3.98, z - 0.396, black],
    [4.29, z + 0.61, skin],
    [4.92, z + 0.61, skin],
    [5.83, z - 0.9, steel],
    [5.83, z - 6.16, iron],
    [4.37, z - 6.96, iron],
    [-0.82, z - 6.9, iron],
  ]
  const p = (f: number, v: number, h: number) => b.at(l + f * (r - l), y + f * rise + h, v)
  if (!detail) {
    for (let k = 1; k < profile.length; k++) {
      const [h, v, m] = profile[k - 1],
        [H, D] = profile[k]
      if (typeof m !== 'number')
        t.face([p(0, v, h), p(1, v, h), p(1, D, H), p(0, D, H)], m, b.n(0, v - D, H - h))
    }
    t.face(
      [p(0, z - 0.33, 3.61), p(1, z - 0.33, 3.61), p(1, z - 0.33, 3.881), p(0, z - 0.33, 3.881)],
      lamp,
      b.forward,
    )
    const steps = Math.ceil((r - l) / 8.4)
    for (let j = 1; j < steps; j++) {
      const f = j / steps,
        lean = theme === 'alpine' ? ((j % 2 ? 1 : -1) * 1.14) / (r - l) : 0
      t.beam(theme === 'ice' ? livery : steel, p(f, z - 0.24, 0.87), p(f + lean, z - 0.24, 4.21), 0.62, 0.48)
    }
  } else {
    t.pipe(brass, p(0, z - 0.27, -0.37), p(1, z - 0.27, -0.37), 0.103, 8)
    t.pipe(steel, p(0, z - 0.43, 5.64), p(1, z - 0.43, 5.64), 0.118, 8)
    const n = Math.ceil((r - l) / 2.44)
    for (let j = 1; j < n; j++) {
      const f = j / n
      t.beam(iron, p(f, z - 0.34, 1), p(f, z - 0.34, 4.19), 0.13, 0.131)
      if (j % 2 === 0)
        t.beam(lamp, p(f - 0.43 / n, z - 0.33, 1.49), p(f + 0.43 / n, z - 0.33, 1.49), 0.064, 0.103)
    }
  }
}

// Ferry operators have a view straight down the two approach slots.
// Both lookout towers and the boarding lobby sit behind the pad line.
function quay(b: Bank, p: Plot) {
  const { detail, depth, interchange: h, upper: y, skin, livery, counter, lamp, theme } = b.site
  const { l, r, centre: u } = p
  const w = Math.min(22, (r - l) * 0.463)
  if (!detail) {
    b.cut(
      u - w,
      u + w,
      [
        [h, 11.3, iron],
        [h + 1.42, 11.3, tile.transit],
        [h + 6.01, 11.3, steel],
        [h + 7.16, 13.27, counter],
        [y - 10.73, 13.27, black],
        [y - 9.3, 14.78, livery],
        [y - 4.2, 14.78, iron],
      ],
      1.2,
    )
    b.panel(tile.vent, u - 6.41, u + 6.41, h + 10.4, y - 12.79, 13.32)
    b.cut(
      u - w,
      u + w,
      [
        [y, 6.33, counter],
        [y + 6.78, 6.33, skin],
        [y + 8.61, 7.17, tile.ribbon],
        [y + 12.59, 7.17, iron],
        [y + 13.03, 9.39, skin],
        [y + 14.49, 9.39, steel],
        [y + 15.58, 5.17, iron],
        [y + 15.58, 1.2, iron],
      ],
      1.2,
    )
    b.stripe(lamp, u - 7.17, u + 7.17, y + 13.13, y + 13.44, 9.44)
  } else {
    for (const s of sides) {
      const x = u + s * 10.37
      b.beam(iron, [x, y - 9.88, 14.91], [x, y - 4.12, 14.91], 1.789, 2.137, 0.227)
      b.beam(steel, [x, y - 8.22, 15.93], [x, y - 7.1, 15.93], 0.14, 1.79)
      caption(b, x, y + 3.26, 6.39, s < 0 ? 0 : 1, 5.16)
    }
    airlock(b, u, h, 11.35, 'B2')
  }
  for (const s of sides) {
    const left = s < 0 ? l : u + w + 0.39,
      right = s < 0 ? u - w - 0.39 : r
    const top = depth - ((s === 1) === p.east ? 3.51 : 14)
    const front = theme === 'badlands' ? 26.24 : theme === 'ice' ? 21.64 : 23.49
    if (!detail) {
      b.cut(
        left,
        right,
        [
          [h, 13.3, livery],
          [h + 6.42, 13.3, iron],
          [h + 12.52, 18.43, counter],
          [top - 19.39, 18.43, steel],
          [top - 14.71, front - 1.31, skin],
          [top - 12.31, front - 1.31, black],
          [top - 11.71, front - 3.41, tile.glazing],
          [top - 4.31, front - 3.41, black],
          [top - 3, front, skin],
          [top - 1.51, front, steel],
          [top, front - 4.31, iron],
          [top, 1.2, iron],
        ],
        1.2,
      )
      const axis = (left + right) * 0.5
      b.stripe(iron, axis - 2.43, axis + 2.43, h + 13.06, top - 20.07, 18.49)
      b.stripe(lamp, axis - 0.161, axis + 0.161, h + 13.79, top - 20.79, 18.55)
      b.lamp(axis, top - 3.28, front, theme === 'ice' ? warm : cold, 3.17)
    } else {
      for (let a = left + 0.45; a < right; a += 2.73)
        b.beam(steel, [a, top - 11.9, front - 3.05], [a, top - 4.21, front - 3.05], 0.91, 0.219)
      b.beam(lamp, [left + 0.32, top - 2.9, front], [right - 0.32, top - 2.9, front], 0.121, 0.184)
    }
  }
}

// A split-level cooperative. Stacking is measured in double storeys, so
// terrace doors and balcony soffits retain a human scale across the cut.
function homes(b: Bank, p: Plot) {
  const { detail, interchange: h, depth, theme, skin, edge: trim, counter, lamp } = b.site
  const w = p.r - p.l
  const cuts = [0, 0.39, 0.708, 1]
  const shade = theme === 'ice' ? 1.79 : theme === 'alpine' ? 3.44 : 5.71
  for (let j = 0; j < 3; j++) {
    const a = p.east ? j : 2 - j
    const l = p.l + cuts[j] * w + 0.24,
      r = p.l + cuts[j + 1] * w - 0.24
    const y = h + 11.3
    const floors = Math.max(3, Math.floor((depth - y - 7.11) / 7.2) - a * 2)
    const z = 21.14 - a * 3.04
    const root = y + 7.2 * (floors - 2)
    const top = root + 14.4
    if (!detail) {
      b.cut(
        l,
        r,
        [
          [h, 11.36, iron],
          [h + 5.88, 11.36, counter],
          [y, z, skin],
          [y + 2.29, z, trim],
          [y + 2.29, z - 1, tile.windows],
          [root - 1.33, z - 1, iron],
          [root, z + shade, skin],
          [root + 1.52, z + shade, steel],
          [root + 1.52, z - 2.84, tile.glazing],
          [top - 2.13, z - 2.84, black],
          [top - 1.36, z + 0.6, skin],
          [top, z + 0.6, iron],
          [top, 1.2, iron],
        ],
        1.2,
      )
      const x = p.east ? r - 2.82 : l + 2.82
      b.pier(z - 1.2, [
        [y, x - 2.44, x + 2.44, z + 0.36, trim],
        [root - 5.02, x - 2.44, x + 2.44, z + 0.36, counter],
        [root, x - 1.47, x + 1.47, z + shade - 1.1, iron],
        [root, x - 1.47, x + 1.47, z - 1.2, iron],
      ])
      b.stripe(lamp, l + 0.4, r - 0.4, root + 0.17, root + 0.33, z + shade + 0.04)
      b.beam(iron, [l, root + 2.03, z + shade - 0.11], [r, root + 2.03, z + shade - 0.11], 1.04, 0.22)
    } else {
      // Narrower winter gardens are sealed. In the warm districts
      // screens admit air below the sun visor.
      for (let k = 1; k < floors - 2; k++) {
        const floor = y + k * 7.2
        b.beam(steel, [l, floor, z - 0.6], [r, floor, z - 0.6], 0.39, 1.243)
        if (theme !== 'ice') {
          b.beam(skin, [l, floor + 0.71, z + 0.016], [r, floor + 0.71, z + 0.016], 0.811, 0.107)
          for (let u = l; u < r; u += 3.89)
            b.beam(steel, [u, floor, z + 0.016], [u, floor + 1.31, z + 0.016], 0.18, 0.097)
          b.pipe(edge, [l, floor + 1.31, z + 0.016], [r, floor + 1.31, z + 0.016], 0.051, 6)
        }
      }
      for (let u = l + 0.31; u < r; u += 4.16) {
        b.beam(steel, [u, root + 1.51, z + shade - 0.84], [u, top - 1.26, z], 0.23, 0.23)
        if (theme === 'alpine')
          b.beam(trim, [u, root + 1.62, z + shade - 0.84], [u, root + 2.14, z + shade - 0.84], 0.87, 0.81)
      }
    }
  }
}

// Split the circulation and departure structures around a real air shaft.
// The transit tube has two different landing heights at the station.
function atrium(b: Bank, p: Plot) {
  const { detail, depth, interchange: h, skin, livery, theme, glass, counter, route, lamp } = b.site
  const relay = p.use === 'R'
  const w = p.r - p.l
  const a = p.l + w * (p.east ? 0.33 : 0.29),
    c = p.l + w * (p.east ? 0.752 : 0.69)
  const y = h + (depth - h) * (relay ? 0.347 : 0.46)
  const rise = (p.east ? 1 : -1) * Math.min(4.71, (c - a) * 0.086)
  const z = relay ? 18.91 : 22.43
  const hue = relay ? lilac : lamp
  transfer(b, a - 0.49, c + 0.49, y, rise, z)
  if (!detail) {
    b.cut(
      a + 0.13,
      c - 0.13,
      [
        [h, 7.22, tile.transit],
        [h + 5.09, 7.22, iron],
        [h + 6.19, 11.49, skin],
        [h + 7.37, 11.49, steel],
        [h + 7.37, 5.94, black],
        [depth - 10.3, 5.94, tile.vent],
        [depth - 4.22, 5.94, iron],
        [depth - 4.22, 1.2, iron],
      ],
      1.2,
    )
    const spacing = (c - a) / 4
    for (let i = 1; i <= 3; i++) {
      const u = a + i * spacing
      b.beam(i === 2 ? livery : steel, [u, h + 7.12, 6.88], [u, depth - 5.77, 6.88], 2.29, 1.44)
      b.stripe(hue, u - 0.28, u + 0.28, h + 9.86, depth - 6.19, 8.083)
    }
  } else {
    airlock(b, (a + c) * 0.5, h, 7.29, 'R1')
    caption(b, (a + c) * 0.5, h + 6.73, 11.53, 1, 4.33)
  }
  for (const s of sides) {
    const tall = p.east === (s === 1)
    const left = s < 0 ? p.l : c,
      right = s < 0 ? a : p.r
    const x = (left + right) * 0.5
    const top = depth - (tall ? 2.84 : relay ? 18.2 : 11.62)
    const v = tall ? 28.32 : 24.82
    const t = top - (relay ? 7.11 : 8.91)
    if (!detail) {
      b.cut(
        left,
        right,
        [
          [h, 14.07, counter],
          [h + 6.28, 14.07, iron],
          [h + 12.69, v - 1.49, relay ? black : livery],
          [t - 3.9, v - 1.49, steel],
          [t - 1.39, v, tall ? skin : counter],
          [t, v, black],
          [t, v - 1.79, relay ? tile.vent : glass],
          [top - 2.47, v - 1.79, iron],
          [top - 1.39, v + 0.18, skin],
          [top, v - 0.78, iron],
          [top, 1.2, iron],
        ],
        1.2,
      )
      const back = v - 1.41
      if (relay && tall) {
        const code = Math.min((right - left) * 0.69, (t - h - 19.2) * 0.415)
        for (const [j, char] of [...route].entries())
          letters(
            b.site.g,
            char,
            b.at(x, t - 5.81 - (j + 0.5) * code * 1.086, back),
            b.right,
            [0, -1, 0],
            code,
            j ? 0xc9f7ff : 0xeb95ff,
            true,
          )
        b.lamp(x, t - 5.46, v - 0.89, hue, 5.23)
      } else {
        b.panel(relay ? tile.vent : tile.offices, left + 2, right - 2, h + 14.04, t - 5.56, back)
      }
      for (const k of sides) {
        const u = x + k * ((right - left) * 0.5 - 1.09)
        b.beam(theme === 'ice' ? livery : skin, [u, h + 11.89, v - 1.39], [u, t - 2.13, v - 1.39], 1.03, 1.19)
        b.stripe(hue, u - 0.124, u + 0.124, h + 14.31, t - 4.63, v - 0.827)
      }
    } else {
      for (let a = left + 1.6; a < right - 0.46; a += 2.53) {
        b.beam(iron, [a, t - 1.22, v - 1.43], [a, top - 2, v - 1.43], 0.94, 0.228)
        if (relay) b.beam(hue, [a, t - 0.02, v - 0.903], [a, top - 2.53, v - 0.903], 0.119, 0.14)
      }
      b.beam(steel, [left, t - 1.16, v + 0.028], [right, t - 1.16, v + 0.028], 0.26, 0.42)
    }
  }
}

export function highStreet(b: Bank, p: Plot) {
  switch (p.use) {
    case 'Q':
      return quay(b, p)
    case 'C':
    case 'R':
      return atrium(b, p)
    case 'G':
      return gantry(b, p)
    case 'P':
    case 'F':
      return machineRoom(b, p)
    case 'H':
      return homes(b, p)
  }
}
