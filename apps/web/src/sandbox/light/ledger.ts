// Which pieces of the ground the snow sheets hold, and what to work out next.
// Kept apart from the renderer so that it runs in a plain test.

export const sheets = {
  /** texels across, metres per texel, texels per piece */
  near: { size: 2048, texel: 1 / 16, piece: 256 },
  wide: { size: 1024, texel: 0.5, piece: 128 },
} as const
export type Sheet = { size: number; texel: number; piece: number }
/** Largest thickness the frame looks for, as a multiple of the open depth. */
export const bankLimit = 3.2

export type Piece = { x: number; z: number }
/** Pieces that a sheet should hold around a point: all of them for heights,
 * and the inner ones, whose neighbours are known too, for snow. */
export function wanted({ size, texel, piece }: Sheet, x: number, z: number) {
  const n = size / piece,
    metres = piece * texel,
    x0 = Math.round(x / metres) - n / 2,
    z0 = Math.round(z / metres) - n / 2
  const all: (Piece & { inner: boolean; far: number })[] = []
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++)
      all.push({
        x: x0 + i,
        z: z0 + j,
        inner: i > 0 && j > 0 && i < n - 1 && j < n - 1,
        far: Math.hypot((x0 + i + 0.5) * metres - x, (z0 + j + 0.5) * metres - z),
      })
  return all.sort((a, b) => a.far - b.far)
}
export const slotOf = ({ size, piece }: Sheet, p: Piece) => {
  const n = size / piece
  return { i: ((p.x % n) + n) % n, j: ((p.z % n) + n) % n }
}

type Held = Piece & { bed: number }
type Writer = {
  trace(p: Piece): void
  working?: Piece
  /** The encoded deposit revision, or undefined while a stripe is pending. */
  settle(p: Piece): number | undefined
}
/** Which piece of the world each place of a treadmill sheet holds. */
export class Ledger {
  readonly heights = new Map<number, Piece>()
  readonly beds = new Map<number, Held>()
  readonly sheet: Sheet
  /** Unwrapped low corner in piece coordinates, then two 18-bit masks for
   * the six by six inner pieces. Each number fits exactly in a shader float. */
  readonly tiles: [number, number, number, number] = [0, 0, 0, 0]
  /** Current footprints, excluding the beds still cached across a jump. */
  active = 0
  missing = 0
  waiting = 0
  private complete?: number
  constructor(sheet: Sheet) {
    this.sheet = sheet
  }
  private key(p: Piece) {
    const { i, j } = slotOf(this.sheet, p)
    return i + j * (this.sheet.size / this.sheet.piece)
  }
  known(p: Piece) {
    const h = this.heights.get(this.key(p))
    return !!h && h.x === p.x && h.z === p.z
  }
  settled(p: Piece, bed: number) {
    const h = this.beds.get(this.key(p))
    return !!h && h.x === p.x && h.z === p.z && h.bed === bed
  }
  hide() {
    this.complete = undefined
    this.active = this.missing = this.waiting = 0
    this.tiles.fill(0)
  }
  clear() {
    this.hide()
    this.heights.clear()
    this.beds.clear()
  }
  /** The most useful next steps: nearest first, heights before snow. */
  next(x: number, z: number, bed: number, traces: number, settles: number, writer?: Writer) {
    const metres = this.sheet.piece * this.sheet.texel
    const left = Math.round(x / metres) - 3, top = Math.round(z / metres) - 3
    // Once full, masking and sorting an unchanged window would cost work
    // every frame, even on a paused flight.
    if (this.complete === bed && this.tiles[0] === left && this.tiles[1] === top)
      return { trace: [], settle: [] }
    const all = wanted(this.sheet, x, z)
    const missing = all.filter((p) => !this.known(p))
    const trace = missing.slice(0, traces)
    this.missing = missing.length - trace.length
    for (const p of trace) {
      writer?.trace(p)
      const slot = this.key(p)
      this.beds.delete(slot)
      this.heights.set(slot, { x: p.x, z: p.z })
    }
    const around = (p: Piece) => {
      for (let j = -1; j <= 1; j++)
        for (let i = -1; i <= 1; i++) if (!this.known({ x: p.x + i, z: p.z + j })) return false
      return true
    }
    const supported = all.filter((p) => p.inner && around(p))
    const jobs = supported.filter((p) => !this.settled(p, bed))
    const working = writer?.working
    if (working) {
      const i = jobs.findIndex(p => p.x === working.x && p.z === working.z)
      if (i > 0) jobs.unshift(...jobs.splice(i, 1))
    }
    const settle = []
    for (const p of jobs.slice(0, settles)) {
      const revision = writer ? writer.settle(p) : bed
      if (revision === undefined) break
      this.beds.set(this.key(p), { x: p.x, z: p.z, bed: revision })
      settle.push(p)
    }
    // Keep the last deposit during a change of depth, but only while the bed
    // and all the heights that the shader samples still belong to this place.
    this.tiles[0] = left
    this.tiles[1] = top
    this.tiles[2] = this.tiles[3] = 0
    this.active = 0
    let ready = 0
    for (const p of supported) {
      const held = this.beds.get(this.key(p))
      if (held?.x !== p.x || held.z !== p.z) continue
      this.active++
      if (held.bed === bed) ready++
      const bit = (p.z - top) * 6 + (p.x - left)
      this.tiles[bit < 18 ? 2 : 3] |= 1 << (bit % 18)
    }
    this.waiting = supported.length - ready
    this.complete = ready === 36 ? bed : undefined
    return { trace, settle }
  }
}
