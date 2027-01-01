import assert from 'node:assert/strict'
import test from 'node:test'
import { random } from '../src/sandbox/land/field.ts'

test('terrain sampling preserves the original modulo sequence across signed, fractional and wrapping seeds', () => {
  const modulus = 2147483647
  const seeds = [0, -0, 1, -1, 4101, -456.25, 1.5, NaN, Infinity, -Infinity,
    modulus - 2, modulus - 1, modulus, modulus + 1, 2 ** 32 - 1, 2 ** 32, Number.MAX_SAFE_INTEGER]
  let wraps = 0
  for (const seed of seeds) {
    const next = random(seed)
    let value = ((seed >>> 0) % 2147483646) + 1
    for (let i = 0; i < 65536; i++) {
      const product = value * 16807
      value = product % modulus
      if (value < Math.floor(product / (modulus + 1))) wraps++
      const actual = next()
      if (actual !== value / modulus) assert.fail('Sample ' + i + ' diverged for seed ' + seed)
    }
  }
  assert.ok(wraps > 0, 'Also exercise the final subtraction')
})
