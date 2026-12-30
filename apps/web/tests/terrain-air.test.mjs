// node tests/terrain-air.test.mjs --gpu exercises the actual extinction
// bound, including the extremes of the reflection search, in WebGL2.
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { Matrix } from '@babylonjs/core/Maths/math.vector.js'
import { Process } from '@babylonjs/core/Engines/Processors/shaderProcessor.js'
import { WebGL2ShaderProcessor } from '@babylonjs/core/Engines/WebGL/webGL2ShaderProcessors.js'
import { liquids } from '../src/sandbox/light/matter.ts'
import { TerrainAir, airUniforms, terrainAirGLSL } from '../src/sandbox/renderer/terrainAir.ts'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (name.startsWith('.') && !/\.[a-z]+$/.test(name)) name += '.ts'
    }
    if (name.endsWith('.json')) return { ...next(name, context), importAttributes: { type: 'json' } }
    return next(name, context)
  },
})
const { Pipeline } = await import('../src/sandbox/light/pipeline.ts')
const { shadeShader, traceShader } = await import('../src/sandbox/light/passes.ts')
const { calmWeather } = await import('../src/sandbox/light/rain.ts')
const { ground } = await import('../src/sandbox/light/ground.ts')
const terrain = ground(await import('../src/sandbox/land/ground.ts'))
hooks.deregister()

function fixture() {
  const terrainAir = new TerrainAir(), main = {}, w = 1504, h = 846
  const observer = Matrix.Translation(-3, 36.5, 27)
  const viewport = { x: 0, y: 0, width: 1, height: 1 }
  const camera = { viewport, minZ: .28, maxZ: 300000, getWorldMatrix: () => observer }
  const projection = Matrix.PerspectiveFovRH(.8, w / h, camera.minZ, camera.maxZ)
  const lens = [1 / projection.m[0], 1 / projection.m[5], .65 / w, -.74 / h]
  const weather = { ...calmWeather(), yard: -1, pack: [.08, 461, 981], tide: [-2045, 3] }
  const frame = { haze: [1, .917, .217, -2045], sunward: { y: .89 }, weather, cabin: 0 }
  const scene = { metadata: {}, activeCamera: camera }
  const pipeline = Object.assign(Object.create(Pipeline.prototype), {
    drawing: true, scene, terrainAir, targets: { main, w, h }, engine: { _currentRenderTarget: main },
  })
  function bind() {
    const uniforms = {}
    pipeline.bindTerrainAir({
      setFloat4(name, ...v) { uniforms[name] = v },
      setMatrix(name, matrix) { uniforms[name] = Array.from(matrix.m) },
    })
    return uniforms
  }
  function prepare(view = 0, radius = 6371000) {
    terrainAir.prepare(camera, projection, lens, w, h, frame, view, radius)
    return bind()
  }
  return { frame, camera, lens, scene, projection, observer, weather, pipeline, bind, prepare }
}

const off = { airScreen: [0, 0, 0, 0] }

test('only the prepared eye in the main opaque pass can see this air', () => {
  const { scene, pipeline, observer, lens, prepare, bind } = fixture()
  assert.deepEqual(bind(), off)
  const primary = prepare()
  assert.deepEqual(Object.keys(primary).sort(), [...airUniforms].sort())
  assert.deepEqual(primary.airObserver, Array.from(observer.m))
  assert.deepEqual(primary.airScreen, [1504, 846, .28, 300000])
  assert.deepEqual(primary.airLens, lens)
  assert.deepEqual(primary.airLimits.slice(0, 3), [461, .5 / 6371000, -2040.8])
  for (const [obj, key, value] of [
    [scene, 'activeCamera', { ...scene.activeCamera }],
    [scene.metadata, 'reflectionGrain', .25], [scene.metadata, 'portCapture', true],
    [pipeline.engine, '_currentRenderTarget', {}], [pipeline, 'drawing', false],
  ]) {
    const before = obj[key]
    obj[key] = value
    assert.deepEqual(bind(), off, key)
    obj[key] = before
    assert.deepEqual(bind(), primary, key)
  }
  assert.deepEqual(prepare(1), off)
  assert.deepEqual(prepare(), primary)
})

