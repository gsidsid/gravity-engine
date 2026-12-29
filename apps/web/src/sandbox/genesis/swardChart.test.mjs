import assert from 'node:assert/strict'
import test from 'node:test'
import { root, child, exp, fractal } from './exact.ts'
import { individual, thrives } from './genome.ts'
import { palette } from './grow.ts'
import { turf } from './sward.ts'
import { chartAt } from './swardChart.ts'
import { patches, patchNoise } from './swardPatch.ts'

const seeds = [1, 1730561950, 3600923786, 0xffffffff]

test('chart traits match complete plants across 16 m boundaries and after eviction', () => {
  for (const seed of seeds) {
    const t = turf(root(seed))
    function check(x, z) {
      const cell = chartAt(t, x, z)
      const u = 16 * Math.floor(x / 16) + 8, v = 16 * Math.floor(z / 16) + 8
      for (const [name, group] of [['grass', t.grasses], ['moss', t.mosses], ['herb', t.herbs]]) {
        for (const [k, s] of group.entries()) {
          const g = individual(s, child(s.key, 999), u, v)
          const expected = { fresh: palette(g, child(s.key, 998)).leaf }
          if (name === 'grass')
            for (const n of ['height_m', 'slim', 'leaf_m', 'turned', 'stems']) expected[n] = g[n]
          assert.deepEqual(cell[name](k), expected)
        }
      }
    }
    for (const x of [-16.0001, -16, -0.0001, 0, 15.9999, 16, 1536, 67633]) check(x, -x)
    for (let i = 0; i < 1500; i++) chartAt(t, i * 16, 128).grass(0)
    check(0, 0)
  }
})

function compare(list, s, x, z, size, power) {
  const expected = list.map(q => {
    const fit = thrives(q.genome, s)
    return fit && fit * exp(power * fractal(child(q.key, 77), x / size, 0.4, z / size, 3, 0.62))
  })
  assert.deepEqual(patches(list, s, x, z, size, power), expected)
}

test('grouped octave samples match each separate species before quantization', () => {
  for (const seed of seeds) {
    const t = turf(root(seed))
    for (const [list, size, power] of [[t.grasses, 1.9, 3.4], [t.herbs, 1.1, 4], [t.mosses, 0.7, 3]]) {
      for (let i = -257; i <= 257; i++) {
        const x = i * 0.125, z = i % 2 === 0 ? -i * 0.75 : 127.99 * i
        const s = {
          kelvin: 287 + i % 23, light: (i & 31) / 31, slope: (i & 7) * 0.251, soil: Math.abs(i % 5) * 0.031,
          moist: (i & 63) / 63, pool: i % 4 === 0 ? 0.14 : 0, frozen: (i & 3) * 0.25,
        }
        compare(list, s, x, z, size, power)
      }
    }
  }
})

test('precomputed growth thresholds match thrives at each edge of the viable range', () => {
  const t = turf(root(1730561950))
  for (const list of [t.grasses, t.herbs, t.mosses]) {
    for (const { genome: g } of list) {
      const moist = g.wet * 0.75 + 0.04
      const fertile = { kelvin: g.warm_k, light: 1, slope: 0, soil: g.root_m, moist, pool: 0, frozen: 0 }
      const edges = {
        kelvin: [g.warm_k - g.width_k, g.warm_k + g.width_k],
        moist: [moist * 0.35, moist, 0.45 + 0.6 * g.wet, 1 + 0.5 * g.wet],
        soil: [0.1 * g.root_m, g.root_m],
        slope: [0.75 + 0.3 / (1 + g.height_m), 1.5 + 0.5 / (1 + g.height_m)],
        light: [0.5 * (1 - g.shade) * 0.7, 0.35 + 0.5 * (1 - g.shade)],
        pool: [0.02, 0.4 * g.wet + 0.05],
      }
      for (const [name, points] of Object.entries(edges))
        for (const v of points)
          for (const delta of [-1e-8, 0, 1e-8])
            compare(list, { ...fertile, [name]: v + delta }, -27.5, 3.8, 1.9, 3.4)
    }
  }
})

test('single sample noise remains exact at lattice planes, corners and negative positions', () => {
  for (const y of [0, -1, 0.4, 24.185]) for (const n of [1, 3, 4]) for (let i = -500; i < 500; i++) {
    const key = root(i), x = i % 4 === 0 ? i : i / 29, z = i % 5 === 0 ? -i : 16 * i / 23
    assert.equal(patchNoise(key, x, y, z, n), fractal(key, x, y, z, n))
  }
})
