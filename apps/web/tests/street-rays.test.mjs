import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Matrix } from '@babylonjs/core/Maths/math.vector.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Scene } from '@babylonjs/core/scene.js'
import { pathGrid } from '../src/sandbox/light/pathGrid.ts'

const loader = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/[.](ts|json|js)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
})
const { openWeb } = await import('../src/sandbox/light/web.ts')
const { Evening } = await import('../src/sandbox/citykit/roadlights/afterDark.ts')
const { Pipeline } = await import('../src/sandbox/light/pipeline.ts')
const { traversal, viewTraversal } = await import('../src/sandbox/light/trace.ts').finally(() => loader.deregister())

function settlement(t, base = 180, vehicles = false) {
  const engine = new NullEngine(), scene = new Scene(engine), web = openWeb(scene)
  t.after(() => { web.dispose(); scene.dispose(); engine.dispose() })
  const city = new TransformNode('town', scene)
  const port = new TransformNode('terminal', scene)
  web.aboveSeaLevel(city, base)
  function place(parent, ...locations) {
    const mesh = new TransformNode('platform', scene)
    mesh.parent = parent
    mesh.getVerticesData = () => [0, 0, 0, 0, 0, 1, 1, 0, 0]
    mesh.getIndices = () => [0, 1, 2]
    const poses = new Float32Array(locations.length * 16)
    locations.forEach(([x, y], i) => Matrix.Translation(x, y, 0).copyToArray(poses, i * 16))
    if (parent) web.fix(mesh, poses, () => {})
    else web.follow(mesh, poses, () => locations.length, () => {})
  }
  // Interleave both frames. Two of the roofs overlap in the chart.
  place(city, [0, base + 2], [10000, base + 2])
  place(port, [0, 3], [4, 5])
  place(city, [-300, base - 250])
  place(port, [-2, -4])
  if (vehicles) place(null, [8, 7], [4.5, 14])
  web.deckHeight = base
  assert.ok(web.update(Infinity))
  return { web, engine, city, port, scene }
}

function trace(web, scene) {
  const noop = () => {}, stop = new Error('first draw'), uniforms = {}
  const effect = {
    setFloat(k, x) { uniforms[k] = x },
    setFloat2(k, ...v) { uniforms[k] = v },
    setFloat3(k, ...v) { uniforms[k] = v },
    setFloat4(k, ...v) { uniforms[k] = v },
    setVector3: noop, setColor3: noop, setMatrix: noop, _bindTexture: noop,
  }
  const pipeline = Object.assign(Object.create(Pipeline.prototype), {
    drawing: true, lit: false, count: 0, grid: pathGrid(0), web, scene,
    evening: new Evening(), portShare: 1, frame: { sunward: { x: 0, y: 1, z: 0 }, air: {}, weather: { wet: 0 } },
    targets: { past: [{}, { textures: [] }] }, engine: { getRenderingCanvas: noop },
    rain: noop, charts: noop, see: noop, surfaces: noop, towardSun: noop,
    bind(k) { assert.equal(k, 'trace'); return effect },
    draw() { throw stop },
  })
  assert.throws(() => pipeline.light(), e => e === stop)
  return uniforms
}

test('dropped dock, zero-datum city and removal leave physical maps and packs stable during flight', t => {
  for (const base of [0, 180]) {
    const { web, engine, city, scene } = settlement(t, base)
    const before = web.data.slice(), revision = web.staticRevision
    const uploads = t.mock.method(engine, 'updateTextureData')
    const classes = new Map()
    for (let i = (web.root - 6 * 4) * 4; i < web.root * 4; i += 16)
      classes.set(-web.data[i + 7] || 0, web.data[i + 14])
    assert.deepEqual(classes, new Map([[2, 1], [-250, 1], [3, -1], [5, -1], [-4, -1]]))
    for (const drop of [0, 8, 29.125, 50, 0]) {
      web.deckHeight = base - drop
      assert.ok(web.update())
      const u = trace(web, scene)
      assert.equal(u.streetRise, drop)
      assert.equal(u.lunar[3], 0)
      assert.equal(u.urbanNight[0], 0)
      if (drop) {
        assert.deepEqual(u.terminalLow, [-2, -4, 0])
        assert.deepEqual(u.terminalHigh, [5, 5, 1])
      }
      assert.equal(web.staticRevision, revision)
      assert.deepEqual(web.data, before)
    }
    assert.equal(uploads.mock.callCount(), 0)
    city.dispose()
    web.deckHeight = base - 8
    assert.ok(web.update(Infinity))
    assert.equal(trace(web, scene).streetRise, 0)
  }
})