test('leaving a storm, cockpit, snow, twilight, malformed projection and nearby ports reset the gate', () => {
  const { frame, camera, lens, projection, weather, observer, prepare } = fixture()
  const primary = prepare()
  assert.equal(primary.airColumn[3], 1)
  for (const [obj, key, value] of [
    [frame, 'site', {}], [frame, 'raySite', {}], [frame, 'cabin', 6], [frame.sunward, 'y', .08],
    [frame.haze, 0, 0], [frame.haze, 0, .99], [frame.haze, 1, NaN], [frame.haze, 2, 4],
    [frame.haze, 2, .08], [frame.haze, 3, Infinity], [weather, 'yard', 0],
    [weather, 'snowDepth', .005], [weather, 'lying', .002], [weather, 'hoar', .05],
    [weather, 'pack', [.45, 100, 100]], [weather, 'tide', [-200, NaN]], [weather, 'liquid', liquids.methane],
    [camera, 'minZ', .035], [camera, 'maxZ', 1e8], [camera.viewport, 'width', .9], [camera.viewport, 'x', NaN],
    [projection.m, 11, 0], [lens, 1, -1], [lens, 3, Infinity], [observer.m, 10, .99999], [observer.m, 9, NaN],
  ]) {
    const before = obj[key]
    obj[key] = value
    assert.deepEqual(prepare(), off, String(key))
    obj[key] = before
    assert.deepEqual(prepare(), primary)
  }
  assert.deepEqual(prepare(0, NaN), off)
  assert.deepEqual(prepare(NaN), off)
  frame.haze[2] = 3.75
  assert.equal(prepare().airColumn[3], .5)
  frame.sunward.y = .09
  assert.ok(Math.abs(prepare().airColumn[3] - .1) < 1e-12)
})

function material(...names) {
  let fragment
  Process(terrain.fragmentSource, {
    defines: names.map(n => '#define ' + n), isFragment: true, shouldUseHighPrecisionShader: true,
    processor: new WebGL2ShaderProcessor(), version: '300', platformName: 'WEBGL2',
  }, text => { fragment = text })
  return fragment
}

test('the full and warm tiles preserve the original depth mark, bank, canopy and open-water decisions', () => {
  for (const names of [['TILED'], ['GLOBE', 'CONTACT_GROUND'], ...['CUT', 'GLACIAL', 'STREETS', 'GRADED_SITE', 'YARD_EDGE']
    .map(n => ['GLOBE', 'TILED', n])]) {
    assert.doesNotMatch(material(...names), /groundDepth|airShare|airScreen/)
  }
  for (const extra of [[], ['WARM_TILE', 'NO_DESERT_TILE'], ['NO_GROUND_SNOW', 'CHARTED']]) {
    const shader = material('TILED', 'GLOBE', 'SHORE 12.', ...extra)
    assert.match(shader, /p.y>\(SHORE\)\+18\./)
    assert.match(shader, /fired.x<.019&&fired.w<.009/)
    assert.match(shader, /return vec4\(0\.,0\.,0\.,-.0625\/max\(gl_FragCoord.w,1e-6\)\)/)
    const fast = shader.indexOf('if(airShare>=1.&&pooled>-.45)')
    const heave = shader.indexOf('p.xz=meet(')
    assert.ok(heave > 0 && heave < fast)
    const bank = shader.slice(fast, shader.indexOf('Rift rift=Rift('))
    assert.match(bank, /waterAt\(p,pooled,footing,range,salinity\(p.y\)\).water/)
    assert.match(bank, /bank<.49/)
    assert.match(bank, /airShare=0\.;/)
    assert.doesNotMatch(bank, /forestRoof|\.raft|lumenSurface/)
    assert.match(shader, /float still=1.-wood.cover,salt=salinity\(p.y\)/)
    assert.match(shader, /mere.water\*=still;/)
    assert.match(shader, /if\(mere.raft<.5\)/)
  }
})

