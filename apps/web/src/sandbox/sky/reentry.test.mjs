import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test, { after, before } from 'node:test'
import { cloudExposure, terrainClip } from './handoff.ts'
import { iceLight } from './approach.ts'
import { cloudGround } from './shade.ts'

// node apps/web/src/sandbox/sky/reentry.test.mjs --gpu
// A uniform bank isolates optical depth and illumination from any change
// in the sampled weather. Each column is one height on a vertical flight.
async function strip(browser, fragment, { middle = false, density = 189, deep = false, water = 44 } = {}) {
  const page = await browser.newPage()
  try {
    return await page.evaluate(({ fragment, middle, density, deep, water }) => {
      const width = 256
      const gl = new OffscreenCanvas(width, 1).getContext('webgl2', { antialias: false })
      gl.disable(gl.DITHER)
      const program = gl.createProgram()
      function add(kind, source) {
        const shader = gl.createShader(kind)
        gl.shaderSource(shader, '#version 300 es\n' + source)
        gl.compileShader(shader)
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
        gl.attachShader(program, shader)
      }
      add(gl.VERTEX_SHADER, 'void main(){gl_Position=vec4(2.*vec2((gl_VertexID<<1)&2,gl_VertexID&2)-1.,0.,1.);}')
      add(gl.FRAGMENT_SHADER, 'precision highp float;precision highp int;out vec4 pixel;\n' + fragment)
      gl.linkProgram(program)
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
      gl.useProgram(program)
      const at = (name) => gl.getUniformLocation(program, name)
      if (deep) {
        gl.uniform4f(at('cloudBody'), 1, 8, 1, 0.6)
        gl.uniform4f(at('cloudStyle'), 1.1, 1.325, 0.5, water)
        gl.uniform4f(at('cloudLook'), 0.61, 0, 1.9, 0.35)
      } else {
        gl.uniform4f(at('cloudBody'), 2, 3, middle ? 0 : 0.95, 0.9)
        gl.uniform4f(at('cloudStyle'), 1.1, 0.85, 0, 20)
        gl.uniform4f(at('cloudLook'), 1, 0, 1, 0.35)
      }
      gl.uniform4f(at('cloudMiddle'), 2, 3, middle ? 1 : 0, 0)
      gl.uniform1f(at('cloudCell'), 1)
      gl.uniform1f(at('cloudSteps'), 72)
      gl.uniform1f(at('cloudBend'), 0.0005) // home planet, radius 1000 km
      const texel = new Uint8Array(4).fill(density)
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, texel)
      gl.activeTexture(gl.TEXTURE1)
      gl.bindTexture(gl.TEXTURE_3D, gl.createTexture())
      gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA, 1, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, texel)
      gl.uniform1i(at('cloudBase'), 1)
      gl.uniform1i(at('cloudFine'), 1)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      const values = new Uint8Array(width * 4)
      gl.readPixels(0, 0, width, 1, gl.RGBA, gl.UNSIGNED_BYTE, values)
      if (gl.getError() !== gl.NO_ERROR) throw Error('WebGL readback failed')
      return Array.from(values)
    }, { fragment, middle, density, deep, water })
  } finally {
    await page.close()
  }
}

