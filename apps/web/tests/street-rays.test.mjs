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
  return { web, engine, city, port }
}

function trace(web) {
  let uniforms
  const noop = () => {}, stop = new Error('first dispatch')
  const light = { asArray: () => [0, 0, 0] }
  const pipeline = Object.assign(Object.create(Pipeline.prototype), {
    drawing: true, lit: false, count: 0, frame: { sun: light, sunward: light }, web,
    grid: pathGrid(0), scene: { activeCamera: { getWorldMatrix: Matrix.Identity } },
    images: { current: { main: { textures: [] }, past: [{}, {}] } }, engine: { getRenderingCanvas: noop },
    rain: noop, charts: noop,
    paths: { run({ rays }) {
      const b = Array.from(rays.terminalBounds ?? [])
      uniforms = { ...rays, terminalLow: b.slice(0, 3), terminalHigh: b.slice(3, 6) }
      throw stop
    } },
  })
  assert.throws(() => pipeline.light(), e => e === stop)
  return uniforms
}

test('dropped dock, zero-datum city and removal leave physical maps and packs stable during flight', t => {
  for (const base of [0, 180]) {
    const { web, engine, city } = settlement(t, base)
    const before = web.data.slice(), revision = web.staticRevision
    const uploads = t.mock.method(engine, 'updateTextureData')
    const classes = new Map()
    for (let i = (web.root - 6 * 4) * 4; i < web.root * 4; i += 16)
      classes.set(-web.data[i + 7] || 0, web.data[i + 14])
    assert.deepEqual(classes, new Map([[2, 1], [-250, 1], [3, -1], [5, -1], [-4, -1]]))
    for (const drop of [0, 8, 29.125, 50, 0]) {
      web.deckHeight = base - drop
      assert.ok(web.update())
      const u = trace(web)
      assert.equal(u.streetRise, drop)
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
    assert.equal(trace(web).streetRise, 0)
  }
})

// GRAVITY_BROWSER=chromium node tests/street-rays.test.mjs --gpu
if (process.argv.includes('--gpu'))
  test('closest and shadow rays meet each roof exactly once across both frames', async t => {
    const { withGPU } = await import('./gpu-fixture.mjs')
    const { web } = settlement(t, 180, true)
    web.deckHeight -= 8
    const u = trace(web)
    // Send the packed static tree and the occupied parts of the moving rows.
    const data = Array.from(web.data.subarray(2048 * 8 * 4))
    const live = [0, 4].map(row => Array.from(web.data.subarray(row * 8192, row * 8192 + 32)))
    const hits = await withGPU(async ({ data, live, traversal, viewTraversal, u }) => {
      const { scene, fragment, RawTexture, Texture, Constants, Matrix } = window.fixture
      const rows = new Float32Array(2048 * 8 * 4 + data.length)
      rows.set(data, 2048 * 8 * 4)
      rows.set(live[0])
      rows.set(live[1], 2048 * 4 * 4)
      const web = new RawTexture(rows, 2048, rows.length / (2048 * 4), Constants.TEXTUREFORMAT_RGBA,
        scene, false, false, Texture.NEAREST_SAMPLINGMODE, Constants.TEXTURETYPE_FLOAT)
      async function draw(camera, rise) {
        const source = 'precision highp float;precision highp int;\n' + (camera ? viewTraversal : traversal) + `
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
            gl_FragColor=vec4(h.solid>=0?h.t/255.:1.,blocked(o,d,2.5)?1.:0.,blocked(o,d,8.)?1.:0.,1.);
          }`
        const fx = await fragment({
          source, width: 11, height: 1, samplers: ['web'],
          uniforms: ['roots', 'toSite', ...(camera ? ['streetRise', 'chartBend', 'terminalLow', 'terminalHigh'] : [])],
        })
        fx.draw(effect => {
          effect.setTexture('web', web)
          effect.setFloat4('roots', ...u.roots)
          effect.setMatrix('toSite', Matrix.Identity())
          if (camera) {
            effect.setFloat('streetRise', rise)
            effect.setFloat('chartBend', u.chartBend)
            effect.setFloat3('terminalLow', ...u.terminalLow)
            effect.setFloat3('terminalHigh', ...u.terminalHigh)
          }
        })
        const out = await fx.read()
        fx.dispose()
        return Array.from({ length: 11 }, (_, i) => Array.from(out.subarray(i * 4, i * 4 + 3)))
      }
      const hits = [await draw(false, u.streetRise), await draw(true, 0), await draw(true, u.streetRise)]
      web.dispose()
      return hits
    }, { data, live, traversal, viewTraversal, u })
    const movers = [[9, 0, 0], [255, 0, 0], [9, 0, 0], [2, 255, 255], [5, 0, 255]]
    const ordinary = [[13, 0, 0], [2, 255, 255], [11, 0, 0], [14, 0, 0], [255, 0, 0], [14, 0, 0], ...movers]
    assert.deepEqual(hits[0], ordinary, 'the physical map ignores the view displacement')
    assert.deepEqual(hits[1], ordinary)
    assert.deepEqual(hits[2], [[6, 0, 255], [3, 0, 255], [11, 0, 0], [6, 0, 255], [255, 0, 0], [6, 0, 255], ...movers])
  })
