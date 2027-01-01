import { fall } from '../src/sandbox/land/curve.ts'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { BladeBatch } from '../src/sandbox/genesis/bladeBatch.ts'
import { globe, older } from '../src/sandbox/simulation/body.ts'
import { plantKinds } from '../src/sandbox/genesis/species.ts'
import { blades, tufts, debris } from '../src/sandbox/genesis/lawn.wgsl.ts'
import { jetLimit, wakeLimit } from '../src/sandbox/particles/airflow.ts'

const fingerprint = async pixels => new Uint8Array(await crypto.subtle.digest('SHA-256', pixels)).toHex()

// Render the real three growth stages at a fixed site. A wet plant must
// mark thin foliage, and a buried blade must disappear in every attachment.
export async function exercise({ scene, engine, fragment, Matrix, VertexBuffer, RawTexture, ShaderLanguage }) {
  const size = 80
  const texel = (...v) => RawTexture.CreateRGBATexture(Uint8Array.from(v), 1, 1, scene, false, false, 1)
  const empty = texel(0,0,0,0)
  const slope = RawTexture.CreateRGBATexture(Uint8Array.from([8,64,24,180].flatMap(h => [h,0,0,0])),2,2,scene,false,false,1)
  const nested = RawTexture.CreateRGBATexture(new Uint8Array(257*257*4).fill(76),257,257,scene,false,false,1)
  const textures = {
    cover: empty, terrain: empty, crownLight: texel(55,80,0,0), exposure: texel(255,255,0,0),
    table: RawTexture.CreateRGBATexture(new Uint8Array(5*5*4),5,5,scene,false,false,1),
    heightfield: RawTexture.CreateRGBATexture(new Uint8Array(2*2*4).fill(48),2,2,scene,false,false,1),
  }
  const vp = Matrix.FromArray([8,0,0,0, 0,1.5,0,0, 0,0,0,0, 0,-.8,.5,1])
  const index = engine.createIndexBuffer([0,1,2,2,1,0]), rows = {}
  for (const [kind, shader] of Object.entries({ near: blades, far: tufts, litter: debris })) {
    const far = kind === 'far', litter = kind === 'litter'
    const centre = .5 / (far ? 33 : 5)
    const buffers = {}
    const field = (name, ...data) => {
      const values = data.length === 1 ? [data[0],data[0],data[0]] : data
      buffers[name] = new VertexBuffer(engine, Float32Array.from(values.flat()), name, false, false, values[0].length)
    }
    const batches = []
    if (litter) {
      field('place', [.084,.1,.2], [.116,.1,.2], [.1,.1,.85])
      field('facing', [0,1,0,1/127])
      field('trim', [101/255,.33])
      field('ink', [.28,.7,.4,1])
    } else {
      const card = (offset,rank = 0) => {
        const data = new Uint8Array(16)
        new Uint16Array(data.buffer).set([centre + offset / (far ? 33 : 5),centre].map(x => Math.round(65535*x)))
        data.set([.68,.8,.25,.2, .15,.5,0,.12, rank,.1,.5,.5].map(x => Math.round(x*255)),4)
        return data
      }
      const batch = (count, steps, mate = 0) => {
        const data = new Uint8Array(count * 16)
        data.set(card(0))
        for (let i=1;i<count-1;i++) data[16*i + 12] = 255
        data.set(card(.072),data.length-16)
        return new BladeBatch(new Mesh('Probe',scene),{count, blades:data.buffer},steps,mate)
      }
      batches.push(batch(2, far ? 0 : 1),batch(8193,far ? 0 : 3))
      batches.push(far ? batch(2,0,1.85) : batch(2,2))
    }
    const program = await fragment({
      name: 'Grass ' + kind, vertexShader:shader.vertexSource, source:shader.fragmentSource, shaderLanguage:ShaderLanguage.WGSL,
      width:size, height:size, attributeNames:Object.keys(buffers), samplers:Object.keys(textures),
      defines:['#define WOODLAND'], outputs:['rgba16float','rgba8unorm','rgba8unorm','rgba8unorm'],
    })
    const modes = ['dry','wet','snow','high','slope','opposite','nested','shade','globe','older']
    if (!litter) modes.push('wind','gust','wake','jet','two','wide','other','again')
    for (const mode of modes) {
      const batch = batches[mode === 'wide' ? 1 : mode === 'other' ? 2 : 0]
      if (batch) batch.count = mode === 'wide' ? 8193 : mode === 'two' || mode === 'other' ? 2 : 1
      program.draw(effect => {
        engine.setState(false) // the two-sided flight material
        engine.bindBuffers(buffers,batch ? batch.mesh.geometry.getIndexBuffer() : index,effect)
        if (batch) batch.bind(engine,effect)
        if (litter) engine.bindUniformBufferBase(plantKinds(scene).getBuffer(),0,'PlantKinds')
        for (const [name,map] of Object.entries(textures)) effect.setTexture(name,map)
        const radius = ({globe,older})[mode]?.radius_m
        const x = radius ? 2000 : 0, drop = fall(x,radius)
        const projection = vp.clone()
        projection.setTranslationFromFloats(0,1.5*drop - .8,.5)
        effect.setMatrix('world',Matrix.Translation(x,0,0))
        effect.setFloat3('site',x,0,0)
        effect.setFloat('curvature',fall(1,radius))
        effect.setMatrix('worldViewProjection',projection)
        effect.setFloat3('cameraPosition',x,.25-drop,mode === 'high' ? 500 : far ? 52 : 2)
        effect.setFloat3('climateAir',0,mode === 'wet' ? .7 : 0,1)
        effect.setFloat4('moisture',mode === 'wet' ? 1 : 0,1,1,0)
        effect.setFloat3('sun',.6,.8,0)
        effect.setFloat4('crownFrame',0,0,mode === 'shade' ? 1 : 0,0)
        effect.setFloat('nested',mode === 'nested' ? 1 : 0)
        if (mode === 'slope' || mode === 'opposite') {
          effect.setTexture('heightfield',slope)
          const shift = mode === 'slope' ? 1 : -1
          effect.setFloat4('bounds',shift-2,shift-2,shift+2,shift+2)
        } else if (mode === 'nested') {
          effect.setTexture('heightfield',nested)
          effect.setFloat4('bounds',-128,-128,128,128)
        } else effect.setFloat4('bounds',-2,-2,2,2)
        effect.setFloat3('extent',0,0,128)
        effect.setFloat('plotScale',1)
        effect.setFloat('sown',1)
        effect.setFloat4('laden',0,0,0,mode === 'snow' ? 4 : 0)
        if (!litter) {
          effect.setFloat4('airWind',mode === 'wind' ? 12 : 0,0,0,0)
          effect.setFloat4('airPlace',31,2,5,mode === 'gust' ? 4 : 0)
          const wakes = Array(wakeLimit*4).fill(0), flows = wakes.slice(), jets = Array(jetLimit*12).fill(0)
          if (mode === 'wake') {
            wakes[3] = 1.2
            flows.splice(0,4,-8,0,0,2)
          }
          if (mode === 'jet') jets.splice(0,12,-1,.5,0,1, 1,0,0,10, 0,1e6,.4,0)
          effect.setArray4('airWake',wakes)
          effect.setArray4('airWakeFlow',flows)
          effect.setArray4('airJets',jets)
        }
        effect.setFloat4('ring',32,26,38,.001)
        effect.setFloat2('ringNext',72,96)
        effect.setFloat('detailGrain',.001)
      }, {clear:[0,0,0,0],indexCount:batch?.mesh.subMeshes[0].indexCount})
      const emission = await program.read(0), normal = await program.read(1)
      const base = await program.read(2), meta = await program.read(3)
      if (emission.some(n => n !== 0)) throw Error(kind + ' emitted light')
      const count = {pixels:0,x:0,y:0,green:0,tag:0}
      for (let i=0; i<meta.length; i+=4) {
        if (!meta[i+3]) continue
        count.pixels++
        count.x += i/4 % size
        count.y += Math.floor(i/4/size)
        count.green += base[i+1]
        count.tag += meta[i]
        if (meta[i+3] !== 3 || meta[i+1] < 20 || meta[i+2] < 80) throw Error(kind + ' invalid lighting')
      }
      // Compare complete attachments between paired captures on the same
      // device. Never require exact floating point agreement across drivers.
      rows[kind+'.'+mode] = { ...count, hashes: await Promise.all([normal,base,meta].map(fingerprint)) }
    }
    for (const buffer of Object.values(buffers)) buffer.dispose()
    for (const batch of batches) {
      batch.buffer.dispose()
      batch.mesh.dispose()
    }
    program.dispose()
  }
  for (const texture of new Set([slope,nested,...Object.values(textures)])) texture.dispose()
  engine._releaseBuffer(index)
  return rows
}
