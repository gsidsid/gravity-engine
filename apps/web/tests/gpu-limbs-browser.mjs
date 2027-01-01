import { record } from './plant-study.mjs'
import { fall } from '../src/sandbox/land/curve.ts'
import { plantKinds } from '../src/sandbox/genesis/species.ts'
import { limbs as shader } from '../src/sandbox/genesis/limbs.wgsl.ts'
import { grownBit, limbMesh, quadsFrom, sprayQuads } from '../src/sandbox/genesis/farview.ts'
import { most, pack, fullness } from '../src/sandbox/genesis/far.ts'
import { conical } from '../src/sandbox/genesis/kinds.ts'
import { natives } from '../src/sandbox/genesis/natives.ts'
import { draw, sprigmap } from '../src/sandbox/genesis/sprigmap.ts'
import { Airflow } from '../src/sandbox/particles/airflow.ts'
import { prepareRootWind, rootWind } from '../src/sandbox/genesis/rootWind.ts'
import { afterDraws } from '../src/gpu/commands.ts'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'

/** Two views in one submission, followed by removal of the old stand
 * before the command buffer is submitted. Use the last, partial group. */
export async function queuedRoots({ scene, engine, device, Vector4, RawTexture, Constants: C }) {
  const width = 67, slot = width - 1, records = new Float32Array(width * 12)
  records.set([0, 10, 0, 12], slot * 4)
  records[(slot + width)*4 + 2] = .41
  const roots = RawTexture.CreateRGBATexture(records,width,3,scene,false,false,1,C.TEXTURETYPE_FLOAT)
  const ground = h => RawTexture.CreateRTexture(new Float32Array(4).fill(h),2,2,scene,false,false,1,C.TEXTURETYPE_FLOAT)
  const atlas = ground(0), low = ground(3), high = ground(7)
  const bounds = new Vector4(-1,-1,1,1), air = new Airflow()
  air.density_kg_m3 = 1
  const count = engine._storageBuffers.length
  await prepareRootWind(engine, width)
  const motion = rootWind(engine, roots, atlas)
  if (!motion) throw Error('No shared root field')
  const copy = device.createBuffer({size:64, usage:GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ})
  const chart = new TransformNode('Survey',scene)
  for (let i=0; i<2; i++) {
    air.wind.x = i ? -18 : 7
    // Flight changes the offset before render advances the scene ID.
    chart.position.x = i*40
    motion.update(chart,i ? high : low,bounds,false,1/1600,air)
    afterDraws(engine).copyBufferToBuffer(motion.buffer.getBuffer().underlyingResource,slot*32,copy,i*32,32)
  }
  motion.dispose()
  motion.dispose()
  chart.dispose()
  if (engine._storageBuffers.length !== count) throw Error('Departing chart retained its root table')
  engine.flushFramebuffer()
  await copy.mapAsync(GPUMapMode.READ)
  const values = Array.from(new Float32Array(copy.getMappedRange()))
  copy.unmap()
  copy.destroy()
  for (const texture of [roots,atlas,low,high]) texture.dispose()
  return values
}

