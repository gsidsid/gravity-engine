import { fall } from '../src/sandbox/land/curve.ts'
import { levels, sides, firstHabits, pack } from '../src/sandbox/genesis/far.ts'
import { tile } from '../src/sandbox/genesis/farview.ts'
import { crowns } from '../src/sandbox/genesis/crowns.wgsl.ts'
import { natives } from '../src/sandbox/genesis/natives.ts'
import { plantKinds } from '../src/sandbox/genesis/species.ts'
import { jetLimit, wakeLimit } from '../src/sandbox/particles/airflow.ts'

// Include a measured body alongside the first-frame species averages. Match
// the production atlas dimensions, wrapped edge texels and terminal row.
function body(oak, seed) {
  const tree = pack({ species: oak, x: 0, z: 0, height: 12, seed }, 4101)
  const data = new Uint8Array(2 * tile.across * tile.down * tile.wide * tile.high)
  const stride = 2 * tile.wide * tile.across
  for (let j = 0; j < levels; j++)
    for (let i = 0; i < sides + 2; i++) {
      const at = 2 * (j * sides + (i + sides - 1) % sides)
      data.set(tree.body.subarray(at, at + 2), j * stride + 2 * i)
    }
  data.set(tree.body.subarray(2 * levels * sides), levels * stride)
  return data
}

export const layered = (fixture, probe, profiles) => exercise(fixture, probe, profiles, true)

