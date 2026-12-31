import { fall } from '../src/sandbox/land/curve.ts'
import { plantKinds } from '../src/sandbox/genesis/species.ts'
import { limbs as shader } from '../src/sandbox/genesis/limbs.wgsl.ts'
import { grownBit, limbMesh, quadsFrom, sprayQuads } from '../src/sandbox/genesis/farview.ts'
import { most, pack, fullness } from '../src/sandbox/genesis/far.ts'
import { conical } from '../src/sandbox/genesis/kinds.ts'
import { natives } from '../src/sandbox/genesis/natives.ts'
import { draw, sprigmap } from '../src/sandbox/genesis/sprigmap.ts'
import { jetLimit, wakeLimit } from '../src/sandbox/particles/airflow.ts'

export async function exercise({ scene, engine, fragment, Matrix, VertexBuffer, RawTexture, Constants: C, ShaderLanguage }, probe, boughsOnly = false) {
  if (!(await draw())) throw Error('Missing generated leaf sheets')
  const size = probe ? 96 : 112, seed = .42, tall = 12
  const texel = (...v) => RawTexture.CreateRGBATexture(Uint8Array.from(v),1,1,scene,false,false,1)
  const textures = {
    cover: texel(60,48,0,0), terrain: texel(0,0,0,0), exposure: texel(255,228,0,0),
    crownLight: texel(148,120,0,0), sprigs: sprigmap(scene),
    heightfield: RawTexture.CreateRGBATexture(new Uint8Array(16),2,2,scene,false,false,1),
    roots: RawTexture.CreateRGBATexture(new Float32Array(12),1,3,scene,false,false,1,C.TEXTURETYPE_FLOAT),
    limbs: new RawTexture(null,most,1,C.TEXTUREFORMAT_RGBA_INTEGER,scene,false,false,1,C.TEXTURETYPE_UNSIGNED_INTEGER),
  }
  const program = await fragment({
    name: 'Trees from branches', vertexShader: shader.vertexSource, source: shader.fragmentSource, shaderLanguage: ShaderLanguage.WGSL,
    width: size, height: size, attributeNames: ['corner','plot'], samplers: Object.keys(textures),
    defines: ['#define WOODLAND', ...(boughsOnly ? ['#define BOUGHS_ONLY'] : [])], outputs: ['rgba16float','rgba8unorm','rgba8unorm','rgba8unorm'],
  })
  const rows = {}
  for (const id of probe ? [probe.id] : ['spruce','larch','aspen','oak','pine','palm','fanpalm','bamboo','column']) {
    const species = natives.findIndex(row => row.id === id)
    const compact = natives[species].form === 'boughs'
    if (boughsOnly && !compact) continue
    const data = pack({ species, x:0, z:0, height:tall, seed },4101)
    textures.limbs.update(data.table)
    const modes = ['side','overhead','snow','wind','exchange','far','gone']
    if (id !== 'column') modes.push('wet')
    if (id === 'larch' || id === 'oak') modes.push('winter')
    if (compact) modes.push('arriving','delayed')
    if (conical[species]) modes.push('profile')
    for (const mode of probe?.stages ?? modes) {
      const d = probe?.d ?? ({exchange:42,gone:1200,far:compact?460:280,profile:460,arriving:240})[mode] ?? 75
      const pitch = probe ? .18 : mode === 'overhead' ? 1.27 : .19
      const s = Math.sin(pitch), c = Math.cos(pitch)
      const zoom = probe ? 1.5 : mode === 'far' ? .58 : 1.45, k = zoom/tall
      const projection = Matrix.FromArray([k,0,0,0, 0,k*c,0,0, 0,-k*s,0,0, 0,-.48*c*zoom,.5,1])
      const bends = mode === 'exchange' ? 2 : 1, per = compact ? 1 : bends + 1
      const quads = compact ? quadsFrom(d - 14) : 4 + Math.max(0,data.count - 1)*per
      // Compare the conservative production prefix with the full mixed
      // table for all three material outputs, including snow and wind.
      // At 460 m the wide lens uses the profile. Telephoto resolves the
      // branches there and still exercises the full arrival transition.
      const pixel = conical[species] && (mode === 'far' || mode === 'arriving') ? .0003 : .001
      const submitted = boughsOnly ? Math.min(quads, sprayQuads(Math.max(0,d*c - 8),pixel)) : quads
      const shape = limbMesh(quads,bends,per)
      const index = engine.createIndexBuffer(shape.index)
      const corner = new VertexBuffer(engine,Float32Array.from(shape.corner),'corner',false,false,4)
      const plot = new VertexBuffer(engine,Float32Array.of(mode === 'exchange' ? grownBit : 0),'plot',false,false,1,true)
      textures.roots.update(Float32Array.of(0,0,0,tall, .45,.63,seed,species+(probe ? mode : mode === 'winter' ? .37 : 0), fullness(seed),data.leaf,0,0))
      program.draw(effect => {
        engine.setState(false)
        engine.bindBuffers({corner,plot},index,effect)
        engine.bindUniformBufferBase(plantKinds(scene).getBuffer(),0,'PlantKinds')
        for (const [name,map] of Object.entries(textures)) effect.setTexture(name,map)
        effect.setMatrix('world',Matrix.Identity())
        effect.setFloat('curvature',fall(1))
        effect.setMatrix('worldViewProjection',projection)
        effect.setFloat3('cameraPosition',0,(probe ? .478*tall : 0)+d*s,d*c)
        effect.setFloat3('climateAir',0,mode === 'wet' ? .7 : 0,1)
        effect.setFloat4('moisture',mode === 'wet' ? 1 : 0,1,1,0)
        effect.setFloat3('sun',.6,.8,0)
        effect.setFloat4('bounds',-2,-2,2,2)
        effect.setFloat3('extent',0,0,128)
        effect.setFloat4('crownFrame',0,0,.4,0)
        effect.setFloat('plantFrame',mode === 'arriving' ? 3 : 21)
        effect.setFloat('sprigCover',mode === 'delayed' ? 1 : 0)
        effect.setFloat('treeDensity',1)
        effect.setFloat('detailGrain',pixel)
        effect.setFloat('tick',3)
        effect.setFloat4('airWind',mode === 'wind' ? 16 : 0,0,0,0)
        effect.setFloat4('airPlace',31,2,5,0)
        effect.setArray4('airWake',Array(wakeLimit*4).fill(0))
        effect.setArray4('airWakeFlow',Array(wakeLimit*4).fill(0))
        effect.setArray4('airJets',Array(jetLimit*12).fill(0))
        effect.setFloat4('laden',mode === 'snow' ? 1 : 0,0,0,0)
        effect.setFloat4('ladenTone',.8,.82,.85,.85)
      }, {clear:[0,0,0,0],indexCount:submitted*6})
      const emission = await program.read(0)
      if (emission.some(n => n !== 0)) throw Error(id+' emitted light')
      const normal = await program.read(1), base = await program.read(2), meta = await program.read(3)
      rows[id+'.'+mode] = [normal,base,meta].map(bytes => bytes.toBase64())
      corner.dispose()
      plot.dispose()
      engine._releaseBuffer(index)
    }
  }
  for (const t of Object.values(textures)) t.dispose()
  program.dispose()
  return rows
}
