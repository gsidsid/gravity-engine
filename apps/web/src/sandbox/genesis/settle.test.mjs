import test from 'node:test'
import { climbed } from './vines.ts'
import assert from 'node:assert/strict'
import { grown, natives, seen, wooded } from './natives.ts'
import { pack } from './pack.ts'
import { stride } from './quads.ts'
import { heightOf, rivals, settle } from './settle.ts'

const world = 4101
const order = (species, i, fine) => {
  const { genome, tree } = natives[species]
  return {
    id: i,
    species,
    x: Math.fround(i * 31.7 - 90),
    z: Math.fround(i * 17.3 + 5),
    height: Math.min(16, genome.height_m) * (0.7 + 0.1 * (i % 4)),
    fullness: 0.7 + 0.15 * (i % 4),
    fine,
    slot: 0,
    quads: tree ? (fine ? 6144 : 1200) : fine ? 2400 : 220,
    world,
  }
}

test('species numbers in plant records never move', () => {
  assert.deepEqual(
    natives.map((n) => n.id),
    [
      'spruce',
      'fir',
      'larch',
      'aspen',
      'juniper',
      'sagebrush',
      'scrub',
      'sedge',
      'maple',
      'oak',
      'birch',
      'willow',
      'pine',
      'thorntree',
      'bottletree',
      'palm',
      'fanpalm',
      'treefern',
      'dragon',
      'bamboo',
      'column',
      'shrub',
      'heath',
      'reed',
      'cattail',
      'horsetail',
      'swordfern',
      'bracken',
      'agave',
      'stonecrop',
      'daisy',
      'umbel',
      'lupin',
      'lotus',
      'pitcher',
      'barrel',
      'pricklypear',
      'cholla',
      'lantern',
      'methanereed',
      'buttercup',
      'cranesbill',
      'bellflower',
      'poppy',
      'saltbush',
      'needlegrass',
      'bogmyrtle',
      'flag',
      'cottongrass',
      'cushion',
      'moss',
      'reindeerlichen',
      'dwarfwillow',
      'kapok',
      'wormwood',
      'dogrose',
      'ginger',
      'taro',
      'rattan',
      'banana',
      'heliconia',
      'shadewood',
      'cypress',
      'alder',
      'mangrove',
    ],
  )
})

test('every kind fits its room, and all its points are finite', () => {
  for (let species = 0; species < natives.length; species++) {
    if (species > 3 && species < grown) continue
    for (const fine of [true, false])
      for (let i = 0; i < 2; i++) {
        const o = order(species, i, fine),
          p = pack(o)
        assert.ok(p.quads > 0 && p.quads <= o.quads, `${natives[species].id}: ${p.quads}`)
        assert.ok(p.reach > 0 && Number.isFinite(p.reach))
        const f = new Float32Array(p.data)
        for (let v = 0; v < p.quads * 4; v++)
          for (let c = 0; c < 3; c++)
            assert.ok(Math.abs(f[(v * stride) / 4 + c]) * o.height < 20, natives[species].id)
      }
  }
})

test('a cholla or a bracken takes at most 6,000 triangles close up', () => {
  for (const id of ['cholla', 'bracken'])
    for (let i = 0; i < 8; i++)
      assert.ok(
        pack(
          order(
            natives.findIndex((n) => n.id === id),
            i,
            true,
          ),
        ).quads *
          2 <=
          6000,
      )
})

test('a packed plant depends on its place alone', () => {
  const kinds = natives.map((_, i) => i).filter((i) => i >= grown)
  const once = kinds.map((s) => pack(order(s, 3, false)))
  const again = [...kinds]
    .reverse()
    .map((s) => pack(order(s, 3, false)))
    .reverse()
  once.forEach((a, i) => {
    assert.equal(a.quads, again[i].quads)
    assert.deepEqual(new Uint8Array(a.data), new Uint8Array(again[i].data))
    // The neighbour of the same kind is another plant.
    assert.notDeepEqual(new Uint8Array(a.data), new Uint8Array(pack(order(kinds[i], 4, false)).data))
  })
})

const names = (list) => new Set(list.map((r) => natives[r.species].id))
const site = (kelvin, moist, more) => ({ kelvin, moist, rock: 0, slope: 0.1, shade: 0, ...more })

test('warmth and water decide what can grow', () => {
  const cold = names(rivals(site(282, 0.58), 'tall')),
    dry = names(rivals(site(303, 0.2, { rock: 0.4 }), 'low')),
    wet = names(rivals(site(295, 0.88), 'tall')),
    pool = names(rivals(site(295, 0.88), 'wet'))
  assert.ok(cold.has('spruce') && cold.has('birch') && !cold.has('palm') && !cold.has('column'))
  assert.ok(dry.has('cholla') && dry.has('barrel') && !dry.has('swordfern'))
  assert.ok(wet.has('willow') && wet.has('bamboo') && !wet.has('column') && !wet.has('spruce'))
  assert.ok(pool.has('reed') && pool.has('lotus') && !pool.has('oak'))
  // Bare rock, deep frost and life from other worlds
  assert.equal(rivals(site(282, 0.58, { rock: 1 }), 'tall').length, 0)
  assert.equal(rivals(site(235, 0.58), 'tall').length, 0)
  for (const k of [235, 260, 282, 300])
    for (const room of ['tall', 'low', 'wet'])
      for (const id of ['lantern', 'methanereed']) assert.ok(!names(rivals(site(k, 0.5), room)).has(id))
})

