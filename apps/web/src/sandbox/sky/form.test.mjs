import assert from 'node:assert/strict'
import test from 'node:test'
import { cloudForm, cloudSize, readClouds } from './form.ts'

const style = readClouds('?clouds=billowing')

test('a world without climate fields keeps the clouds of the style', () => {
  assert.deepEqual(cloudForm({}, 0, 2, style), {
    span: cloudSize.span,
    bite: style.bite,
    water: style.water,
    firm: style.firm,
    even: 0,
    lean: [0, 0],
  })
})

test('the weather sets size, water, height and lean, whatever the style', () => {
  const sheet = cloudForm({ kg_m3: 0.1e-3, cell_m: 30_000, convection: 0 }, 0, 0.6, style)
  const tower = cloudForm({ kg_m3: 2e-3, cell_m: 5000, convection: 1 }, 0, 5, style)
  assert.ok(sheet.span > tower.span && sheet.water < tower.water)
  assert.ok(sheet.even > tower.even && sheet.firm < tower.firm)
  // A gale may lay a cloud over, but not pull it apart.
  const [east, south] = cloudForm({ shear_m_s: [60, -80] }, 0, 2, style).lean
  assert.ok(Math.abs(Math.hypot(east, south) - 2.4) < 1e-9 && east > 0 && south < 0)
})
