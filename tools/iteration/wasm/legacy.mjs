// Copied into a disposable lane after the measured edits, then discovered
// and run with Node's standard test runner against real Worker observations.
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { deepStrictEqual } from 'node:assert'

test('legacy consumer assumes zero actuator latency', () => {
  const { requested, observed } = JSON.parse(readFileSync('legacy-result.json', 'utf8'))
  deepStrictEqual(observed.events[0], [requested.start_us, 'start'])
})
