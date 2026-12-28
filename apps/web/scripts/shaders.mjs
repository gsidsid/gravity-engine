// Compile the shaders of snow and rain in a browser. The type check cannot see
// into them, and a mistake would otherwise show only as a missing picture.
import { createServer } from 'vite'
import { chromium } from 'playwright'
import { fileURLToPath } from 'node:url'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const server = await createServer({ configFile: false, root: process.cwd(), server: { middlewareMode: true, hmr: false, watch: null }, appType: 'custom', logLevel: 'error' })
const L = '/src/sandbox/light/'
const drifts = await server.ssrLoadModule(L + 'drifts.ts'), snow = await server.ssrLoadModule(L + 'snow.ts')
const { weatherVertex, soakShader, ...rain } = await server.ssrLoadModule(L + 'rain.ts')
const passes = await server.ssrLoadModule(L + 'passes.ts')
const { bend } = await server.ssrLoadModule('/src/sandbox/land/curve.ts')
const lawn = await server.ssrLoadModule('/src/sandbox/genesis/lawn.ts')
const low = []
{
  const growth = await server.ssrLoadModule(L + 'growth.ts')
  const [cards, plants, trees, floor] = await Promise.all(['foliage', 'botany', 'tree', 'bracken'].map((n) => server.ssrLoadModule(`/src/sandbox/land/${n}.ts`)))
  for (const [name, change, vertexSource, fragmentSource] of [
    ['tufts', growth.cards, cards.vertexSource, cards.fragmentSource],
    ['flowers', growth.blades, plants.plantVertex, plants.plantFragment],
    ['shrubs', growth.boughs, trees.treeVertex, trees.treeFragment],
    ['ferns', growth.undergrowth, floor.floorVertex, floor.floorFragment],
  ]) {
    const plain = change({ vertexSource, fragmentSource }), made = growth.snowy(plain)
    if (made.vertexSource === plain.vertexSource) throw Error('No snow on ' + name)
    low.push([name, made])
  }
  // Verify the actual grown forms. A missed shader edit can still return
  // a valid fallback shader with no sway, leaves or snow.
  const [far, spray, leaf, meadow] = await Promise.all(['farview', 'spray', 'leafview', 'stock'].map((n) => server.ssrLoadModule(`/src/sandbox/genesis/${n}.ts`)))
  const wood = far.burden(spray.sprays(growth.boughs({ vertexSource: trees.treeVertex, fragmentSource: trees.treeFragment })))
  const forest = [
    ['near wood', wood, 'sway(q,'],
    ['near leaves', leaf.leaves(8192)(wood), 'leafShake(key)'],
    ['branches', far.limbs(wood), 'limb(slot,'],
    ['near plants', spray.barkless(wood), 'plantArrival('],
    ['meadow plants', meadow.stocked(spray.barkless(wood)), 'meadowLayer'],
    ['crowns', far.crowns(growth.cards({ vertexSource: cards.vertexSource, fragmentSource: cards.fragmentSource })), 'stemLean('],
  ]
  for (const [name, made, entry] of forest) {
    if (!made.vertexSource.includes(entry) || !made.fragmentSource.includes('snowPlant(ladenAt')) throw Error('Missing growth in ' + name)
    low.push([name, made])
  }
}
const lit = (await server.ssrLoadModule(L + 'ground.ts')).ground(await server.ssrLoadModule('/src/sandbox/land/ground.ts'))
const { rubbleShader, shadeShader } = await server.ssrLoadModule('/src/sandbox/land/rubble.glsl.ts')
const water = await server.ssrLoadModule('/src/sandbox/ocean/surface.ts')
const rock = (await server.ssrLoadModule(L + 'stones.ts')).stones(rubbleShader)
// What the renderer does to a material before it compiles it.
const modern = (s, defines) =>
  v3(defines.map((d) => `#define ${d}\n`).join('') + 'precision highp float;\nprecision highp int;\nprecision highp sampler3D;\nlayout(location=0) out vec4 glFragColor;\n' + s.replace(/\bvarying\b/g, 'in').replace(/gl_FragColor/g, 'glFragColor').replace(/texture2D/g, 'texture'))
