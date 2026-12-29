import assert from 'node:assert/strict'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

// Remove the slowly varying weather, then compare the detail at every
// fourth pixel. A rotated tile would pass an axes-only check.
function contrast(pixels, width, height) {
  const step = 4
  const inset = 8
  const detail = new Float32Array(width * height)
  let energy = 0
  for (let y = inset; y < height - inset; y++) {
    for (let x = inset; x < width - inset; x++) {
      const i = x + y * width
      const row = width * inset
      detail[i] =
        pixels[i] - (pixels[i - inset] + pixels[i + inset] + pixels[i - row] + pixels[i + row]) / 4
      energy += detail[i] ** 2
    }
  }
  let peak = 0
  for (let dy = 0; dy <= height / 2; dy += step) {
    for (let dx = -width / 2; dx <= width / 2; dx += step) {
      if (dx * dx + dy * dy < 40 ** 2) continue // at least half the expected period
      let a = 0,
        b = 0,
        ab = 0
      for (let y = inset; y < height - inset - dy; y += step) {
        for (let x = inset - Math.min(0, dx); x < width - inset - Math.max(0, dx); x += step) {
          const l = detail[x + y * width]
          const r = detail[x + dx + (y + dy) * width]
          a += l * l
          b += r * r
          ab += l * r
        }
      }
      peak = Math.max(peak, ab / Math.sqrt(a * b))
    }
  }
  return { peak, rms: Math.sqrt(energy / ((width - 2 * inset) * (height - 2 * inset))) }
}

