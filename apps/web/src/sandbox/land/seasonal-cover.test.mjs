import assert from 'node:assert/strict'
import test from 'node:test'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { deposits, packDeposit } from '../light/matter.ts'
import { climate } from '../light/climate.ts'
import { registerHooks } from 'node:module'
const hook = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.(ts|js|json)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
})

const { Pipeline } = await import('../light/pipeline.ts')
const { calmWeather, soakShader } = await import('../light/rain.ts')
const { SnowSheets } = await import('../light/snow.ts')
hook.deregister()

test('seasonal cover starts before traced geometry without drawing port sheets in open country', () => {
  const weather = calmWeather()
  // Actual winter profile of the Badlands mission. Less than one depth
  // step at launch, but 9 cm at altitude.
  climate(
    weather,
    0,
    0,
    undefined,
    {
      snow_m: 0.00172,
      pack: { depth_m: 0.09184, from_m: 166.35, full_m: 960 },
      wet: 0,
      water_mm: 0,
    },
    [],
    450,
    -681.34,
  )
  weather.yard = -1
  const stages = []
  const calls = []
  const effect = new Proxy(
    {},
    {
      get:
        (_, key) =>
        (...args) => {
          if (args[0] === 'pile') calls.push(args.slice(1))
        },
    },
  )
  const engine = {
    emptyTexture: { uniqueId: 0 },
    _gl: { generateMipmap() {} },
    _bindTextureDirectly() {},
    createRenderTargetTexture() {
      return { texture: {}, dispose() {} }
    },
    updateTextureWrappingMode() {},
    onContextRestoredObservable: { add() {}, remove() {} },
  }
  const web = {
    ready: false,
    get usable() { return this.ready },
    root: 11,
    hasStatic: false,
    texture: {
      getInternalTexture() {
        return { uniqueId: 1 }
      },
    },
  }
  const state = {
    engine,
    web,
    frame: { weather, ice: 0 },
    toSite: Matrix.Identity(),
    scene: { activeCamera: { globalPosition: Vector3.Zero(), getWorldMatrix: () => Matrix.IdentityReadOnly } },
    targets: { soak: {}, w: 8, h: 8, main: { textures: [0, 1, 2, 3] } },
    snow: new SnowSheets(engine),
    canopy() {},
    weather: Pipeline.prototype.weather,
    scour() {},
    see() {},
    aboard() {},
    draw() {},
    shipCoat() {
      assert.ok(web.ready)
    },
    bind(name) {
      stages.push(name)
      return effect
    },
  }
  const render = () => {
    stages.length = 0
    Pipeline.prototype.rain.call(state)
    return stages.slice()
  }
  assert.deepEqual(render(), ['grain', 'fern', 'soak'])
  assert.equal(state.soaked, true)
  assert.deepEqual(render(), ['soak'])
  web.ready = true
  assert.deepEqual(render(), ['soak'])
  assert.equal(calls.length, 3)
  assert.deepEqual(calls[0].slice(0, 2), [0, 1])
  assert.deepEqual(calls[0], calls[2])
  // Weather continues on the exposed survey while the closed berth
  // and its shelter map are loading. It must not invent a roof here.
  state.frame.site = { isEnabled: () => false }
  web.ready = false
  assert.deepEqual(render(), ['soak'])
  assert.equal(state.soaked, true)
  assert.equal(state.roof, undefined)
  state.snow.dispose()
})

