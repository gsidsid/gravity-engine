import type { StationBox } from '../../simulation/sites'

// Shared geometry contract with settlement/.../junctions/cable.rs.
// Along is metres from the first street, not from the cable drum.
export const approach = 16
export const head = 32
export const pile = 320
export const halfWidth = 4.55
export const centre = 22
export const lane = 2.085

export function isCable(run: number, rise: number, width: number) {
  return width === halfWidth && run >= 196 && run <= 1600 && rise <= 280 && rise <= 0.61 * (run - 2 * head)
}

export function line(row: readonly number[]) {
  const [x, y, z, bx, by, bz] = row
  const run = Math.hypot(bx - x, bz - z)
  const s = (bx - x) / run,
    c = (bz - z) / run
  const length = run - 2 * head,
    rise = by - y
  const sag = length * 0.029,
    height = 48 + sag
  const rope = (along: number) => {
    const t = Math.max(0, Math.min(1, (along - head) / length))
    return y + 48 + rise * t + sag * (1 - 2 * t) ** 2
  }
  return { x, y, z, bx, by, bz, s, c, run, length, rise, sag, height, rope }
}
export type Line = ReturnType<typeof line>

/** Match the Rust roof boxes at both terminals and all the way along
 * the haul. The lower surface encloses the suspended cabins. */
export function* cableBoxes(q: Line): Generator<StationBox> {
  const { x, y, z, by, c, s, length, run, rope } = q
  const box = (a: number, b: number, bottom: number, top: number): StationBox => {
    const t = (a + b) * 0.5
    return [x + s * t, z + c * t, halfWidth, (b - a) * 0.5, bottom, top - bottom, c, s]
  }
  yield box(-halfWidth, approach, y - 2, y + 4.4)
  yield box(approach, head, y - pile, rope(0) + 6.4)
  yield box(run - head, run - approach, by - pile, rope(run) + 6.4)
  yield box(run - approach, run + halfWidth, by - 2, by + 4.4)
  const n = Math.ceil(length / 64)
  let a = head
  for (let i = 1; i <= n; i++) {
    const b = head + (length * i) / n
    const u = rope(a),
      v = rope(b)
    // The cable can have an interior low point. Bound chord error
    // on each short interval in addition to the basket envelope.
    yield box(a, b, Math.min(u, v) - 10 - q.sag / (n * n), Math.max(u, v) + 1.25)
    a = b
  }
}