// GRAVITY_BROWSER=chromium node tests/street-rays.test.mjs --gpu
if (process.argv.includes('--gpu'))
  test('closest and shadow rays meet each roof exactly once across both frames', async t => {
    const { chromium } = await import('playwright')
    const args = process.platform === 'darwin' ? ['--use-angle=metal'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']
    const browser = await chromium.launch({ channel: process.env.GRAVITY_BROWSER || 'chromium', args: [...args, '--mute-audio', '--disable-background-networking'] })
    t.after(() => browser.close())
    const page = await browser.newPage()
    await page.route('**/*', route => route.abort())
    const { web, scene } = settlement(t, 180, true)
    web.deckHeight -= 8
    const u = trace(web, scene)
    // Send the packed static tree and the occupied parts of the moving rows.
    const data = Array.from(web.data.subarray(2048 * 8 * 4))
    const live = [0, 4].map(row => Array.from(web.data.subarray(row * 8192, row * 8192 + 32)))
    const hits = await page.evaluate(({ data, live, traversal, viewTraversal, u }) => {
      const canvas = document.createElement('canvas')
      canvas.width = 11
      canvas.height = 1
      const gl = canvas.getContext('webgl2', { antialias: false })
      gl.disable(gl.DITHER)
      function draw(camera, rise) {
        const program = gl.createProgram()
        function add(type, src) {
          const shader = gl.createShader(type)
          gl.shaderSource(shader, '#version 300 es\n' + src)
          gl.compileShader(shader)
          if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
          gl.attachShader(program, shader)
        }
        add(gl.VERTEX_SHADER, `
          void main(){
            vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
            gl_Position=vec4(2.*p-1.,0.,1.);
          }`)
        add(gl.FRAGMENT_SHADER, 'precision highp float;precision highp int;\n' + (camera ? viewTraversal : traversal) + `
          out vec4 result;
          void main(){
            int i=int(gl_FragCoord.x);
            float x=i<2?0.:i==2?4.:i==4?30.:10000.;
            // 6–7 ignore static surfaces during the survey handoff. 8–10
            // visit both trees, including overlapping faces in both orders.
            traceStatic=i!=6&&i!=7;
            if(i>=6)x=i==7?0.:i>=9?4.4:8.;
            bool up=i==1||i==10;
            vec3 o=vec3(x+.25,up?0.:16.,.25),d=vec3(0.,up?1.:-1.,0.);
            #ifdef VIEW_RAYS
              // The street vertex drops in the picture. The ship never does.
              if(i==3)o.y-=dot(o.xz,o.xz)*chartBend;
              o=rayOrigin(o,o,i==5?9:1);
            #endif
            Hit h=castRay(o,d,20.);
            result=vec4(h.solid>=0?h.t/255.:1.,blocked(o,d,2.5)?1.:0.,blocked(o,d,8.)?1.:0.,1.);
          }`)
        gl.linkProgram(program)
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
        gl.useProgram(program)
        const loc = name => gl.getUniformLocation(program, name)
        gl.uniform4fv(loc('roots'), u.roots)
        gl.uniformMatrix4fv(loc('toSite'), false, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])
        gl.uniform1f(loc('streetRise'), rise)
        gl.uniform1f(loc('chartBend'), u.chartBend)
        gl.uniform3fv(loc('terminalLow'), u.terminalLow)
        gl.uniform3fv(loc('terminalHigh'), u.terminalHigh)
        gl.drawArrays(gl.TRIANGLES, 0, 3)
        const out = new Uint8Array(4 * canvas.width)
        gl.readPixels(0, 0, canvas.width, 1, gl.RGBA, gl.UNSIGNED_BYTE, out)
        if (gl.getError() !== gl.NO_ERROR) throw Error('street traversal failed')
        return Array.from({ length: canvas.width }, (_, i) => Array.from(out.subarray(i * 4, i * 4 + 3)))
      }
      const rows = new Float32Array(2048 * 8 * 4 + data.length)
      rows.set(data, 2048 * 8 * 4)
      rows.set(live[0])
      rows.set(live[1], 2048 * 4 * 4)
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 2048, rows.length / (2048 * 4), 0, gl.RGBA, gl.FLOAT, rows)
      return [draw(false, u.streetRise), draw(true, 0), draw(true, u.streetRise)]
    }, { data, live, traversal, viewTraversal, u })
    const movers = [[9, 0, 0], [255, 0, 0], [9, 0, 0], [2, 255, 255], [5, 0, 255]]
    const ordinary = [[13, 0, 0], [2, 255, 255], [11, 0, 0], [14, 0, 0], [255, 0, 0], [14, 0, 0], ...movers]
    assert.deepEqual(hits[0], ordinary, 'the physical map ignores the view displacement')
    assert.deepEqual(hits[1], ordinary)
    assert.deepEqual(hits[2], [[6, 0, 255], [3, 0, 255], [11, 0, 0], [6, 0, 255], [255, 0, 0], [6, 0, 255], ...movers])
  })
