// Which stone gets which part of the shared rock texture, and what is drawn
// next. Numbers only, no graphics: rockcache.ts does the drawing.
//
// A patch holds the six sides of one stone, 3 x 2 square cells of `s` texels.
// A page holds one patch of the largest size, or four of half that size, and
// so on down, so freed room always fits something again.
//
// Every stone in view keeps a small patch for as long as it is seen. A page is
// set aside for those. The rest is for a second, sharper patch, whose size
// follows the size on screen. When that is more than there is room for, all of
// them shrink alike, so near and far stones stay equally sharp on the screen.

export const LARGEST = 512
export const SMALLEST = 16
/** The size of the patch that every stone keeps. */
export const KEPT = 32

export type Patch = {
  x: number
  y: number
  s: number
  /** Sides that are drawn, one bit each. */
  ready: number
}
export type Seen = {
  tile: number
  stone: number
  /** Width on the screen. */
  pixels: number
  /** The camera, in metres in the rock's frame. */
  eye: readonly [number, number, number]
}
export type Cell = { stone: Held; patch: Patch; side: number }
export type Held = {
  tile: number
  stone: number
  /** The small patch, the sharper one, and one that is still being drawn. */
  small: Patch | null
  sharp: Patch | null
  next: Patch | null
  /** What the picture uses. */
  shown: Patch | null
  /** The size that suits it now. */
  wants: number
  pixels: number
  /** The sides that the camera can see. */
  faces: number
  asked: number
}

/** Free places in some pages of the texture, for each size. */
export function room(pages: readonly (readonly [number, number])[]) {
  const free = new Map<number, [number, number][]>()
  for (let s = LARGEST; s >= SMALLEST; s /= 2) free.set(s, [])
  for (const [i, j] of [...pages].reverse()) free.get(LARGEST)!.push([i * 3 * LARGEST, j * 2 * LARGEST])
  const take = (s: number): [number, number] | null => {
    const spot = free.get(s)!.pop()
    if (spot) return spot
    if (s === LARGEST) return null
    const whole = take(s * 2)
    if (!whole) return null
    const [x, y] = whole
    free.get(s)!.push([x + 3 * s, y + 2 * s], [x, y + 2 * s], [x + 3 * s, y])
    return [x, y]
  }
  const give = (s: number, x: number, y: number): void => {
    const list = free.get(s)!
    if (s < LARGEST) {
      // Four free neighbours become one larger place.
      const bx = x - (x % (6 * s)),
        by = y - (y % (4 * s))
      const others = [
        [bx, by],
        [bx + 3 * s, by],
        [bx, by + 2 * s],
        [bx + 3 * s, by + 2 * s],
      ].filter((o) => o[0] !== x || o[1] !== y)
      const at = others.map((o) => list.findIndex((f) => f[0] === o[0] && f[1] === o[1]))
      if (at.every((a) => a >= 0)) {
        for (const a of at.sort((p, q) => q - p)) list.splice(a, 1)
        return give(s * 2, bx, by)
      }
    }
    list.push([x, y])
  }
  const texels = () => [...free].reduce((sum, [s, l]) => sum + l.length * 6 * s * s, 0)
  return { take, give, texels }
}

/** Cell size that gives a stone this wide on screen about one texel a pixel. */
export function fitting(pixels: number) {
  let s = SMALLEST
  while (s < LARGEST && s < pixels * 0.75) s *= 2
  return s
}
/** Sides that a camera may see, one bit each: +x -x +y -y +z -z. Parts of a side
 * lean outwards, so it can show from a little behind its own plane too. */
export function facing(eye: readonly number[], box: readonly number[]) {
  let sides = 0
  for (let a = 0; a < 3; a++) {
    const lean = box[a]! + 0.35 * Math.hypot(eye[(a + 1) % 3]!, eye[(a + 2) % 3]!)
    if (eye[a]! > -lean) sides |= 1 << (2 * a)
    if (eye[a]! < lean) sides |= 2 << (2 * a)
  }
  return sides
}

