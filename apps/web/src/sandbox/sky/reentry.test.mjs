import assert from 'node:assert/strict'
import test from 'node:test'
import { withGPUPage } from '../../../tests/gpu-fixture.mjs'
import { cloudExposure, terrainClip, iceLight, cloudOnto } from './air.wgsl.ts'
import { clouds } from './clouds.wgsl.ts'
import { cloudGround } from './water.wgsl.ts'

// node apps/web/src/sandbox/sky/reentry.test.mjs --gpu
// A uniform bank isolates optical depth and illumination from any change
// in the sampled weather. Each column is one height on a vertical flight.
function strip(page, source, { middle = false, density = 189, deep = false, sheet = false, water = 44 } = {}) {
  return page.evaluate(async ({ source, middle, density, deep, sheet, water }) => {
    const { scene, fragment, RawTexture, RawTexture3D, Constants } = window.fixture
    const { cloudUniforms, cloudSamplers } = await import('/src/sandbox/sky/cloudscape.ts')
    const declared = name => new RegExp('(?:uniform|var) +\\b' + name + '\\b').test(source)
    const fx = await fragment({
      width: 256, uniforms: cloudUniforms.filter(declared), samplers: cloudSamplers.filter(declared),
      source, shaderLanguage: window.fixture.ShaderLanguage.WGSL,
    })
    const texel = new Uint8Array(4).fill(density)
    const map = RawTexture.CreateRGBATexture(texel, 1, 1, scene, false, false)
    const base = new RawTexture3D(texel, 1, 1, 1, Constants.TEXTUREFORMAT_RGBA, scene, false, false)
    fx.draw(e => {
      if (declared('cloudBody')) {
        e.setTexture('cloudMap', map)
        if (deep) {
          e.setFloat4('cloudBody', 1, sheet ? 1.487 : 8, 1, 0.6)
          e.setFloat4('cloudStyle', 1.1, 1.325, sheet ? 0 : 0.5, water)
        } else {
          e.setFloat4('cloudBody', 2, 3, middle ? 0 : 0.95, 0.9)
          e.setFloat4('cloudStyle', 1.1, 0.85, 0, 20)
        }
      }
      if (declared('cloudLook')) {
        e.setTexture('cloudBase', base)
        e.setTexture('cloudFine', base)
        if (deep) e.setFloat4('cloudLook', 0.61, 0, 1.9, 0.35)
        else e.setFloat4('cloudLook', 1, 0, 1, 0.35)
        if (declared('cloudMiddle')) e.setFloat4('cloudMiddle', 2, 3, middle ? 1 : 0, 0)
        e.setFloat('cloudCell', 1)
        e.setFloat('cloudSteps', 72)
        e.setFloat('cloudBend', 0.0005) // home planet, radius 1000 km
      }
    })
    const values = await fx.read()
    fx.dispose()
    map.dispose()
    base.dispose()
    return Array.from(values)
  }, { source, middle, density, deep, sheet, water })
}

if (process.argv.includes('--gpu'))
  test('cloud reentry on a single GPU device', t => withGPUPage(page => reentry(t, page)))