export async function exercise({ scene, engine, fragment, Matrix, Vector4, VertexBuffer, RawTexture, Constants: C, ShaderLanguage },
  probe, boughsOnly = false, shared = false) {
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
  const air = new Airflow()
  air.density_kg_m3 = 1
  Object.assign(air.place, { x: 31, y: 2, z: 5 })
  const bounds = new Vector4(-2, -2, 2, 2)
  const original = textures.heightfield
  const buffers = engine._storageBuffers.length
  const chart = new TransformNode('Survey',scene)
  if (shared) await prepareRootWind(engine, 1)
  const motion = shared && rootWind(engine, textures.roots, textures.terrain)
  if (shared && !motion) throw Error('No shared branch program')
  const program = await fragment({
    name: 'Trees from branches', vertexShader: shader.vertexSource, source: shader.fragmentSource, shaderLanguage: ShaderLanguage.WGSL,
    width: size, height: size, attributeNames: ['corner','plot'], samplers: Object.keys(textures),
    defines: ['#define WOODLAND', ...(boughsOnly ? ['#define BOUGHS_ONLY'] : []), ...(shared ? ['#define SHARED_ROOTS'] : [])],
    outputs: ['rgba16float','rgba8unorm','rgba8unorm','rgba8unorm'],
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
      const stage = typeof mode === 'number' ? mode : mode === 'winter' ? .37 : 0
      textures.roots.update(Float32Array.of(0,0,0,tall, .45,.63,seed,species+stage, fullness(seed),data.leaf,0,0))
      const nested = mode === 'rebase'
      const world = nested ? Matrix.Translation(-112,0,41) : Matrix.Identity()
      if (probe?.weather) {
        // Exercise the first draw after changing the contact texture and
        // moving the scene origin. The clock is frozen for jet and wake.
        if (nested) {
          const field = Float32Array.from({length:257*257}, (_,i) => .5 + (i%257-128)*.016)
          textures.heightfield = RawTexture.CreateRTexture(field,257,257,scene,false,false,1,C.TEXTURETYPE_FLOAT)
          bounds.set(-136,-123,120,133)
        } else if (textures.heightfield !== original) {
          textures.heightfield.dispose()
          textures.heightfield = original
          bounds.set(-2,-2,2,2)
        }
        air.update({
          origin_m: nested ? [112,0,-41] : [0,0,0],
          time_s: mode === 'gust' ? 20 : 20.23, wind_m_s: [7,0,-2], gust_m_s: 8, density_kg_m3: 1.125,
          jets: mode === 'jet' ? [{ at:[-3,9,0], along:[0,-1,0], thrust_n:125000, ground_m:0, speed_m_s:2050, radius_m:.75 }] : [],
          movers: mode === 'wake' ? [{ id:'crew', at:[2,3,0], velocity_m_s:[0,0,95], weight_n:150000, drag_m2:26, span_m:13 }] : [],
        })
      } else air.wind.x = mode === 'wind' ? 16 : 0
      if (motion) {
        chart.position.set(world.m[12],world.m[13],world.m[14])
        motion.update(chart, textures.heightfield, bounds, nested, fall(1), air)
      }
      program.draw(effect => {
        engine.setState(false)
        engine.bindBuffers({corner,plot},index,effect)
        engine.bindUniformBufferBase(plantKinds(scene).getBuffer(),0,'PlantKinds')
        for (const [name,map] of Object.entries(textures)) effect.setTexture(name,map)
        if (motion) engine.setStorageBuffer('movingRoots', motion.buffer)
        effect.setMatrix('world',world)
        effect.setFloat('curvature',fall(1))
        effect.setMatrix('worldViewProjection',projection)
        effect.setFloat3('cameraPosition',world.m[12],(probe ? .478*tall : 0)+d*s,d*c+world.m[14])
        effect.setFloat3('climateAir',0,mode === 'wet' ? .7 : 0,1)
        effect.setFloat4('moisture',mode === 'wet' ? 1 : 0,1,1,0)
        effect.setFloat3('sun',.6,.8,0)
        effect.setVector4('bounds',bounds)
        effect.setFloat('nested',Number(nested))
        effect.setFloat3('extent',0,0,128)
        effect.setFloat4('crownFrame',0,0,.4,0)
        effect.setFloat('plantFrame',mode === 'arriving' ? 3 : 21)
        effect.setFloat('sprigCover',mode === 'delayed' ? 1 : 0)
        effect.setFloat('treeDensity',air.density_kg_m3)
        effect.setFloat('detailGrain',pixel)
        effect.setFloat('tick',3)
        air.bind(effect)
        effect.setFloat4('laden',mode === 'snow' ? 1 : 0,0,0,0)
        effect.setFloat4('ladenTone',.8,.82,.85,.85)
      }, {clear:[0,0,0,0],indexCount:submitted*6})
      rows[id+'.'+mode] = await record(program, true)
      corner.dispose()
      plot.dispose()
      engine._releaseBuffer(index)
    }
  }
  if (motion) motion.dispose()
  chart.dispose()
  if (engine._storageBuffers.length !== buffers) throw Error('Branch storage retained after disposal')
  if (textures.heightfield !== original) original.dispose()
  for (const t of Object.values(textures)) t.dispose()
  program.dispose()
  return rows
}