// node apps/web/src/sandbox/sky/repetition.test.mjs --gpu
if (process.argv.includes('--gpu'))
  test('rain over Forest has distinct sunlit heads in the low and middle banks', async () => {
    const { build } = await import('vite')
    const { chromium } = await import('playwright')
    const entry = fileURLToPath(new URL('./repetition-probe.ts', import.meta.url))
    const [bundle] = await build({
      configFile: false,
      logLevel: 'error',
      plugins: [
        {
          name: 'rain-deck',
          resolveId: (id) => (id === entry ? id : null),
          load: (id) =>
            id === entry
              ? `
          export { Engine } from '@babylonjs/core/Engines/engine'
          export { Scene } from '@babylonjs/core/scene'
          export { clouds, createCloudscape } from './cloudscape.ts'
        `
              : null,
        },
      ],
      build: { lib: { entry, name: 'deck', formats: ['iife'] }, write: false },
    })
    const browser = await chromium.launch()
    try {
      const page = await browser.newPage()
      await page.addScriptTag({ content: bundle.output[0].code })
      const { middle, low, w, h } = await page.evaluate(async () => {
        const canvas = document.createElement('canvas')
        const engine = new deck.Engine(canvas, false)
        const weather = deck.createCloudscape(new deck.Scene(engine))
        for (let i = 0; !weather.ready && i < 1000; i++)
          await new Promise((resolve) => setTimeout(resolve, 10))
        if (!weather.ready) throw Error('Cloud generation did not finish')
        const w = 384,
          h = 256
        engine.setSize(w, h)
        const gl = engine._gl
        gl.bindFramebuffer(gl.FRAMEBUFFER, null)
        gl.bindVertexArray(gl.createVertexArray())
        gl.viewport(0, 0, w, h)
        for (const mode of [gl.DITHER, gl.BLEND, gl.DEPTH_TEST, gl.CULL_FACE]) gl.disable(mode)
        const program = gl.createProgram()
        function add(type, source) {
          const s = gl.createShader(type)
          gl.shaderSource(s, '#version 300 es\n' + source)
          gl.compileShader(s)
          if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s))
          gl.attachShader(program, s)
        }
        add(
          gl.VERTEX_SHADER,
          'void main(){gl_Position=vec4(2.*vec2((gl_VertexID<<1)&2,gl_VertexID&2)-1.,0.,1.);}',
        )
        // Orthographic rays keep the 2 km middle and 7.3 km low periods
        // at 80 pixels without the flight camera's perspective and jitter.
        add(
          gl.FRAGMENT_SHADER,
          'precision highp float;precision highp int;out vec4 pixel;\n' +
            deck.clouds +
            `
          uniform bool under;
          void main(){
            float distance_;
            if(under){
              vec3 p=vec3(-242.26,22.56,-1186.84);
              p.xz+=(gl_FragCoord.xy-vec2(192.,128.))/(80.*.137);
              vec4 cloud=cloudLight(p,vec3(0.,-1.,0.),95.,.5,vec3(1.),vec3(.7),
                vec3(.2),normalize(vec3(-.179,.89,.419)),0.,24.,distance_);
              pixel=vec4(cloud.rgb,1.);
              return;
            }
            vec3 eye=vec3(-242.26,9.66,-1186.84);
            eye.xz+=(gl_FragCoord.xy-vec2(192.,128.))*.025;
            int used=0;
            vec4 cloud=middleLight(eye,vec3(0.,-1.,0.),eye.yy-cloudMiddle.yx,used,.5,
              cloudMiddle.x,cloudMiddle.y,smoothstep(.12,.6,cloudMiddle.w),vec3(1.),vec3(.7),
              vec3(.2),normalize(vec3(.793,.603,.088)),0.,distance_);
            pixel=vec4(cloud.rgb*.4,1.);
          }
        `,
        )
        gl.linkProgram(program)
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
        gl.useProgram(program)
        const at = (name) => gl.getUniformLocation(program, name)
        gl.uniform4f(at('cloudMiddle'), 3.67, 4.62, 0.98, 0.28)
        gl.uniform1f(at('cloudCell'), 3.81)
        gl.uniform4f(at('cloudLook'), 0.61, 0, 1.9, 0.35)
        gl.uniform1f(at('cloudBend'), 0.0005)
        gl.uniform4f(at('cloudBody'), 0.98, 7.98, 1, 0.6)
        gl.uniform4f(at('cloudStyle'), 1.1, 1.325, 0.5, 43.81)
        gl.uniform4f(at('cloudKind'), 0.103, 0, 0, 0)
        gl.uniform2f(at('cloudLean'), 7.59, 3.61)
        gl.uniform1f(at('cloudSteps'), 72)
        for (const [unit, key] of ['base', 'fine', 'map'].entries()) {
          const texture = weather[key].getInternalTexture()
          const target = texture.is3D ? gl.TEXTURE_3D : gl.TEXTURE_2D
          gl.activeTexture(gl.TEXTURE0 + unit)
          gl.bindTexture(target, texture._hardwareTexture.underlyingResource)
          for (const axis of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R])
            gl.texParameteri(target, axis, gl.REPEAT)
          gl.uniform1i(at(['cloudBase', 'cloudFine', 'cloudMap'][unit]), unit)
        }
        const rgba = new Uint8Array(w * h * 4)
        function read(under) {
          gl.uniform1i(at('under'), under)
          gl.drawArrays(gl.TRIANGLES, 0, 3)
          gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, rgba)
          if (gl.getError() !== gl.NO_ERROR) throw Error('Cloud readback failed')
          return Array.from(rgba.filter((_, i) => i % 4 === 0))
        }
        const middle = read(0)
        const low = read(1)
        engine.dispose()
        return { middle, low, w, h }
      })
      for (const [bank, pixels, relief, limit] of [
        ['middle', middle, 2, 0.3],
        ['low', low, 6, 0.2],
      ]) {
        const { peak, rms } = contrast(pixels, w, h)
        assert.ok(rms > relief, `lost the ${bank} bank relief: ${rms}`)
        assert.ok(peak < limit, `coherent translated ${bank} cloud detail: ${peak}`)
      }
    } finally {
      await browser.close()
    }
  })