export type Tiles = Map<number, readonly { box: readonly [number, number, number] }[]>
type Room = ReturnType<typeof room>
/** Keeps the patches, in two pages or more. `show` is told whenever the row of a
 * stone changes. */
export function plan(wide: number, high: number, tiles: Tiles, show: (h: Held) => void) {
  const pages = Array.from({ length: wide * high }, (_, i) => [i % wide, Math.floor(i / wide)] as const)
  if (pages.length < 2) throw new Error('the rock texture needs two pages or more')
  const aside = Math.max(1, Math.round(pages.length / 6))
  const low = room(pages.slice(-aside)),
    main = room(pages.slice(0, -aside))
  const space = main.texels(),
    kept = 6 * KEPT * KEPT,
    homes = low.texels() / kept
  /** Small patches that found no room in the page set aside. */
  const guests = new Set<Patch>()
  const held = new Map<string, Held>()
  let now = 0
  /** How far sizes shrink to fit, from 1 down. */
  let part = 1
  // This frame: stones by size on screen, how far `next` has come with them, and
  // the smallest patch for which there was no room.
  let line: Held[] = []
  let step = 0,
    at = 0,
    full = Infinity

  const publish = (h: Held) => {
    const p = h.sharp ?? h.small
    if (p !== h.shown) {
      h.shown = p
      show(h)
    }
  }
  const lose = (h: Held, p: Patch) => {
    ;(p === h.small && !guests.delete(p) ? low : main).give(p.s, p.x, p.y)
    if (p === h.small) h.small = null
    if (p === h.sharp) h.sharp = null
    if (p === h.next) h.next = null
  }
  const forget = (id: string, h: Held) => {
    for (const p of [h.small, h.sharp, h.next]) if (p) lose(h, p)
    held.delete(id)
    publish(h)
  }
  const seen = (h: Held) => h.asked === now
  /** Whether `p` may make way for a patch of `h`, a small one if `small`. */
  const yields = (o: Held, p: Patch, h: Held, small: boolean) => {
    if (!seen(o)) return true
    if (p === o.small) return false
    if (small) return true
    return o !== h && (p.s > o.wants || o.pixels * 1.5 < h.pixels)
  }
  /** What is lost with `p`: least for what is out of sight for longest. */
  const worth = (o: Held, p: Patch) =>
    seen(o) ? (p.s > o.wants ? 1 : 2) + o.pixels / (1 + o.pixels) : -(now - o.asked)

  /** Finds a place, if need be at the cost of patches that may make way. */
  const place = (from: Room, s: number, h: Held, small: boolean): Patch | null => {
    const spot = from.take(s)
    if (spot) return { x: spot[0], y: spot[1], s, ready: 0 }
    // For each place of this size: who is in it, and the most that is lost.
    const places = new Map<number, { cost: number; in: [Held, Patch][] }>()
    for (const o of held.values())
      for (const p of [o.small, o.sharp, o.next]) {
        if (!p || (from === low) !== (p === o.small && !guests.has(p))) continue
        const size = Math.max(s, p.s)
        const key = (p.y - (p.y % (2 * size))) * 65536 + p.x - (p.x % (3 * size))
        let one = places.get(key)
        if (!one) places.set(key, (one = { cost: -Infinity, in: [] }))
        one.in.push([o, p])
        one.cost = Math.max(one.cost, yields(o, p, h, small) ? worth(o, p) : Infinity)
      }
    let best: { cost: number; in: [Held, Patch][] } | null = null
    for (const one of places.values())
      if (one.cost < Infinity && (!best || one.cost < best.cost)) best = one
    if (!best) return null
    for (const [o, p] of best.in) {
      // Without its small patch a stone has nothing to fall back on.
      if (p === o.small) forget(`${o.tile}/${o.stone}`, o)
      else if (p === o.sharp || p === o.next) lose(o, p)
      publish(o)
    }
    const freed = from.take(s)
    return freed && { x: freed[0], y: freed[1], s, ready: 0 }
  }
  const missing = (h: Held, p: Patch) => h.faces & ~p.ready
  const cell = (h: Held, p: Patch): Cell => {
    const open = missing(h, p)
    return { stone: h, patch: p, side: 31 - Math.clz32(open & -open) }
  }
  const alive = ({ stone: h, patch: p }: Cell) => h.small === p || h.sharp === p || h.next === p
  /** Shows the sharper patch once all sides that can be seen are drawn. */
  const settle = (h: Held) => {
    const p = h.next
    if (!p || missing(h, p)) return false
    if (h.sharp) lose(h, h.sharp)
    h.sharp = p
    h.next = null
    publish(h)
    return true
  }

  const first = (h: Held): Cell | null => {
    if (!h.small) {
      h.small = place(low, KEPT, h, true)
      if (!h.small) {
        h.small = place(main, KEPT, h, true)
        if (h.small) guests.add(h.small)
      }
      if (!h.small) return null
      publish(h)
    }
    return missing(h, h.small) ? cell(h, h.small) : null
  }
  const turned = (h: Held) => (h.sharp && missing(h, h.sharp) ? cell(h, h.sharp) : null)
  const detail = (h: Held): Cell | null => {
    // It may have turned since: then no side is left to draw.
    settle(h)
    const p = h.sharp ?? h.small
    if (!p) return null
    for (let s = h.wants; s > p.s && !h.next; s /= 2) {
      // What found no room for a larger stone finds none for this one.
      if (s >= full) continue
      h.next = place(main, s, h, false)
      if (!h.next) full = s
    }
    return h.next && cell(h, h.next)
  }

  return {
    held,
    /** Free texels. */
    texels: () => low.texels() + main.texels(),
    /** What the camera sees this frame. */
    look(all: readonly Seen[]) {
      now++
      line = []
      step = at = 0
      full = Infinity
      for (const v of all) {
        const box = tiles.get(v.tile)?.[v.stone]?.box
        if (!box) continue
        const id = `${v.tile}/${v.stone}`
        let h = held.get(id)
        if (!h) {
          h = {
            tile: v.tile,
            stone: v.stone,
            small: null,
            sharp: null,
            next: null,
            shown: null,
            wants: 0,
            pixels: 0,
            faces: 0,
            asked: 0,
          }
          held.set(id, h)
        }
        h.pixels = v.pixels
        h.faces = facing(v.eye, box)
        h.asked = now
        line.push(h)
      }
      line.sort((a, b) => b.pixels - a.pixels)
      // Shrink all alike until they fit. Some slack on both sides, so that sizes
      // do not go back and forth.
      const sum = (k: number) => {
        // Small patches that don't fit in the page set aside live here too.
        let n = Math.max(0, line.length - homes) * kept
        for (const h of line) {
          const s = fitting(h.pixels * k)
          if (s > KEPT) n += 6 * s * s
        }
        return n / space
      }
      while (part > 0.02 && sum(part) > 0.85) part *= 0.84
      while (part < 1 && sum(part / 0.84) < 0.75) part = Math.min(1, part / 0.84)
      for (const h of line) h.wants = fitting(h.pixels * part)
      // Records without a patch cost nothing to make again.
      for (const [id, h] of held) if (!seen(h) && !h.shown) held.delete(id)
    },
    /** The side to draw next, or null when all that is seen is sharp enough. */
    next(can: (h: Held) => boolean = () => true): Cell | null {
      // Something for every stone, then sides that came into view, then detail.
      for (; step < 3; step++, at = 0)
        for (; at < line.length; at++) {
          const h = line[at]!
          if (!can(h)) continue
          const c = [first, turned, detail][step]!(h)
          if (c) return c
        }
      return null
    },
    /** Whether this patch still belongs to its stone. It may go while it is drawn. */
    alive,
    /** Call when a side has been drawn. */
    drawn(c: Cell) {
      if (!alive(c)) return
      c.patch.ready |= 1 << c.side
      if (c.patch === c.stone.shown) show(c.stone)
      else settle(c.stone)
    },
    drop(tile: number) {
      for (const [id, h] of [...held]) if (h.tile === tile) forget(id, h)
    },
  }
}
