import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Survey } from '../src/sandbox/light/survey.ts'
import { Silhouettes } from '../src/sandbox/light/silhouettes.ts'
import { traversal } from '../src/sandbox/light/trace.ts'
import { openWeb } from '../src/sandbox/light/web.ts'
import { settleShader } from '../src/sandbox/light/snow.ts'
import { deposits, packDeposit } from '../src/sandbox/light/matter.ts'

// The view's independent ray walk supplies reference hits. Its render
// targets also test projection, orientation, clipping and half conversion.
function reference(kind) {
  const rays = kind === 'outline' ? traversal.replace('int solid=-1;', 'int solid=0;') : traversal
  const source = {
    roof: `
      vec2 a=box.xy+vUV*box.zw;
      Hit h=castRay(vec3(a.x,900.,a.y),vec3(.0003,-1.,.0002),1000.);
      float y=h.solid<0?-50.:900.-h.t;`,
    sun: `
      vec2 a=box.xy+vUV*box.zw;
      float start=-a.y*up.y/toward.y+2600.;
      Hit h=castRay(across*a.x+up*a.y+toward*start,-toward,2700.);
      float y=h.solid<0?-4000.:2600.-h.t;`,
    skyline: `
      vec2 a=box.xy+(gl_FragCoord.xy-box.zw)*texel;
      Hit h=castRay(vec3(a.x,900.,a.y),vec3(.0002,-1.,.0003),1000.);
      float y=h.solid<0?-200.:900.-h.t;`,
    outline: `
      vec2 a=box.xy+gl_FragCoord.xy*texel;
      float y=-200.;
      for(int i=0;i<2;i++){
        Hit h=Hit(400.,-1,-1,vec2(0.));
        if(walk(int(i==0?roots.x:roots.y),vec3(a.x,200.,a.y),vec3(.0002,-1.,.0003),false,h))y=max(y,200.-h.t);
      }`,
  }
  return `precision highp float;precision highp int;
    varying vec2 vUV;
    uniform vec3 across,up,toward;
    uniform vec4 box;
    uniform float texel;
    ${rays}
    void main(){${source[kind]}
      gl_FragColor=vec4(y,0.,0.,1.);
    }`
}

// Compare a complete receiver against the same part computed in several
// turns with a nonzero wrapping-sheet origin. Only publication may alter it.
async function settle({ scene, engine, Constants, RawTexture, fragment, read }, survey) {
  const size = 64, piece = 16, x = 16, y = 32, texel = 1 / 16
  const data = Float32Array.from({ length: size * size }, (_, i) => {
    const a = i % size, b = Math.floor(i / size)
    return a > 24 && a < 29 && b < 39 ? 2.5 : .004 * Math.sin(a * .21 + b * .5)
  })
  const heights = new RawTexture(data, size, size, Constants.TEXTUREFORMAT_R,
    scene, false, false, 1, Constants.TEXTURETYPE_FLOAT)
  const surface = width => fragment({
    source: settleShader.replace('in vec2 vUV', 'varying vec2 vUV'),
    width, height: width, outputs: ['rgba16float'],
    uniforms: ['piece', 'texel', 'bed', 'scars', 'deposit', 'WIND'],
    samplers: ['heights'],
  })
  const atlas = await surface(size), part = await surface(piece)
  const sheet = engine.createRenderTargetTexture({ width: size, height: size }, {
    generateDepthBuffer: false, generateMipMaps: false, type: Constants.TEXTURETYPE_HALF_FLOAT,
    format: Constants.TEXTUREFORMAT_RGBA, samplingMode: 1,
  })
  function draw(fx, u, v) {
    fx.draw(e => {
      e.setTexture('heights', heights)
      e.setFloat4('piece', -1 + u * texel, -2 + v * texel, u, v)
      e.setFloat('texel', texel)
      e.setFloat4('bed', .23, 1, 0, 0)
      e.setFloat2('WIND', .8, .6)
      e.setFloatArray4('deposit', packDeposit(deposits.snow))
      e.setFloatArray4('scars', new Array(24).fill(0))
    })
  }
  draw(atlas, 0, 0)
  for (let row = 0; row < piece; row += 5) {
    engine.enableScissor(0, row, piece, Math.min(piece - row, 5))
    try { draw(part, x, y) } finally { engine.disableScissor() }
  }
  const untouched = (await read(sheet.texture)).every(n => n === 0)
  survey.publish(part.textures[0].getInternalTexture(), sheet.texture, x, y)
  const actual = await read(sheet.texture), expected = await atlas.read()
  let changed = 0, outside = 0, error = 0
  for (let i = 0; i < actual.length; i++) {
    const u = (i >> 2) % size - x, v = Math.floor((i >> 2) / size) - y
    if (u < 0 || v < 0 || u >= piece || v >= piece) {
      if (actual[i] !== 0) outside++
    } else {
      if (actual[i] !== 0) changed++
      error = Math.max(error, Math.abs(actual[i] - expected[i]))
    }
  }
  atlas.dispose()
  part.dispose()
  sheet.dispose()
  heights.dispose()
  return { changed, outside, error, untouched }
}