test('the depth bound and screen-reflection budget still match the actual traced rays', () => {
  assert.match(traceShader, /#define STILL 26\b/)
  assert.match(traceShader, /float lift=.006\+.0009\*depth;/)
  assert.match(traceShader, /mirrored_\(P\+N\*lift,r,min\(140\.,20\.\+4\.\*depth\)/)
  assert.ok(.5 + 1.6 * 140 * (1 - (25/26) ** 3) < 28)
  assert.match(shadeShader, /smoothstep\(4\.,20\.,airMass.z\)/)
  assert.match(shadeShader, /km\*\.022\+\(\.05\+murk\(\)\+\.09\*airMass.y\)\*low/)
  assert.match(shadeShader, /\(P.y-airMass.w\)\*\.00074/)
})

if (process.argv.includes('--gpu')) test('an obscured bank stays dark up to the last reflected sample', async t => {
  const { chromium } = await import('playwright')
  const browser = await chromium.launch({ channel: process.env.GRAVITY_BROWSER || 'chrome' })
  t.after(() => browser.close())
  const page = await browser.newPage()
  const views = []
  for (const [near, altitude, pitch, sight] of [
    [.055, 15, -.18, .217], [.28, 100, -.48, .92], [.28, 8500, -.91, .217],
    [1, 4200, .24, 2.9], [3, 2050, 0, .42], [20, 150, -.42, 1.22],
  ]) {
    const { camera, observer, frame, weather, prepare } = fixture()
    camera.minZ = near
    observer.copyFrom(Matrix.RotationX(pitch)).setTranslationFromFloats(-1700, altitude, 1900)
    frame.haze = [1, .8, sight, 0]
    weather.pack = [.1, 2600, 4000]
    weather.tide = [-1200, 1]
    for (const coast of [true, false]) {
      if (!coast) { weather.tide = [0, 0]; weather.pack = [0, 0, 1] }
      views.push({ ...prepare(), airMass: frame.haze })
    }
  }
  const camera = (await import('../src/sandbox/light/glsl.ts')).camera
  const path = shadeShader.match(/float airPath\(vec3 P,vec3 eye\)\{[\s\S]*?\n\}/)[0]
  const result = await page.evaluate(checkRays, { views, source: terrainAirGLSL, path, camera })
  t.diagnostic(JSON.stringify(result))
  assert.equal(result.wrong, 0, JSON.stringify(result))
  assert.ok(result.hidden > 500 && result.refused > 500 && result.marked > 500)
  assert.ok(result.seasonal > 500 && result.tidal > 500)
  assert.ok(result.edge > 0 && result.partial > 0)
})

function checkRays({ views, source, path, camera }) {
  const gl = document.createElement('canvas').getContext('webgl2')
  if (!gl?.getExtension('EXT_color_buffer_float')) throw Error('Floating render target unavailable')
  const w = 41, h = 23, program = gl.createProgram()
  gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer())
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, w, h)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D,
    gl.getParameter(gl.TEXTURE_BINDING_2D), 0)
  const vertex = 'void main(){gl_Position=vec4(vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.,0.,1.);}'
  const fragment = `
    precision highp float;
    #define GLOBE
    #define TILED
    vec4 pixel;
    uniform vec4 airMass;
    uniform float forward;
    out vec4 result;
    ${camera}
    ${path}
    ${source.replaceAll('gl_FragCoord', 'pixel')}
    float extinction(vec3 p) {
      vec3 o=observer[3].xyz;
      return distance(p,o)*.000022+(.05+3.9/airMass.z+.09*airMass.y)*airPath(p,o);
    }
    void main(){
      vec2 uv=gl_FragCoord.xy/vec2(${w}.,${h}.);
      float z=(1.-clip.x/forward)/(1.-clip.x/clip.y);
      pixel=vec4(uv*airScreen.xy,z,1./forward);
      // Difference between window depth and the stored depth, then a
      // possible downward rounding of the half-float emission mark.
      float seen=metres(max(0.,z-1.2e-7));
      vec3 here=worldAt(uv,seen);
      vec3 primary=z>.999996?worldAt(uv,.9995*forward):here;
      // The end of the search lands near an edge of this texel.
      vec3 hit=worldAt(uv+vec2(-.499,.499)/airScreen.xy,seen+26.);
      vec3 receiver=hit-normalize(hit-observer[3].xyz-vec3(0.,seen*.42,0.))*(140.1+.001*seen);
      float height=here.y+dot(here.xz,here.xz)*airLimits.y;
      result=vec4(groundDepth(.0011),extinction(primary),extinction(receiver),
        height>=airLimits.x?2.:height<=airLimits.z?-1.:z>.999996?1.:0.);
    }
  `
  for (const [type, code] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, '#version 300 es\n' + code)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  gl.viewport(0, 0, w, h)
  const loc = key => gl.getUniformLocation(program, key)
  const out = new Float32Array(w*h*4)
  let wrong = 0, refused = 0, hidden = 0, marked = 0, seasonal = 0, tidal = 0, edge = 0, partial = 0
  for (const v of views) {
    for (const [key, values] of Object.entries(v))
      if (values.length === 16) gl.uniformMatrix4fv(loc(key), false, values)
      else gl.uniform4fv(loc(key), values)
    gl.uniformMatrix4fv(loc('observer'), false, v.airObserver)
    gl.uniform4fv(loc('lens'), v.airLens)
    gl.uniform2fv(loc('clip'), v.airScreen.slice(2))
    for (const depth of [150, 650, 1270, 2100, 5000, 9600, 18000, 38000, 78000, 112000]) {
      gl.uniform1f(loc('forward'), depth)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, out)
      if (gl.getError() !== gl.NO_ERROR) throw Error('Ray readback failed')
      for (let i=0; i<out.length; i+=4) {
        const bound = out[i], direct = out[i+1], reflected = out[i+2], flag = out[i+3]
        if (!(bound >= 0 && bound <= direct && bound <= reflected)) wrong++
        if (flag === 2) seasonal++
        if (flag < 0) tidal++
        if (flag === 1) marked++
        if (bound <= 10.4) { refused++; continue }
        hidden++
        if (flag === 2 || flag < 0 || depth < 650) wrong++
        if (bound < 11.4) partial++
        if (direct > 10.4 && reflected < direct) edge++
      }
    }
  }
  return { wrong, refused, hidden, marked, seasonal, tidal, edge, partial }
}