if (process.argv.includes('--gpu')) {
  const { chromium } = await import('playwright')
  let browser
  before(async () => { browser = await chromium.launch() })
  after(async () => browser?.close())

  test('the direct beam crosses the base with the craft and recovers through the bank', async () => {
    const rows = await strip(browser, cloudGround + `
      void main(){
        vec3 p=vec3(0.,2.+(floor(gl_FragCoord.x)-16.)*.005,0.);
        pixel=vec4(cloudShade(p,vec3(.6,.8,0.)),cloudShade(p,vec3(0.,1.,0.)),
          cloudShade(p,vec3(1.,0.,0.)),1.);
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

  const loader = registerHooks({
    resolve(name, context, next) {
      if (context.parentURL?.endsWith('/sky/cloudscape.ts')) {
        if (name.startsWith('@babylonjs/core/')) name += '.js'
        if (name === './shade') name += '.ts'
      }
      return next(name, context)
    },
  })
  const { clouds, cloudOnto } = await import('./cloudscape.ts')
  loader.deregister()

  test('a cloud taking over reprojection never clips itself as a mountain', async () => {
    const rows = await strip(browser, 'const float planetKm=1000.;\n' + terrainClip + iceLight + cloudOnto + `
      float coverage(float surface,float seen){
        float range=terrainLimit(seen,groundSeat(true,30.,1.,surface));
        vec4 low=cloudOnto(vec4(.4,.4,.4,.2),vec3(25.,0.,24.)*.8,vec3(1.),-1.,30.,range);
        return 1.-low.a;
      }
      void main(){
        // The projected depth changes from sea level to the top deck
        // as the underpaint crosses half opacity at a 30 km lens.
        float seen=gl_FragCoord.x>128.?25.:30.;
        pixel=vec4(coverage(30.,seen),coverage(23.,23.),.4*groundSeat(true,30.,.35,200.),groundSeat(false,30.,1.,0.));
      }`)
    for (let i = 0; i < rows.length; i += 4) assert.deepEqual(rows.slice(i, i + 4), [204, 0, 102, 0])
  })

  test('the rainy cloud top opens only above the deck, at the same rate through a thin edge', async () => {
    const rows = await strip(browser, cloudExposure + `
      void main(){
        float km=8.+floor(gl_FragCoord.x)*.16;
        vec4 full=cloudTop(vec4(.4,.4,.4,0.),km,9.,.8,.76);
        vec4 edge=cloudTop(vec4(.1,.1,.1,.75),km,9.,.8,.76);
        vec4 tall=cloudTop(vec4(.4,.4,.4,0.),km,19.,.8,.76);
        pixel=vec4(full.r,edge.r*4.,tall.r,edge.a);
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

  test('zoom across a wet sunlit sky spreads the exposure change without darkening twilight', async () => {
    // The same wet bank at the lens heights of a rapid island ascent.
    // At noon the nearby top is about 165/255, the globe about 230/255.
    // Fading the two display values directly gave a 35/255 step.
    const rows = await strip(browser, cloudExposure + `
      void main(){
        const float path[7]=float[7](11.25,14.36,18.15,22.82,28.62,35.47,43.40);
        float km=path[min(6,int(gl_FragCoord.x))],share=1.-smoothstep(28.,44.,km);
        vec4 cloud=vec4(vec3((165./255.)*(165./255.)),0.);
        vec3 top=sqrt(cloudTop(cloud,km,9.,.89,.76).rgb);
        vec3 noon=betweenSkies(vec3(230./255.),top,share,.76);
        vec3 dry=cloudTop(cloud,km,9.,.89,0.).rgb;
        vec3 dusk=cloudTop(cloud,km,9.,0.,.76).rgb;
        vec3 both=betweenSkies(vec3(.15),vec3(.65),.5,.76);
        pixel=vec4(noon.r,sqrt(dry.r),sqrt(dusk.r),both.r);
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

  test('light rain keeps the dry exposure and a storm sets in continuously', async () => {
    const rows = await strip(browser, cloudExposure + `
      void main(){
        float rain=floor(gl_FragCoord.x)/255.;
        vec3 top=cloudTop(vec4(.4,.4,.4,0.),32.,9.,.8,rain).rgb;
        vec3 mixLight=betweenSkies(vec3(.15),vec3(.65),.5,rain);
        vec4 trace=cloudTop(vec4(vec3(.00008),.9998),32.,9.,.8,rain);
        pixel=vec4(top.r,mixLight.r,trace.r*5000.,1.);
      }`)
    // Transmission rounds to 1 in RGBA16F, while a trace of colour survives.
    for (let x = 0; x < 256; x++) assert.equal(rows[x * 4 + 2], 102)
    for (let x = 0; x < 256; x++) for (let i = x * 4; i <= x * 4 + 1; i++) {
      if (x < 64) assert.equal(rows[i], 102)
      else assert.ok(rows[i] >= rows[i - 4] && rows[i] <= rows[i - 4] + 2)
    }
  })

  test('zooming above a rainy deck keeps short cloud heads and real gaps distinct', async () => {
    // From 27 to 38 km only the distance to this vertical column changes.
    // Adjacent texel values give clear air, a short head and a thick bank.
    // A fine march through the short one blocks about 93% of the light.
    for (const density of [108, 109, 110]) {
      const rows = await strip(browser, clouds + `
        void main(){
          float y=27.+11.*gl_FragCoord.x/256.,away;
          vec4 bank=cloudLight(vec3(0.,y,0.),vec3(0.,-1.,0.),1e3,.5,
            vec3(1.),vec3(1.),vec3(.5),vec3(0.,1.,0.),0.,40.,away);
          pixel=vec4(1.-cloudGap,1.-bank.a,bank.r,1.);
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

  test('adding clear air above the same short cloud keeps its optical depth', async () => {
    // Above 32 km the search for the head has settled. Below 40 km no
    // sample in the column is far enough to fade into the global map.
    // Extinction in air still changes with distance, so measure the gap.
    for (const phase of [0.1, 0.5, 0.9]) {
      const rows = await strip(browser, clouds + `
        void main(){
          float y=32.+8.*gl_FragCoord.x/256.,away;
          vec4 bank=cloudLight(vec3(0.,y,0.),vec3(0.,-1.,0.),1e3,${phase},
            vec3(1.),vec3(1.),vec3(.5),vec3(0.,1.,0.),0.,40.,away);
          pixel=vec4(1.-cloudGap,1.-bank.a,bank.r,1.);
        }`, { deep: true, density: 109 })
      const blocked = rows.filter((_, i) => i % 4 === 0)
      assert.ok(Math.min(...blocked) > 185)
      const drift = Math.max(...blocked) - Math.min(...blocked)
      assert.ok(drift <= 2, `phase ${phase} changed opacity by ${drift}/255`)
    }
  })

  test('a sheet shares the shade of a dense tower but keeps its own light above a gap or thin mist', async () => {
    // A 315 m middle sheet, sampled at 2 m intervals. Compare with
    // the low bank alone along each ray through the same column.
    const probe = clouds.replace('uniform vec4 cloudMiddle;', 'vec4 cloudMiddle;')
    for (const [base, water] of [[3.928, 44], [8.6, 44], [3.928, 0.08]]) {
      const rows = await strip(browser, probe + `
        void main(){
          float bottom=${base},away;
          cloudMiddle=vec4(bottom,bottom+.315,.61,.16);
          vec3 eye=vec3(0.,bottom+(floor(gl_FragCoord.x)-56.)*.002,0.);
          vec3 d=vec3(0.,-1.,0.),sun=vec3(0.,1.,0.);
          vec4 low=cloudLight(eye,d,1e3,.5,vec3(1.),vec3(.2),vec3(.08),sun,.76,1.7,away);
          vec4 bank=allClouds(eye,eye,d,1e3,.5,vec3(1.),vec3(.2),vec3(.08),sun,.76,1.7,away);
          pixel=vec4(low.r,bank.r,1.-low.a,1.-bank.a);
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

  test('a sparse sheet keeps openings as they recede into orbit', async () => {
    const probe = clouds.replace('uniform vec4 cloudMiddle;', 'vec4 cloudMiddle;')
    for (const density of [125, 155]) {
      const rows = await strip(browser, probe + `
        void main(){
          cloudMiddle=vec4(3.929,4.244,.135,.159);
          vec3 eye=vec3(0.,15.+40.*gl_FragCoord.x/256.,0.);
          float away;
          vec4 bank=allClouds(eye,eye,vec3(0.,-1.,0.),1e3,.5,
            vec3(1.),vec3(1.),vec3(.5),vec3(0.,1.,0.),0.,68.,away);
          pixel=vec4(1.-bank.a,bank.r,away*(1.-bank.a)/eye.y,1.-cloudGap);
        }`, { middle: true, density })
      const line = rows.filter((_, i) => i % 4 === 0)
      if (density === 125) assert.ok(Math.max(...line) <= 3, `gap filled to ${Math.max(...line)}/255`)
      else assert.ok(Math.min(...line) > 180, `cloud vanished to ${Math.min(...line)}/255`)
    }
  })

  test('the first middle clouds build up continuously in the volume and distant sheet', async () => {
    // A saturated map keeps the local patch equally dense even at sparse
    // regional cover. The last column is the established layer at 10%.
    const probe = clouds.replace('uniform vec4 cloudMiddle;', 'vec4 cloudMiddle;')
    for (const height of [6.76, 40]) {
      const rows = await strip(browser, probe + `
        void main(){
          float x=floor(gl_FragCoord.x);
          cloudMiddle=vec4(2.,3.,x<255.?x/8000.:.1,0.);
          vec3 eye=vec3(0.,${height.toFixed(2)},0.);
          float away;
          vec4 bank=allClouds(eye,eye,vec3(0.,-1.,0.),1e3,.5,
            vec3(1.),vec3(1.),vec3(.5),vec3(0.,1.,0.),0.,40.,away);
          pixel=vec4(1.-bank.a,bank.r,away*(1.-bank.a)/eye.y,1.-cloudGap);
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
    test(`a grazing ray keeps the ${middle ? 'middle' : 'low'} bank through its base and top`, async () => {
      const rows = await strip(browser, clouds + `
        float opacity(float y,float e){
          float away;
          vec3 eye=vec3(0.,y,0.),d=vec3(sqrt(1.-e*e),e,0.);
          vec4 bank=allClouds(eye,eye,d,1e3,.5,vec3(1.),vec3(1.),vec3(.5),vec3(0.,1.,0.),0.,40.,away);
          return 1.-bank.a;
        }
        void main(){
          float dy=(floor(gl_FragCoord.x)-128.)*.00001;
          pixel=vec4(opacity(2.+dy,-.032),opacity(3.+dy,-.032),opacity(2.+dy,-1.),1.);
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

  test('an approaching horizon first reveals a fraction of the distant middle deck', async () => {
    const rows = await strip(browser, clouds + `
      float covered(float y){
        // Tangent to the 2.4 km sheet, then a small tilt in either direction.
        float z=.002*(y-2.4),e=-sqrt(z/(1.+z))+(floor(gl_FragCoord.x)-128.)*.00007;
        vec3 eye=vec3(0.,y,0.),d=vec3(sqrt(1.-e*e),e,0.);
        float away;
        vec4 bank=allClouds(eye,eye,d,1e3,.5,vec3(1.),vec3(1.),vec3(.5),vec3(0.,1.,0.),0.,40.,away);
        return 1.-bank.a;
      }
      void main(){pixel=vec4(covered(5.),covered(10.),covered(15.),1.);}`, { middle: true })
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
