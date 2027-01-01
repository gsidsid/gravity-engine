import assert from 'node:assert/strict'
import test from 'node:test'
import { withGPU } from './gpu-fixture.mjs'

if (process.argv.includes('--gpu'))
  test('the illuminated plot opens to full coverage while both displays and the overhead keys preserve text and mask', async () => {
    const sheets = await withGPU(async () => {
      const { engine, scene, fragment, ShaderLanguage, RawTexture, Matrix, VertexBuffer } = window.fixture
      const { maneuver, telemetry } = await import('/src/sandbox/cockpit/display.wgsl.ts')
      const rows = []
      const pixels = new Uint8Array(96*64*4)
      for (let i=0; i<pixels.length; i+=4)
        pixels.set((i/4)%8 < 4 ? [15,34,39,255] : [243,194,53,255],i)
      const image = RawTexture.CreateRGBATexture(pixels,96,64,scene,true,false)
      const indices = engine.createIndexBuffer([0,1,2,0,2,3])
      const quad = [[-1,-1],[1,-1],[1,1],[-1,1]]
      const buffers = {}
      for (const [name, value] of Object.entries({
        position: (x,y) => [x,y,-1], uv: (x,y) => [(x+1)*.5,(y+1)*.5], normal: () => [0,0,1],
      })) {
        const data = Float32Array.from(quad.flatMap(([x,y]) => value(x,y)))
        buffers[name] = new VertexBuffer(engine,data,name,false,false,data.length/4)
      }
      const keyUV = new VertexBuffer(engine,Float32Array.from(quad.flatMap(([x,y])=>[2+(x+1)*.5,(y+1)*.5])),'uv',false,false,2)
      for (const [program, keys] of [[maneuver,false],[telemetry,false],[telemetry,true]]) {
        const chart = program === maneuver
        const sampler = chart ? 'chart' : 'dataGlass'
        const active = keys ? {...buffers,uv:keyUV} : buffers
        const fx = await fragment({
          name: sampler, width:96, height:64,
          shaderLanguage: ShaderLanguage.WGSL,
          source: program.fragmentSource, vertexShader: program.vertexSource,
          attributeNames: chart ? ['position','uv'] : ['position','normal','uv'],
          uniforms: ['eyeTransform','reveal','atDisplay','sky','light','ambientLight',
            ...chart ? ['anchor','across','down','normal','projection','steady','expansion']
                     : ['stretch','worldViewProjection','panel']],
          samplers: chart ? [sampler] : [sampler,'keyGlass'], outputs:['rgba16float'],
        })
        for (const [reveal,expand,display] of [[0,0,1],[1,0,1],[1,.5,1],[1,1,1],[1,0,0]]) {
          fx.draw(e => {
            engine.bindBuffers(active,indices,e)
            e.setMatrix('eyeTransform',Matrix.Identity())
            e.setTexture(sampler,image)
            if (!chart) e.setTexture('keyGlass',image)
            e.setFloat('ambientLight',1).setFloat('atDisplay',display)
            e.setFloat('reveal',reveal).setFloat3('sky',0,1,0).setFloat3('light',0,0,1)
            if (chart) {
              e.setFloat4('anchor',-1,-1,.2,1).setFloat4('across',2,0,0,0).setFloat4('down',0,2,0,0)
              e.setFloat3('normal',0,0,1).setMatrix('projection',Matrix.Identity())
              e.setFloat2('steady',0,0).setFloat('expansion',expand)
            } else e.setFloat('stretch',1).setMatrix('worldViewProjection',Matrix.Translation(0,0,1.2)).setFloat('panel',expand)
          }, { clear:[0,0,0,0], indexCount:6 })
          const data = await fx.read()
          const dark = data[4*(32*96+42)], bright = data[4*(32*96+46)]
          const alpha = data.filter((_,i) => i%4===3)
          rows.push({ chart,keys,reveal,expand,display,dark,bright,finite:data.every(Number.isFinite),
            partial:alpha.some(x => x>0 && x<1), covered:alpha.filter(x => x>0).length })
        }
        fx.dispose()
      }
      image.dispose()
      keyUV.dispose()
      engine._releaseBuffer(indices)
      for (const v of Object.values(buffers)) v.dispose()
      return rows
    })
    assert.equal(sheets.length,15)
    for (const s of sheets) {
      assert.ok(s.finite)
      if (!s.reveal) assert.equal(s.covered,0)
      else {
        assert.ok(s.bright > s.dark + .1, JSON.stringify(s))
        if (!s.chart || s.expand===1) assert.equal(s.covered,96*64)
        if (s.chart && s.expand===0) assert.ok(s.covered<96*64)
        if (s.chart && s.expand===.5) assert.ok(s.partial)
      }
    }
  })