export async function exercise({ scene, engine, fragment, Matrix, VertexBuffer, RawTexture, Constants: C, ShaderLanguage }, probe, profiles = false, split = false) {
  const size = 96, seed = .42
  const kind = id => natives.findIndex(s => s.id === id)
  const texel = (...v) => RawTexture.CreateRGBATexture(Uint8Array.from(v),1,1,scene,false,false,1)
  const empty = texel(0,0,0,0)
  const textures = {
    cover: texel(60,48,0,0), terrain: empty, relief: empty, exposure: texel(255,228,0,0),
    atlas: texel(115,211,96,255), crownLight: texel(148,120,0,0),
    heightfield: RawTexture.CreateRGBATexture(new Uint8Array(16),2,2,scene,false,false,1),
    records: RawTexture.CreateRGBATexture(new Float32Array(8),2,1,scene,false,false,1,C.TEXTURETYPE_FLOAT),
    roots: RawTexture.CreateRGBATexture(new Float32Array(12),1,3,scene,false,false,1,C.TEXTURETYPE_FLOAT),
    plots: new RawTexture(new Uint16Array(2),1,1,C.TEXTUREFORMAT_RG_INTEGER,scene,false,false,1,C.TEXTURETYPE_UNSIGNED_SHORT),
    habits: RawTexture.CreateRGBATexture(firstHabits(),natives.length,levels,scene,false,false,2),
    bodies: new RawTexture(body(kind(probe?.id ?? 'oak'),seed),tile.wide*tile.across,tile.high*tile.down,C.TEXTUREFORMAT_RG,scene,false,false,2),
  }
  const buffers = {
    position: new VertexBuffer(engine, Float32Array.of(-.5,0,0,.5,0,0,.5,1,0,-.5,1,0), 'position', false, false, 3),
    pick: new VertexBuffer(engine, new Float32Array(4), 'pick', false, false, 1),
  }
  const index = engine.createIndexBuffer([0,1,2,0,2,3])
  const compile = (...defines) => fragment({
    name: 'Tree crowns', vertexShader: crowns.vertexSource, source: crowns.fragmentSource, shaderLanguage: ShaderLanguage.WGSL,
    width: size, height: size, attributeNames: Object.keys(buffers), samplers: Object.keys(textures),
    defines: ['#define WOODLAND', ...defines], outputs: ['rgba16float','rgba8unorm','rgba8unorm','rgba8unorm'],
  })
  const trees = split ? await compile('#define CANOPY_TREES') : await compile()
  const understory = split ? await compile('#define CANOPY_UNDERSTORY') : trees
  const rows = {}
  for (const id of probe ? [probe.id] : ['spruce','larch','oak','palm','reed']) {
    const program = id === 'reed' ? understory : trees
    const modes = ['side','overhead','snow','wet','wind','gone']
    if (id !== 'reed') modes.push('middle','far','branch','exchange')
    if (id === 'larch' || id === 'oak') modes.push('winter')
    if (id === 'oak') modes.push('body','arriving')
    async function capture(mode,distance,slot,cruise = 0,fast = 0,grain = .001,tick = 3,bank) {
      const tall = id === 'reed' ? 1.5 : 12
      const pitch = mode === 'overhead' ? 1.37 : .18
      const s = Math.sin(pitch), c = Math.cos(pitch)
      const zoom = bank ? .22 : profiles ? .7 : mode === 'middle' ? .42 : mode === 'far' ? .16 : 1.5
      const k = zoom / tall
      // The profile probe holds the raster footprint fixed and restores
      // camera W so the same draw can cross the screen-error threshold.
      const projection = Matrix.FromArray([k,0,0,0, 0,k*c,0,0, 0,-k*s,0,0, 0,-.48*c*zoom,.5,1].map(x => profiles ? x*distance : x))
      textures.records.update(Float32Array.of(0,0,0,tall,.45,.63+(bank?.tag ?? 0)*2,bank?.seed ?? seed,
        bank ? 7 : kind(id)+(probe ? mode : mode === 'winter' ? .37 : 0)))
      textures.plots.update(Uint16Array.of(+(!!probe || mode === 'body'),slot))
      program.draw(effect => {
        engine.setState(false)
        engine.bindBuffers(buffers,index,effect)
        engine.bindUniformBufferBase(plantKinds(scene).getBuffer(),0,'PlantKinds')
        for (const [name,map] of Object.entries(textures)) effect.setTexture(name,map)
        effect.setMatrix('world',Matrix.Identity())
        effect.setFloat('curvature',fall(1))
        effect.setMatrix('worldViewProjection',projection)
        effect.setFloat3('cameraPosition',0,.478*tall + distance*s,distance*c)
        effect.setFloat3('climateAir',0,mode === 'wet' ? .7 : 0,1)
        effect.setFloat4('moisture',mode === 'wet' ? 1 : 0,1,1,0)
        effect.setFloat3('sun',.6,.8,0)
        effect.setFloat4('bounds',-2,-2,2,2)
        effect.setFloat3('extent',0,0,128)
        effect.setFloat4('crownFrame',0,0,.4,0)
        effect.setFloat2('planting',1,1)
        effect.setFloat('plantFrame',3)
        effect.setFloat('treeDensity',1)
        effect.setFloat('detailGrain',grain)
        effect.setFloat2('branchWeights',cruise,fast)
        effect.setFloat('tick',tick)
        effect.setFloat4('airWind',mode === 'wind' ? 16 : 0,0,0,0)
        effect.setFloat4('airPlace',31,2,5,0)
        effect.setArray4('airWake',Array(wakeLimit*4).fill(0))
        effect.setArray4('airWakeFlow',Array(wakeLimit*4).fill(0))
        effect.setArray4('airJets',Array(jetLimit*12).fill(0))
        effect.setFloat4('laden',mode === 'snow' ? 1 : 0,0,0,0)
        effect.setFloat4('ladenTone',.8,.82,.85,.85)
      }, {clear: [0,0,0,0]})
      const emission = await program.read(0)
      const normal = await program.read(1), base = await program.read(2), meta = await program.read(3)
      for (let i = 0; i < emission.length; i += 4) {
        if (emission[i] || emission[i+1] || emission[i+2]) throw Error(id+' emitted light')
        const stamp = id !== 'reed' && meta[i+3] ? .375 : 0
        if (emission[i+3] !== stamp) throw Error(id+' lost the tree/ground distinction')
      }
      return [normal,base,meta]
    }
    if (profiles) {
      if (id === 'reed') {
        // The original bank cards use atlas column seven. Living reeds
        // with a genome have a different code and no retention tag.
        for (const [name,bank] of Object.entries({
          group: {tag:126,seed:.01}, other: {tag:126,seed:.1}, single: {tag:0,seed:.1},
        })) {
          const steps = []
          for (const px of [3,2.6,2.3,2,1.7,1.4,1,3]) {
            const [, ,meta] = await capture('side',600,0,0,0,1.5/(600*px),3,bank)
            let area = 0, top = size, bottom = -1
            for (let i = 0; i < meta.length; i+=4) if (meta[i+3]) {
              const y = Math.floor(i/(4*size))
              area++
              top = Math.min(top,y)
              bottom = Math.max(bottom,y)
            }
            steps.push({area,top,bottom})
          }
          rows['bank.'+name] = steps
        }
        continue
      }
      const modes = ['side','overhead','snow','wind','wet']
      if (id === 'oak') modes.push('winter','body')
      for (const mode of modes) {
        // Span both conifer and broadleaf handovers with the same lens.
        for (const [step,grain] of [.00017,.00024,.00028,.00034,.0004,.0007,.00084,.001].entries()) {
          const frames = mode === 'side' || mode === 'body' ? 8 : 1
          const summary = []
          for (let i = 0; i < frames; i++) {
            const [,base,meta] = await capture(mode,600,0,0,0,grain,i)
            let area = 0, y = 0, lit = 0, leaves = 0, wet = 0
            for (let j = 0; j < meta.length; j+=4) if (meta[j+3]) {
              area++
              y += base[j+1]
              lit += meta[j+1]
              leaves += +(meta[j+3] === 3)
              wet += meta[j]
            }
            summary.push({area, y: y/area, lit: lit/area, leaves, wet})
          }
          rows[id+'.'+mode+'.'+step] = summary
        }
      }
      continue
    }
    for (const mode of probe?.stages ?? modes) {
      const distance = probe?.d ?? ({ gone: 4400, branch: 28, exchange: 42, arriving: 320, middle: 450, far: 2400 })[mode] ?? 85
      const slot = mode === 'arriving' ? 3 : ['branch','exchange'].includes(mode) ? 2 : 0
      rows[id+'.'+mode] = (await capture(mode,distance,slot)).map(bytes => bytes.toBase64())
    }
    // Hold the camera and branch slots fixed across both speed changes.
    if (id === 'oak') for (const d of [28,150,260]) {
      const pixels = []
      for (const t of [0,.5,1]) {
        const [, ,meta] = await capture('side',d,d === 28 ? 2 : 1,d === 260 ? t : 1-t,d === 260 ? 0 : t)
        pixels.push(meta.filter((a,i) => i%4 === 3 && a > 0).length)
      }
      if (pixels[0] || !pixels[2] || Math.abs(pixels[1]/pixels[2] - .5) > .12)
        throw Error('Crown handover at ' + d + ' m yielded ' + pixels + ' pixels')
    }
  }
  for (const buf of Object.values(buffers)) buf.dispose()
  for (const t of new Set(Object.values(textures))) t.dispose()
  for (const program of new Set([trees,understory])) program.dispose()
  engine._releaseBuffer(index)
  return rows
}
