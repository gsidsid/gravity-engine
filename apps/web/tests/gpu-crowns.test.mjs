// node tests/gpu-crowns.test.mjs --gpu [--crossed | --limbs | --wood | --stock | --undergrowth] [--save /tmp/crowns.gz] [--compare /tmp/crowns.gz]
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import test from 'node:test'
import { gzipSync, gunzipSync } from 'node:zlib'
import { withGPU } from './gpu-fixture.mjs'

const option = key => process.argv.includes(key) && process.argv[process.argv.indexOf(key)+1]
const decode = row => row.map(base64 => Buffer.from(base64,'base64'))

// The low normal bytes wrap every 256 steps. Compare physical directions
// after unpacking, not raw byte differences at the wrap.
function direction(a, i) {
  const x = (a[i]*256+a[i+2])/32767.5 - 1, y = (a[i+1]*256+a[i+3])/32767.5 - 1
  const z = 1-Math.abs(x)-Math.abs(y), t = Math.max(0,-z)
  const p = [x-Math.sign(x)*t, y-Math.sign(y)*t, z]
  const size = Math.hypot(...p)
  return p.map(v => v/size)
}

function difference([a,b,c], [normal,base,meta]) {
  assert.equal(meta.length,c.length)
  let edges = 0, shared = 0, kinds = 0, sum = 0, peak = 0, turn = 0, worst = 0
  for (let i=0; i<meta.length; i+=4) {
    if (!!meta[i+3] !== !!c[i+3]) edges++
    if (!meta[i+3] || !c[i+3]) continue
    shared++
    if (meta[i+3] !== c[i+3]) kinds++
    const n = direction(a,i), m = direction(normal,i)
    const degrees = Math.acos(Math.min(1,Math.max(-1,n[0]*m[0]+n[1]*m[1]+n[2]*m[2])))*180/Math.PI
    turn += degrees
    worst = Math.max(worst,degrees)
    for (let k=0; k<4; k++) {
      const color = Math.abs(b[i+k] - base[i+k]), light = Math.abs(c[i+k] - meta[i+k])
      sum += color + light
      peak = Math.max(peak,color,light)
    }
  }
  const mean = v => +(v/Math.max(1,shared)).toFixed(5)
  return { shared, edges, kinds, peak, mean: mean(sum/8), degrees: mean(turn), maxDegrees: +worst.toFixed(5) }
}

function verify(rows, reference) {
  if (option('--save')) writeFileSync(option('--save'),gzipSync(JSON.stringify(rows)))
  const control = reference ?? (option('--compare') && JSON.parse(gunzipSync(readFileSync(option('--compare')))))
  if (control) assert.deepEqual(Object.keys(rows),Object.keys(control))
  const counts = {}, changes = {}
  for (const [name,row] of Object.entries(rows)) {
    const [normal,base,meta] = decode(row)
    let pixels = 0, leaves = 0, tag = 0, tone = 0
    for (let i = 0; i < meta.length; i += 4) {
      if (!meta[i+3]) continue
      pixels++
      if (meta[i+3] === 3) leaves++
      tag += meta[i]
      tone += base[i+1]
    }
    counts[name] = {pixels,leaves,tag,tone}
    if (!control) continue
    if (control[name].some((data,i) => data !== row[i]))
      changes[name] = difference(decode(control[name]),[normal,base,meta])
  }
  if (option('--save') || (control && !reference)) console.log(JSON.stringify({ counts, changes }))
  // --compare is reserved for paired captures on this same driver. A single
  // lost pixel in a distant crown is visible even if the full field is black.
  for (const [name,d] of Object.entries(changes)) {
    assert.equal(d.edges,0,name + ' coverage')
    assert.equal(d.kinds,0,name + ' material')
    assert.ok(d.peak <= 1,name + ' lighting')
    assert.ok(d.maxDegrees < .1,name + ' surface orientation')
  }
  for (const [name,{pixels,leaves,tag,tone}] of Object.entries(counts)) {
    const [id,mode] = name.split('.')
    if (['gone','branch','delayed','profile'].includes(mode)) assert.equal(pixels,0,name)
    else assert.ok(pixels > 0 && tone > 12 * pixels,name)
    if (mode === 'wet') assert.ok(tag === 127 * leaves && leaves > 0,name)
    // A flower stores water on its stem, leaving petals dry.
    if (mode === 'petals') assert.ok(tag > 0 && tag < 127 * leaves,name)
    // The water-storing column has zero flex. Its stem holds still even in a gust.
    if (id === 'column' && mode === 'wind') assert.deepEqual(rows[name],rows[id+'.side'],name)
    else if (['wind','overhead','winter','body','snow'].includes(mode)) assert.notDeepEqual(rows[name],rows[id+'.side'],name)
    if (['exchange','arrival','edge'].includes(mode)) assert.ok(pixels < counts[id+'.side'].pixels,name)
  }
}

