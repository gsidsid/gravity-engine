import { noise } from './water.ts'

// Frost on a cold pane. It starts where the pane is coldest or dirty: along
// the seals, at scratches and at dust. From there grains push over the glass,
// each in its own wandering direction, until they meet another grain. The map
// holds the moment at which ice reaches a spot, so that one number per tick
// makes the frost creep in or draw back. Nothing in it is mirrored or tiled.

export const columns = 960
export const rows = 540
/** Red 1 stands for this moment. Up to 1 the pane can freeze; the rest is heated. */
export const span = 1.6
/** Share of the pane that lies under ice in the hardest frost. */
const reach = 0.6

export type Hairline = { x: number; y: number; angle: number; length: number }
/** Fine scratches, in shares of the pane's width and height. Lengths are shares of the width. */
export function hairlines(): Hairline[] {
  const r = noise(7710293)
  return Array.from({ length: 360 }, () => ({
    x: r(),
    y: r(),
    angle: 2 * Math.PI * r(),
    length: (1 + r() ** 7 * 119) / 1920,
  }))
}

export type Rime = {
  /** Red: moment of freezing over `span`. Green: how thick the fibre is. */
  texels: Uint8Array
  /** Moment at which ice reaches a spot. x and y run from 0 to 1, from the upper left. */
  at(x: number, y: number): number
}

const smooth = (x: number) => x * x * (3 - 2 * x)

/** Smooth noise from 0 to 1 whose lattice doesn't repeat within the pane. */
function clouds(seed: number) {
  const r = noise(seed)
  const lattice = Float32Array.from({ length: 65536 }, r)
  return (x: number, y: number) => {
    const i = Math.floor(x)
    const j = Math.floor(y)
    const u = smooth(x - i)
    const v = smooth(y - j)
    const at = (a: number, b: number) => lattice[(a + b * 181) & 65535]
    const top = at(i, j) + (at(i + 1, j) - at(i, j)) * u
    const low = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * u
    return top + (low - top) * v
  }
}

/** Half the distance between the pillars at a height, in pane heights. */
const pillar = (y: number) => 0.596 - 0.335 * Math.min(1, Math.max(0, (y - 0.08) / 0.63))

/** Distance to the nearest seal, in pane heights. The heater wins with distance. */
function inside(x: number, y: number) {
  const across = Math.abs(x - 0.5) * (16 / 9)
  const slant = Math.abs(across - pillar(y)) * 0.87
  return Math.min(slant, Math.abs(y - 0.075), Math.abs(y - 0.72), Math.abs(0.886 - across))
}

