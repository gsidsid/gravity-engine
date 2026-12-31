// GRAVITY_BROWSER=chrome node tests/raysynapse-foliage.test.mjs --gpu
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { crowns } from '../src/sandbox/genesis/crowns.wgsl.ts'
import { crownProfile } from '../src/raysynapse/foliage.wgsl.ts'
import { withGPU } from './gpu-fixture.mjs'

test('an unresolved crown keeps its actual profile, stem, light and seasonal pigments', () => {
  const { vertexSource: v, fragmentSource: f } = crowns
  assert.ok(v.includes('profileShare(centreW,bound,height,uniforms.detailGrain,abs(look.y),cone)'))
  assert.ok(v.includes('if (round > -.5 && fronds == 0.)'))
  assert.ok(f.indexOf('branchGrain(grain,form.z') < f.indexOf('return profile(grain,dx,dy)'))
  assert.ok(f.indexOf('return profile(grain,dx,dy)') < f.indexOf('let closest ='))
  for (const field of ['crownAtSide(', 'axisAt(', 'crownInk(', 'uniforms.sun', 'uniforms.tick', 'fragmentInputs.nearby'])
    assert.ok(crownProfile.includes(field), field)
  assert.doesNotMatch(crownProfile, /sprays\(|crownLightAt\(|lumps3\(|tufts\(|heaps\(/)
})

if (process.argv.includes('--gpu')) test('zoom preserves snow, open fronds and vertical views, with continuous coverage of measured and unmeasured crowns', async () => {
  const samples = await withGPU(async () => {
    const { exercise } = await import('/tests/gpu-crowns-browser.mjs')
    return exercise(window.fixture,undefined,true)
  })
  const mean = (rows,key) => rows.reduce((sum,s) => sum + s[key],0) / rows.length
  const group = samples['bank.group'], other = samples['bank.other']
  const area = row => row.map(s => s.area)
  assert.deepEqual(samples['bank.single'],Array(8).fill(other[0]),'ordinary cards keep their width')
  assert.ok(other[0].area > 0 && other[5].area === 0)
  for (const steps of [group,other]) {
    assert.deepEqual(steps[0],steps[1])
    assert.deepEqual(steps[5],steps[6])
    assert.deepEqual(steps[0],steps[7])
  }
  assert.ok(group[5].area > 2.5*group[0].area)
  for (let i=1; i<=6; i++) {
    assert.ok(group[i].area >= group[i-1].area, area(group).join())
    assert.ok(other[i].area <= other[i-1].area, area(other).join())
    assert.equal(group[i].top,group[0].top)
    assert.equal(group[i].bottom,group[0].bottom)
  }
  let reductions = 0
  for (const name of Object.keys(samples).filter(n => n.endsWith('.0'))) {
    const [kind,mode] = name.split('.')
    const levels = Array.from({length:8},(_,i) => samples[kind+'.'+mode+'.'+i])
    if (kind === 'palm' || mode === 'overhead' || mode === 'snow') {
      for (const rows of levels.slice(1)) assert.deepEqual(rows, levels[0], name)
      continue
    }
    for (const rows of levels) for (const s of rows) {
      assert.ok(s.area > 8 && s.y > 12, name)
      if (mode === 'wet') assert.equal(s.wet,s.leaves*127,name)
    }
    if (mode !== 'side' && mode !== 'body') continue
    assert.notDeepEqual(levels[0],levels.at(-1),name)
    reductions++
    const first = mean(levels[0],'area')
    const stats = levels.map(rows => [mean(rows,'area'),mean(rows,'y'),mean(rows,'lit')])
    const info = name+' '+JSON.stringify(stats)
    for (let i = 1; i < levels.length; i++) {
      assert.ok(Math.abs(stats[i][0] - stats[0][0]) < .08*first,info)
      assert.ok(Math.abs(stats[i][1] - stats[0][1]) < 4,info)
      assert.ok(Math.abs(stats[i][2] - stats[0][2]) < 15,info)
    }
  }
  assert.equal(reductions,4)
})

if (process.argv.includes('--gpu')) test('snow and hoar switch to the prepared physical crown without a missing draw', async () => {
  const { changes,late } = await withGPU(async () => {
    const { exercise } = await import('/tests/crown-weather-browser.mjs')
    return exercise(window.fixture)
  }, undefined, { width:96, height:96 })
  assert.notEqual(changes[0].id,changes[1].id)
  for (const [i,item] of changes.entries()) {
    assert.equal(item.clear,i%2 === 0)
    assert.deepEqual(item,changes[i%2])
    assert.deepEqual(item.samplers,changes[0].samplers)
  }
  assert.deepEqual(late,[])
})

if (process.argv.includes('--gpu')) test('the clear canopy preserves all three plant outputs on the same driver', async () => {
  const count = await withGPU(async () => {
    const { fixture } = window
    const { exercise: crowns } = await import('/tests/gpu-crowns-browser.mjs')
    const { exercise: limbs } = await import('/tests/gpu-limbs-browser.mjs')
    const clear = { ...fixture, fragment: opts => fixture.fragment({
      ...opts, defines: [...opts.defines, '#define CLEAR_CROWNS'],
    }) }
    const totals = []
    for (const [render, compact] of [[crowns,false],[limbs,false],[limbs,true]]) {
      const full = await render(fixture,undefined,compact)
      const fast = await render(clear,undefined,compact)
      let n = 0, frosted = false
      for (const [key,outputs] of Object.entries(full)) {
        const changed = outputs.some((v,i) => fast[key][i] !== v)
        if (key.endsWith('.snow')) frosted ||= changed
        else {
          if (changed) throw Error('Unexpected clear plant change on ' + key)
          n++
        }
      }
      if (!frosted) throw Error('Unexercised frost path')
      totals.push(n)
    }
    return totals
  })
  assert.ok(count.every(n => n > 20),count.join())
})

if (process.argv.includes('--gpu')) test('half-width foliage signals preserve coverage and material selection', async t => {
  const totals = await withGPU(async () => {
    const { fixture } = window
    const { halfPrecision } = await import('/src/gpu/device.ts')
    if (!halfPrecision(fixture.engine)) return
    const { exercise: crowns } = await import('/tests/gpu-crowns-browser.mjs')
    const { exercise: limbs } = await import('/tests/gpu-limbs-browser.mjs')
    const packed = { ...fixture, fragment: opts => fixture.fragment({
      ...opts, defines: [...opts.defines, '#define PACKED_FOLIAGE'],
    }) }
    const totals = []
    for (const [render, boughs] of [[crowns,false],[limbs,false],[limbs,true]]) {
      const full = await render(fixture,undefined,boughs)
      const fast = await render(packed,undefined,boughs)
      let pixels = 0, delta = 0
      for (const [key,row] of Object.entries(full)) {
        const [normal,colour,meta] = row.map(data => Uint8Array.fromBase64(data))
        const [n,c,m] = fast[key].map(data => Uint8Array.fromBase64(data))
        if (meta.length !== m.length) throw Error('Mismatched plant size ' + key)
        for (let i = 0; i < meta.length; i += 4) {
          if (meta[i+3] !== m[i+3]) throw Error('Plant coverage or material changed at ' + key + ' ' + i/4)
          if (!meta[i+3]) continue
          pixels++
          for (let j = i; j < i+4; j++) {
            const a = Math.abs(colour[j] - c[j]), b = Math.abs(meta[j] - m[j])
            if (Math.max(a,b) > 1) throw Error('Plant light or colour changed at ' + key + ' ' + i/4)
            delta += a+b
          }
          // Reassemble the two 16-bit octahedral normal components.
          for (let j = i; j < i+2; j++) {
            const error = 256*(normal[j] - n[j]) + normal[j+2] - n[j+2]
            if (Math.abs(error) > 64) throw Error('Plant normal changed at ' + key + ' ' + i/4)
          }
        }
      }
      totals.push([pixels,delta/(pixels*8)])
    }
    return totals
  })
  if (!totals) return t.skip('No shader-f16 support on this adapter')
  for (const [pixels,mean] of totals) {
    assert.ok(pixels > 10000)
    assert.ok(mean <= .05, String(mean))
  }
})
