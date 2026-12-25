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
/** Which piece of the world each place of a treadmill sheet holds. */
export class Ledger {
  readonly heights = new Map<number, Piece>()
  readonly beds = new Map<number, Held>()
  readonly sheet: Sheet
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
  clear() {
    this.heights.clear()
    this.beds.clear()
  }
  /** The most useful next steps: nearest first, heights before snow. */
  next(x: number, z: number, bed: number, traces: number, settles: number) {
    const all = wanted(this.sheet, x, z)
    const trace = all.filter((p) => !this.known(p)).slice(0, traces)
    for (const p of trace) this.heights.set(this.key(p), { x: p.x, z: p.z })
    const around = (p: Piece) => {
      for (let j = -1; j <= 1; j++)
        for (let i = -1; i <= 1; i++) if (!this.known({ x: p.x + i, z: p.z + j })) return false
      return true
    }
    const settle = all.filter((p) => p.inner && !this.settled(p, bed) && around(p)).slice(0, settles)
    for (const p of settle) this.beds.set(this.key(p), { x: p.x, z: p.z, bed })
    return { trace, settle }
  }
}
