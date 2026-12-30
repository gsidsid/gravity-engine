// node tests/rock-materials.test.mjs --gpu checks the compiled material on WebGL 2.
import test from 'node:test'
import assert from 'node:assert/strict'
import { known, sub, weather } from '../src/sandbox/genesis/skin.ts'
import { constants, skin_glsl, skinUniforms, skinValues } from '../src/sandbox/genesis/skin.glsl.ts'

const air = { pressure_pa: 100840, oxygen: 1, liquid_m_y: .065, dust: .46,
  dust_tone: [.48, .28, .17], life: .225, bare_ky: 12, flakes: .3 }
const materials = Object.entries(known).map(([name, make], i) => {
  const coat = weather(air, make)
  return { name, make, coat, values: [...skinValues(make, coat)], key: sub(2026, i) }
})

test('the mineral rows preserve proportions, iron, strata, erosion and the actual climate', () => {
  assert.ok(materials.length >= 9)
  for (const { name, make: m, coat: w, values: flat } of materials) {
    assert.equal(flat.length, 64)
    const row = i => flat.slice(i * 4, (i + 1) * 4)
    const equal = (i, values) => assert.deepEqual(row(i), values.map(Math.fround), name)
    m.minerals.forEach(({tone, share, iron, hard, shine}, i) => {
      equal(i, [...tone, share])
      equal(i + 4, [iron, hard, shine, 0])
    })
    equal(8, [m.grain_m, m.flat, m.layer_m, 0])
    equal(9, [m.layers, m.folded, m.gas, 0])
    equal(10, [m.gas_m, m.veins, m.breaks, 0])
    equal(11, [w.rind, w.worn, w.rust, w.coat])
    equal(12, [w.seep, w.lime, w.film, w.space])
    equal(13, [air.dust, air.life, air.flakes, 0])
    equal(14, [...w.coat_tone, 0])
    equal(15, [...air.dust_tone, 0])
  }
})

if (process.argv.includes('--gpu')) test('changing rock and seed in one program preserves colour, finish and relief', async t => {
  const { chromium } = await import('playwright')
  const browser = await chromium.launch({ channel: process.env.GRAVITY_BROWSER || 'chrome' })
  t.after(() => browser.close())
  const page = await browser.newPage()
  const head = '#version 300 es\n' + skin_glsl
  const reference = materials.map(({make, coat, key, name, values}) => ({
    key, name, values, source: head + constants(make, coat) + 'const uint stoneKey=' + key + 'u;\n',
  }))
  const tested = await page.evaluate(compare, {
    reference, shared: head + skinUniforms + 'uniform highp uint stoneKey;\n',
  })
  for (const {name, samples, tone, finish, pit, mm, large} of tested) {
    t.diagnostic(`${name} · ${samples} texels · ${large} above two codes or 0.05 mm`)
    assert.equal(samples, 6 * 64 * 64)
    // Folding a constant instead of loading a float can tip a texel over a
    // bedding or grain boundary. Bound both the average and the outliers.
    assert.ok(Math.max(tone, finish, pit) / samples < .05, name)
    assert.ok(mm / samples < .01, name)
    assert.ok(large / samples < .01, name)
  }
})

function compare({reference, shared}) {
  const gl = document.createElement('canvas').getContext('webgl2', {antialias: false})
  const n = 64
  const program = (source, dynamic) => {
    const p = gl.createProgram()
    const compile = (kind, text) => {
      const shader = gl.createShader(kind)
      gl.shaderSource(shader, text)
      gl.compileShader(shader)
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
      gl.attachShader(p, shader)
      gl.deleteShader(shader)
    }
    compile(gl.VERTEX_SHADER, `#version 300 es
      void main(){gl_Position=vec4(vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.,0.,1.);}`)
    compile(gl.FRAGMENT_SHADER, source + `
      uniform highp float extent;
      uniform highp uint variant;
      layout(location=0) out vec4 tone;
      layout(location=1) out vec4 relief;
      void main(){
        ${dynamic ? 'Make rock=stoneType(); Weather weather=stoneWeather();' : ''}
        vec2 uv=gl_FragCoord.xy/32.-1.;
        vec3 p=vec3(uv,dot(uv,vec2(.175,.31)))*extent;
        vec3 n=normalize(vec3(uv.x,1.,uv.y));
        ivec3 o=piece(variant);
        float up=.61*extent+p.y;
        float open=(.35+.65*rise(n.y,-.7,.6))*(.4+.6*rise(up,0.,.25));
        Place at=Place(o,p,p.y+float(o.y),n,open,25.,.2,bare(variant,n),0.,
          .002*(1.-rise(up,0.,.4)),clamp(.16*extent,.01,1.1),2.*extent/62.);
        Form f=form(stoneKey,rock,weather,at);
        tone=paint(stoneKey,rock,weather,at,f);
        float h=clamp((f.h+.064)/.128,0.,1.)*65535.;
        relief=vec4(floor(h/256.),floor(mod(h,256.)),f.pit*255.,255.)/255.;
      }`)
    gl.linkProgram(p)
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p))
    return p
  }
  const unified = program(shared, true)
  const originals = reference.map(m => program(m.source, false))
  gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer())
  for (const [i, format] of [gl.SRGB8_ALPHA8, gl.RGBA8].entries()) {
    const tex = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.texStorage2D(gl.TEXTURE_2D, 1, format, n, n)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, tex, 0)
  }
  gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1])
  gl.disable(gl.DITHER)
  gl.viewport(0, 0, n, n)
  const read = (p, material, side) => {
    gl.useProgram(p)
    const loc = name => gl.getUniformLocation(p, name)
    gl.uniform1f(loc('extent'), 2 ** (-5 + 1.4 * side))
    gl.uniform1ui(loc('variant'), (542 + side * 497) | ((4962 + side * 497) << 16))
    if (p === unified) {
      gl.uniform4fv(loc('strata[0]'), material.values)
      gl.uniform1ui(loc('stoneKey'), material.key)
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    const pixels = new Uint8Array(n * n * 8)
    for (let k = 0; k < 2; k++) {
      gl.readBuffer(gl.COLOR_ATTACHMENT0 + k)
      gl.readPixels(0, 0, n, n, gl.RGBA, gl.UNSIGNED_BYTE, pixels, k * n * n * 4)
    }
    if (gl.getError() || !pixels.subarray(0, n * n * 4).some(x => x > 0)) throw Error('Invalid stone draw')
    return pixels
  }
  const results = reference.map(m => ({name: m.name, samples: 0, tone: 0, finish: 0, mm: 0, pit: 0, large: 0}))
  for (let side = 0; side < 6; side++) {
    for (const [i, m] of reference.entries()) {
      const a = read(originals[i], m, side), b = read(unified, m, side), r = results[i]
      for (let j = 0; j < n * n * 4; j += 4) {
        const h = j + n * n * 4
        const tone = Math.max(...[0,1,2].map(k => Math.abs(a[j+k] - b[j+k])))
        const finish = Math.abs(a[j+3] - b[j+3]), pit = Math.abs(a[h+2] - b[h+2])
        const mm = Math.abs((a[h] - b[h]) * 256 + a[h+1] - b[h+1]) * 128 / 65535
        r.samples++
        r.tone += tone
        r.finish += finish
        r.mm += mm
        r.pit += pit
        if (Math.max(tone, finish, pit) > 2 || mm > .05) r.large++
      }
    }
  }
  return results
}
