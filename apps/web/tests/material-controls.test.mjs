import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { materialControls } from '../scripts/material-controls.mjs'

const files = ['vessel/hull.wgsl.ts', 'port/exterior/finish.wgsl.ts', 'port/exterior/surface.wgsl.ts', 'land/appearance.wgsl.ts']
const sources = files.map(name => readFileSync(new URL('../src/sandbox/' + name, import.meta.url), 'utf8'))
const transform = plugin => sources.map((source,i) => plugin.transform(source, '/src/sandbox/' + files[i]))

test('isolated fragment controls preserve submission, coverage and all attachments', () => {
  const plugin = materialControls('all')
  const [hull,port,city,land] = transform(plugin)
  const same = (i, code, end) => assert.equal(code.slice(0, code.indexOf(end)), sources[i].slice(0, sources[i].indexOf(end)))
  same(0, hull, '  testHullCoverage();')
  assert.ok(hull.includes('testHullCoverage();') && hull.includes('s.id+8.*frame'))
  for (const i of [0,1,2,3]) assert.ok(hull.includes('fragmentOutputs.fragData' + i + ' ='))
  assert.ok(!hull.includes('s = platingAt('))
  same(1, port, '  let site = fragmentInputs.site;')
  assert.ok(port.includes('s.kind=7.;') && port.includes('s.kind=2.;'))
  assert.ok(!port.includes('textureSampleGrad(grainMap,'))
  assert.ok(!city.includes('  s = cityLight(s,input.site,cityNormal,cityEye);'))
  assert.ok(city.includes('terminalFlood(s,input.site') && city.includes('cityTop(s,eye,n'))
  assert.ok(city.includes('discard;') && city.includes('textureSampleLevel(portFlux'))
  for(const i of [0,1,2,3]) assert.ok(city.includes('fragmentOutputs.fragData'+i+' ='))
  assert.ok(!land.includes('  floorDetail(p,n,range,'))
  assert.ok(land.includes('discard;') && land.includes('waterDepth(p.xz);'))
  for (const i of [0,1,2,3]) assert.ok(land.includes('fragmentOutputs.fragData' + i + ' ='))
  plugin.generateBundle({}, { flight: { code: [hull,port,city,land].join('') } })
})

test('a stale or uncompiled control fails instead of timing an ordinary build', () => {
  assert.throws(() => materialControls('unknown'))
  assert.throws(() => materialControls('terminal,terminal'))
  const plugin = materialControls('ground,hull')
  const [hull,port,city,land] = transform(plugin)
  assert.equal(port, undefined)
  assert.equal(city, undefined)
  const key = '/src/sandbox/' + files[0]
  assert.throws(() => plugin.transform('', key))
  assert.throws(() => plugin.transform(sources[0].repeat(2), key))
  assert.throws(() => plugin.generateBundle({}, { flight: { code: hull } }), /ground/)
  plugin.generateBundle({}, { flight: { code: hull + land } })
})
