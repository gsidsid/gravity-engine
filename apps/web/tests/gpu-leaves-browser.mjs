import { plantStudy, record } from './plant-study.mjs'
import { bend } from '../src/sandbox/land/curve.ts'
import { boughs } from '../src/sandbox/light/growth.ts'
import { treeVertex, treeFragment } from '../src/sandbox/land/tree.ts'
import { burden, sprays } from '../src/sandbox/genesis/spray.ts'
import { leaves } from '../src/sandbox/genesis/leafview.ts'
import { pack } from '../src/sandbox/genesis/pack.ts'
import { natives } from '../src/sandbox/genesis/natives.ts'
import { wide } from '../src/sandbox/genesis/leafage.ts'
import { draw, sprigmap } from '../src/sandbox/genesis/sprigmap.ts'

export async function exercise(fixture) {
  const { scene, engine, fragment, Matrix, RawTexture, VertexBuffer, Constants:C, ShaderLanguage } = fixture
  const wood = burden(sprays(boughs({vertexSource:treeVertex,fragmentSource:treeFragment})))
  const study = plantStudy(fixture), size = 112, rows = {}
  if (!await draw()) throw Error('Missing sprig sheets')
  const sprigs = sprigmap(scene)
  const roots = new RawTexture(new Float32Array(12),1,3,C.TEXTUREFORMAT_RGBA,scene,false,false,1,C.TEXTURETYPE_FLOAT)
  for (const room of [32768,8192]) {
    const shader = leaves(room)(wood)
    const program = await fragment({
      name:'Leaves', vertexShader:shader.vertexSource, source:shader.fragmentSource,
      shaderLanguage:ShaderLanguage.GLSL, width:size, height:size, attributeNames:['sheaf'],
      samplers:[...study.samplers,'roots','leafage','sprigs'], defines:[bend(),'#define TILED','#define WOODLAND'],
      outputs:['rgba16float','rgba8unorm','rgba8unorm','rgba8unorm'],
    })
    // Continuous ranks let one indexed call reproduce all pieces of a tree.
    const index = engine.createIndexBuffer(Uint32Array.from({length:room*6},(_,i) => Math.floor(i/6)*4+[0,1,2,0,2,3][i%6]))
    const leafage = new RawTexture(null,wide,room/wide,C.TEXTUREFORMAT_RGBA_INTEGER,scene,false,false,1,C.TEXTURETYPE_UNSIGNED_INTEGER)
    for (const id of ['spruce','larch','aspen','oak','pine']) {
      const species = natives.findIndex(k => k.id === id)
      const height = 12, fine = room > 8192
      const { leaves:batch } = pack({ id:0,species,x:9,z:-11,height,fullness:1,fine,slot:0,world:4101,
        quads:fine ? 6144 : 1200, leaves:room })
      if (!batch.count) throw Error(id+' has no leaves')
      leafage.update(batch.table)
      for (const mode of ['side','overhead','wind','snow','wet','branch','edge','detail','far']) {
        const pitch = mode === 'overhead' ? 1.27 : .19
        const d = mode === 'edge' ? 43 : mode === 'detail' ? 5 : mode === 'far' ? 34 : fine ? 8 : 19
        const c = Math.cos(pitch), s = Math.sin(pitch), zoom = mode === 'detail' ? 4 : 1.8, k = zoom/height
        const projection = Matrix.FromArray([k,0,0,0, 0,k*c,0,0, 0,-k*s,0,0, 0,-.62*c*zoom,.5,1])
        const near = mode === 'detail' ? 60 : batch.size/.011
        const sheaf = new VertexBuffer(engine,Float32Array.of(0,0,near,batch.total),'sheaf',false,false,4,true)
        roots.update(new Float32Array([0,0,0,height, .45,.63,.42,species, 1,0,0,0]))
        program.draw(effect => {
          engine.setState(false)
          engine.bindBuffers({sheaf},index,effect)
          effect.setTexture('roots',roots)
          effect.setTexture('sprigs',sprigs)
          effect.setTexture('leafage',leafage)
          effect.setFloat('layer',6)
          study.set(effect,projection,d,pitch,mode)
        },{clear:[0,0,0,0], indexCount:batch.count*6})
        rows[id+'-'+room+'.'+mode] = await record(program)
        sheaf.dispose()
      }
    }
    leafage.dispose()
    program.dispose()
    engine._releaseBuffer(index)
  }
  roots.dispose()
  sprigs.dispose()
  study.dispose()
  return rows
}
