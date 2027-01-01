import { plantKinds } from '../src/sandbox/genesis/species.ts'
import { fall } from '../src/sandbox/land/curve.ts'
import { jetLimit, wakeLimit } from '../src/sandbox/particles/airflow.ts'

export function plantStudy({ scene, engine, RawTexture, Matrix }) {
  const texel = (...v) => RawTexture.CreateRGBATexture(Uint8Array.from(v),1,1,scene,false,false,1)
  const textures = {
    cover: texel(60,48,0,0), terrain: texel(0,0,0,0), exposure: texel(255,228,0,0),
    crownLight: texel(148,120,0,0),
    heightfield: RawTexture.CreateRGBATexture(new Uint8Array(16),2,2,scene,false,false,1),
  }
  function set(effect, projection, distance, pitch, mode) {
    effect.setFloat('curvature',fall(1))
    engine.bindUniformBufferBase(plantKinds(scene).getBuffer(),0,'PlantKinds')
    for (const [name,map] of Object.entries(textures)) effect.setTexture(name,map)
    effect.setMatrix('world',Matrix.Identity())
    effect.setMatrix('worldViewProjection',projection)
    effect.setFloat3('cameraPosition',0,distance*Math.sin(pitch),distance*Math.cos(pitch))
    effect.setFloat3('climateAir',0,mode === 'wet' ? .7 : 0,1)
    effect.setFloat4('moisture',mode === 'wet' ? 1 : 0,1,1,0)
    effect.setFloat3('sun',.6,.8,0)
    effect.setFloat4('bounds',-2,-2,2,2)
    effect.setFloat3('extent',0,0,128)
    effect.setFloat4('crownFrame',0,0,.4,0)
    effect.setFloat('plantFrame',mode === 'arrival' ? 3 : 21)
    effect.setFloat('sprigCover',mode === 'branch' ? 1 : 0)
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
  }
  function dispose() {
    for (const texture of Object.values(textures)) texture.dispose()
  }
  return { samplers:Object.keys(textures), set, dispose }
}

export async function record(program, canopy = false) {
  const emission = await program.read(0)
  const normal = await program.read(1), base = await program.read(2), meta = await program.read(3)
  for (let i = 0; i < emission.length; i += 4) {
    if (emission[i] || emission[i+1] || emission[i+2]) throw Error('plant emitted light')
    if (emission[i+3] !== (canopy && meta[i+3] ? .375 : 0)) throw Error('incorrect foliage coverage marker')
  }
  return [normal,base,meta].map(bytes => bytes.toBase64())
}