/** Works in short steps. Every `yield` is a place to give the frame back. */
export function* freeze(): Generator<void, Rime> {
  const cells = columns * rows
  const time = new Float32Array(cells).fill(Infinity)
  const heading = new Float32Array(cells)
  // What a strand hands on to the ice that grows from it: how fast it pushes
  // ahead and how thick it is. That draws the fibres.
  const vigour = new Float32Array(cells)
  const body = new Float32Array(cells)
  const random = noise(550127)
  const broad = clouds(91)
  const uneven = clouds(1207)

  // A ring of buckets keeps the front sorted closely enough and never sorts.
  const width = 0.5
  const buckets: number[][] = Array.from({ length: 2048 }, () => [])
  let waiting = 0
  const offer = (cell: number, when: number, angle: number, push: number, thick: number) => {
    if (when >= time[cell]) return
    time[cell] = when
    heading[cell] = angle
    vigour[cell] = push
    body[cell] = thick
    buckets[Math.floor(when / width) & 2047].push(cell)
    waiting++
  }
  const start = (x: number, y: number, when: number, angle: number) => {
    const i = Math.round(x * columns)
    const j = Math.round(y * rows)
    if (i < 0 || j < 0 || i >= columns || j >= rows) return
    offer(i + j * columns, when, angle, 0.6 + 0.8 * random(), random())
  }

  // Seals leak heat unevenly: some lengths freeze early and others hardly.
  const seal = (x: number, y: number, inward: number) => {
    const leak = broad(x * 13, y * 8 + 40) * 0.65 + broad(x * 47, y * 27) * 0.35
    start(x, y, 4 + 130 * leak * leak + 30 * random(), inward + 1.9 * (random() - 0.5))
  }
  for (let i = 0; i < columns; i++) {
    const x = i / columns
    seal(x, 0.075, Math.PI / 2)
    seal(x, 0.72, -Math.PI / 2)
  }
  for (let j = 40; j < 390; j++) {
    const y = j / rows
    for (const side of [-1, 1]) {
      const x = 0.5 + (side * pillar(y)) / (16 / 9)
      seal(x - side * 0.012, y, side > 0 ? Math.PI : 0)
      seal(x + side * 0.012, y, side > 0 ? 0 : Math.PI)
      seal(0.5 + side * 0.498, y, side > 0 ? Math.PI : 0)
    }
  }
  yield
  for (const line of hairlines()) {
    if (line.length < 0.008) continue
    const when = 40 + 700 * inside(line.x, line.y) + 60 * random()
    for (let s = 0; s < line.length; s += 1 / columns) {
      const x = line.x + Math.cos(line.angle) * s
      const y = line.y + (Math.sin(line.angle) * s * 16) / 9
      start(x, y, when + 25 * random(), line.angle + (random() < 0.5 ? 1 : -1) * (0.7 + 0.9 * random()))
    }
  }
  yield
  // Dust and skin oil. Near the cold frame most specks freeze over, further in
  // few do. Dirty stretches turn grainy, clean ones leave room for feathers.
  for (let i = 0; i < 60000; i++) {
    if (i % 4000 === 0) yield
    const x = random()
    const y = random()
    if (random() > 1.7 * broad(x * 9 + 70, y * 5) - 0.35) continue
    start(x, y, 12 + 900 * inside(x, y) * (0.35 + random()) + 60 * random(), 2 * Math.PI * random())
  }

  const steps: [number, number, number, number][] = []
  for (let y = -2; y <= 2; y++)
    for (let x = -2; x <= 2; x++)
      if ((x || y) && (Math.max(Math.abs(x), Math.abs(y)) === 1 || Math.abs(x * y) === 2))
        steps.push([x, y, Math.hypot(x, y), Math.atan2(y, x)])
  const open = new Uint8Array(cells)
  let turn = 0
  for (let slot = 0; waiting; slot++) {
    const bucket = buckets[slot & 2047]
    for (let k = 0; k < bucket.length; k++) {
      const cell = bucket[k]
      waiting--
      if (open[cell]) continue
      open[cell] = 1
      if (++turn % 6000 === 0) yield
      const x = cell % columns
      const y = (cell - x) / columns
      const now = time[cell]
      // A tip wanders. Now and then a new grain sets off to one side.
      let angle = heading[cell] + 0.3 * (random() - 0.5)
      let push = vigour[cell] * (0.93 + 0.14 * random()) + 0.012
      let thick = body[cell] + 0.16 * (random() - 0.5)
      if (random() < 0.13) {
        angle += (random() < 0.5 ? -1 : 1) * (0.45 + 1.1 * random())
        push = 0.35 + 1.1 * random()
        thick = 0.5 * thick + 0.5 * random()
      }
      push = Math.min(1.9, Math.max(0.25, push))
      thick = Math.min(1, Math.max(0, thick))
      const warm = 1 / (1 + 7 * inside(x / columns, y / rows))
      const ease = warm * (0.3 + 0.9 * uneven(x * 0.045, y * 0.045) + 0.7 * uneven(x * 0.19 + 60, y * 0.19))
      for (const [dx, dy, far, way] of steps) {
        const i = x + dx
        const j = y + dy
        if (i < 0 || j < 0 || i >= columns || j >= rows) continue
        const next = i + j * columns
        if (open[next]) continue
        const along = Math.max(0, Math.cos(way - angle))
        const speed = ease * push * (0.13 + along * along * along * along)
        // Nothing may skip a whole turn of the ring.
        offer(next, now + Math.min(300, far / speed), angle, push, thick)
      }
    }
    bucket.length = 0
  }
  yield

  // Turn time into the share of the pane that is frozen by then. In the
  // hardest frost the heater still keeps the rest clear.
  const last = 4000
  const count = new Float64Array(last)
  for (let j = 42; j < 388; j++) {
    if (j % 40 === 0) yield
    for (let i = 0; i < columns; i++) count[Math.min(last - 1, Math.floor(time[i + j * columns] * 2))]++
  }
  for (let i = 1; i < last; i++) count[i] += count[i - 1]
  yield

  const texels = new Uint8Array(cells * 4)
  for (let cell = 0; cell < cells; cell++) {
    if (cell % 20000 === 0) yield
    const x = cell % columns
    const y = (cell - x) / columns
    const slot = Math.min(last - 1, time[cell] * 2)
    const low = Math.floor(slot)
    const before = low ? count[low - 1] : 0
    const share = (before + (count[low] - before) * (slot - low)) / count[last - 1]
    const lumps = uneven(x * 0.028 + 11, y * 0.028)
    texels[cell * 4] = Math.min(255, Math.max(1, Math.round((share / reach / span) * 255)))
    texels[cell * 4 + 1] = Math.round(255 * (0.7 * body[cell] + 0.3 * lumps))
    texels[cell * 4 + 3] = 255
  }
  return {
    texels,
    at(x, y) {
      const i = Math.min(columns - 1, Math.max(0, Math.floor(x * columns)))
      const j = Math.min(rows - 1, Math.max(0, Math.floor(y * rows)))
      return (texels[(i + j * columns) * 4] / 255) * span
    },
  }
}