export async function exercise(fixture) {
  const { scene, engine, Matrix, Constants, read, fragment } = fixture
  const survey = new Survey(engine), web = openWeb(scene)
  const projection = new Silhouettes(engine), silhouettes = []
  const ship = new TransformNode('ship', scene)
  function plate(x, y, z, moving = false) {
    const mesh = new TransformNode('roof', scene)
    mesh.getVerticesData = () => [0, 0, 0, 0, 0, 1.71, 2.13, 0, .23]
    mesh.getIndices = () => [0, 1, 2]
    const matrix = new Float32Array(Matrix.Translation(x, y, z).m)
    if (!moving) {
      web.fix(mesh, matrix, () => {})
      silhouettes.push({ position: mesh.getVerticesData(), index: mesh.getIndices(), matrices: matrix })
    }
    else {
      mesh.parent = ship
      const points = mesh.getVerticesData()
      mesh.getVerticesData = () => points.map((p, i) => p + [x, y, z][i % 3])
      web.follow(mesh, new Float32Array(Matrix.Identity().m), () => 1, () => {})
    }
  }
  plate(.31, 2.5, 0)
  plate(1.9, 3.25, .17)
  plate(1.3, 5.25, -.22)
  plate(4.1, -8, .41)
  plate(0, 3.5, 0, true)
  plate(3.4, 1.25, 1, true)
  if (!web.update(Infinity)) throw Error('Cannot pack survey fixture')
  const { root } = web, roots = web.rootsOf(ship)
  if (!roots?.every(Boolean)) throw Error('Missing ship roots')
  const width = 256, height = 128, texel = 1 / 32
  const plane = { across: [1, 0, 0], up: [0, .6, -.8], toward: [0, .8, .6], box: [-1, -.25, 8, 4] }
  const batch = [
    { kind: 'roof', root, plan: [-1, -.5, 8, 4] },
    { kind: 'sun', root, plane },
    { kind: 'skyline', root, piece: [3, .5, 128, 32], texel },
    { kind: 'outline', roots, low: [-1, -.5], texel },
  ]
  // Encode every projection and stripe before any readback. Uniform and
  // staging aliasing within the same submission corrupts earlier targets.
  for (const p of batch) {
    const half = p.kind === 'roof' || p.kind === 'sun'
    p.target = engine.createRenderTargetTexture({ width, height }, {
      generateDepthBuffer: false, generateMipMaps: false, samplingMode: 1,
      format: Constants.TEXTUREFORMAT_R, type: half ? Constants.TEXTURETYPE_HALF_FLOAT : Constants.TEXTURETYPE_FLOAT,
    })
    p.fx = await fragment({
      width, height, source: reference(p.kind), outputs: [half ? 'r16float' : 'r32float'],
      uniforms: ['across', 'up', 'toward', 'roots', 'box', 'texel'], samplers: ['web'],
    })
    p.fx.draw(e => {
      e.setTexture('web', web.texture)
      e.setFloat4('roots', ...(p.roots ?? [root, 0]), 0, 1)
      e.setFloat4('box', ...(p.plan ?? p.piece ?? (p.low && [...p.low, 0, 0]) ?? plane.box))
      e.setFloat('texel', texel)
      for (const axis of ['across', 'up', 'toward']) e.setFloat3(axis, ...plane[axis])
    })
  }
  while (!survey.ready()) await new Promise(r => setTimeout(r, 1))
  for (const x of [128, 0]) for (const p of batch) for (let y = 0; y < height; y += 37)
    survey.write(web.texture.getInternalTexture(), p.target.texture, p, x, y, 128, Math.min(37, height - y))

  await projection.prepared
  projection.upload(silhouettes)
  const results = [], projected = []
  for (const p of batch) {
    const { kind, target, fx } = p
    const expected = await fx.read(), actual = await read(target.texture)
    const empty = { roof: -50, sun: -4000, skyline: -200, outline: -200 }[kind]
    let hits = 0, mismatch = 0, error = 0
    for (let i = 0; i < expected.length; i++) {
      if (expected[i] !== empty) hits++
      if ((expected[i] === empty) !== (actual[i] === empty)) mismatch++
      error = Math.max(error, Math.abs(expected[i] - actual[i]))
    }
    results.push({ kind, hits, mismatch, error })
    if (kind !== 'outline') {
      if (kind === 'skyline') {
        // Replace every texel, including empty sky, in two adjacent patches.
        // Use a fresh target so a missing copy cannot reuse the trace result.
        target.dispose()
        p.target = engine.createRenderTargetTexture({ width, height }, {
          generateDepthBuffer: false, generateMipMaps: false, samplingMode: 1,
          format: Constants.TEXTUREFORMAT_R, type: Constants.TEXTURETYPE_FLOAT,
        })
        const [a, b, i, j] = p.piece
        for (const x of [128, 0])
          projection.skyline(p.target.texture, [a + (x - i) * texel, b - j * texel, x, 0], texel, 128)
      } else {
        projection.draw(target.texture, p, 0, 1)
        projection.draw(target.texture, p, 1, 3)
      }
      const raster = await read(p.target.texture)
      let missed = 0, extra = 0, worst = 0, interior = 0, invalid = 0
      for (let i = 0; i < expected.length; i++) {
        const delta = Math.abs(expected[i] - raster[i])
        if (!Number.isFinite(delta)) invalid++
        if (expected[i] !== empty && raster[i] === empty) missed++
        if (expected[i] === empty && raster[i] !== empty) extra++
        if (delta <= .004) continue
        const edge = [-1, 1, -width, width].some(d => expected[i + d] !== expected[i])
        if (!edge) { interior++; worst = Math.max(worst, delta) }
      }
      projected.push({ kind, missed, extra, interior, worst, invalid })
    }
    fx.dispose()
    p.target.dispose()
  }
  const settlement = await settle(fixture, survey)
  survey.dispose()
  projection.dispose()
  web.dispose()
  return { results, settlement, projected }
}