test('each climate has trees and small plants of its own', () => {
  const most = (kelvin, moist, room, shade = 0) =>
    rivals(site(kelvin, moist, { shade, rock: 0.05 }), room)
      .filter((r) => room === 'tall' || !natives[r.species].tree)
      .slice(0, 6)
      .map((r) => natives[r.species].id)
  // From the last trees in the cold, over taiga and mixed woods, to rainforest
  assert.deepEqual(most(271, 0.4, 'tall'), ['larch'])
  assert.ok(most(281, 0.6, 'tall').includes('spruce') && !most(281, 0.6, 'tall').includes('oak'))
  assert.ok(['oak', 'maple', 'aspen'].every((id) => most(290, 0.5, 'tall').includes(id)))
  assert.ok(['kapok', 'palm'].every((id) => most(304, 0.7, 'tall').includes(id)))
  // Tundra, cold steppe, the floor of a rainforest
  assert.ok(most(268, 0.4, 'low').every((id) => natives.find((n) => n.id === id).genome.height_m < 0.2))
  assert.equal(most(284, 0.15, 'low')[0], 'wormwood')
  for (const id of most(303, 0.75, 'low', 0.8).slice(0, 3)) assert.ok(['ginger', 'taro', 'rattan'].includes(id), id)
})

test('ropes and climbers belong to trees of the wet tropics', () => {
  const carry = natives.filter((n) => n.tree && climbed(n.genome) > 0.5).map((n) => n.id)
  assert.ok(carry.includes('kapok') && carry.includes('shadewood'), carry.join())
  for (const id of ['spruce', 'oak', 'birch', 'thorntree', 'bottletree', 'pine'])
    assert.ok(climbed(natives.find((n) => n.id === id).genome) < 0.05, id)
})

test('kinds grow in patches, and the same place always has the same one', () => {
  const list = rivals(site(291, 0.46), 'tall')
  const at = (x, z) => settle(list, 7, x, z)
  let same = 0,
    far = 0
  const first = []
  for (let i = 0; i < 600; i++) {
    const x = (i % 25) * 83,
      z = Math.floor(i / 25) * 97
    first.push(at(x, z))
    same += Number(at(x, z) === at(x + 5, z))
    far += Number(at(x, z) === at(x + 1400, z + 900))
  }
  assert.ok(new Set(first).size >= 4, 'one kind has it all')
  assert.ok(same > 1.5 * far, `${same} near, ${far} far`)
  for (let i = 599; i >= 0; i--) assert.equal(at((i % 25) * 83, Math.floor(i / 25) * 97), first[i])
  assert.equal(settle([], 7, 1, 1), -1)
})

test('a plant is drawn for as far as it can be seen', () => {
  for (let s = grown; s < natives.length; s++) {
    const h = heightOf(s, 0.5, 7, 12, 30)
    assert.ok(h > 0 && h < natives[s].genome.height_m * 1.3)
    assert.equal(wooded(s, h), natives[s].tree)
    assert.ok(seen(s, h) >= 16 && seen(s, h) <= 47)
  }
})

test('drifting sand, soaked ground and frost each have their own small plants', () => {
  const sand = names(rivals(site(308, 0.13, { rock: 0 }), 'low')),
    stony = names(rivals(site(308, 0.13, { rock: 0.6 }), 'low')),
    bog = names(rivals(site(282, 0.75, { rock: 0 }), 'low')),
    frost = names(rivals(site(265, 0.5, { rock: 0.2 }), 'low'))
  assert.ok(sand.has('needlegrass') && sand.has('saltbush') && !sand.has('agave') && !sand.has('barrel'))
  assert.ok(stony.has('agave') && stony.has('barrel'))
  assert.ok(bog.has('bogmyrtle') && bog.has('cottongrass') && !bog.has('saltbush'))
  assert.ok(frost.has('moss') && frost.has('cushion') && !frost.has('bogmyrtle'))
})

test('no kind of the tropics grows where winters freeze', () => {
  const at = (yearly) => names(rivals(site(299, 0.6, { yearly }), 'tall'))
  assert.ok(at(297).has('palm') && at(297).has('bamboo'))
  for (const id of ['palm', 'fanpalm', 'treefern', 'bamboo', 'kapok']) assert.ok(!at(281).has(id), id)
  assert.ok(at(281).has('oak') && at(281).has('pine'), [...at(281)].join())
})
