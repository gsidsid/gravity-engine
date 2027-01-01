import assert from 'node:assert/strict'
import test from 'node:test'
import { withGPU } from './gpu-fixture.mjs'

if (process.argv.includes('--gpu'))
  test('ventral gas, apron wash and dust follow the delivered motor differential and reset', async () => {
    const { draws, dust, added, shadows } = await withGPU(async () => {
      const { scene, fragment, RawTexture3D, Constants } = window.fixture
      const { stage } = await import('/tests/gpu-flight-overlay.mjs')
      const { outflow } = await import('/src/sandbox/undercarriage/exhaust.ts')
      const { deckWash } = await import('/src/sandbox/undercarriage/wash.ts')
      const { liftVolume } = await import('/src/sandbox/extraction/volume.wgsl.ts')
      const { liftUniforms } = await import('/src/sandbox/optics/deck.ts')
      const { root, shot, finish } = stage(window.fixture)
      const initial = scene.meshes.length
      const gas = outflow(scene, root)
      const plume = scene.meshes.at(-1)
      const wash = deckWash(scene, root)
      const floor = scene.meshes.at(-1)
      const cases = {
        normal: undefined, fore: [1, 0], aft: [-1, 0], right: [0, 1], left: [0, -1],
        mixed: [.36, -.24], diagonal: [0,0,1], reset: undefined,
      }
      for (const [name, bias] of Object.entries(cases)) {
        gas.update(.81, false, .45, 12, [0, 0], bias)
        wash.update(0, false, .45, 3.2, [0, 0], bias)
        await shot('gas.' + name, plume, [0, -18, .01], [0, -3, 0], .85)
        await shot('wash.' + name, floor, [0, 12, .01], [0, -3, 0], .85)
      }
      for (const [name, stroke] of [['down', 0], ['loaded', .24], ['restored', 0]]) {
        wash.update(1, false, 0, 4.1-stroke, undefined, undefined, stroke)
        await shot(name, floor, [0, 12+stroke, .01], [0, -4.1+stroke, 0], .94)
      }
      const added = scene.meshes.length - initial
      gas.dispose()
      wash.dispose()
      const frames = finish()
      // Above and below the hull the two motor axes align with the
      // image axes. Integrate the glow on opposite halves independently.
      const draws = {}
      for (const pass of ['gas', 'wash']) {
        const data = (key) => frames[pass + '.' + key].data
        const stat = draws[pass] = { reset: data('normal') === data('reset') }
        for (const key of ['normal', 'fore', 'aft', 'right', 'left', 'mixed', 'diagonal']) {
          const pixels = new Float32Array(Uint8Array.from(atob(data(key)), c => c.charCodeAt(0)).buffer)
          let total = 0, x = 0, y = 0, cross = 0
          for (let i = 0; i < pixels.length; i += 4) {
            const value = pixels[i] + pixels[i+1] + pixels[i+2] - .375
            total += value
            const a = i / 4 % 128 < 64 ? -1 : 1
            const b = i / 4 / 128 < 64 ? -1 : 1
            x += a * value
            y += b * value
            cross += a*b * value
          }
          stat[key] = [total, x / total, y / total, cross / total]
        }
      }

      // Use the same camera height above the runway for both poses.
      // As the trailing links compress, the four contact shadows follow
      // their standard-width trucks towards the nose and engines.
      const shadows = { reset: frames.down.data === frames.restored.data }
      for (const key of ['down','loaded']) {
        const pixels = new Float32Array(Uint8Array.from(atob(frames[key].data), c => c.charCodeAt(0)).buffer)
        const weight = [0,0,0,0], span = [0,0,0,0]
        for (let i=0; i<pixels.length; i+=4) {
          const x = (i/4 % 128) - 63.5
          const quadrant = Number(x>0) + 2*Number(i/4/128>=64)
          weight[quadrant] += pixels[i+3]
          span[quadrant] += Math.abs(x)*pixels[i+3]
        }
        shadows[key] = span.map((total,i)=>total/weight[i])
      }

      // Sample the dust skirt just outside each projected nozzle on a
      // skewed deck. A constant turbulence volume isolates the four loads.
      const noise = new RawTexture3D(new Uint8Array([160, 160, 160, 160]),
        1, 1, 1, Constants.TEXTUREFORMAT_RGBA, scene, false, false, 1)
      const fx = await fragment({
        width: 4, outputs: ['rgba16float'], uniforms: liftUniforms, samplers: ['turbulence'],
        source: `
uniform sun: vec3f;
${liftVolume}
@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let i = i32(input.position.x);
  let x = select(1.,-1.,i>=2);
  let z = select(1.,-1.,i%2==1);
  let p = 1.48*x*uniforms.foreJets.xy+z*uniforms.jets.xy;
  fragmentOutputs.color = vec4f(dust(vec3f(p.x,.25,p.y)),0.,1.);
}`,
      })
      const dust = {}
      for (const [name, bias] of Object.entries(cases)) {
        fx.draw(e => {
          e.setTexture('turbulence', noise)
          e.setFloat4('foreJets', 3.2, -.16, bias?.[0] ?? 0, bias?.[1] ?? 0).setFloat4('jets', .2, 1.03, 1, bias?.[2] ?? 0)
          e.setFloat4('thrust', 0, 1, 30, 0).setFloat4('advection', 0, 0, 0, 1)
          e.setFloat('settling', 0).setFloat2('nozzles', 0, 0).setFloat4('airflow', 0, 0, 0, 0)
        })
        const samples = await fx.read()
        dust[name] = [0, 4, 8, 12].map(i => samples[i+1] / samples[i])
      }
      fx.dispose()
      noise.dispose()
      return { draws, dust, added, shadows }
    })
    assert.equal(added, 2)
    assert.equal(shadows.reset, true)
    shadows.loaded.forEach((x, i) => {
      const travel = x - shadows.down[i]
      assert.ok(travel > 2 && travel < 5, JSON.stringify(shadows))
    })
    for (const [name, row] of Object.entries(draws)) {
      const why = name + ' ' + JSON.stringify(row)
      assert.ok(row.reset, why)
      assert.ok(row.normal[0] > 1 && Math.abs(row.normal[1]) + Math.abs(row.normal[2]) < .07, why)
      // Both lenses look along Y, from opposite sides of the deck.
      const sign = name === 'gas' ? 1 : -1
      assert.ok(row.fore[1] > .95 && row.aft[1] < -.95, why)
      assert.ok(sign * row.right[2] > .82 && sign * row.left[2] < -.82, why)
      assert.ok(sign * row.diagonal[3] > .75 && Math.abs(row.normal[3]) < .04, why)
      assert.ok(row.mixed[1] * row.fore[1] > .05 && row.mixed[2] * row.left[2] > .03, why)
    }
    assert.deepEqual(dust.reset, dust.normal)
    for (const [key, powers] of Object.entries({
      fore: [2, 2, 0, 0], aft: [0, 0, 2, 2], right: [2, 0, 2, 0], left: [0, 2, 0, 2],
      mixed: [1.12, 1.6, .4, .88], diagonal: [2,0,0,2],
    })) {
      dust[key].forEach((energy, i) => {
        const expected = dust.normal[i] * Math.sqrt(powers[i])
        assert.ok(dust.normal[i] > .3 && Math.abs(energy - expected) < .004, JSON.stringify(dust))
      })
    }
  })

