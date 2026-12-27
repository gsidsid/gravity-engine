import { beaconSites, deckOffset, stands, type Stand } from '../berths/operations.ts'
import type { PortTheme } from '../berths/reserve.ts'
import { guidance, leadEnd } from '../frontage/guides.ts'
import type { Triple } from '../simulation/schema.ts'

// Angles describe the vertical arrival corridor used by the descent
// computer. Primary visual guidance stays above the aperture regardless of
// whether the doors have opened. The short moving chase rides on the deck.
const slope = Math.tan((5.5 * Math.PI) / 180)
const safe = 0x3bf69a,
  caution = 0xffb529,
  stop = 0xff3927
const climate = {
  alpine: { marker: 0xa7e8ff, spot: 0xc2f4ff, column: 815 },
  ice: { marker: 0xffc27c, spot: 0xffebca, column: 1020 },
  badlands: { marker: 0x72d8e9, spot: 0xacfafa, column: 853 },
}
export const daylight = 0.194
export const aperture = 1.376
const corners = [-1, 1]
export const mix = (v: number) => Math.min(1, Math.max(0, v))
export function smooth(low: number, high: number, v: number) {
  const a = mix((v - low) / (high - low))
  return a * a * (3 - 2 * a)
}

export function guidanceColor(b: Stand, x: number, y: number, z: number, open: number) {
  if (b.type === 'upper' && y < b.deck) return stop
  const h = Math.max(0, y - b.deck)
  const horizontal = Math.hypot(x - b.x, z - b.z)
  // The marked central berth on a capital table is a small-craft spot.
  // The much larger well itself is clear for heavy deliveries.
  const r = b.capital ? 36.5 : b.type === 'terrace' && b.ordinal !== 2 ? 16 : b.radius
  const miss = horizontal / (0.66 * r + slope * h)
  // On-axis over closed leaves is a hold, never a green indication.
  const hold = b.type === 'bay' && open < 0.995
  const low = y < (b.capital?.roof ?? 100) + (b.capital ? 116 : 34)
  if ((hold && low) || miss > 2.06) return stop
  if (hold || miss > 1) return caution
  return safe
}

export function atmosphere(sunY: number, visibility: number, cloud: number, precip: number) {
  // Twilight builds before sunset. Snow and dust increase local scatter,
  // while the light still goes extinct earlier over a long sight line.
  const dark = 1 - smooth(-0.13, daylight, sunY)
  const extinction = 2.09 / Math.max(310, visibility)
  const haze = mix(0.41 * cloud + 0.69 * precip + 2900 * extinction)
  return { dark, extinction, scatter: 0.73 + 1.03 * haze }
}

export function emitters(theme: PortTheme, b: Stand) {
  const c = b.capital
  // The dedicated up-lights have their own base beside the slewing
  // alarm, inside the ice cap or the retaining girder at the headwall.
  const floor = c ? c.roof + 15 : theme === 'ice' ? 133 : 128.905
  return beaconSites(b).map(([x, , z]): Triple => [x + Math.sign(b.x - x) * (c ? 8.6 : 2.67), floor, z])
}

export type Role = 'standby' | 'locator' | 'gate' | 'chase' | 'threshold'
export type Source = {
  at: Triple
  rgb: number
  role: Role
  power: number
  radius: number
  phase: number
  // Original ring and terrace lamps run at 9 radians/second.
  linked: boolean
  ride: boolean
  axis?: Triple
}
const down = 0x91cdf2
const angle = Math.PI / 12