const planted = (s, variant = 'TILED') => modern(s.replace(/\battribute\b/g, 'in').replace(/\bvarying\b/g, 'out'), [variant, bend().replace('#define ', '')]).replace('layout(location=0) out vec4 glFragColor;\n', '')
const v3 = (s) => '#version 300 es\n' + s
const jobs = [
  ['rain on water', 1, modern(water.fragmentSource, [])],
  ['surface weather vertex', 0, v3(weatherVertex.replace(/\bvarying\b/g, 'out'))],
  ['surface weather fragment', 1, v3(soakShader.trimStart())],
  ['drifts vertex', 0, v3(drifts.vertexSource.replace(/attribute/g, 'in').replace(/varying/g, 'out'))],
  ['drifts fragment', 1, v3(drifts.fragmentSource.replace(/varying/g, 'in').replace(/gl_FragColor/g, 'glFragColor').replace('precision highp int;', 'precision highp int;\nlayout(location=0) out vec4 glFragColor;'))],
  ['tiled terrain vertex', 0, planted(lit.vertexSource)],
  ['contact terrain vertex', 0, planted(lit.vertexSource, 'CONTACT_GROUND')],
  ['grounded stone vertex', 0, planted(rock.vertexSource, 'DRAWN_GROUND')],
  ['grounded stone shade vertex', 0, planted(shadeShader.vertexSource, 'DRAWN_GROUND')],
  ['ground of mountains', 1, modern(lit.fragmentSource, ['TILED', 'WOODLAND'])],
  ['ground of ice', 1, modern(lit.fragmentSource, ['TILED', 'GLACIAL', 'GRADED_SITE'])],
  ...low.flatMap(([name, s]) => [[name + ' vertex', 0, planted(s.vertexSource)], [name + ' fragment', 1, modern(s.fragmentSource, ['TILED'])]]),
  ['grass vertex', 0, planted(lawn.bladeVertex)],
  ['litter vertex', 0, planted(lawn.stillVertex)],
  ...[false, true].flatMap((t) => [
    ['grass fragment ' + t, 1, modern(lawn.bladeFragment(t), ['TILED'])],
    ['litter fragment ' + t, 1, modern(lawn.stillFragment(t), ['TILED'])],
  ]),
  ...Object.entries({ ...snow, ...rain, ...passes }).filter(([, s]) => typeof s === 'string' && /void main/.test(s)).map(([k, s]) => [k, 1, v3(s.trimStart())]),
]
await server.close()
const browser = await chromium.launch({ channel: process.env.GRAVITY_BROWSER, args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const page = await browser.newPage()
const found = await page.evaluate((jobs) => {
  const gl = document.createElement('canvas').getContext('webgl2')
  const made = {}
  const r = jobs.map(([name, kind, source]) => {
    const s = gl.createShader(kind ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER)
    gl.shaderSource(s, source); gl.compileShader(s); made[name] = s
    const ok = gl.getShaderParameter(s, gl.COMPILE_STATUS), log = ok ? '' : gl.getShaderInfoLog(s)
    const lines = source.split('\n')
    return [name, ok, log, [...log.matchAll(/ERROR: 0:(\d+)/g)].slice(0, 5).map((m) => m[1] + ': ' + lines[m[1] - 1])]
  })
  for (const key of Object.keys(made).filter((name) => name.endsWith(' vertex'))) {
    const name = key.slice(0, -7)
    if (!made[name + ' fragment']) continue
    const p = gl.createProgram(); gl.attachShader(p, made[key]); gl.attachShader(p, made[name + ' fragment']); gl.linkProgram(p)
    r.push([name + ' link', gl.getProgramParameter(p, gl.LINK_STATUS), gl.getProgramInfoLog(p), []])
  }
  return r
}, jobs)
for (const [name, ok, log, lines] of found) console.log(ok ? 'ok   ' + name : 'FAIL ' + name + '\n' + log + '\n' + lines.join('\n'))
await browser.close()
process.exit(found.every((f) => f[1]) ? 0 : 1)