// Opt in on the same browser runner as renderer-motion.mjs. Drive the real
// weather shader with a tiny synthetic depth buffer and a controllable roof.
test(
  'roofed decks stay dry under snow and high terrain stays covered across the 9 km handoff',
  { skip: !process.env.GRAVITY_BROWSER && 'Set GRAVITY_BROWSER to run the WebGL probe' },
  async (t) => {
    const { chromium } = await import('playwright')
    const browser = await chromium.launch({ channel: process.env.GRAVITY_BROWSER })
    t.after(() => browser.close())
    const page = await browser.newPage()
    const pixels = await page.evaluate(
      ({ source, deposit }) => {
        const canvas = document.createElement('canvas')
        const size = (canvas.width = canvas.height = 9)
        const gl = canvas.getContext('webgl2')
        const program = gl.createProgram()
        function shader(type, text) {
          const part = gl.createShader(type)
          gl.shaderSource(part, '#version 300 es\n' + text)
          gl.compileShader(part)
          if (!gl.getShaderParameter(part, gl.COMPILE_STATUS))
            throw Error(gl.getShaderInfoLog(part))
          gl.attachShader(program, part)
        }
        shader(
          gl.VERTEX_SHADER,
          'out vec2 vUV;void main(){vUV=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);gl_Position=vec4(vUV*2.-1.,0.,1.);}',
        )
        shader(gl.FRAGMENT_SHADER, source)
        gl.linkProgram(program)
        if (!gl.getProgramParameter(program, gl.LINK_STATUS))
          throw Error(gl.getProgramInfoLog(program))
        gl.useProgram(program)
        const loc = (name) => gl.getUniformLocation(program, name)
        function texture(values, floating = false) {
          const tex = gl.createTexture()
          gl.bindTexture(gl.TEXTURE_2D, tex)
          for (const key of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
            gl.texParameteri(gl.TEXTURE_2D, key, gl.NEAREST)
          const data =
            values &&
            (floating ? Float32Array : Uint8Array).from(
              { length: size * size * 4 },
              (_, i) => values[i % 4],
            )
          gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            floating ? gl.RGBA32F : gl.RGBA8,
            size,
            size,
            0,
            gl.RGBA,
            floating ? gl.FLOAT : gl.UNSIGNED_BYTE,
            data,
          )
          return tex
        }
        gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer())
        gl.drawBuffers(
          [0, 1, 2].map((i) => {
            const a = gl.COLOR_ATTACHMENT0 + i
            gl.framebufferTexture2D(gl.FRAMEBUFFER, a, gl.TEXTURE_2D, texture(null), 0)
            return a
          }),
        )
        function input(name, unit, values, floating = false) {
          gl.activeTexture(gl.TEXTURE0 + unit)
          gl.uniform1i(loc(name), unit)
          texture(values, floating)
        }
        input('depthMap', 0, [0, 0, 0, 255])
        input('surfaceBase', 1, [64, 50, 44, 128])
        input('surfaceNormal', 2, [127, 255, 255, 255])
        input('surfaceMeta', 3, [0, 154, 185, 1])
        const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]
        const site = [...identity]
        site[13] = 4
        gl.uniformMatrix4fv(loc('toSite'), false, site)
        gl.uniform4fv(loc('deposit[0]'), deposit)
        gl.uniform4f(loc('lens'), 0.02, 0.02, 0, 0)
        gl.uniform4f(loc('plan'), -10, -10, 20, 20)
        gl.uniform2f(loc('full'), size, size)
        gl.uniform4f(loc('pile'), 1, 1, -5, 5)
        function pixel(depth, yard, roof, snow, portShare = 1) {
          gl.uniform1f(loc('portShare'), portShare)
          input('roof', 4, [roof, 0, 0, 1], true)
          const camera = [...identity]
          camera[14] = depth
          gl.uniformMatrix4fv(loc('observer'), false, camera)
          gl.uniform2f(loc('clip'), depth, depth + 1)
          gl.uniform1f(loc('yard'), yard)
          gl.uniform4f(loc('fall'), 0, 0, snow, 0)
          gl.drawArrays(gl.TRIANGLES, 0, 3)
          const p = new Uint8Array(4)
          gl.readBuffer(gl.COLOR_ATTACHMENT1)
          gl.readPixels(4, 4, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p)
          if (gl.getError() !== gl.NO_ERROR) throw Error('weather pass failed')
          return [...p]
        }
        return {
          open: pixel(50, 0, -50, 0.2),
          deck: pixel(50, 0, 20, 0.2),
          preview: pixel(50, 0, 20, 0.2, 0),
          bare: pixel(50, -1, -50, 0),
          ridge: pixel(8999, -1, -50, 0.2),
          high: pixel(9001, -1, -50, 0.2),
          distant: pixel(16000, -1, -50, 0.2),
        }
      },
      { source: soakShader, deposit: packDeposit(deposits.snow) },
    )
    t.diagnostic(JSON.stringify(pixels))
    assert.deepEqual(pixels.deck, pixels.bare)
    assert.deepEqual(pixels.preview, pixels.open)
    assert.ok(pixels.open[0] > pixels.deck[0] + 100)
    assert.ok(pixels.distant[0] > 180)
    assert.ok(Math.abs(pixels.ridge[0] - pixels.high[0]) < 10)
  },
)
