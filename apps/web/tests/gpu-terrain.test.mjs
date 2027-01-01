// node tests/gpu-terrain.test.mjs --gpu
import assert from 'node:assert/strict'
import test from 'node:test'
import { withGPU } from './gpu-fixture.mjs'

if (process.argv.includes('--gpu')) test('both terrain grids shade local climate and keep open water clear of distant crowns', async () => {
  const rows = await withGPU(async () => {
    const { exercise } = await import('/tests/gpu-terrain-browser.mjs')
    return exercise(window.fixture)
  })
  const rgb = row => row.base.slice(0,3)
  const distance = (a,b) => Math.hypot(...a.map((value,i) => value - b[i]))
  for (const [id,row] of Object.entries(rows)) {
    assert.ok(rgb(row).some(c => c > 0), id + ' has no albedo')
    assert.ok(row.meta[1] > 0 && row.meta[2] > 0, id + ' has no light')
    const water = /pond|flooded/.test(id)
    const damp = id.endsWith('.damp')
    const soil = /\.(soil|globe|older|grass|sideGrass|dimGrass|valley|sand|covered|wash|frozen)$/.test(id)
    const distantLand = id.endsWith('.forest') || id.endsWith('.farCliff')
    if (id.endsWith('.probe')) assert.equal(row.light[3], 1, id)
    else assert.deepEqual(row.light, [0, 0, 0, soil ? .25 : distantLand ? .125 : 0], id)
    assert.equal(Math.round(255 * row.meta[3]),water ? 5 : damp ? 3 : 1,id + ' lost material kind')
    if (!water) assert.equal(Math.round(255 * row.meta[0]),damp ? 191 : 0,id + ' incorrect receiver')
    if (id.startsWith('tile.') && !water) {
      const contact = rows[id.replace('tile.', 'contact.')]
      assert.ok(distance(row.base,contact.base) < .01, id + ' changes across the contact boundary')
      assert.deepEqual(row.slope,contact.slope,id + ' normal changes across the contact boundary')
    }
  }
  const dry = rows['tile.soil']
  for (const stage of ['tile','contact']) {
    const soil = rows[stage + '.soil'], damp = rows[stage + '.damp']
    // The constant fixture crag isolates the turn of its slope. Use just
    // the high bytes of the octahedral normal for the spatial comparison.
    const next = rows[stage + '.nextCliff'].slope
    assert.ok(distance(next.slice(0,2),rows[stage + '.cliff'].slope.slice(0,2)) > .012,stage + ' repeats a cliff tile')
    assert.deepEqual(next,rows[stage + '.zoomCliff'].slope,stage + ' moved the rock with the lens')
    assert.deepEqual(next,rows[stage + '.farCliff'].slope,stage + ' moved the rock with the observer')
    const grass = rows[stage + '.grass']
    // One climate correction in both native terrain paths. A second
    // application would dim the same grass twice on crossing the seam.
    const shade = rows[stage + '.dimGrass'].meta[1]
    const expected = grass.meta[1] * (1 - .55 * .8 ** 2)
    assert.ok(grass.meta[1] > .1 && Math.abs(shade - expected) <= 2 / 255,
      stage + ' direct sunlight ' + shade + ' expected ' + expected)
    assert.notDeepEqual(rows[stage + '.sideGrass'].slope,grass.slope,stage + ' flattened turf')
    assert.deepEqual(rows[stage + '.valley'],soil,stage + ' moved snow below the snow line')
    assert.ok(rows[stage + '.dusting'].base[0] > soil.base[0],stage + ' lost the seasonal pack')
    assert.deepEqual(rows[stage + '.covered'],soil)
    assert.deepEqual(rows[stage + '.wash'],soil)
    assert.ok(damp.base.every((v,i) => v < soil.base[i]),stage + ' lost wet darkening or gloss')
  }
  for (const key of ['grass','sand','ash','ice','snow','forest','shore']) {
    const d = distance(rgb(rows['tile.' + key]),rgb(dry))
    assert.ok(d > .025, key + ' looks like soil (' + d + ')')
  }
  assert.ok(distance(rows['tile.cliff'].slope,dry.slope) > .05)
  assert.deepEqual(rows['tile.pond'], rows['tile.flooded'])
  assert.ok(rows['tile.pond'].base[3] < dry.base[3] * .5)
  assert.ok(rows['tile.probe'].light[0] > 0)
})