if (process.argv.includes('--gpu')) {
  const paired = option('--save') || option('--compare')
  const cards = process.argv.includes('--crossed')
  const limbs = process.argv.includes('--limbs')
  const wood = process.argv.includes('--wood')
  const stock = process.argv.includes('--stock')
  const grown = process.argv.includes('--grown')
  const floor = process.argv.includes('--undergrowth')
  if (!paired) test('crown noise preserves every wrapped cell and seed across all four lanes', async () => {
    const mismatch = await withGPU(async () => (await import('/tests/gpu-crown-noise-browser.mjs')).checkCrownNoise(window.fixture))
    assert.equal(mismatch,-1)
  })
  if (!paired) test('separate tree and understory programs match the mixed draw through wind, winter and handover', async () => {
    const [mixed,split] = await withGPU(async () => {
      const { exercise, layered } = await import('/tests/gpu-crowns-browser.mjs')
      return [await exercise(window.fixture),await layered(window.fixture)]
    })
    assert.ok(split['reed.wind'] && split['palm.side'] && split['oak.body'] && split['spruce.snow'])
    verify(split,mixed)
  })
  if (!paired || grown) test('individual groves keep their bark, shapes, wind and shedding', async () => {
    verify(await withGPU(async () => (await import('/tests/gpu-grown-browser.mjs')).exercise(window.fixture)))
  })
  const leaves = process.argv.includes('--leaves')
  if (!paired || leaves) test('individual leaves and needle sprays preserve their light across camera scales', async () => {
    verify(await withGPU(async () => (await import('/tests/gpu-leaves-browser.mjs')).exercise(window.fixture)))
  })
  if (!paired || (!cards && !limbs && !wood && !stock && !grown && !leaves && !floor)) test('tree crowns preserve coverage, branch transfer, seasonal pigment and wet leaves', async () => {
    verify(await withGPU(async () => (await import('/tests/gpu-crowns-browser.mjs')).exercise(window.fixture)))
  })
  if (!paired || limbs) test('real branch tables, sprouts and trunks hand their pixels to the adjacent forms', async () => {
    verify(await withGPU(async () => {
      const { exercise } = await import('/tests/gpu-limbs-browser.mjs')
      const mixed = await exercise(window.fixture)
      const conifersAndBroadleaf = await exercise(window.fixture, undefined, true)
      if (!conifersAndBroadleaf['spruce.wind'] || !conifersAndBroadleaf['aspen.snow'] || conifersAndBroadleaf['palm.side'])
        throw Error('Incomplete bough shader comparison')
      for (const [key, outputs] of Object.entries(conifersAndBroadleaf))
        if (outputs.some((bytes,i) => bytes !== mixed[key][i])) throw Error('Bough shader disagrees on ' + key)
      return mixed
    }))
  })
  if (!paired) test('shared branch motion follows gusts, jets and the first frame of a new chart', async () => {
    const { direct, shared, views } = await withGPU(async () => {
      const { exercise, queuedRoots } = await import('/tests/gpu-limbs-browser.mjs')
      const frames = { d:75, weather:true, stages:['gust','later','jet','wake','rebase','back','snow'] }
      const direct = {}, shared = {}
      for (const id of ['spruce','aspen','palm']) {
        const frame = { ...frames, id }
        Object.assign(direct, await exercise(window.fixture, frame))
        Object.assign(shared, await exercise(window.fixture, frame, id !== 'palm', true))
      }
      return { direct, shared, views:await queuedRoots(window.fixture) }
    })
    verify(shared,direct)
    for (const id of ['spruce','aspen','palm']) {
      for (const mode of ['gust','jet','wake','rebase','snow'])
        assert.notDeepEqual(shared[id+'.later'],shared[id+'.'+mode],id+'.'+mode)
      assert.deepEqual(shared[id+'.later'],shared[id+'.back'],id+' returning to the original chart')
    }
    assert.deepEqual([views[0],views[8]], [7,-18])
    assert.deepEqual([views[4],views[12]], [3,6])
  })
  if (!paired) test('a broadleaf keeps its pigment between live sprays and its own measured body', async () => {
    const probe = {id:'aspen', d:155, stages:[0,.19,.37]}
    const [limbs,crowns] = await withGPU(async probe => [
      await (await import('/tests/gpu-limbs-browser.mjs')).exercise(window.fixture,probe),
      await (await import('/tests/gpu-crowns-browser.mjs')).exercise(window.fixture,probe),
    ],probe)
    function green(row) {
      const [,base,meta] = decode(row)
      let count = 0, sum = 0
      for (let i = 0; i < meta.length; i += 4) if (meta[i+3]) {
        count++
        sum += base[i+1]
      }
      assert.ok(count > 32)
      return sum/count
    }
    for (const stage of probe.stages) {
      const key = probe.id+'.'+stage
      const a = green(limbs[key]), b = green(crowns[key])
      assert.ok(Math.abs(a-b) < 12,key+' '+a+' vs '+b)
    }
  })
  if (!paired || cards) test('crossed plants keep all axes, weather and partial emergence', async () => {
    verify(await withGPU(async () => (await import('/tests/gpu-crossed-browser.mjs')).crossed(window.fixture)))
  })
  if (!paired || wood) test('dead wood keeps its bark, wetness and distant silhouette', async () => {
    verify(await withGPU(async () => (await import('/tests/gpu-wood-browser.mjs')).exercise(window.fixture)))
  })
  if (!paired || floor) test('small trees, flowers and litter hold their silhouettes, light and weather', async () => {
    verify(await withGPU(async () => (await import('/tests/gpu-undergrowth-browser.mjs')).exercise(window.fixture)))
  })
  if (!paired || stock) test('actual meadow stock keeps its shapes, pigments and exchanges across all four layers', async () => {
    verify(await withGPU(async () => (await import('/tests/gpu-stock-browser.mjs')).exercise(window.fixture)))
  })
}
