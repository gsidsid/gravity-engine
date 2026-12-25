// Compare the ten-minute flight in apps/host/tests/ten-minutes.ts as the browser
// flew it with the same request answered by gravity-predict.
import assert from 'node:assert/strict'

// Section 14.1 of the specification.
export const LIMIT = { positionM: 1, velocityMS: 0.01 }
const EXACT = ['at_us', 'frame', 'fuel_mg', 'spent_mg', 'firing', 'planned', 'records']
const dist = (a, b) => Math.hypot(...a.map((x, i) => x - b[i]))

/** Throws unless both flights agree. Returns the largest errors for the report. */
export function compareTenMinutes(native, browser) {
  const [ours, theirs] = [native, browser].map((answer) => answer.trace.readings.map((r) => r.own))
  assert.equal(theirs.length, ours.length)
  const error = { positionM: 0, velocityMS: 0 }
  ours.forEach((own, i) => {
    for (const key of EXACT) assert.deepEqual(theirs[i][key], own[key], `${key} in reading ${i}`)
    error.positionM = Math.max(error.positionM, dist(theirs[i].position_m, own.position_m))
    error.velocityMS = Math.max(error.velocityMS, dist(theirs[i].velocity_m_s, own.velocity_m_s))
  })
  const seconds = Number(BigInt(ours.at(-1).at_us) - BigInt(ours[0].at_us)) / 1e6
  const burns = ours.flatMap((own) => own.records).filter((r) => r.state === 'FINISHED').length
  assert.equal(seconds, 600)
  assert.equal(burns, 2, 'both burns must finish')
  assert.ok(
    error.positionM <= LIMIT.positionM && error.velocityMS <= LIMIT.velocityMS,
    'ten-minute flight: ' + JSON.stringify(error),
  )
  return { seconds, burns, readings: ours.length, spentMg: ours.at(-1).spent_mg, error }
}
