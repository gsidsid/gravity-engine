import { shellSkin, bakeUnits } from '../src/sandbox/cockpit/shell.wgsl.ts'
import { glassChips } from '../src/sandbox/cockpit/chips.ts'
import { glassContact } from '../src/sandbox/vessel/windscreen.ts'
import { partsOf } from '../src/sandbox/simulation/airframe.ts'
import { canopy } from '../src/sandbox/cockpit/window.wgsl.ts'

// Exercise a single pane and a cut from the console in eye space. These
// are the real shaders with a deterministic sky and instrument image.
export async function deck({ engine, scene, fragment, RawTexture, RawCubeTexture, Constants, Matrix, VertexBuffer, ShaderLanguage }) {
  const index = engine.createIndexBuffer([0,1,2,0,2,3])
  const vertices = [[-1,-1],[1,-1],[1,1],[-1,1]]
  const horizon = new RawCubeTexture(scene, Array.from({length:6},()=>Uint8Array.of(80,95,132,255)),
    1,Constants.TEXTUREFORMAT_RGBA,0,false,false,1)
  const lamp = RawTexture.CreateRGBATexture(Uint8Array.of(80,128,168,255),1,1,scene,false,false)
  const coating = RawTexture.CreateRGBATexture(Uint8Array.of(0,110,135,255),1,1,scene,false,false)
  const guide = z => RawTexture.CreateRGBATexture(Float32Array.of(1,1,z,1),1,1,scene,false,false,
    Constants.TEXTURE_NEAREST_SAMPLINGMODE,Constants.TEXTURETYPE_FLOAT)
  const clear = guide(12), covered = guide(-.7)
  const rows = []
  const hits = partsOf()[6].points_m.map(at_m => ({ part: 6, at_m, way:[0,-1,0], size_m:1, speed_m_s:42 }))
  const front = hits.find(m => m.at_m[2] > 0 && glassContact(m)?.pane === 0)
  const side = hits.find(m => glassContact(m)?.pane === 1)
  let pristine
  for (const skin of [false,true]) {
    const source = skin ? shellSkin : canopy
    const fx = await fragment({
      name: skin ? 'Panel' : 'Canopy', width:skin ? 48 : 192, height:skin ? 32 : 128,
      source:source.fragmentSource, vertexShader:source.vertexSource,
      shaderLanguage:ShaderLanguage.WGSL,
      attributeNames:['position','normal','uv',...skin ? ['color','uv2','bent','transfer'] : []],
      uniforms:['world','worldViewProjection','eye','sun','sunLight','stretch','reveal',
        ...skin ? ['entry','power','lights','tones'] : ['flux','surfaceState','chips','chipCount']],
      samplers:['instrumentsLight','maneuverLight',...skin ? [] : ['outside','surfaceGuide','canopyFilm','thickness','rime']],
      outputs:['rgba16float',...skin ? ['rgba8unorm','rgba8unorm','rgba8unorm'] : []],
    })
    const scale = skin ? bakeUnits : 1
    const projection = Matrix.Scaling(1/scale,1/scale,1/scale).multiply(Matrix.Translation(0,0,1.25))
    const buffers = {}
    function attribute(name, of) {
      buffers[name]?.dispose()
      const v = Float32Array.from(vertices.flatMap(([x,y]) => of(x,y)))
      buffers[name] = new VertexBuffer(engine,v,name,false,false,v.length/4)
    }
    attribute('position',(x,y)=>[x*scale,y*scale,-scale])
    attribute('uv',(x,y)=>[(x+1)*.5,(y+1)*.5])
    attribute('normal',()=>[0,0,1])
    if (skin) {
      attribute('color',()=>[.65,.7,.76,.86])
      attribute('bent',()=>[0,1,0])
      attribute('transfer',()=>[.2,.22,.31])
    }
    async function render(name, kind, wet = [0,0,0,0], reveal = 1, hit) {
      if (skin) attribute('uv2',()=>[.45,kind])
      fx.draw(e => {
        engine.bindBuffers(buffers,index,e)
        e.setMatrix('world', Matrix.Identity()).setMatrix('worldViewProjection',projection)
        e.setFloat3('stretch',1,1,1).setFloat3('eye',0,0,0).setFloat3('sun',0,.6,-.8)
        e.setFloat3('sunLight',1,.86,.68).setFloat('reveal',reveal)
        for (const t of ['instrumentsLight','maneuverLight']) e.setTexture(t,lamp)
        if (skin) {
          e.setFloat('power',.7).setFloat('entry',name==='hot' ? 1 : 0)
          e.setArray4('lights',[0,.5,-.7,.2,1,.4,-.8,.11])
          e.setArray4('tones',[1,.8,.6,2,1,.2,.1,3])
        } else {
          glassChips(e)(hit ? { setup:{}, hardware:{ marks:[hit] } } : undefined)
          e.setFloat2('flux',.8,0).setFloat4('surfaceState',...wet)
          e.setTexture('outside',horizon)
          e.setTexture('canopyFilm',coating)
          e.setTexture('rime',coating)
          e.setTexture('thickness',lamp)
          e.setTexture('surfaceGuide',name.startsWith('covered') ? covered : clear)
        }
      }, {clear:[0,0,0,0],indexCount:6})
      const pixels = await fx.read()
      const tags = skin ? [...new Set((await fx.read(3)).filter((_,i)=>i%4===3))] : []
      const sum = n => pixels.reduce((a,x,i)=>a+(i%4===n?x:0),0)
      if (name==='clear') pristine = pixels
      let changed = 0, wrongSide = 0
      if (!skin) for (let k=3; k<pixels.length; k+=4) {
        if (pixels[k]===pristine[k]) continue
        changed++
        if ((k>>2)%192<96) wrongSide++
      }
      rows.push({name, changed, wrongSide, finite:pixels.every(Number.isFinite), energy:sum(0)+sum(1)+sum(2), alpha:sum(3), tags})
    }
    if (skin) {
      for (const [name,kind] of [['shell',.58],['glass',5.5],['cloth',6.4],['lamp',2],['hot',.58]])
        await render(name,kind)
      await render('rehearsal',.58,undefined,.0001)
    } else {
      await render('clear')
      await render('strike',0,undefined,1,front)
      await render('repeat',0,undefined,1,front)
      await render('otherPane',0,undefined,1,side)
      await render('coveredStrike',0,undefined,1,front)
      await render('restored')
      await render('rain',0,[1,0,0,0])
      await render('frost',0,[0,1,0,0])
      await render('dust',0,[0,0,.7,.9])
      await render('covered',0,[1,1,1,1])
      await render('invisible',0,undefined,0)
    }
    for (const v of Object.values(buffers)) v.dispose()
    fx.dispose()
  }
  engine._releaseBuffer(index)
  for (const t of [horizon,lamp,coating,clear,covered]) t.dispose()
  return Object.fromEntries(rows.map(row=>[row.name,row]))
}
