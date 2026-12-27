// Run on WebGL2 with node tests/snow-light.test.mjs --gpu. Draw the actual
// weather shader over a flat receiver at production lens resolution.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { deposits, packDeposit } from '../src/sandbox/light/matter.ts'
import { heatedFloorKind } from '../src/sandbox/light/glsl.ts'
import { sheets } from '../src/sandbox/light/ledger.ts'
import foundations from '../src/sandbox/urban/admiralty/foundations.json' with { type: 'json' }

if (process.argv.includes('--gpu'))
  test('snow keeps both heated F1 pads, pavement and shelter visible from approach through touchdown', async t => {
    const loader = registerHooks({
      resolve(name, context, next) {
        if (context.parentURL?.includes('/src/sandbox/light/')) {
          if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
          if (name.startsWith('./') && !name.endsWith('.ts')) name += '.ts'
        }
        return next(name, context)
      },
    })
    const { soakShader } = await import('../src/sandbox/light/rain.ts')
    loader.deregister()
    const { chromium } = await import('playwright')
    const browser = await chromium.launch({ channel: process.env.GRAVITY_BROWSER || 'chrome' })
    t.after(() => browser.close())
    const page = await browser.newPage()
    const cases = []
    const [x0, z0, y, c, s] = foundations.ice.axis
    const pad = (u, v) => ({ x: x0 + c * u + s * v, z: z0 - s * u + c * v, y })
    const open = pad(44, 424)
    for (const d of [9350, 6500, 2500, 700, 260, 148, 110, 36, 15, 2]) {
      for (const u of [196, -196]) for (const kind of [1, heatedFloorKind])
        cases.push({ ...pad(u, 356), d, kind, expected: 'pad' })
      cases.push({ ...open, d, expected: 'snow' })
      cases.push({ ...open, d, roof: y + 8, expected: 'dry' })
      cases.push({ x: 255, z: 290, d, kind: heatedFloorKind, expected: 'dry' })
      cases.push({ x: 0, z: 0, d, expected: 'lane' })
    }
    // A future roof cannot dry a survey, and an inactive sheet cannot hide
    // it either. As the first beds arrive they ease into the existing relief.
    cases.push({ ...open, d: 90, roof: y + 8, share: 0, expected: 'snow' })
    for (let i = 0; i <= 8; i++) cases.push({ ...open, d: 16, sheet: i / 8, expected: 'arrival' })
    for (const d of [150, 750, 1800, 3200, 5100, 6500, 8300, 9100, 12500])
      cases.push({ x: 151, z: 91, d, yard: -1, expected: 'wind' })
    const report = await page.evaluate(({ shader, cases, matter, y, sheets }) => {
      const size = 9
      const gl = new OffscreenCanvas(size, size).getContext('webgl2', { antialias: false })
      const program = gl.createProgram()
      function add(type, source) {
        const s = gl.createShader(type)
        gl.shaderSource(s, '#version 300 es\n' + source)
        gl.compileShader(s)
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s))
        gl.attachShader(program, s)
      }
      add(gl.VERTEX_SHADER, 'out vec2 vUV;void main(){vUV=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(2.*vUV-1.,0.,1.);}')
      add(gl.FRAGMENT_SHADER, shader)
      gl.linkProgram(program)
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
      gl.useProgram(program)
      const u = name => gl.getUniformLocation(program, name)
      const attachments = [gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1, gl.COLOR_ATTACHMENT2]
      gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer())
      for (const attachment of attachments) {
        const out = gl.createTexture()
        gl.bindTexture(gl.TEXTURE_2D, out)
        gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, size, size)
        gl.framebufferTexture2D(gl.FRAMEBUFFER, attachment, gl.TEXTURE_2D, out, 0)
      }
      gl.drawBuffers(attachments)
      const textures = new Map()
      function tex(name, data, n = size) {
        if (!textures.has(name)) textures.set(name, { texture: gl.createTexture(), index: textures.size })
        const { texture, index } = textures.get(name)
        gl.activeTexture(gl.TEXTURE0 + index)
        gl.bindTexture(gl.TEXTURE_2D, texture)
        gl.uniform1i(u(name), index)
        for (const filter of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, filter, gl.NEAREST)
        const red = data.length === 1, pixels = new Float32Array(n * n * data.length)
        if (red) pixels.fill(data[0])
        else for (let i = 0; i < n * n; i++) pixels.set(data, i * 4)
        gl.texImage2D(gl.TEXTURE_2D, 0, red ? gl.R32F : gl.RGBA32F, n, n, 0, red ? gl.RED : gl.RGBA, gl.FLOAT, pixels)
      }
      tex('depthMap', [2 / 3])
      tex('surfaceNormal', [127 / 255, 1, 1, 1])
      tex('surfaceBase', [.31, .33, .35, .62])
      tex('snowGrain', [.5, .5, .5, 0])
      tex('frostFern', [0])
      for (const key of ['near', 'wide', 'ship', 'coat']) {
        tex(key + 'Heights', [y], sheets[key]?.size ?? size)
        tex(key + 'Bed', [0, 0, 0, 0])
      }
      for (const key of ['toSite', 'toShip', 'toCoat'])
        gl.uniformMatrix4fv(u(key), false, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])
      gl.uniform2f(u('full'), size, size)
      gl.uniform4f(u('lens'), .0004 * size, .0004 * size, 0, 0)
      gl.uniform1f(u('detailGrain'), .0024)
      gl.uniform4fv(u('deposit'), matter)
      gl.uniform2f(u('snowWind'), .8, .6)
      gl.uniform3f(u('sunward'), .8, .6, 0)
      gl.uniform4f(u('pile'), 1, 0, 0, 1)
      gl.uniform4f(u('fall'), 0, 0, .22, 0)
      gl.uniform1f(u('most'), .7)
      const samplers = Array.from({ length: gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) }, (_, i) => gl.getActiveUniform(program, i)).filter(v => v.type === gl.SAMPLER_2D)
      const results = cases.map(({ d, x, y = 0, z, roof = -50, kind = 1, yard = 1, share = 1, sheet = 0 }) => {
        gl.uniformMatrix4fv(u('observer'), false, [1, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, 0, x, d + y, z, 1])
        gl.uniform2f(u('clip'), d / 2, 2 * d)
        gl.uniform4f(u('plan'), x - 5, z - 5, 10, 10)
        gl.uniform1f(u('portShare'), share)
        gl.uniform1f(u('yard'), yard)
        gl.uniform2f(u('snowShare'), sheet, sheet)
        for (const [key, { piece, texel }] of Object.entries(sheets))
          gl.uniform4f(u(key + 'Tiles'), Math.floor(x / (piece * texel)) - 3, Math.floor(z / (piece * texel)) - 3, 262143, 262143)
        tex('surfaceMeta', [.1, .85, .68, kind / 255])
        tex('roof', [roof])
        gl.drawArrays(gl.TRIANGLES, 0, 3)
        const reads = attachments.map(attachment => {
          const pixel = new Uint8Array(4)
          gl.readBuffer(attachment)
          gl.readPixels(4, 4, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
          return [...pixel]
        })
        if (gl.getError() !== gl.NO_ERROR) throw Error('WebGL error during snow deposition')
        return reads
      })
      return { count: samplers.length, results }
    }, { shader: soakShader, cases, matter: packDeposit(deposits.snow), y, sheets })
    assert.equal(report.count, 15)
    const arrival = [], wind = []
    report.results.forEach(([normal, [red], meta], i) => {
      const { expected, d } = cases[i]
      const context = JSON.stringify([cases[i], report.results[i]])
      if (expected === 'pad' || expected === 'dry') assert.ok(red < 90 && meta[3] !== 4, context)
      if (expected === 'lane') assert.ok(red < 113, context)
      if (expected === 'snow' || expected === 'wind') assert.ok(red > 183 && meta[3] === 4, context)
      if (expected === 'arrival') arrival.push(red)
      if (expected === 'wind') wind.push([d, normal[0] * 256 + normal[2], red])
    })
    t.diagnostic(JSON.stringify({ samples: cases.length, samplers: report.count, arrival, wind }))
    assert.ok(arrival[0] > 183 && arrival.at(-1) < 115)
    assert.ok(arrival.slice(1).every((x, i) => Math.abs(x - arrival[i]) < 42))
    assert.ok(wind.slice(0, 5).every(([, x]) => Math.abs(x - 32767) > 2))
    assert.ok(wind.slice(-2).every(([, x]) => Math.abs(x - 32767) <= 2))
  })
