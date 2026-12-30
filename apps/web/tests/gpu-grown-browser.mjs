import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { plantStudy, record } from './plant-study.mjs'
import { bend } from '../src/sandbox/land/curve.ts'
import { boughs } from '../src/sandbox/light/growth.ts'
import { treeVertex, treeFragment } from '../src/sandbox/land/tree.ts'
import { barkless, burden, sprays } from '../src/sandbox/genesis/spray.ts'
import { pack } from '../src/sandbox/genesis/pack.ts'
import { grown, natives } from '../src/sandbox/genesis/natives.ts'
import { groveStream } from '../src/sandbox/renderer/groveLaunch.ts'

export async function exercise(fixture) {
  const { scene, engine, fragment, Matrix, RawTexture, Constants:C, ShaderLanguage } = fixture
  const wood = burden(sprays(boughs({vertexSource:treeVertex,fragmentSource:treeFragment})))
  const study = plantStudy(fixture), size = 112, rows = {}
  const roots = new RawTexture(new Float32Array(12),1,3,C.TEXTUREFORMAT_RGBA,scene,false,false,1,C.TEXTURETYPE_FLOAT)
  for (const [tree,shader] of [[true,wood],[false,barkless(wood)]]) {
    const program = await fragment({
      name:tree ? 'Grown trees' : 'Grown plants', vertexShader:shader.vertexSource, source:shader.fragmentSource,
      shaderLanguage:ShaderLanguage.GLSL, width:size, height:size, attributeNames:['position','own','trait','treeNormal'],
      samplers:[...study.samplers,'roots'], defines:[bend(),'#define TILED','#define WOODLAND'],
      outputs:['rgba16float','rgba8unorm','rgba8unorm','rgba8unorm'],
    })
    for (const [species,kind] of natives.entries()) {
      const { id, genome } = kind
      if (kind.tree !== tree || (!tree && species < grown)) continue
      const height = genome.height_m
      for (const fine of [true,false]) {
        const { data,quads } = pack({ id:0,species,x:9,z:-11,height,fullness:1,fine,slot:0,world:4101,
          quads:tree ? (fine ? 6144 : 1200) : (fine ? 2400 : 220), leaves:tree ? (fine ? 32768 : 8192) : undefined })
        if (!quads) throw Error(id+' has no geometry')
        const mesh = new Mesh(id,scene)
        const stream = groveStream(mesh,new Float32Array(data),quads*4)
        const index = engine.createIndexBuffer(Uint32Array.from({length:quads*6},(_,i) => Math.floor(i/6)*4+[0,1,2,0,2,3][i%6]))
        const vertices = new Float32Array(data)
        let extent = .25
        for (let j=0; j<quads*28; j+=7) extent = Math.max(extent, Math.abs(vertices[j]), Math.abs(vertices[j+1]-.5), Math.abs(vertices[j+2]))
        const modes = ['side']
        if (['spruce','maple','palm','reed','daisy'].includes(id)) modes.push('overhead','snow','gone','wind')
        if (['spruce','maple'].includes(id)) modes.push('branch','edge','fallen','detail')
        if (['reed','daisy'].includes(id)) modes.push('arrival','wet')
        for (const mode of modes) {
          const pitch = mode === 'overhead' ? 1.27 : .19
          const d = mode === 'gone' ? 63 : mode === 'edge' ? 43 : mode === 'detail' ? 1 : fine ? 5 : tree ? 24 : 12
          const c = Math.cos(pitch), s = Math.sin(pitch), k = (mode === 'detail' ? 8 : .84)/(height*extent)
          const projection = Matrix.FromArray([k,0,0,0, 0,k*c,0,0, 0,-k*s,0,0, 0,-.5*height*c*k,.5,1])
          const lean = mode === 'fallen' ? .7 : mode === 'arrival' ? -1 : 0
          roots.update(new Float32Array([0,0,0,height, .45,.63,.42,species, 1,1,0,lean]))
          program.draw(effect => {
            engine.setState(false)
            engine.bindBuffers(mesh.geometry.getVertexBuffers(),index,effect)
            effect.setTexture('roots',roots)
            effect.setFloat('layer',6)
            study.set(effect,projection,d,pitch,mode)
          },{clear:[0,0,0,0], indexCount:quads*6})
          rows[id+'-'+Number(fine)+'.'+mode] = await record(program)
        }
        mesh.dispose()
        stream.dispose()
        engine._releaseBuffer(index)
      }
    }
    program.dispose()
  }
  roots.dispose()
  study.dispose()
  return rows
}
