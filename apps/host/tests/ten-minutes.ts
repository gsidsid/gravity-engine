import type { Cut } from '../sdk/channel.js'
import { forecast, type Plan, type Stage } from '../sdk/flight.js'

/** A ten-minute flight with two burns, read every ten seconds. The browser and
 * the native program both fly it. apps/web/scripts/ten-minutes.mjs compares them. */
export function tenMinutes(cut: Cut, id: bigint) {
  const at = cut.frame.atUs
  // Neither burn starts or ends on a tick or on a reading.
  const plan: Plan = {
    id: 'ten-minutes',
    legs: [
      {
        id: 'depart',
        startUs: at + 5_000_003n,
        durationUs: 20_300_011n,
        axis: [0, 1, 0],
        throttlePpm: 1_000_000,
        reserveMg: 1n,
      },
      {
        id: 'turn',
        startUs: at + 303_000_007n,
        durationUs: 15_700_013n,
        axis: [0, 0, 1],
        throttlePpm: 700_001,
        reserveMg: 1n,
      },
    ],
  }
  const stages: Stage[] = [{ atUs: at, edit: { op: 'schedule', plan } }]
  for (let i = 1n; i <= 60n; i++) stages.push({ atUs: at + i * 10_000_000n })
  return forecast(cut, id, stages)
}
