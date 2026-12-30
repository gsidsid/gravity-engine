import { plantStudy, record } from './plant-study.mjs'
import { plantShape, plantVertex, plantFragment } from '../src/sandbox/land/botany.ts'
import { floorShape, floorVertex, floorFragment } from '../src/sandbox/land/bracken.ts'
import { treeVertex, treeFragment } from '../src/sandbox/land/tree.ts'
import { grow } from '../src/sandbox/light/trees.ts'
import { bend } from '../src/sandbox/land/curve.ts'
import { blades, boughs, undergrowth, snowy } from '../src/sandbox/light/growth.ts'
import { airUniforms } from '../src/sandbox/particles/airflow.ts'
import { canopyUniforms } from '../src/sandbox/light/canopy.ts'

const plants = snowy(blades({ vertexSource: plantVertex, fragmentSource: plantFragment }))
const trees = snowy(boughs({ vertexSource: treeVertex, fragmentSource: treeFragment }))
const floor = snowy(undergrowth({ vertexSource: floorVertex, fragmentSource: floorFragment }))

// Use the real meshes. The instance record is constant except for
// autumn colour. Changing the lens leaves geometry, time and textures fixed.
export async function exercise({ scene, engine, fragment, Matrix, VertexBuffer, RawTexture }) {
  const size = 80, rows = {}
  const study = plantStudy({ scene, engine, RawTexture, Matrix })
  const tile = f => RawTexture.CreateRGBATexture(Uint8Array.from({ length: 256 },
    (_, i) => f(i >> 2)[i % 4]),8,8,scene,false,false,2)
  const maps = {
    shoots: tile(i => [88 + i%38,128,72,i%3 ? 231 : 44]),
    relief: tile(i => [51 + i*3,149,84 + i,88 + i%8]),
    shadows: tile(i => [163 - i,56 + i,0,0]),
  }
  const buffer = (name, data, width, instance = false) =>
    new VertexBuffer(engine, Float32Array.from(data), name, false, false, width, instance)
  const scenes = [
    [trees,[0,1,2,3,4,6]], [plants,[3,4,5,7,8]], [floor,[9,10,11,12,13,14,15]],
    [trees,[6],'BADLANDS'], [trees,[3],'MARSH'], [plants,[3,4],'DESERT'],
    [plants,[3],'MARSH'], [plants,[3],'MEADOW'], [floor,[11],'MEADOW'], [floor,[13],''],
  ]
  for (const [shader, layers, theme = 'WOODLAND'] of scenes) {
    const tree = shader === trees, small = shader === plants
    const program = await fragment({
      name: tree ? 'Small tree' : small ? 'Sward' : 'Forest floor',
      vertexShader:shader.vertexSource, source:shader.fragmentSource, width:size, height:size,
      attributeNames:['position','origin','detail','trait',...small ? [] : ['treeNormal']],
      defines:[bend(),...theme ? ['#define ' + theme] : [],...theme === 'MEADOW' ? ['#define WOODLAND'] : []],
      uniforms:['world','worldViewProjection','cameraPosition','sun','prevailing','direction','tick','climateAir',
        'moisture','layer','bounds','extent','nested','focus','detailGrain','crownFrame',...airUniforms,...canopyUniforms],
      samplers:[...study.samplers,...Object.keys(maps)], outputs:['rgba16float','rgba8unorm','rgba8unorm','rgba8unorm'],
    })
    for (const layer of layers) {
      const { positions, traits, normals, indices } = tree ? grow(layer) : small ? plantShape(layer) : floorShape(layer)
      const index = engine.createIndexBuffer(indices)
      const tall = tree ? (layer < 4 ? 8 : 2) : layer === 12 ? 10 : .68
      const buffers = {
        origin:buffer('origin',[0,0,0,tall],4,true),
        position:buffer('position',positions,3), trait:buffer('trait',traits,4),
      }
      if (normals) buffers.treeNormal = buffer('treeNormal',normals,3)
      const id = (theme || 'PLAIN') + (tree ? 'tree' : small ? 'plant' : 'floor') + layer
      const modes = ['side','overhead']
      if (tree && layer === 3 && theme === 'WOODLAND') modes.push('snow','wet','winter','wind','edge','gone')
      if (small && layer === 4 && theme === 'WOODLAND') modes.push('snow','petals','wind','gone')
      if (layer === 11 && theme === 'WOODLAND') modes.push('wet','snow','wind','gone')
      if (layer === 13 && theme === 'WOODLAND') modes.push('snow','gone')
      for (const mode of modes) {
        const distance = mode === 'gone' ? 120 : mode === 'edge' ? 42 : 7
        const pitch = mode === 'overhead' ? 1.23 : .29
        const c = Math.cos(pitch), s = Math.sin(pitch)
        const k = tree ? 1.64/tall : layer === 12 ? .94 : 1.65
        const projection = Matrix.FromArray([k,0,0,0, 0,k*c,0,0, 0,-k*s,0,0, 0,tree ? -.75*c : -.25*c,.5,1])
        const kind = tree ? layer + (mode === 'winter' ? .35 : 0) : .47
        const detail = buffer('detail',[.46,.55,.37,kind],4,true)
        program.draw(effect => {
          engine.setState(false)
          engine.bindBuffers({ ...buffers, detail },index,effect)
          study.set(effect,projection,distance,pitch,mode === 'petals' ? 'wet' : mode)
          for (const [name,t] of Object.entries(maps)) effect.setTexture(name,t)
          effect.setFloat('layer',tree ? 6 : layer === 7 || layer === 8 ? 3 : layer)
          effect.setFloat2('direction',.8,.6)
          effect.setFloat4('prevailing',.4,.1,.7,mode === 'wind' ? 16 : 0)
          effect.setFloat4('focus',.2,.4,96,1)
        }, {clear:[0,0,0,0], indexCount:indices.length})
        rows[id+'.'+mode] = await record(program)
        detail.dispose()
      }
      for (const b of Object.values(buffers)) b.dispose()
      engine._releaseBuffer(index)
    }
    program.dispose()
  }
  for (const t of Object.values(maps)) t.dispose()
  study.dispose()
  return rows
}