// A field has one immutable batch per assignment. Only the radiance,
// glideslope colour and hoist offset change as the ship moves.
export function survey(theme: PortTheme, selected?: Stand) {
  const fixtures: Source[] = []
  const p = climate[theme]
  function light(
    at: Triple,
    role: Role,
    rgb: number,
    power: number,
    radius: number,
    phase = 0,
    ride = false,
    axis?: Triple,
    linked = false,
  ) {
    fixtures.push({ at, role, rgb, power, radius, phase, ride, axis, linked })
  }
  for (const b of stands(theme)) {
    const requested = selected?.id.split('-')[0] === b.id
    const destination = requested ? selected! : b
    const capital = b.capital
    const scale = capital ? 2.65 : 1
    const y = b.deck
    const from = (x: number, h: number, z: number): Triple => [b.x + x, h, b.z + z]
    // Alpine traffic follows a pair of straight lead-in bars. The shoulder
    // assignments use their own pair of sockets, 38 m off the centreline.
    if (b.type === 'terrace') {
      const lift = b.ordinal === 2
      const center = destination.x - b.x
      const column = lift ? 1.33 : 1
      for (const s of corners) {
        const slot = lift ? s * 50 : s * 50.77
        const at = from(slot, y + 0.052, lift ? -73 : -29.58)
        const role = requested ? 'locator' : 'standby'
        light(at, role, p.marker, requested ? 1.29 : 0.325, 0.21, 0, false, [
          s * 17,
          column * p.column,
          -42,
        ])
        if (requested) {
          const a = from(
            center + s * (lift ? 21 : 13.75),
            y + 0.052,
            lift ? 132 : leadEnd(b.ordinal) - 1,
          )
          light(a, 'gate', p.spot, 1.13, 0.171, 0, false, [
            -s * (lift ? 13.67 : 8.88),
            lift ? 270 : 187,
            lift ? -95 : -47,
          ])
        }
      }
      for (const a of guidance(b.ordinal)) {
        const lead = lift
          ? Math.abs(a.x) === 21 && a.z >= 82
          : Math.abs(Math.abs(a.x - center) - 13.75) < 0.01 && a.z >= 27
        const threshold = lift
          ? Math.abs(a.x) === 74 && a.z === 8
          : Math.abs(Math.abs(a.x - center) - 16.39) < 0.01 && a.z === 3.6
        const at = from(a.x, y + 0.053, a.z)
        if (requested && (lead || threshold)) {
          light(
            at,
            threshold ? 'threshold' : 'chase',
            p.spot,
            threshold ? 1.72 : 1.34,
            0.25,
            3 * (a.mode - 3),
            false,
            undefined,
            true,
          )
        } else if (a.optic === 'caution' || a.z > 26)
          light(at, 'standby', a.optic === 'caution' ? 0xffab61 : p.marker, 0.134, 0.156)
      }
      continue
    }
    if (b.type === 'bay') {
      for (const [i, [x, base, z]] of emitters(theme, b).entries()) {
        const at: Triple = [x, base + aperture, z],
          dx = b.x - x,
          dz = b.z - z
        if (i < 2) {
          // The slant of the high marker is intentionally slight. From
          // overhead it separates the pair from the two short near gates.
          light(
            at,
            requested ? 'locator' : 'standby',
            p.marker,
            requested ? 1.72 : 0.42,
            0.392,
            0,
            false,
            [-dx * 0.129, p.column * scale, -dz * 0.121],
          )
        } else if (requested) {
          light(at, 'gate', p.spot, 1.31, 0.289, 0, false, [
            dx * 0.749,
            capital ? 1020 : 322,
            dz * 0.81,
          ])
        } else light(at, 'standby', p.marker, 0.315, 0.314)
      }
    }
    if (!requested) {
      if (b.type === 'pad')
        for (let k = 0; k < 24; k += 6)
          light(
            from(49.94 * Math.sin(k * angle), 0.164, 49.94 * Math.cos(k * angle)),
            'standby',
            p.marker,
            0.165,
            0.277,
          )
      continue
    }
    if (capital) {
      // Centreline lamps ride on the two lines of sealed sockets fitted
      // to the loading table. The outer pair stays white in a busy berth.
      for (const s of corners)
        for (let k = -9; k <= 9; k++) {
          light(
            from(s * 41.5, y + 0.073, k * 19),
            Math.abs(k) <= 1 ? 'threshold' : 'chase',
            down,
            1.27,
            0.321,
            (9 - Math.abs(k)) * 0.079,
            true,
          )
          light(
            from(s * 69, y + 0.073, k * 47),
            'chase',
            p.spot,
            0.98,
            0.499,
            (9 - Math.abs(k)) * 0.081,
            true,
          )
          light(
            from(s * (capital.u - 78), y + 0.073, k * 54),
            'standby',
            0xffb76b,
            0.701,
            0.466,
            0,
            true,
          )
        }
    } else {
      const ride = b.type === 'bay'
      for (let k = 0; k < 24; k++) {
        const x = 49.94 * Math.sin(angle * k),
          z = 49.94 * Math.cos(angle * k)
        const a = from(x, 0.164, z)
        if (!ride && (k === 9 || k === 15))
          light(a, 'locator', p.marker, 1.279, 0.314, 0, false, [0.161 * x, 589, 0.311 * z])
        if (!ride && (k === 3 || k === 21))
          light(a, 'gate', p.spot, 1.099, 0.204, 0, false, [-x * 0.746, 197, -z * 0.698])
        light(a, k % 6 === 0 ? 'threshold' : 'chase', p.spot, 1.023, 0.28, k / 8, ride, undefined, true)
      }
    }
  }
  if (selected?.type === 'upper') {
    // The passenger deck already has flush lights. Mount the long columns
    // on its side references and the short gates on the leading sockets.
    // Both decks face the runway. Frost's frame reverses both axes.
    const { x, z, deck, radius } = selected
    const local = (u: number, y: number, v: number): Triple => {
      const [a, b] = deckOffset(theme, u, v)
      return [a, y, b]
    }
    const at = (u: number, h: number, v: number): Triple => {
      const [dx, dz] = deckOffset(theme, u, v)
      return [x + dx, deck + h, z + dz]
    }
    // The lenses lie on straight chords of the machined rim. The physical
    // white reference fills the same 29.9% of each facet as in landings.ts.
    const n = theme === 'ice' ? 48 : theme === 'badlands' ? 24 : 32
    const a = (2 * Math.PI) / n
    const r = radius / Math.cos(a * 0.5) + 0.675
    const inset = r * Math.sin(a) * (0.122 + 0.1495)
    const run = r * (1 - (1 - Math.cos(a)) * (0.122 + 0.1495))
    for (const hand of corners) {
      light(at(hand * run, 0.03, -inset), 'locator', p.marker, 1.56, 0.358,
        0, false, local(hand * 32, p.column, -43))
      light(at(hand * inset, 0.03, run), 'threshold', p.spot, 1.38, 0.323)
      for (let i = 0; i < 5; i++) {
        const socket = at(hand * (24.2 - i * 1.721 + 7.23), 0.027, 530.5 - i * 11.74 - 356)
        if (i === 0)
          light(socket, 'gate', p.spot, 1.37, 0.26, 0, false, local(-hand * 21, 372, -141))
        else light(socket, 'chase', p.spot, 1.13, 0.25, 3 * i / 5, false, undefined, true)
      }
    }
  }
  return fixtures
}
