// Bookkeeping of the flakes, without any drawing, so that it can be tested.

/** Nested boxes of flakes around the lens, metres across. Equal numbers in
 * each fill the picture evenly from arm's length to the far haze. */
export const shells = [7, 21, 63] as const
/** Seconds after which every flake is back where it was. */
export const period = 1260
const perShell = 18000

type Strengths = { rain: number; snow: number; drift: number; amount: number }
/** How many flakes to draw. */
export const share = (s: Strengths) =>
  s.amount > 0.002 ? Math.round(perShell * Math.min(1, s.rain + s.snow + s.drift) ** 0.8) * shells.length : 0

const wrap = (x: number, size: number) => x - Math.floor(x / size) * size
/** Place of the lens among the flakes of each shell. Wrapped here, because
 * single precision is too coarse for flakes far from the origin. */
export function places(at: readonly number[], run: readonly number[], out: number[]) {
  shells.forEach((size, i) => {
    for (let k = 0; k < 3; k++) out[3 * i + k] = wrap(at[k] - run[k], size)
  })
  return out
}