if (process.argv.includes('--gpu'))
  test('the translation manifolds vector in the shared RCS draw and retract on cutoff', async () => {
    const result = await withGPU(async () => {
      const { scene, RawTexture, Constants, Vector3 } = window.fixture
      const { stage } = await import('/tests/gpu-flight-overlay.mjs')
      const { createThrusters } = await import('/src/sandbox/thrusters/index.ts')
      const { propulsionFor } = await import('/src/sandbox/optics/propulsion.ts')
      const { trimPorts } = await import('/src/sandbox/simulation/installation.ts')
      const { root, shot, finish } = stage(window.fixture)
      const guide = new RawTexture(new Float32Array(4),1,1,Constants.TEXTUREFORMAT_RGBA,
        scene,false,false,Constants.TEXTURE_NEAREST_SAMPLINGMODE,Constants.TEXTURETYPE_FLOAT)
      const jets = createThrusters(scene,root)
      const gas = scene.getMeshByName('Kestrel • attitude jets, gas')
      gas.material.setVector3('sunward',new Vector3(0,1,0)).setVector3('sunLight',new Vector3(1,1,1))
        .setTexture('surfaceGuide',guide)
      const k = trimPorts.length-1
      const [x,,z] = trimPorts[k].at_m
      const tick = {
        setup:{mission:'meadow'}, craft:{altitude_m:20,state:{fuel_kg:20,time_s:.25}},
        air:{ground_m:0}, pose:{jets:[0,0,0],rcs_kg:25},
        actuators:{main:0,ventral:0,trim:[0,0,0],outlets:{main:[],lift:[],jets:[],trim:trimPorts.map((_,i)=>Number(i===k))}},
      }
      const controller = propulsionFor(scene)
      const counts = [gas.subMeshes[0].indexCount]
      const focus = [x,0,z], eye = [x+4,.1,z+4]
      for (const sign of [-1,1]) {
        scene.activeCamera.position.set(...eye)
        scene.activeCamera.setTarget(new Vector3(...focus))
        scene.activeCamera.getViewMatrix(true)
        tick.actuators.trim[1] = sign*.25
        controller.observe(tick)
        counts.push(gas.subMeshes[0].indexCount)
        await shot(String(sign),gas,eye,focus,.92)
      }
      tick.pose.rcs_kg = 0
      controller.observe(tick)
      const dark = !gas.isEnabled()
      counts.push(gas.subMeshes[0].indexCount)
      jets.dispose()
      guide.dispose()
      const frames = finish(), centres = []
      for (const sign of [-1,1]) {
        const pixels = new Float32Array(Uint8Array.from(atob(frames[String(sign)].data),c=>c.charCodeAt(0)).buffer)
        let sum = 0, y = 0
        for (let i=0; i<pixels.length; i+=4) {
          const power = Math.abs(pixels[i+2]-.125)
          sum += power
          y += power*(Math.floor(i/512)-63.5)
        }
        centres.push([sum,y/sum])
      }
      return {counts,dark,centres}
    })
    assert.deepEqual(result.counts,[16,20,20,16].map(n=>36*n))
    assert.ok(result.dark)
    const [a,b] = result.centres
    assert.ok(a[0]>.01 && b[0]>.01 && a[1]*b[1]<-4,JSON.stringify(result))
  })
