import { timetable, type Checkpoint } from './schedule'
import type { Motion, Pose } from './fabrication'

/** A cold-chain manifest travels the landside lane southbound on BOTH
 * sides of the runway. Its return flight crews use the faster inside
 * lane. Checkpoint positions denote vehicle centres while stopped. */
export function expressConvoy(side: number) {
  const road = { x: side * 116, z: 0, width: 20, depth: 1480, radius: 20, y: 0.093 }
  const speed = side === 1 ? 8.913 : 8.626
  const stations: Checkpoint[] = []
  // z, speed at station, cruise to the next station, dwell at station
  const orders = [
    [-1411, 4.3, 5.71],
    [-1265, 3.28, 5.34],
    [-851, 0, 4.94, 1.27],
    [-623, 4.76, 5.19],
    [-448, 3.11, 5.29],
    [-28, 0, 5.56, 1.42],
    [146, 4.8, 5.08],
    [386, 3.64, 4.99],
    [796, 0, 5.27, 1.13],
    [1209, 3.67, 5.19],
    [1413, 4.3],
  ] as const
  const outer = side > 0 ? 0 : 2
  for (let i = 0; i < orders.length; i++) {
    const [z, at, , dwell] = orders[i]
    const cruise = orders[side > 0 ? i - 1 : i]?.[2]
    stations.push({ leg: outer, at: 1460 + side * z, speed: at, cruise, dwell })
  }
  for (const z of [-1240, -422, 411, 1236]) {
    stations.push({ leg: outer === 0 ? 2 : 0, at: 1460 - side * z, speed: 5.41 })
  }
  const clock = timetable(road, speed, stations)
  // The smallest headway keeps two loaded vehicles separated through
  // the longest dwell. Acceleration a at both ends leaves at least
  // a * (headway - dwell)^2 / 4 m between centres about the stop.
  const count = 119
  const gap = 7.29
  const excess = clock.period - count * gap
  if (excess < 0) throw new Error('Insufficient recovery time for the cold-chain convoy')
  const weight = Array.from({ length: count }, (_, i) => {
    const j = i + 12 + (side > 0 ? 9 : 0)
    return (j % 11 === 0 ? 26 : j % 7 === 2 ? 12 : 1) + 0.94 * Math.sin(2.341 * j)
  })
  const total = weight.reduce((a, b) => a + b, 0)
  let cursor = side > 0 ? 1.24 : 4.71
  const entries = weight.map((w) => {
    const offset = cursor
    cursor += gap + (excess * w) / total
    const at: Motion = (seconds: number): Pose => {
      const pose = clock.at(offset + seconds * side)
      if (side < 0) pose[3] = (pose[3] ?? 0) + 2
      return pose
    }
    return { at, odometer: clock.wheels(side, offset), offset }
  })
  // The scan heads and guide lamps run on the same absolute time base.
  // Work relative to the midpoint so a reversed lane needs no special
  // case for arrival versus departure.
  const inspection = clock.visits
    .filter((v) => v.checkpoint.dwell)
    .map((v) => {
      const centre = 0.5 * (v.arrival + v.departure)
      const [, , z] = clock.at(centre)
      const delta = (time: number) => {
        const target = centre - time * side
        const local = target - clock.period * Math.floor(target / clock.period)
        let lo = 0,
          hi = count
        while (lo < hi) {
          const mid = (lo + hi) >>> 1
          if (entries[mid].offset < local) lo = mid + 1
          else hi = mid
        }
        const a = lo > 0 ? entries[lo - 1].offset : entries[count - 1].offset - clock.period
        const b = lo < count ? entries[lo].offset : entries[0].offset + clock.period
        return side * (local - a < b - local ? a - local : b - local)
      }
      return { z, delta, centre, dwell: v.departure - v.arrival, side }
    })
  return { entries, period: clock.period, inspection }
}
export type Inspection = ReturnType<typeof expressConvoy>['inspection'][number]
