// Compile both stages with the flight compiler and validate the linked
// WebGPU pipelines. No world, simulation worker or art pack is needed.
import assert from 'node:assert/strict'
import { softwareWebGPU } from './gpu-observer.mjs'
import { withGPU } from '../tests/gpu-fixture.mjs'

async function sweep({ first, size }) {
  const { device, engine, EffectWrapper } = window.fixture
  const phase = name => console.debug('WebGPU phase ' + name)
  const load = path => {
    phase(path)
    return import('/src/sandbox/' + path + '.ts')
  }
  const drifts = await load('light/drifts'), snow = await load('light/snow')
  const { weatherVertex, soakShader, ...rain } = await load('light/rain')
  const passes = await load('light/passes')
  const { bend } = await load('land/curve')
  const lawn = await load('genesis/lawn')
  const low = [], sharedPlants = new Set()
  {
    const growth = await load('light/growth')
    phase('land plant sources')
    const [cards, plants, trees, floor] = await Promise.all(['foliage', 'botany', 'tree', 'bracken'].map((n) => import(`/src/sandbox/land/${n}.ts`)))
    for (const [name, change, vertexSource, fragmentSource] of [
      ['tufts', growth.cards, cards.vertexSource, cards.fragmentSource],
      ['flowers', growth.blades, plants.plantVertex, plants.plantFragment],
      ['shrubs', growth.boughs, trees.treeVertex, trees.treeFragment],
      ['ferns', growth.undergrowth, floor.floorVertex, floor.floorFragment],
    ]) {
      const plain = change({ vertexSource, fragmentSource }), made = growth.snowy(plain)
      if (made.vertexSource === plain.vertexSource) throw Error('No snow on ' + name)
      low.push([name, made])
    }
    // Verify the actual grown forms. A missed shader edit can still return
    // a valid shader with no sway, leaves or snow.
    phase('grown plant sources')
    const [far, spray, leaf, meadow] = await Promise.all(['farview', 'spray', 'leafview', 'stock'].map((n) => import(`/src/sandbox/genesis/${n}.ts`)))
    const wood = far.burden(spray.sprays(growth.boughs({ vertexSource: trees.treeVertex, fragmentSource: trees.treeFragment })))
    const forest = [
      ['near wood', wood, 'sway(q,'],
      ['near leaves', leaf.leaves(8192)(wood), 'leafShake(key)'],
      ['branches', far.limbs(wood), 'limb(slot,'],
      ['near plants', spray.barkless(wood), 'plantArrival('],
      ['meadow plants', meadow.stocked(spray.barkless(wood)), 'meadowLayer'],
      ['crowns', far.crowns(growth.cards({ vertexSource: cards.vertexSource, fragmentSource: cards.fragmentSource })), 'stemLean('],
    ]
    const { species } = await load('genesis/kinds')
    if (species.data.byteLength > device.limits.maxUniformBufferBindingSize) throw Error('Oversized plant table')
    for (const [name, made, entry] of forest) {
      if (!made.vertexSource.includes(entry) || !made.fragmentSource.includes('snowPlant(ladenAt')) throw Error('Missing growth in ' + name)
      if (made.vertexSource.split(species.declaration).length !== 2 || /const\s+\w+\s+kind\w+\s*\[/.test(made.vertexSource)) {
        throw Error('Expected one shared plant table in ' + name)
      }
      sharedPlants.add(name)
      low.push([name, made])
    }
  }
  const lit = (await load('light/ground')).ground(await load('land/ground'))
  const { rubbleShader, shadeShader } = await load('land/rubble.glsl')
  const water = await load('ocean/surface')
  const rock = (await load('light/stones')).stones(rubbleShader)
  if (/kindBlade|shedKinds/.test(lawn.chartGLSL)) throw Error('Ground indexes the full plant table')
  for (const traced of [false, true]) sharedPlants.add('litter ' + traced)
  const jobs = [
    ['rain on water', water],
    ['surface weather', { vertexSource: weatherVertex, fragmentSource: soakShader }],
    ['drifts', drifts],
    ['ground of mountains', lit, 'TILED', 'WOODLAND'],
    ['ground of ice', lit, 'TILED', 'GLACIAL', 'GRADED_SITE'],
    ['contact terrain', lit, 'CONTACT_GROUND'],
    ['grounded stone', rock, 'DRAWN_GROUND'],
    ['grounded stone shade', shadeShader, 'DRAWN_GROUND'],
    ...low.map(([name, material]) => [name, material, 'TILED']),
    ...[false, true].flatMap(traced => [
      ['grass ' + traced, { vertexSource: lawn.bladeVertex, fragmentSource: lawn.bladeFragment(traced) }, 'TILED'],
      ['litter ' + traced, { vertexSource: lawn.stillVertex, fragmentSource: lawn.stillFragment(traced) }, 'TILED'],
    ]),
    ...Object.entries({ ...snow, ...rain, ...passes })
      .filter(([, source]) => typeof source === 'string' && /void main/.test(source))
      .map(([name, fragmentSource]) => [name, { fragmentSource }]),
  ]

  async function link(name, effect) {
    phase('effect compilation')
    await effect.whenCompiledAsync()
    const { sources, stages, shaderProcessingContext } = effect.getPipelineContext()
    if (sharedPlants.has(name) && !shaderProcessingContext.availableBuffers.PlantKinds) throw Error('Missing PlantKinds binding')
    for (const stage of ['vertexStage', 'fragmentStage']) {
      phase(stage + ' compilation info')
      const info = await stages[stage].module.getCompilationInfo()
      const errors = info.messages.filter(m => m.type === 'error')
      if (errors.length) throw Error(errors.map(m => m.lineNum + ' ' + m.message).join('\n'))
    }
    // Use the final expanded declarations. Conditional geometry and merged
    // varyings make the original source an unreliable description of a pass.
    const attributes = []
    let arrayStride = 0
    const input = /layout\s*\(\s*location\s*=\s*(\d+)\s*\)\s*in\s+(float|vec[234])\s+\w+\s*;/g
    for (const [, location, type] of sources.vertex.matchAll(input)) {
      const n = type === 'float' ? 1 : Number(type.at(-1))
      attributes.push({ shaderLocation: Number(location), offset: arrayStride, format: n === 1 ? 'float32' : 'float32x' + n })
      arrayStride += 4 * n
    }
    if (attributes.length !== shaderProcessingContext.orderedAttributes.length) throw Error('Unaccounted vertex input')
    const buffers = arrayStride ? [{ arrayStride, attributes }] : []
    const output = /layout\s*\(\s*location\s*=\s*(\d+)\s*\)\s*out\b/g
    const count = Math.max(0, ...Array.from(sources.fragment.matchAll(output), m => Number(m[1]))) + 1
    const targets = Array.from({ length: count }, () => ({ format: 'rgba8unorm' }))
    phase('pipeline creation')
    await device.createRenderPipelineAsync({
      label: name, layout: 'auto',
      vertex: { ...stages.vertexStage, buffers }, fragment: { ...stages.fragmentStage, targets },
    })
    return { attributes: attributes.length, targets: count }
  }

  const results = []
  for (const [name, { vertexSource, fragmentSource }, ...flags] of jobs.slice(first, first + size)) {
    let wrapper
    console.debug('WebGPU probe ' + name)
    const result = { name }
    phase('open validation scope')
    device.pushErrorScope('validation')
    try {
      phase('prepare wrapper')
      wrapper = new EffectWrapper({
        name, engine, vertexShader: vertexSource, fragmentShader: fragmentSource.replace('in vec2 vUV', 'varying vec2 vUV'),
        defines: [bend(), ...flags.map(flag => '#define ' + flag)],
      })
      Object.assign(result, await link(name, wrapper.effect))
    } catch (error) {
      result.error = String(error)
    } finally {
      try {
        phase('pop validation scope')
        const validation = await device.popErrorScope()
        if (validation) result.error ??= validation.message
      } finally {
        phase('dispose wrapper')
        wrapper?.dispose()
      }
    }
    results.push(result)
  }
  return { names: jobs.map(([name]) => name), results }
}

// Start a fresh software GPU process, device and pair of compiler heaps
// every six links. Each job runs once, still under one sweep deadline.
const size = softwareWebGPU ? 6 : Number.MAX_SAFE_INTEGER
const deadline = performance.now() + (softwareWebGPU ? 480000 : 180000)
let manifest, first = 0
do {
  const timeout = deadline - performance.now()
  assert.ok(timeout > 0, 'Shader sweep deadline exceeded')
  const { names, results } = await withGPU(sweep, { first, size }, { timeout, stallMs: 120000 })
  manifest ??= names
  assert.deepEqual(names, manifest, 'Shader list changed between batches')
  assert.ok(names.length >= 38 && new Set(names).size === names.length, 'Missing or duplicate shader jobs')
  assert.deepEqual(results.map(r => r.name), names.slice(first, first + size), 'Incomplete shader batch')
  for (const { name, attributes, targets, error } of results) {
    if (error) {
      console.error('FAIL', name, error)
      process.exitCode = 1
    } else console.log('ok', name, attributes, 'attributes', targets, 'outputs')
  }
  first += results.length
} while (first < manifest.length)
