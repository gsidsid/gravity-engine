import { plantKinds } from '../src/sandbox/genesis/species.ts'
import { pack } from '../src/sandbox/genesis/pack.ts'
import { profiles, tuft, tuftQuads, sproutQuads } from '../src/sandbox/genesis/tuft.ts'
import { sizes, stockRow } from '../src/sandbox/genesis/stock.ts'
import { stockShader as shader } from '../src/sandbox/genesis/stock.wgsl.ts'
import { fall } from '../src/sandbox/land/curve.ts'
import { grown, natives } from '../src/sandbox/genesis/natives.ts'
import { jetLimit, wakeLimit } from '../src/sandbox/particles/airflow.ts'

function table(species, layer) {
  const height = natives[species].genome.height_m
  const quads = sizes[layer]?.quads ?? (layer === 2 ? tuftQuads : sproutQuads)
  const data = layer < 2
    ? pack({ species, id:0, slot:0, x:90080, z:90000, height, fullness:1, fine:layer===0, quads, world:4101 }).data
    : tuft(species,false,quads)
  const stock = new Uint32Array(quads*32)
  stockRow(data,quads,stock,layer === 2 ? tuft(species,true) : undefined)
  return { quads, stock, height }
}

export async function exercise({ scene, engine, fragment, Matrix, VertexBuffer, RawTexture, Constants: C, ShaderLanguage }) {
  const size = 88, seed = .42, rows = {}
  const texel = (...v) => RawTexture.CreateRGBATexture(Uint8Array.from(v),1,1,scene,false,false,1)
  const textures = {
    cover: texel(60,48,0,0), terrain: texel(0,0,0,0), exposure: texel(255,228,0,0),
    crownLight: texel(148,120,0,0),
    heightfield: RawTexture.CreateRGBATexture(new Uint8Array(16),2,2,scene,false,false,1),
  }
  const program = await fragment({
    name:'Meadow plants', vertexShader:shader.vertexSource, source:shader.fragmentSource, shaderLanguage:ShaderLanguage.WGSL,
    width:size, height:size, attributeNames:['origin','detail','plot'], samplers:[...Object.keys(textures),'stock'],
    defines:['#define WOODLAND'], outputs:['rgba16float','rgba8unorm','rgba8unorm','rgba8unorm'],
  })
  const field = (name,...values) => new VertexBuffer(engine,Float32Array.from(values),name,false,false,4,true)
  for (const [species,{id,tree}] of natives.entries()) {
    if (tree || species < grown) continue
    for (let layer = 0; layer < 4; layer++) {
      const {quads,stock,height} = table(species,layer)
      const texture = new RawTexture(stock,quads*8,1,C.TEXTUREFORMAT_RGBA_INTEGER,scene,false,false,1,C.TEXTURETYPE_UNSIGNED_INTEGER)
      const indices = Uint16Array.from({length:quads*6},(_,i) => Math.floor(i/6)*4+[0,1,2,0,2,3][i%6])
      const index = engine.createIndexBuffer(indices)
      const buffers = {
        origin:field('origin',0,0,0,height), detail:field('detail',.45,.63,seed,species),
        plot:field('plot',0,layer===2?0:1,layer===3?88:layer===2?0:1,2),
      }
      const modes = ['side']
      if (['reed','daisy','swordfern'].includes(id)) modes.push('overhead','snow','gone')
      if (!layer && ['reed','daisy'].includes(id)) modes.push('wind','wet','arrival')
      for (const mode of modes) {
        const d = mode === 'gone' ? 120 : [5,21,14,63][layer]
        const pitch = mode === 'overhead' ? 1.27 : .19
        const c = Math.cos(pitch), s = Math.sin(pitch), [up,radius] = profiles[species]
        const k = 1.55/Math.max(.02,height*Math.max(up,2*radius))
        const projection = Matrix.FromArray([k,0,0,0, 0,k*c,0,0, 0,-k*s,0,0, 0,-.45*height*up*c*k,.5,1])
        program.draw(effect => {
          engine.setState(false)
          engine.bindBuffers(buffers,index,effect)
          effect.setTexture('stock',texture)
          effect.setFloat('meadowLayer',layer)
          effect.setFloat('meadowLimit',64)
          effect.setFloat('curvature',fall(1))
          engine.bindUniformBufferBase(plantKinds(scene).getBuffer(),0,'PlantKinds')
          for (const [name,map] of Object.entries(textures)) effect.setTexture(name,map)
          effect.setMatrix('world',Matrix.Identity())
          effect.setMatrix('worldViewProjection',projection)
          effect.setFloat3('cameraPosition',0,d*s,d*c)
          effect.setFloat3('climateAir',0,mode === 'wet' ? .7 : 0,1)
          effect.setFloat4('moisture',mode === 'wet' ? 1 : 0,1,1,0)
          effect.setFloat3('sun',.6,.8,0)
          effect.setFloat4('bounds',-2,-2,2,2)
          effect.setFloat3('extent',0,0,128)
          effect.setFloat4('crownFrame',0,0,.4,0)
          effect.setFloat('plantFrame',mode === 'arrival' ? 3 : 21)
          effect.setFloat('sprigCover',0)
          effect.setFloat('treeDensity',1)
          effect.setFloat('detailGrain',.001)
          effect.setFloat('tick',3)
          effect.setFloat4('airWind',mode === 'wind' ? 16 : 0,0,0,0)
          effect.setFloat4('airPlace',31,2,5,0)
          effect.setArray4('airWake',Array(wakeLimit*4).fill(0))
          effect.setArray4('airWakeFlow',Array(wakeLimit*4).fill(0))
          effect.setArray4('airJets',Array(jetLimit*12).fill(0))
          effect.setFloat4('laden',mode === 'snow' ? 1 : 0,0,0,0)
          effect.setFloat4('ladenTone',.8,.82,.85,.85)
        }, {clear:[0,0,0,0],indexCount:indices.length})
        const emission = await program.read(0)
        if (emission.some(n => n !== 0)) throw Error(id+' emitted light')
        const normal = await program.read(1), base = await program.read(2), meta = await program.read(3)
        rows[id+'-'+layer+'.'+mode] = [normal,base,meta].map(bytes => bytes.toBase64())
      }
      for (const buf of Object.values(buffers)) buf.dispose()
      engine._releaseBuffer(index)
      texture.dispose()
    }
  }
  for (const texture of Object.values(textures)) texture.dispose()
  program.dispose()
  return rows
}
