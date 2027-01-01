import { meadowFrame } from '../src/sandbox/land/meadow.ts'
import { poolFrame } from '../src/sandbox/land/poolFrame.ts'
import { relief, skin } from '../src/sandbox/land/relief.ts'
import { reliefSize } from '../src/sandbox/land/groundwork.ts'
import { homeSeed } from '../src/sandbox/simulation/home.ts'
import { fall } from '../src/sandbox/land/curve.ts'
import { globe, older } from '../src/sandbox/simulation/body.ts'
import { Buffer, VertexBuffer } from '@babylonjs/core/Buffers/buffer.js'
import { vertexSource } from '../src/sandbox/land/surface.wgsl.ts'
import { fragmentSource } from '../src/sandbox/land/appearance.wgsl.ts'

// Use the production stages, one indexed patch and constant, measured
// inputs. Read every output so a missing draw or routing error cannot look
// like successful simplification. The direct controls are physical inputs,
// e.g. a flooded vs dry wood, not a second implementation of the shader.
export async function exercise({ engine, scene, fragment, Matrix, RawTexture, RawTexture2DArray, Constants, ShaderLanguage }, air = false, profiles, pool) {
  const index = engine.createIndexBuffer([0,1,2,0,2,3])
  const corners = [[-1,-1],[1,-1],[1,1],[-1,1]]
  const uv = [0,0,0,0]
  const texel = (...v) => RawTexture.CreateRGBATexture(Uint8Array.from(v),1,1,scene,false,false,1)
  const zero = texel(0,0,0,0)
  const grain = profiles && texel(184,74,251,221)
  const detail = profiles && Object.values(profiles).some(p => p.field) && RawTexture.CreateRGBATexture(
    skin(relief(homeSeed, reliefSize), reliefSize), reliefSize, reliefSize,
    scene, true, false, Constants.TEXTURE_TRILINEAR_SAMPLINGMODE,
  )
  if (detail) {
    detail.wrapU = detail.wrapV = Constants.TEXTURE_WRAP_ADDRESSMODE
    detail.anisotropicFilteringLevel = 4
  }
  const textures = {
    skin:texel(128,128,128,128), exposure:texel(255,255,0,0),
    cover:zero, shadows:zero, pebbled:profiles ? texel(180,105,47,255) : zero, strewn:zero, gravel:zero,
    forest:texel(187,160,131,37), forestKinds:texel(44,83,41,130),
    crags:new RawTexture2DArray(Uint8Array.of(168,133,170,210,135,115,166,104),1,1,2,
      Constants.TEXTUREFORMAT_RGBA,scene,false,false,1),
    terrain:zero, guideways:zero, ...(pool ? {poolWake:zero} : {}),
  }
  // Orthogonal flyover, height goes to clip-space Z.
  const vp = Matrix.FromArray([1,0,0,0, 0,0,1,0, 0,1,0,0, 0,0,0,1])
  const result = {}
  for (const tiled of air ? [true] : [true,false]) {
    const fields = ['position','climate','pasture','arid','earth','state','burnt','uv','normal']
    if (tiled) fields.push('shape','farNormal','farPasture','farArid','farState')
    const program = await fragment({
      name: tiled ? 'Terrain • streamed' : 'Terrain • contact',
      vertexShader:vertexSource, source:fragmentSource, shaderLanguage:ShaderLanguage.WGSL,
      defines:['#define GLOBE',air ? '#define TERRAIN_AIR' : '#define STREETS','#define SHORE 0.0',tiled ? '#define TILED' : '#define CONTACT_GROUND',
        ...(pool ? ['#define POOL_WASH'] : [])],
      outputs:['rgba16float','rgba8unorm','rgba8unorm','rgba8unorm'],
      width:12, height:12, attributeNames:fields, samplers:Object.keys(textures),
    })
    const face = {normal:[.8,.6,0]}
    const cases = profiles ?? (air ? {
      dry:{}, sand:{arid:[0,1,0,0]}, hidden:{mist:true}, buried:{mist:true,arid:[0,1,0,0]},
      bank:{depth:.04,mist:true}, bankClear:{depth:.04},
      lake:{depth:.62,mist:true}, lakeClear:{depth:.62}, deepForest:{depth:.62,woods:1},
      ice:{depth:.62,cold:true,mist:true}, frozen:{depth:.62,cold:true},
      fires:{burnt:[1,0,0,0],mist:true}, clearFires:{burnt:[1,0,0,0]},
      // The fourth fire channel protects the surface through dense air
      // even before the first channel has changed the soil reflectance.
      hot:{burnt:[0,0,0,.01],mist:true}, cool:{burnt:[0,0,0,.008],mist:true},
      other:{state:[1,0,1,0],burnt:[0,1,1,0],mist:true},
      snowLine:{mist:true,limit:3}, spray:{mist:true,tide:20},
    } : {
      soil:{}, globe:{radius:globe.radius_m}, older:{radius:older.radius_m}, grass:{pasture:[1,0,0,0]},
      sideGrass:{pasture:[1,0,0,0],normal:[.4,.9165,0]},
      dimGrass:{pasture:[1,0,0,0],dim:true},
      dusting:{line:[.045,-9,-1]}, valley:{line:[.045,3429,4222]}, sand:{arid:[0,1,0,0]},
      ash:{burnt:[1,0,0,0]}, ice:{state:[0,1,0,0]},
      snow:{cold:true,arid:[0,0,1,0]}, cliff:face,
      // Move one whole rock tile along the face and keep the camera above it.
      nextCliff:{...face,along:-23}, zoomCliff:{...face,along:-23,pixel:1.4}, farCliff:{...face,along:-23,range:3000},
      forest:{woods:1,range:3000}, pond:{depth:.65,range:3000},
      flooded:{woods:1,depth:.65,range:3000,rain:true}, shore:{height:.1}, probe:{probe:true,rain:true},
      damp:{rain:true}, covered:{rain:true,roof:240}, wash:{rain:true,tide:2}, frozen:{rain:true,cold:true},
    })
    for (const [key, settings] of Object.entries(cases)) {
      if (!tiled && settings.depth && !pool) continue
      const { height=.5, range=60, east=0, along=0, normal=[0,1,0], cold, woods=0 } = settings
      const data = {
        climate:[settings.moist ?? .72,.07,tiled ? ((cold ? 260 : 298) - 200) / 127.5 : cold ? 260 : 298,woods],
        normal:tiled ? [...normal,0] : normal, uv:[.5,.5], pasture:settings.pasture ?? uv,
        arid:settings.arid ?? uv, earth:settings.earth ?? [.17,.45,0,.1], state:settings.state ?? uv, burnt:settings.burnt ?? uv,
        shape:[0,0,0,settings.depth ? .25 + .5 * settings.depth : 0],
        farNormal:[...normal,0], farPasture:uv, farArid:uv, farState:uv,
      }
      const packed = corners.flatMap(([x,z]) => fields.flatMap(name => name === 'position' ? [x + east,height,z + along] : data[name]))
      const stride = packed.length / 4
      const stream = new Buffer(engine,Float32Array.from(packed),false,stride)
      const buffers = {}
      let offset = 0
      for (const name of fields) {
        const size = name === 'position' ? 3 : data[name].length
        buffers[name] = new VertexBuffer(engine,stream,name,{size,stride,offset})
        offset += size
      }
      program.draw(effect => {
        engine.bindBuffers(buffers,index,effect)
        for (const [name,map] of Object.entries(textures)) effect.setTexture(name,map)
        // Reuse a single compiled material at 2 km on successive bodies.
        // If the vertex uses the prior radius, the wrong height clips it.
        const x = settings.radius ? 2000 : 0
        effect.setMatrix('world',Matrix.Translation(x,0,0))
        effect.setFloat('curvature',fall(1,settings.radius))
        if (air) {
          // A patch at a fixed 5 km camera depth. Use real perspective W
          // and exercise the actual four attachment writes at this range.
          const d = 5000, near = .25, far = 300000
          const z = (d - near) / (1 - near / far)
          effect.setMatrix('worldViewProjection', Matrix.FromArray([d,0,0,0, 0,0,0,0, 0,d,0,0, 0,0,z,d]))
          effect.setFloat3('cameraPosition',0,65,d)
          effect.setFloat4('airScreen',settings.mist ? 1280 : 0,720,near,far)
          effect.setFloat4('airColumn',19.5,0,.0481,1)
          effect.setFloat4('airLimits',settings.limit ?? 1000,.5/6371000,settings.tide ?? -1200,.001)
        } else {
          const projection = vp.clone()
          projection.setTranslationFromFloats(-east,-along,fall(Math.hypot(x + east,along),settings.radius))
          effect.setMatrix('worldViewProjection',projection)
          effect.setFloat3('cameraPosition',x + east,range,along)
        }
        effect.setFloat3('climateAir',settings.dim ? .8 : 0,0,0)
        effect.setFloat3('snowLine',...(settings.line ?? [0,0,1]))
        effect.setFloat4('moisture',...(settings.rain ? [1,1,1,1] : [0,0,0,0]))
        effect.setFloat4('shelterAt',0,0,settings.roof ?? 0,0)
        effect.setFloat4('waterLimits',settings.tide ?? -180,1200,5e-7,3e-6)
        effect.setFloat3('extent',0,0,512)
        effect.setFloat3('sun',.6,.8,0)
        effect.setFloat2('season',...(settings.season ?? [0,1]))
        for (const [name,v] of Object.entries(meadowFrame(settings.place,settings.northSummer))) effect.setFloat4(name,...v)
        const waves = settings.waves ?? poolFrame([1,0])
        effect.setFloat4('poolAxis',...waves.axis,...waves.origin)
        effect.setFloat4('poolPhase',...waves.swell,...waves.chop)
        effect.setFloat4('prevailing',...waves.grain,settings.wind?.[2] ?? 0,settings.wind?.[3] ?? 0)
        if (settings.field) effect.setTexture('skin',detail)
        if (pool) {
          effect.setTexture('terrain',pool.terrain)
          effect.setTexture('poolWake',settings.wake ?? pool.wake)
          effect.setFloat3('poolAtlas',...(settings.atlas ?? [0,0,0]))
          effect.setFloat4('poolBlast',...(settings.blast ?? [0,0,0,0]))
        }
        effect.setFloat2('lay',1,0)
        effect.setFloat('viewDistance',70000)
        if (profiles) {
          effect.setTexture('gravel',settings.gravel ? grain : zero)
          effect.setFloat4('pebbledFrame',0,0,576,settings.cover ? 1 : 0)
        }
        effect.setFloat('detailGrain',settings.pixel ? settings.pixel/(range-height) : .001)
        effect.setFloat('shoreLevel',key === 'shore' ? 0 : -50)
        effect.setFloat4('aperture',0,0,0,0)
        effect.setFloat4('glimpse',1,1,1,settings.probe ? .3 : 0)
        if (tiled) {
          effect.setFloat2('surfaceAt',-1,-1)
          effect.setFloat3('tileAt',-64,-64,128)
          effect.setFloat4('eased',0,0,0,0)
        } else {
          effect.setFloat4('contactBounds',east-128,along-128,east+128,along+128)
          effect.setFloat('contactShare',1)
        }
      },{clear:[0,0,0,0]})
      const samples = []
      for (let i=0; i<4; i++) {
        const values = await program.read(i)
        if (!values.every(Number.isFinite)) throw Error(key + ' nonfinite attachment ' + i)
        const centre = 4 * (6 * 12 + 6)
        samples.push(Array.from(values.subarray(centre,centre + 4),v => i === 0 ? v : v / 255))
      }
      const [light,slope,base,meta] = samples
      result[(tiled ? 'tile.' : 'contact.') + key] = {light,slope,base,meta}
      for (const v of Object.values(buffers)) v.dispose()
      stream.dispose()
    }
    program.dispose()
  }
  if (detail) detail.dispose()
  for (const map of new Set(Object.values(textures))) map.dispose()
  grain?.dispose()
  engine._releaseBuffer(index)
  return result
}
