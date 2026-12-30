import { fall } from '../src/sandbox/land/curve.ts'
import { crossed as shader } from '../src/sandbox/land/foliage.wgsl.ts'

// Test each plane separately. Drawing all three at once can hide a broken
// angular choice or an entire missing row of the texture atlas.
export async function crossed({ scene, engine, fragment, Matrix, VertexBuffer, RawTexture, ShaderLanguage }) {
  const size = 80, rows = {}
  const byte = (...v) => RawTexture.CreateRGBATexture(Uint8Array.from(v),1,1,scene,false,false,1)
  const textures = {
    cover: byte(60,48,0,0), terrain: byte(0,0,0,0), exposure: byte(255,228,0,0),
    crownLight: byte(148,120,0,0), relief: byte(117,130,108,255),
    heightfield: RawTexture.CreateRGBATexture(new Uint8Array(16),2,2,scene,false,false,1),
    atlas: RawTexture.CreateRGBATexture(Uint8Array.from(Array.from({length:32},(_,i) =>
      [80+2*i,180+i,88+i,245]).flat()),8,4,scene,false,false,1),
  }
  const index = engine.createIndexBuffer([0,1,2,0,2,3])
  const field = (name, ...values) => new VertexBuffer(engine,Float32Array.from(values),name,false,false,name === 'position' ? 3 : 4,name !== 'position')
  for (const [environment,...flags] of [['wood','WOODLAND'],['meadow','WOODLAND','MEADOW'],['dry','BADLANDS'],['marsh','MARSH']]) {
    const program = await fragment({
      name: 'Crossed plants', vertexShader: shader.vertexSource, source: shader.fragmentSource, shaderLanguage: ShaderLanguage.WGSL,
      width: size, height: size, attributeNames: ['position','origin','detail'], samplers: Object.keys(textures),
      defines: flags.map(f => '#define '+f), outputs: ['rgba16float','rgba8unorm','rgba8unorm','rgba8unorm'],
    })
    for (const [id,layer,kind,tall] of [
      ['seedling',1,2,3.8],['scrub',1,6.31,1.5],['sedge',1,7,.9],['thicket',2,5,.85],['bank',2,9.17,.7],
    ]) {
      const modes = environment === 'wood' ? ['side','overhead','wet','snow','wind','second','edge','gone'] : ['side']
      if (layer === 1 && environment === 'wood') modes.push('third','arrival')
      for (const mode of modes) {
        const face = mode === 'third' ? 2 : mode === 'second' ? 1 : 0
        const buffers = {
          position: field('position',-.5,0,face,.5,0,face,.5,1,face,-.5,1,face),
          origin: field('origin',0,0,0,tall),
          detail: field('detail',mode === 'arrival' ? 2.45 : .45,.63,.375,kind),
        }
        const d = mode === 'edge' ? (layer === 1 ? 350 : 135) : mode === 'gone' ? 450 : 70
        const pitch = mode === 'overhead' ? 1.3 : .19
        const c = Math.cos(pitch), s = Math.sin(pitch)
        const zoom = layer === 2 ? .38 : 1.25, k = zoom/tall
        const projection = Matrix.FromArray([k,0,0,0, 0,k*c,0,0, 0,-k*s,0,0, 0,-.48*c*zoom,.5,1])
        program.draw(effect => {
          engine.setState(false)
          engine.bindBuffers(buffers,index,effect)
          for (const [name,map] of Object.entries(textures)) effect.setTexture(name,map)
          effect.setMatrix('world',Matrix.Identity())
          effect.setFloat('curvature',fall(1))
          effect.setMatrix('worldViewProjection',projection)
          effect.setFloat3('cameraPosition',0,d*s,d*c)
          effect.setFloat3('climateAir',0,mode === 'wet' ? .7 : 0,1)
          effect.setFloat4('moisture',mode === 'wet' ? 1 : 0,1,1,0)
          effect.setFloat3('sun',.6,.8,0)
          effect.setFloat4('bounds',-2,-2,2,2)
          effect.setFloat3('extent',0,0,128)
          effect.setFloat4('crownFrame',0,0,.4,0)
          effect.setFloat('layer',layer)
          effect.setFloat2('planting',mode === 'arrival' ? .4 : 1,1)
          effect.setFloat2('direction',1,0)
          effect.setFloat4('prevailing',.3,-.3,2,mode === 'wind' ? 12 : 0)
          effect.setFloat4('laden',mode === 'snow' ? 1 : 0,0,0,mode === 'snow' ? .08 : 0)
          effect.setFloat4('ladenTone',.8,.82,.85,.85)
        }, {clear: [0,0,0,0]})
        const emission = await program.read(0)
        if (emission.some(n => n !== 0)) throw Error(id+' emitted light')
        const normal = await program.read(1), base = await program.read(2), meta = await program.read(3)
        rows[environment+'-'+id+'.'+mode] = [normal,base,meta].map(bytes => bytes.toBase64())
        for (const buf of Object.values(buffers)) buf.dispose()
      }
    }
    program.dispose()
  }
  for (const t of Object.values(textures)) t.dispose()
  engine._releaseBuffer(index)
  return rows
}
