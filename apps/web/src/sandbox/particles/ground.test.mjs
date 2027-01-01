import test from 'node:test'
import assert from 'node:assert/strict'
import { lay, paved } from './ground.ts'

const tone = [0.34, 0.19, 0.11]
const pad = (bare, more = {}) => lay('badlands', { deck: true, soil: { bare, tone }, ...more })

test('dust on tarmac lies loose, whatever holds the soil around it', () => {
  const half = pad(0.5), desert = pad(1), green = pad(0)
  assert.equal(half.lifts_m_s, desert.lifts_m_s)
  assert.ok(half.lifts_m_s < lay('badlands', { soil: { bare: 0.5, tone } }).lifts_m_s)
  assert.ok(half.dust > 0.7 * desert.dust && half.dust < desert.dust, `${half.dust} of ${desert.dust}`)
  assert.ok(green.dust < 0.2 * desert.dust, 'green land leaves a port nearly clean')
})

test('tarmac holds far less than open sand, and rain binds it', () => {
  assert.ok(pad(1).stock < 0.1 * lay('dune', { soil: { bare: 1, tone } }).stock)
  assert.ok(pad(1, { wet: 0.4 }).dust < pad(1).dust)
  assert.equal(pad(1, { deep: 0.1 }).stock, undefined)
})

test('all three swept strips stay clear of soil without losing wet spray, snow or shoulder dust', () => {
  for (const [theme,x,z] of [['alpine',37,763],['badlands',42,1339],['ice',39,1480]]) {
    const deck=paved(x,-z,theme)
    assert.equal(deck,'runway')
    assert.equal(paved(-x,z,theme),deck)
    assert.equal(pad(1,{deck}).dust,0)
    assert.equal(pad(1,{deck,wet:.6}).wet,true)
    assert.ok(pad(1,{deck,wet:.6}).dust>0)
    assert.ok(pad(1,{deck,deep:.04}).dust>0)
    assert.ok(pad(1,{deck:paved(x+12,z,theme)}).dust>0)
    assert.ok(pad(1,{deck:paved(x,1700,theme)}).dust>0)
  }
})
