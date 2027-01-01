import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { gunzipSync } from 'node:zlib'
import { pathReference } from './light-oracle.mjs'

test('historical lighting controls require a measured adapter and browser', () => {
  const browser = '161.0.8219.4'
  const swift = { vendor: 'google', architecture: 'swiftshader', browser, platform: 'linux', arch: 'x64' }
  const m4 = { vendor: 'apple', architecture: '', browser, platform: 'darwin', arch: 'arm64',
    cpu: 'Apple M4 (Virtual)', software: false }
  assert.equal(pathReference(swift), 'swiftshader')
  assert.equal(pathReference(m4), 'm4')
  for (const other of [{ ...m4, cpu: 'Apple M1' }, { ...m4, architecture: 'unknown' },
    { ...m4, browser: '162.0.0.1' }, { ...m4, software: true }, { ...swift, architecture: '' }, { ...swift, vendor: 'intel' },
    { ...swift, platform: 'darwin' }, { ...swift, arch: 'arm64' }, { ...swift, browser: '161.0.0.0' }])
    assert.equal(pathReference(other), undefined)
})

test('the raster recordings include all views and the three incident gather inputs', () => {
  const frame = 18 * 13 * 4
  for (const suffix of ['', '.m4']) for (const [stage, size] of [['trace', 5 * 3], ['gather', 9 * 6]]) {
    const file = new URL('./baselines/light/' + stage + suffix + '.f32.gz', import.meta.url)
    const bytes = gunzipSync(readFileSync(file))
    assert.equal(bytes.byteLength, size * frame * Float32Array.BYTES_PER_ELEMENT, file.pathname)
    const values = new Float32Array(bytes.buffer, bytes.byteOffset, size * frame)
    assert(values.every(Number.isFinite), file.pathname)
  }
})
