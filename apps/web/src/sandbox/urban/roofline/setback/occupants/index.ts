import type { PortTheme } from '../../../../berths/reserve'
import { stroll, type Guest, type Walker } from './gait'
import { walks, type Walk } from './survey'

export type { Walker } from './gait'

const patrons = (n: number) => n === 3 || n === 22
const students = (n: number) => n === 1 || n === 25
const coats = {
  alpine: [0, 1, 3, 4],
  ice: [1, 3, 1, 4],
  badlands: [0, 4, 3, 0],
}

// Large public wings can open onto separate galleries at one elevation.
// Test the entire reserved paths, including the corners, with a generous
// gap between them. Even independent clocks and time jumps stay safe.
function adjacent(a: Walk, b: Walk) {
  if (Math.abs(a.level - b.level) >= 2.32) return false
  if (a.code < 20 || b.code < 20) return true
  for (const axis of [0, 1]) {
    const p = a.path.map((v) => v[axis]),
      q = b.path.map((v) => v[axis])
    if (Math.max(...p) + 14 < Math.min(...q) || Math.max(...q) + 14 < Math.min(...p)) return false
  }
  return true
}

// The physical address owns the clock and wardrobe. Reordering the
// global parcel list or adding a ward cannot reshuffle the inhabitants.
function visit(lines: Walk[], theme: PortTheme, j: number, stakes: Float32Array) {
  const i = j * 16
  let seed =
    Math.imul(Math.round(stakes[i + 12]), 0x7bc59621) ^
    Math.imul(Math.round(stakes[i + 14]), 0x6c91ffe3)
  seed = Math.imul(seed ^ (seed >>> 16), 0x45d9f3b)
  const choose = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) | 0) >>> 0) / 4294967296
  const guests: Walker[] = []
  const seen: Walk[] = []
  // A single visitor per connected gallery. Prefer the busy social
  // and public rooms. Never run two guests along the same frontage.
  const bids = lines
    .map((w) => ({
      w,
      weight: choose() + (patrons(w.code) ? 0.49 : students(w.code) ? 0.22 : w.code >= 20 ? 0.13 : 0),
    }))
    .sort((a, b) => b.weight - a.weight)
  for (const { w } of bids) {
    if (seen.some((a) => adjacent(a, w))) continue
    seen.push(w)
    const chance = patrons(w.code) ? 0.89 : w.code >= 20 ? 0.78 : students(w.code) ? 0.64 : 0.37
    if (choose() >= chance * (theme === 'ice' ? 0.77 : 1)) continue
    const wardrobe = coats[theme]
    let style = wardrobe[Math.floor(choose() * wardrobe.length)]
    if (style === guests[0]?.trip.style) style = wardrobe.find((v) => v !== style)!
    const flask = patrons(w.code) && choose() < 0.56
    const profile: Guest = {
      phase: choose(),
      scale: 0.917 + choose() * 0.117,
      width: 0.89 + choose() * 0.192,
      speed: 1.017 + choose() * 0.298,
      style,
      flask,
      pack: !flask && choose() < (students(w.code) ? 0.53 : 0.094),
    }
    guests.push(stroll(w, stakes, j, profile, choose))
    if (guests.length === 2) break
  }
  return guests
}

// Called only after the equipped terrace is submitted for close detail.
// Use the real signed template and transform, including the street turn.
// No additional meshes or poses outside the common promenade budget.
export function audience(theme: PortTheme) {
  const plans = new Map<number, Walk[]>()
  const cache = new Map<number, Walker[]>()
  function gather(j: number, f: number, k: number, stakes: Float32Array, near: Walker[]) {
    let guests = cache.get(j)
    if (!guests) {
      const type = f * 4 + k
      let lines = plans.get(type)
      if (!lines) plans.set(type, (lines = walks(theme, f - 82, k)))
      guests = visit(lines, theme, j, stakes)
      if (cache.size === 128) cache.delete(cache.keys().next().value!)
      cache.set(j, guests)
    }
    for (const guest of guests) near.push(guest)
  }
  gather.clear = () => {
    cache.clear()
    plans.clear()
  }
  return gather
}
