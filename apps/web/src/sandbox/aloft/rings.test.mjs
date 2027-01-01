import assert from 'node:assert/strict'
import test from 'node:test'
import { withGPU } from '../../../tests/gpu-fixture.mjs'

// node apps/web/src/sandbox/aloft/rings.test.mjs --gpu
if (process.argv.includes('--gpu'))
  test('the ring slab stays finite parallel to the eye and gives way to individually lit pieces', async () => {
    const result = await withGPU(async () => {
      const { scene, engine, fragment, Matrix, RawTexture, VertexBuffer, ShaderLanguage } = window.fixture
      const shaders = await import('/src/sandbox/aloft/rings.wgsl.ts')
      const width = 33, height = 33
      const picture = {
        width, height, outputs: ['rgba16float'], shaderLanguage: ShaderLanguage.WGSL,
      }
      const sheet = await fragment({
        ...picture, source: shaders.skyFragment, vertexShader: shaders.skyVertex,
        uniforms: ['worldViewProjection', 'eye', 'axis', 'prime', 'sun', 'cameraAxis', 'sheet', 'below', 'along'],
        samplers: ['noiseMap', 'ringCover', 'planetMap'],
      })
      const piece = await fragment({
        ...picture, source: shaders.pieceFragment, vertexShader: shaders.pieceVertex,
        uniforms: ['viewProjection','east','north','axis','shift','since','deep','sun','eyeAt','planetWay','day','planetLight'],
        attributeNames: ['position','normal','place','motion','turning','kind'],
        samplers: ['noiseMap'],
      })
      const field = (name, stride, ...values) =>
        new VertexBuffer(engine, Float32Array.from(values), name, false, false, stride, stride === 4)
      const position = field('position', 3, -1,-1,.5, 1,-1,.5, 1,1,.5, -1,1,.5)
      const buffers = {
        position,
        normal: field('normal', 3, 0,0,-1, 0,0,-1, 0,0,-1, 0,0,-1),
        place: field('place', 4, 0,0,0,1),
        motion: field('motion', 4, 0,0,0,.5),
        turning: field('turning', 4, 0,0,1,0),
        kind: field('kind', 4, 0,1,0,.8),
      }
      const index = engine.createIndexBuffer([0,1,2,0,2,3])
      const map = byte => RawTexture.CreateRGBATexture(new Uint8Array(4).fill(byte),1,1,scene,false,false)
      const noise = map(128), cover = map(170), clear = map(0)
      const draw = async (fx, bind) => {
        fx.draw(e => {
          engine.setState(false)
          engine.bindBuffers(fx === sheet ? { position } : buffers,index,e)
          e.setTexture('noiseMap', noise)
          bind(e)
        }, { clear: [0,0,0,0], indexCount: 6 })
        const values = await fx.read()
        if (!values.every(Number.isFinite)) throw Error('Non-finite ring sample')
        return Array.from(values.slice((width*height-1)*2, (width*height-1)*2+4))
      }
      const slab = (y, map) => draw(sheet, e => {
        e.setMatrix('worldViewProjection',Matrix.Identity())
        e.setFloat3('eye',1.7,y,0).setFloat3('axis',0,1,0).setFloat3('along',0,0,1)
        e.setFloat3('prime',1,0,0).setFloat3('sun',.6,.8,0).setFloat3('cameraAxis',0,1,0)
        e.setFloat4('sheet',1.2,2,.00002,y).setFloat2('below',0,0)
        e.setTexture('ringCover',map)
        e.setTexture('planetMap',noise)
      })
      const stone = day => draw(piece, e => {
        e.setMatrix('viewProjection',Matrix.Identity())
        e.setFloat3('axis',0,0,1).setFloat3('east',1,0,0).setFloat3('north',0,1,0).setFloat3('shift',0,0,0)
        e.setFloat3('sun',0,0,-1).setFloat('day',day).setFloat('planetLight',.1)
        e.setFloat3('planetWay',1,0,0).setFloat3('eyeAt',0,0,0)
      })
      const result = [await slab(0,cover),await slab(0,clear),await slab(.0001,cover),await stone(1),await stone(0)]
      for (const item of [piece,sheet,noise,cover,clear,...Object.values(buffers)]) item.dispose()
      engine._releaseBuffer(index)
      return result
    })
    const [inside, empty, above, day, night] = result
    for (const rgba of result) assert.equal(rgba[3], 1)
    assert.ok(inside[0] > empty[0]+.1, JSON.stringify(result))
    assert.deepEqual(above,empty)
    assert.ok(day[0] > night[0]+.2 && night[0] > .02, JSON.stringify(result))
  })
