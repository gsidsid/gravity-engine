// Which stone gets which part of the shared rock texture, and what is drawn
// next. Numbers only, no graphics: rockcache.ts does the drawing.
//
// A patch holds the six sides of one stone, 3 x 2 square cells of `s` texels.
// A page holds one patch of the largest size, or four of half that size, and
// so on down, so freed room always fits something again.

export const LARGEST = 512
export const SMALLEST = 16
/** What a stone gets first, so that something shows at once. */
const QUICK = 64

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
  /** What the picture uses, and the sharper patch that is being drawn. */
  shown: Patch | null
  next: Patch | null
  pixels: number
  /** The sides that the camera can see. */
  faces: number
  asked: number
}

/** Free places in the texture, for each size. */
export function room(wide: number, high: number) {
  const free = new Map<number, [number, number][]>()
  for (let s = LARGEST; s >= SMALLEST; s /= 2) free.set(s, [])
  for (let j = high - 1; j >= 0; j--)
    for (let i = wide - 1; i >= 0; i--) free.get(LARGEST)!.push([i * 3 * LARGEST, j * 2 * LARGEST])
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
/** Keeps the patches. `show` is told whenever the row of a stone changes. */
export function plan(wide: number, high: number, tiles: Tiles, show: (h: Held) => void) {
  const spots = room(wide, high)
  const held = new Map<string, Held>()
  let now = 0
  const free = (p: Patch | null) => p && spots.give(p.s, p.x, p.y)
  const forget = (id: string, h: Held) => {
    free(h.shown)
    free(h.next)
    h.shown = h.next = null
    held.delete(id)
    show(h)
  }
  /** Finds room for a patch. A full texture gives up the place whose stones
   * matter least, and only if all of them matter less than this one. */
  const place = (s: number, h: Held): Patch | null => {
    const here = (at: [number, number]) => ({ x: at[0], y: at[1], s, ready: 0 })
    const spot = spots.take(s)
    if (spot) return here(spot)
    // For each place of this size: who is in it, and who of them matters most.
    const places = new Map<number, { most: Held; ids: Set<string> }>()
    for (const [id, o] of held)
      for (const p of [o.shown, o.next]) {
        if (!p) continue
        const size = Math.max(s, p.s)
        const key = (p.y - (p.y % (2 * size))) * 65536 + p.x - (p.x % (3 * size))
        const one = places.get(key)
        if (!one) places.set(key, { most: o, ids: new Set([id]) })
        else {
          one.ids.add(id)
          if (o === h || (one.most !== h && less(one.most, o))) one.most = o
        }
      }
    let best: { most: Held; ids: Set<string> } | null = null
    for (const one of places.values())
      if (one.most !== h && less(one.most, best ? best.most : h)) best = one
    if (!best) return null
    for (const id of best.ids) forget(id, held.get(id)!)
    const freed = spots.take(s)
    return freed && here(freed)
  }
  // Out of sight for longest goes first, then the smallest on screen.
  const less = (a: Held, b: Held) =>
    a.asked !== b.asked ? a.asked < b.asked : a.pixels * 1.5 < b.pixels
  return {
    held,
    spots,
    /** What the camera sees this frame. */
    look(seen: readonly Seen[]) {
      now++
      for (const v of seen) {
        const box = tiles.get(v.tile)?.[v.stone]?.box
        if (!box) continue
        const id = `${v.tile}/${v.stone}`
        let h = held.get(id)
        if (!h)
          held.set(
            id,
            (h = {
              tile: v.tile,
              stone: v.stone,
              shown: null,
              next: null,
              pixels: 0,
              faces: 0,
              asked: 0,
            }),
          )
        h.pixels = v.pixels
        h.faces = facing(v.eye, box)
        h.asked = now
      }
      // Records without a patch cost nothing to make again.
      for (const [id, h] of held) if (h.asked < now && !h.shown && !h.next) held.delete(id)
    },
    /** The side to draw next, or null when all that is seen is sharp enough. */
    next(can: (h: Held) => boolean = () => true): Cell | null {
      const wanted: [number, Held][] = []
      for (const h of held.values()) {
        if (h.asked < now || !can(h)) continue
        const wants = fitting(h.pixels),
          p = h.next ?? h.shown
        const open = p ? h.faces & ~p.ready : 0
        // Nothing yet comes before anything, then large on screen before small.
        if (!h.shown) wanted.push([1e6 + h.pixels, h])
        else if (open || h.next) wanted.push([h.pixels, h])
        else if (wants > h.shown.s) wanted.push([h.pixels * 0.99, h])
      }
      wanted.sort((a, b) => b[0] - a[0])
      for (const [, h] of wanted) {
        const wants = fitting(h.pixels)
        let p = h.next ?? h.shown
        if (!p) {
          p = place(Math.min(wants, QUICK), h)
          if (!p) continue
          h.shown = p
        } else if (!h.next && !(h.faces & ~p.ready)) {
          let s = wants
          let better: Patch | null = null
          for (; s > p.s && !better; s /= 2) better = place(s, h)
          if (!better) continue
          h.next = p = better
        }
        const open = h.faces & ~p.ready
        if (!open) {
          done(h, p)
          continue
        }
        for (let side = 0; side < 6; side++) if (open & (1 << side)) return { stone: h, patch: p, side }
      }
      return null
    },
    /** Whether this patch still belongs to its stone. It may go while it is drawn. */
    alive,
    /** Call when a side has been drawn. */
    drawn(c: Cell) {
      if (!alive(c)) return
      c.patch.ready |= 1 << c.side
      done(c.stone, c.patch)
    },
    drop(tile: number) {
      for (const [id, h] of [...held]) if (h.tile === tile) forget(id, h)
    },
  }
  function alive(c: Cell) {
    return c.stone.shown === c.patch || c.stone.next === c.patch
  }
  function done(h: Held, p: Patch) {
    if (p === h.shown) show(h)
    else if (!(h.faces & ~p.ready)) {
      free(h.shown)
      h.shown = p
      h.next = null
      show(h)
    }
  }
}