if (process.argv.includes('--gpu')) test('both terrain grids carry moving, refracting pools and accept only local lift wash', async () => {
  const probe = await withGPU(async () => {
    const { scene, Vector3, RawTexture } = window.fixture
    const { exercise } = await import('/tests/gpu-terrain-browser.mjs')
    const { waterPeriod } = await import('/src/sandbox/land/inland.wgsl.ts')
    const { carryPool, poolFrame } = await import('/src/sandbox/land/poolFrame.ts')
    const { footings } = await import('/src/sandbox/land/footings.ts')
    const { inlandWater } = await import('/src/sandbox/ocean/inland.ts')
    const { inlandEmitters } = await import('/src/sandbox/ocean/wash.ts')
    const { quads } = await import('/src/sandbox/land/tile.ts')
    // A real depth page, including its shoal. Both grids must find the
    // same bed on either side of a landing patch at every phase.
    const bank = footings(scene)
    const side = quads+1
    const shape = new Uint8Array(side*side*4), climate = new Uint8Array(shape.length).fill(196)
    for (let i=0; i<side*side; i++) shape[4*i+3] = i%side < 48 ? 151 : 80
    bank.show([{x:0,z:0,level:-2,shape,climate,heights:new Float32Array(side*side).fill(.5)}])
    bank.placeWater(-64,-64)
    const water = inlandWater(scene,bank.liquidAt,() => 147)
    const h = Math.SQRT1_2, up = new Vector3(0,1,0)
    const tick = {
      craft:{altitude_m:154, state:{position_m:[6371154,0,0],fuel_kg:1234}},
      air:{ground_m:147,environment:{water:true,pool_m:bank.liquidAt(64,64),wind_m_s:[0,0,0]}},
      systems:{switches:{rcs:false}},pose:{attitude_xyzw:[0,0,-h,h],jets:[0,0,0],rcs_kg:0},
      actuators:{main:0,ventral:0,trim:[0,0,0],vanes:[0,0]},
    }
    let wake, atlas, blast
    const ground = {hasPool:bank.hasPool,setPoolWake(map,x,z,scale,stir) {
      wake=map
      atlas=map && [x,z,scale]
      blast=stir?.asArray()
    }}
    const run = t => water.update(ground,tick,t,64,64,0,0,up,0)
    run(0)
    const mist = () => scene.getMeshByName('Inland spray')
    const idle = !mist()
    tick.actuators.ventral=.78
    for (let i=1;i<=40;i++) run(i/30)
    const sprayed = mist()?.isEnabled() && mist().forcedInstanceCount
    const source = inlandEmitters({tick,offset:[64,64],clearance:7,power:0},bank.liquidAt)[0]
    const east = 64+source.east, along = 64+source.south
    const patch = {field:true,east,along,depth:bank.liquidAt(east,along),wind:[0,0,0,8]}
    // Shift by whole pages so the terrain fixture shows the very same
    // physical depth on both surveys. Along the equator the bearings agree.
    const flow = poolFrame([4,-3])
    const from = [east,along], to = [east-8192,along]
    const carried = carryPool(flow,[0,0],[0,469356],from,to)
    const before = {...patch,waves:flow}
    const after = {...patch,waves:carried,east:to[0]}
    const pool = {terrain:bank.texture,wake}
    const foam = {...patch,atlas,blast}
    const ring = {...foam,east:76,along:64}
    // Equal momentum and foam at both origins. The extra noise bytes are
    // different there, as when the real field rolls by twelve cells.
    const row = new Uint8Array(256*4)
    for(let x=0;x<256;x++) row.set([96,144,255*(x>134),255*(x<134)],4*x)
    const varied = RawTexture.CreateRGBATexture(row,256,1,scene,false,false,2)
    const centre = {...ring,wake:varied}
    water.restart(ground)
    const clear = !mist()?.isEnabled() && !wake && !blast
    const rows = await exercise(window.fixture,false,{
      still:patch, moved:{...patch,wind:[0,0,.33,8]}, held:patch,
      before, after, newChart:{...after,waves:flow},
      late:{...before,wind:[0,0,2047.351,8]}, lateCarry:{...after,wind:[0,0,2047.351,8]},
      wrapped:{...patch,wind:[0,0,waterPeriod,8]},
      ice:{...patch,cold:true}, icy:{...foam,cold:true,wind:[0,0,.33,8]},
      centre, shifted:{...centre,atlas:[76,64,1/256]},
      front:ring, absent:{...ring,blast:undefined}, cycle:{...ring,wind:[0,0,waterPeriod,8]},
      wash:foam, clear:{...patch,atlas:wake ? atlas : undefined},
      shoal:{...patch,east:104,depth:bank.liquidAt(104,along)},
      shore:{...foam,east:104,depth:bank.liquidAt(104,along)},
    },pool)
    varied.dispose()
    bank.texture.dispose()
    water.dispose()
    return {rows,idle,sprayed,clear}
  })
  const { rows } = probe
  assert.ok(probe.idle && probe.sprayed > 30 && probe.clear,'spray allocation, launch or reset failed')
  const high = row => row.slope.slice(0,2)
  for (const grid of ['tile','contact']) {
    const at = name => rows[grid + '.' + name]
    assert.deepEqual(at('still'),at('held'))
    assert.deepEqual(high(at('still')),high(at('wrapped')))
    assert.notDeepEqual(high(at('still')),high(at('moved')))
    const distance = (a,b) => Math.max(...high(at(a)).map((v,i) => Math.abs(v-at(b).slope[i])))
    assert.ok(distance('before','after') < 1.1/255,grid+' wave crest jumped')
    assert.ok(distance('late','lateCarry') < 1.1/255,grid+' wave crest lost precision near the period')
    assert.ok(distance('before','newChart') > 1.1/255,grid+' fixture missed the station change')
    assert.deepEqual(at('ice'),at('icy'))
    assert.deepEqual(at('still'),at('clear'))
    assert.deepEqual(at('shoal'),at('shore'))
    assert.deepEqual(at('centre'),at('shifted'),grid+' foam jumped on recenter')
    assert.notDeepEqual(high(at('front')),high(at('absent')),grid+' lost the radial pressure wave')
    assert.deepEqual(at('front'),at('cycle'),grid+' broke the phase wrap')
    assert.ok(at('shoal').base[0] > at('still').base[0]+.045,grid+' lost the shallow bed')
    assert.ok(at('wash').base[0] > at('still').base[0]+.1,grid+' lost entrained foam')
    assert.ok(at('wash').base[3] > at('still').base[3]+.08,grid+' has glossy foam')
    assert.equal(Math.round(255*at('wash').meta[3]),5)
    assert.equal(Math.round(255*at('ice').meta[3]),1)
  }
  for (const name of ['still','moved','ice','wash','front','shoal']) {
    assert.deepEqual(rows['tile.'+name].base,rows['contact.'+name].base,name+' changed at the contact rim')
    assert.deepEqual(high(rows['tile.'+name]),high(rows['contact.'+name]),name+' slope changed at the contact rim')
  }
})
