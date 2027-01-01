import { plantStudy, record } from './plant-study.mjs'
import { pack } from '../src/sandbox/genesis/pack.ts'
import { profiles, tuft, tuftQuads, sproutQuads } from '../src/sandbox/genesis/tuft.ts'
import { sizes, stockRow } from '../src/sandbox/genesis/stock.ts'
import { stockShader as shader } from '../src/sandbox/genesis/stock.wgsl.ts'
import { grown, natives } from '../src/sandbox/genesis/natives.ts'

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
  const study = plantStudy({ scene, engine, RawTexture, Matrix })
  const program = await fragment({
    name:'Meadow plants', vertexShader:shader.vertexSource, source:shader.fragmentSource, shaderLanguage:ShaderLanguage.WGSL,
    width:size, height:size, attributeNames:['origin','detail','plot'], samplers:[...study.samplers,'stock'],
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
          study.set(effect,projection,d,pitch,mode)
        }, {clear:[0,0,0,0],indexCount:indices.length})
        rows[id+'-'+layer+'.'+mode] = await record(program, true)
      }
      for (const buf of Object.values(buffers)) buf.dispose()
      engine._releaseBuffer(index)
      texture.dispose()
    }
  }
  study.dispose()
  program.dispose()
  return rows
}
