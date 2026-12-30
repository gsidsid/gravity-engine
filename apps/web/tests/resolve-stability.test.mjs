// Run `node tests/resolve-stability.test.mjs --gpu` from apps/web for the
// actual fragment program. No game, uploads, image files or timing hooks.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { pathGrid } from '../src/sandbox/light/pathGrid.ts'

const phases = Array.from({ length: 32 }, (_, i) => pathGrid(i))

test('the current nine source samples include the closest jittered pixel at both output scales', () => {
  for (const { jx, jy } of phases) {
    for (const [source, target, j] of [[1426, 2311, jx], [892, 1444, jy], [1280, 1280, jx]]) {
      for (let x = 0; x < target; x++) {
        const p = (x + .5) * source / target
        const nearest = Math.max(0, Math.min(source - 1, Math.floor(p + j)))
        assert.ok(Math.abs(nearest - Math.floor(p)) <= 1)
      }
    }
  }
})

async function checkProgram({ source, phases }) {
  const gl = document.createElement('canvas').getContext('webgl2')
  if (!gl?.getExtension('EXT_color_buffer_float')) throw Error('Requires float colour attachments')
  const program = gl.createProgram()
  function add(kind, text) {
    const part = gl.createShader(kind)
    gl.shaderSource(part, '#version 300 es\n' + text)
    gl.compileShader(part)
    if (!gl.getShaderParameter(part, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(part))
    gl.attachShader(program, part)
  }
  add(gl.VERTEX_SHADER, `
    out vec2 vUV;
    void main(){
      vUV=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
      gl_Position=vec4(vUV*2.-1.,0.,1.);
    }`)
  add(gl.FRAGMENT_SHADER, source)
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  const w = 16, h = 10, W = 26, H = 16, lookup = name => gl.getUniformLocation(program, name)
  const full = new Float32Array(w * h * 4), output = new Float32Array(W * H * 4)
  gl.viewport(0, 0, W, H)
  const fb = gl.createFramebuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb)
  const buffer = gl.createRenderbuffer()
  gl.bindRenderbuffer(gl.RENDERBUFFER, buffer)
  gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA16F, W, H)
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, buffer)
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw Error('Framebuffer')
  const id = [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]
  const back = [1,0,0,0, 0,1,0,0, 0,0,-1,-1, 0,0,-.2,0]
  gl.uniformMatrix4fv(lookup('observer'), false, id)
  for (const name of ['siteBefore','shipBefore']) gl.uniformMatrix4fv(lookup(name), false, back)
  gl.uniform2f(lookup('full'), w, h)
  gl.uniform2f(lookup('target'), W, H)
  gl.uniform2f(lookup('clip'), .1, 52000)
  gl.uniform1f(lookup('moving'), 1)
  const inputs = ['lit','past','depthMap','emission','surfaceMeta','cloudLight','cloudAway']
  const textures = inputs.map((name, unit) => {
    const map = gl.createTexture()
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_2D, map)
    gl.uniform1i(lookup(name), unit)
    for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
      gl.texParameteri(gl.TEXTURE_2D, p, name === 'past' ? gl.LINEAR : gl.NEAREST)
    for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE)
    return map
  })
  function put(name, rgba) {
    const unit = inputs.indexOf(name), history = name === 'past'
    const values = history ? output : full
    for (let i = 0; i < values.length / 4; i++)
      values.set(typeof rgba === 'function' ? rgba(i) : rgba, i * 4)
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_2D, textures[unit])
    gl.texImage2D(gl.TEXTURE_2D, 0, name === 'depthMap' ? gl.RGBA32F : gl.RGBA16F,
      history ? W : w, history ? H : h, 0, gl.RGBA, gl.FLOAT, values)
  }
  const ink = [.125,.375,.625,1], stale = [1,0,1,10]
  for (const name of inputs) put(name, [0,0,0,0])
  const surface = (kind = 1, z = .99, mark = 0) => {
    put('depthMap', [z,0,0,1])
    put('surfaceMeta', [0,0,0,kind/255])
    put('emission', [0,0,0,mark])
  }
  // A grey checker keeps the matched previous sample inside the current
  // variance interval. Check the two reconstruction widths analytically on
  // interior pixels where both phases see the full neighbourhood.
  function target(x, y, jx, jy, trust, left = 0) {
    const ax=(x+.5)*w/W, ay=(y+.5)*h/H
    const X=Math.floor(ax)-left, Y=Math.floor(ay)
    let sum=0, focus=0, weight=0, support=0, close=0
    for(let j=Y-1;j<=Y+1;j++)for(let i=X-1;i<=X+1;i++){
      const c=(i+j)%2 ? .625 : .25, packed=c/(1+c)
      const k=Math.exp(-2.4*((i+.5-jx-ax)**2+(j+.5-jy-ay)**2))
      sum+=k*packed;weight+=k;focus+=k*k*packed;support+=k*k
      close=Math.max(close,k)
    }
    const sharp=trust===1||trust===3, hold=trust>=3?6:9
    const now=sharp ? .13*sum/weight+.87*focus/support : sum/weight
    const k=sharp ? close**2 : close
    const result=trust===0 ? now : (hold*.375/1.375+now*k)/(hold+k)
    return result/(1-result)
  }
  // The film compresses HDR before clipping. On the first lit frame
  // black is clamped within .0018 of the new luma, then blended with
  // at most 1.8 frames of inertia. Work out the actual lamp response
  // rather than treating accepted and rejected history as identical.
  function lamp(x, y, jx, jy, channel) {
    const u=(x+.5)*w/W+jx, v=(y+.5)*h/H+jy
    const k=Math.exp(-2.4*((u-Math.floor(u)-.5)**2+(v-Math.floor(v)-.5)**2))
    const a=(1.8-1.5)/(5-1.5), stable=a*a*(3-2*a)
    const near=k*(1+(k-1)*stable)
    const luma=(2+2*1+.25)/12
    const fraction=1-(.0018/luma)*1.8/(1.8+near)
    const response=fraction/(3-2*fraction)
    if (response<.985) throw Error('Excessive attenuation of a new light')
    return [2,1,.25][channel]*response
  }
  let runs = 0
  function check(label, age, tag, expected = ink) {
    gl.uniform1f(lookup('age'), age)
    for (const {jx,jy} of phases) {
      gl.uniform2f(lookup('jitter'), jx, jy)
      gl.uniform4f(lookup('lens'), 1, 1, -2*jx/w, -2*jy/h)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      output.fill(NaN)
      gl.readPixels(0, 0, W, H, gl.RGBA, gl.FLOAT, output)
      const error = gl.getError()
      if (error) throw Error(label+' WebGL error '+error)
      for (let i = 0; i < output.length; i++) {
        const channel = i%4
        const x = Math.floor(i/4)%W, y = Math.floor(i/4/W)
        if(typeof expected==='number' && (x<3||y<3||x>=W-3||y>=H-3)) continue
        const value = channel===3 ? tag :
          typeof expected==='number' ? target(x,y,jx,jy,expected) :
          typeof expected==='function' ? expected(x,y,jx,jy,channel) : expected[channel]
        const tolerance = channel === 3 ? .025 : .003
        if (Math.abs(output[i] - value) <= tolerance) continue
        // At 6.5 and 19.5 the interpolated vUV * 16 is exactly on
        // a source boundary. A GPU can round to either neighbouring
        // footprint. Evaluate both exact kernels only at that tie.
        if (typeof expected==='number' && channel!==3 && Number.isInteger((x+.5)*w/W) &&
            Math.abs(output[i]-target(x,y,jx,jy,expected,1))<=tolerance) continue
        throw Error(
          label+' sample '+runs+' channel '+i+' got '+output[i]+' expected '+value)
      }
      runs++
    }
  }
  surface()
  put('lit', ink)
  put('past', stale)
  check('first frame', 0, 10)
  put('past', [1,0,1,120])
  check('newly exposed ground', 24, 10)
  surface(3)
  put('past', [1,0,1,120])
  check('flat plant has no rear support', 24, 10)
  put('past', [NaN,Infinity,1,10])
  check('invalid history', 24, 10)
  put('lit', i => i===88 ? [NaN,0,0,1] : ink)
  put('depthMap', i => i===88 ? [.2,0,0,1] : [.99,0,0,1])
  check('isolated invalid sample cannot claim the front', 0, 10)
  put('lit', [Infinity,NaN,0,1])
  check('invalid footprint', 24, 0, [0,0,0])
  put('lit', ink)
  put('past', stale)
  surface(9)
  check('cockpit over terrain', 24, -10)
  surface(1, 1 - 2 ** -24, -2000)
  check('distant ridge', 24, 32000)
  surface(9, 1)
  check('clear sky with stale hull id', 24, 0)
  surface()
  put('lit', i => {
    const c=(i%w+Math.floor(i/w))%2 ? .625 : .25
    return [c,c,c,1]
  })
  put('past', [.375,.375,.375,10])
  check('no prior sample', 0, 10, 0)
  check('matched ground uses narrow support', 24, 10, 1)
  surface(5)
  check('water retains the broader filter', 24, 10, 2)
  // Same depth, pose and six-frame history on both passes. A still
  // blade can use finer support, a moving one needs its broad footprint.
  surface(3)
  check('calm grass retains the matched edge', 24, 10, 3)
  gl.uniform1f(lookup('gale'),14)
  check('storm grass uses broad support', 24, 10, 4)
  gl.uniform1f(lookup('gale'),0)
  // A newly lit signal may not be averaged into the unlit background.
  surface()
  put('lit', [2,1,.25,1])
  put('past', [0,0,0,10])
  check('lamp on', 24, 10, lamp)
  return { runs }
}

if (process.argv.includes('--gpu')) test('the production resolve rejects contaminated and disoccluded samples at every phase', async () => {
  const { createServer } = await import('vite')
  const { chromium } = await import('playwright')
  const server = await createServer({ configFile: false, root: fileURLToPath(new URL('../', import.meta.url)),
    server: { middlewareMode: true, watch: null, hmr: false }, logLevel: 'error' })
  let browser
  try {
    const { resolveShader } = await server.ssrLoadModule('/src/sandbox/light/passes.ts')
    browser = await chromium.launch({ channel: process.env.GRAVITY_BROWSER })
    const page = await browser.newPage()
    const result = await page.evaluate(checkProgram, { source: resolveShader, phases })
    assert.deepEqual(result, { runs: 480 })
  } finally {
    await browser?.close()
    await server.close()
  }
})