async function reentry(t, page) {
  await t.test('the direct beam crosses the base with the craft and recovers through the bank', async () => {
    const rows = await strip(page, cloudGround + `
      @fragment
      fn main(input: FragmentInputs) -> FragmentOutputs {
        let p=vec3f(0.,2.+(floor(fragmentInputs.position.x)-16.)*.005,0.);
        fragmentOutputs.color=vec4f(cloudShade(p,vec3f(.6,.8,0.)),cloudShade(p,vec3f(0.,1.,0.)),
          cloudShade(p,vec3f(1.,0.,0.)),1.);
      }`)
    let prior = 56
    for (let i = 0; i < rows.length; i += 4) {
      const beam = rows[i]
      if (i <= 16 * 4) assert.equal(beam, 56) // 22% below and at the base
      if (i >= 216 * 4) assert.equal(beam, 255)
      assert.ok(beam >= prior && beam <= prior + 3, `light jumped ${prior} to ${beam} at ${i / 4}`)
      assert.equal(rows[i + 1], beam)
      assert.equal(rows[i + 2], 255)
      prior = beam
    }
  })

  await t.test('a cloud taking over reprojection never clips itself as a mountain', async () => {
    const rows = await strip(page, terrainClip + iceLight + cloudOnto + `
      fn coverage(surface:f32,seen:f32) -> f32 {
        let range=terrainLimit(seen,groundSeat(true,30.,1.,surface));
        let low=cloudOnto(vec4f(.4,.4,.4,.2),vec3f(25.,0.,24.)*.8,vec3f(1.),-1.,30.,range,1000.);
        return 1.-low.a;
      }
      @fragment
      fn main(input: FragmentInputs) -> FragmentOutputs {
        // The projected depth changes from sea level to the top deck
        // as the underpaint crosses half opacity at a 30 km lens.
        let seen=select(30.,25.,fragmentInputs.position.x>128.);
        fragmentOutputs.color=vec4f(coverage(30.,seen),coverage(23.,23.),.4*groundSeat(true,30.,.35,200.),groundSeat(false,30.,1.,0.));
      }`)
    for (let i = 0; i < rows.length; i += 4) assert.deepEqual(rows.slice(i, i + 4), [204, 0, 102, 0])
  })

  await t.test('the rainy cloud top opens only above the deck, at the same rate through a thin edge', async () => {
    const rows = await strip(page, cloudExposure + `
      @fragment
      fn main(input: FragmentInputs) -> FragmentOutputs {
        let km=8.+floor(fragmentInputs.position.x)*.16;
        let full=cloudTop(vec4f(.4,.4,.4,0.),km,9.,.8,.76);
        let edge=cloudTop(vec4f(.1,.1,.1,.75),km,9.,.8,.76);
        let tall=cloudTop(vec4f(.4,.4,.4,0.),km,19.,.8,.76);
        fragmentOutputs.color=vec4f(full.r,edge.r*4.,tall.r,edge.a);
      }`)
    let prior = 102
    for (let x = 0; x < 256; x++) {
      const [full, edge, tall, transmission] = rows.slice(x * 4, x * 4 + 4)
      assert.equal(transmission, 191)
      assert.equal(edge, full)
      if (8 + x * 0.16 <= 12) assert.equal(full, 102)
      if (8 + x * 0.16 <= 19) assert.equal(tall, 102)
      assert.ok(tall <= full && full >= prior && full <= prior + 2)
      prior = full
    }
    assert.ok(prior > 145 && prior < 155)
  })

  await t.test('zoom across a wet sunlit sky spreads the exposure change without darkening twilight', async () => {
    // The same wet bank at the lens heights of a rapid island ascent.
    // At noon the nearby top is about 165/255, the globe about 230/255.
    // Fading the two display values directly gave a 35/255 step.
    const rows = await strip(page, cloudExposure + `
      @fragment
      fn main(input: FragmentInputs) -> FragmentOutputs {
        let path=array<f32,7>(11.25,14.36,18.15,22.82,28.62,35.47,43.40);
        let km=path[min(6,i32(fragmentInputs.position.x))]; let share=1.-smoothstep(28.,44.,km);
        let cloud=vec4f(vec3f((165./255.)*(165./255.)),0.);
        let top=sqrt(cloudTop(cloud,km,9.,.89,.76).rgb);
        let noon=betweenSkies(vec3f(230./255.),top,share,.76);
        let dry=cloudTop(cloud,km,9.,.89,0.).rgb;
        let dusk=cloudTop(cloud,km,9.,0.,.76).rgb;
        let both=betweenSkies(vec3f(.15),vec3f(.65),.5,.76);
        fragmentOutputs.color=vec4f(noon.r,sqrt(dry.r),sqrt(dusk.r),both.r);
      }`)
    let prior = 165
    for (let x = 0; x < 7; x++) {
      const [noon, dry, dusk, mix] = rows.slice(x * 4, x * 4 + 4)
      assert.equal(dry, 165)
      assert.equal(dusk, 165)
      assert.ok(Math.abs(mix - 120) <= 1)
      assert.ok(noon >= prior && noon <= prior + 22, `noon jumped from ${prior} to ${noon}`)
      prior = noon
    }
    assert.equal(prior, 230)
  })

  await t.test('light rain keeps the dry exposure and a storm sets in continuously', async () => {
    const rows = await strip(page, cloudExposure + `
      @fragment
      fn main(input: FragmentInputs) -> FragmentOutputs {
        let rain=floor(fragmentInputs.position.x)/255.;
        let top=cloudTop(vec4f(.4,.4,.4,0.),32.,9.,.8,rain).rgb;
        let mixLight=betweenSkies(vec3f(.15),vec3f(.65),.5,rain);
        let trace=cloudTop(vec4f(vec3f(.00008),.9998),32.,9.,.8,rain);
        fragmentOutputs.color=vec4f(top.r,mixLight.r,trace.r*5000.,1.);
      }`)
    // Transmission rounds to 1 in RGBA16F, while a trace of colour survives.
    for (let x = 0; x < 256; x++) assert.equal(rows[x * 4 + 2], 102)
    for (let x = 0; x < 256; x++) for (let i = x * 4; i <= x * 4 + 1; i++) {
      if (x < 64) assert.equal(rows[i], 102)
      else assert.ok(rows[i] >= rows[i - 4] && rows[i] <= rows[i - 4] + 2)
    }
  })

  await t.test('zooming above a rainy deck keeps short cloud heads and real gaps distinct', async () => {
    // From 27 to 38 km only the distance to this vertical column changes.
    // Adjacent texel values give clear air, a short head and a thick bank.
    // A fine march through the short one blocks about 93% of the light.
    for (const density of [108, 109, 110]) {
      const rows = await strip(page, clouds + `
        @fragment
        fn main(input: FragmentInputs) -> FragmentOutputs {
          let y: f32=27.+11.*fragmentInputs.position.x/256.;
          let bank=cloudLight(vec3f(0.,y,0.),vec3f(0.,-1.,0.),1e3,.5,
            SkyLight(vec3f(1.),vec3f(1.),vec3f(.5),vec3f(0.,1.,0.),0.,40.,false));
          fragmentOutputs.color=vec4f(1.-bank.gap,1.-bank.light.a,bank.light.r,1.);
        }`, { deep: true, density })
      const blocked = rows.filter((_, i) => i % 4 === 0)
      if (density === 108) assert.ok(Math.max(...blocked) <= 10)
      else {
        const least = Math.min(...blocked)
        assert.ok(least >= (density === 109 ? 185 : 245), `column ${density} faded to ${least}/255`)
        assert.ok(Math.max(...blocked) - least < 55)
      }
    }
  })

  await t.test('a descending lens sees diffuse light below an overcast base without losing transmission', async () => {
    // Last 25 cm to 128 m inside a saturated bank. Use a dark direct
    // beam to isolate diffuse return from the bright haze below the lens.
    const rows = await strip(page, clouds + `
      @fragment
      fn main(input: FragmentInputs) -> FragmentOutputs {
        let y = 1.+fragmentInputs.position.x*.0005;
        let eye = vec3f(0.,y,0.);
        let d = vec3f(0.,-.6,.8);
        let sun = vec3f(0.,.7137,.70045);
        var air = SkyLight(vec3f(.01),vec3f(.21),vec3f(.073),sun,.85,1.7,false);
        let bright = cloudLight(eye,d,1e3,.5,air);
        air.floor = vec3f(0.);
        let dark = cloudLight(eye,d,1e3,.5,air);
        let screen = sqrt(bright.light.r+.42*bright.light.a);
        fragmentOutputs.color=vec4f(screen,bright.light.a,dark.light.a,bright.light.r-dark.light.r);
      }`, { deep: true, sheet: true, density: 255 })
    let last = 165
    for (let i=0; i<rows.length; i+=4) {
      const [screen, light, dark] = rows.slice(i, i+3)
      assert.equal(light, dark)
      assert.ok(Math.abs(screen-last)<=3, `step of ${screen-last} at ${i/4}`)
      last = screen
    }
    const base = rows.slice(0, 120*4).filter((_,i) => i%4===0)
    assert.ok(Math.min(...base)>=150)
    assert.ok(rows[96*4+3]>40, 'undercast missing at 48 m')
    assert.ok(rows[1]>245 && rows.at(-3)<20)
  })

  await t.test('adding clear air above the same short cloud keeps its optical depth', async () => {
    // Above 32 km the search for the head has settled. Below 40 km no
    // sample in the column is far enough to fade into the global map.
    // Extinction in air still changes with distance, so measure the gap.
    for (const phase of [0.1, 0.5, 0.9]) {
      const rows = await strip(page, clouds + `
        @fragment
        fn main(input: FragmentInputs) -> FragmentOutputs {
          let y: f32=32.+8.*fragmentInputs.position.x/256.;
          let bank=cloudLight(vec3f(0.,y,0.),vec3f(0.,-1.,0.),1e3,${phase},
            SkyLight(vec3f(1.),vec3f(1.),vec3f(.5),vec3f(0.,1.,0.),0.,40.,false));
          fragmentOutputs.color=vec4f(1.-bank.gap,1.-bank.light.a,bank.light.r,1.);
        }`, { deep: true, density: 109 })
      const blocked = rows.filter((_, i) => i % 4 === 0)
      assert.ok(Math.min(...blocked) > 185)
      const drift = Math.max(...blocked) - Math.min(...blocked)
      assert.ok(drift <= 2, `phase ${phase} changed opacity by ${drift}/255`)
    }
  })

  await t.test('a sheet shares the shade of a dense tower but keeps its own light above a gap or thin mist', async () => {
    // A 315 m middle sheet, sampled at 2 m intervals. Compare with
    // the low bank alone along each ray through the same column.
    for (const [base, water] of [[3.928, 44], [8.6, 44], [3.928, 0.08]]) {
      const rows = await strip(page, clouds + `
        @fragment
        fn main(input: FragmentInputs) -> FragmentOutputs {
          let bottom: f32=${base};
          let middle=vec4f(bottom,bottom+.315,.61,.16);
          let eye=vec3f(0.,bottom+(floor(fragmentInputs.position.x)-56.)*.002,0.);
          let d=vec3f(0.,-1.,0.); let sun=vec3f(0.,1.,0.);
          let low=cloudLight(eye,d,1e3,.5,SkyLight(vec3f(1.),vec3f(.2),vec3f(.08),sun,.76,1.7,false));
          let bank=allClouds(eye,eye,d,1e3,.5,SkyLight(vec3f(1.),vec3f(.2),vec3f(.08),sun,.76,1.7,false),middle);
          fragmentOutputs.color=vec4f(low.light.r,bank.light.r,1.-low.light.a,1.-bank.light.a);
        }`, { deep: true, density: 160, water })
      const gain = rows.filter((_, i) => i % 4 === 0).map((r, i) => rows[4 * i + 1] - r)
      const low = rows.filter((_, i) => i % 4 === 2)
      const bank = rows.filter((_, i) => i % 4 === 3)
      assert.ok(Math.max(...bank) >= 235)
      if (base < 8 && water > 1) {
        assert.ok(Math.min(...low) >= 245)
        assert.ok(Math.max(...gain) < 12, `sunlit sheet flashed by ${Math.max(...gain)}/255`)
      } else {
        if (water < 1) assert.ok(Math.max(...low) < 100)
        assert.ok(Math.max(...gain) > 40, `lost independent sheet at ${base} km, water ${water}`)
      }
    }
  })

  await t.test('changing cell size leaves distant middle-cloud erosion fixed to the chart', async () => {
    // Isolate fine erosion by feeding an analytic three-dimensional
    // field to the march. Across the strip the regional cell spacing
    // changes by only half a metre, 460 km from the chart origin.
    // Each fourth of the strip exercises an octave or a blend. The
    // second group straddles the octave boundary at 900 metres.
    const cell = `(array(.725,.9,1.12,1.4)[u32(fragmentInputs.position.x)/64u]
      +.0005*(fract(fragmentInputs.position.x/64.)-.5))`
    const source = clouds
      .replaceAll('uniforms.cloudCell', cell)
      .replace(/fn billow\(([^)]*)\) -> vec4f \{[^}]+\}/,
        'fn billow($1) -> vec4f { return vec4f(.5+.35*sin(70.*q.x)); }')
    assert.ok(source.includes('sin(70.*q.x)'))
    const rows = await strip(page, source + `
      @fragment
      fn main(input: FragmentInputs) -> FragmentOutputs {
        let middle=vec4f(3.929,4.244,.65,.82);
        let eye=vec3f(460.,7.6,0.);
        let bank=allClouds(eye,eye,vec3f(0.,-1.,0.),1e3,.5,
          SkyLight(vec3f(1.),vec3f(.24),vec3f(.1),vec3f(0.,1.,0.),0.,68.,false),middle);
        fragmentOutputs.color=vec4f(1.-bank.light.a,bank.light.r,bank.away*(1.-bank.light.a)/eye.y,1.);
      }`, { middle: true, density: 155 })
    const light = rows.filter((_, i) => i % 4 === 1)
    assert.ok(Math.max(...light) > 15)
    for (let i = 0; i < light.length; i += 64) {
      const group = light.slice(i, i + 64)
      assert.ok(Math.max(...group) - Math.min(...group) <= 2)
    }
  })

  await t.test('a sparse sheet keeps openings as they recede into orbit', async () => {
    for (const density of [125, 155]) {
      const rows = await strip(page, clouds + `
        @fragment
        fn main(input: FragmentInputs) -> FragmentOutputs {
          let middle=vec4f(3.929,4.244,.135,.159);
          let eye=vec3f(0.,15.+40.*fragmentInputs.position.x/256.,0.);
          let bank=allClouds(eye,eye,vec3f(0.,-1.,0.),1e3,.5,
            SkyLight(vec3f(1.),vec3f(1.),vec3f(.5),vec3f(0.,1.,0.),0.,68.,false),middle);
          fragmentOutputs.color=vec4f(1.-bank.light.a,bank.light.r,bank.away*(1.-bank.light.a)/eye.y,1.-bank.gap);
        }`, { middle: true, density })
      const line = rows.filter((_, i) => i % 4 === 0)
      if (density === 125) assert.ok(Math.max(...line) <= 3, `gap filled to ${Math.max(...line)}/255`)
      else assert.ok(Math.min(...line) > 180, `cloud vanished to ${Math.min(...line)}/255`)
    }
  })

  await t.test('the first middle clouds build up continuously in the volume and distant sheet', async () => {
    // A saturated map keeps the local patch equally dense even at sparse
    // regional cover. The last column is the established layer at 10%.
    for (const height of [6.76, 40]) {
      const rows = await strip(page, clouds + `
        @fragment
        fn main(input: FragmentInputs) -> FragmentOutputs {
          let x=floor(fragmentInputs.position.x);
          let middle=vec4f(2.,3.,select(.1,x/8000.,x<255.),0.);
          let eye=vec3f(0.,${height.toFixed(2)},0.);
          let bank=allClouds(eye,eye,vec3f(0.,-1.,0.),1e3,.5,
            SkyLight(vec3f(1.),vec3f(1.),vec3f(.5),vec3f(0.,1.,0.),0.,40.,false),middle);
          fragmentOutputs.color=vec4f(1.-bank.light.a,bank.light.r,bank.away*(1.-bank.light.a)/eye.y,1.-bank.gap);
        }`, { middle: true, density: 255 })
      for (let channel = 0; channel < 4; channel++) {
        const line = rows.filter((_, i) => i % 4 === channel)
        assert.equal(line[80], 0)
        assert.ok(Math.abs(2 * line[160] - line[255]) <= 2)
        assert.equal(line[240], line[255])
        assert.ok(line[240] > 20)
        for (let i = 1; i < line.length; i++)
          assert.ok(Math.abs(line[i] - line[i - 1]) <= 4, `height ${height}, channel ${channel} jumped at ${i}`)
      }
    }
  })

  for (const middle of [false, true])
    await t.test(`a grazing ray keeps the ${middle ? 'middle' : 'low'} bank through its base and top`, async () => {
      const rows = await strip(page, clouds + `
        fn opacity(y:f32,e:f32) -> f32 {
          let eye=vec3f(0.,y,0.); let d=vec3f(sqrt(1.-e*e),e,0.);
          let bank=allClouds(eye,eye,d,1e3,.5,SkyLight(vec3f(1.),vec3f(1.),vec3f(.5),vec3f(0.,1.,0.),0.,40.,false),uniforms.cloudMiddle);
          return 1.-bank.light.a;
        }
        @fragment
        fn main(input: FragmentInputs) -> FragmentOutputs {
          let dy=(floor(fragmentInputs.position.x)-128.)*.00001;
          fragmentOutputs.color=vec4f(opacity(2.+dy,-.032),opacity(3.+dy,-.032),opacity(2.+dy,-1.),1.);
        }`, { middle })
      // The shallow ray meets the rising bank about 64 km ahead when
      // right at its foot. A ray into the ground sees no second bank.
      const base = rows.filter((_, i) => i % 4 === 0)
      const roof = rows.filter((_, i) => i % 4 === 1)
      const down = rows.filter((_, i) => i % 4 === 2)
      for (const line of [base, roof]) {
        assert.ok(Math.min(...line) > 15, `bank vanished at sample ${line.indexOf(Math.min(...line))}`)
        assert.ok(Math.max(...line) - Math.min(...line) <= 5)
      }
      assert.equal(Math.max(...down), 0)
    })

  await t.test('an approaching horizon first reveals a fraction of the distant middle deck', async () => {
    const rows = await strip(page, clouds + `
      fn covered(y:f32,x:f32) -> f32 {
        // Tangent to the 2.4 km sheet, then a small tilt in either direction.
        let z=.002*(y-2.4); let e=-sqrt(z/(1.+z))+(floor(x)-128.)*.00007;
        let eye=vec3f(0.,y,0.); let d=vec3f(sqrt(1.-e*e),e,0.);
        let bank=allClouds(eye,eye,d,1e3,.5,SkyLight(vec3f(1.),vec3f(1.),vec3f(.5),vec3f(0.,1.,0.),0.,40.,false),uniforms.cloudMiddle);
        return 1.-bank.light.a;
      }
      @fragment
      fn main(input: FragmentInputs) -> FragmentOutputs {
        let x=fragmentInputs.position.x;
        fragmentOutputs.color=vec4f(covered(5.,x),covered(10.,x),covered(15.,x),1.);
      }`, { middle: true })
    for (let channel = 0; channel < 3; channel++) {
      const line = rows.filter((_, i) => i % 4 === channel)
      assert.ok(line[0] > 75)
      assert.equal(line.at(-1), 0)
      assert.ok(line[128] > 20 && line[128] < line[0] - 20)
      for (let i = 1; i < line.length; i++)
        assert.ok(Math.abs(line[i] - line[i - 1]) <= 6, `horizon jumped at sample ${i}`)
    }
  })
}
