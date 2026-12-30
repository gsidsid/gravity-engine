import { rubbleShader, shadeShader } from '../src/sandbox/land/rubble.wgsl.ts'
import { bend, fall } from '../src/sandbox/land/curve.ts'
import { plantStudy, record } from './plant-study.mjs'

// Exercise the worker's signed lane format, row offset and atlas publication
// through the live surface and planar-shadow shaders.
export async function exercise({scene,engine,fragment,Matrix,RawTexture,VertexBuffer,Constants:C,ShaderLanguage}) {
  const study = plantStudy({scene,engine,RawTexture,Matrix})
  const frames = {}, size = 64
  const texture = (n,pixels) => RawTexture.CreateRGBATexture(Uint8Array.from({length:n*n*4},
    (_,i) => pixels(i>>2)[i%4]),n,n,scene,false,false,2)
  const maps = {
    grit:texture(8,i => [80+i*3%97,72+i*5%113,60+i*19%147,255]),
    rock_tone:texture(48,i => [85+i%13,32+i%29,40+i%11,116]),
    rock_form:texture(48,i => [108+i%44,108+i%41,64+i%128,i%36]),
  }
  const index = engine.createIndexBuffer(Uint16Array.of(0,1,2,2,1,3))
  const corner = [0,1,2,3]
  const field = (name,data) => new VertexBuffer(engine,Float32Array.from(corner.flatMap(data)),name,false,false,4)
  const pos = field('position',i => [(i&1?32767:32769)/65535,(i&2?32767:32769)/65535,.25,1/65535])
  const paint = field('paint',i => [.56,.37+.03*i,.28,.8])
  const cases = {
    'GLOBE WOODLAND':['side','wet','snow','lava','ice','arrival','handoff','far','gone','curved','offset','atlas','missing'],
    'GLACIAL':['ice'], 'DESERT':['side'], 'BADLANDS':['side'], '':['side']
  }
  for (const [theme,modes] of Object.entries(cases)) for (const shade of [false,true]) {
    if(shade && !theme.includes('GLOBE')) continue
    const shader=shade?shadeShader:rubbleShader
    const pass=await fragment({
      shaderLanguage:ShaderLanguage.WGSL, vertexShader:shader.vertexSource,source:shader.fragmentSource,width:size,height:size,
      attributeNames:['position','normal',...shade?[]:['paint']],
      defines:[bend(),'#define DRAWN_GROUND',...theme.split(' ').filter(Boolean).map(d=>'#define '+d)],
      samplers:[...study.samplers,...Object.keys(maps),'stones'],
      uniforms:['world','worldViewProjection','sun','cameraPosition','climateAir','aperture','origin','prevailing','viewDistance','soil','arid','entering','extent','smallest','detailGrain','twoForms','faced','crownFrame'],
      outputs:shade?['rgba8unorm']:['rgba16float','rgba8unorm','rgba8unorm','rgba8unorm'],
    })
    for(const mode of modes){
      const far=['far','gone','handoff'].includes(mode)
      const d=mode==='gone'?1100:mode==='handoff'?92:mode==='far'?185:12
      const normal=field('normal',()=>[0,0,127/255,(far?132:4)/255])
      const rows=new Float32Array(56)
      rows.set([0,.79,0,1,0,0,0,1,16,23,mode==='lava'?3:mode==='ice'?4:0,2,
        0,0,0,.34,mode==='snow'?.9:0,mode==='wet'?.92:.3,.25,.38,1,.77,.6,0,
        0,0,16,mode==='missing'?3:63],28)
      const page=RawTexture.CreateRGBATexture(rows,7,2,scene,false,false,1,C.TEXTURETYPE_FLOAT)
      const m=Matrix.FromArray([.75,0,0,0,0,.78,0,0,0,-.61,.04,0,0,-.4,.5,1])
      const x=mode==='curved'?1920:0
      pass.draw(effect=>{
        engine.setState(false)
        engine.bindBuffers({position:pos,normal,paint},index,effect)
        study.set(effect,m,d,.18,mode)
        for(const [name,t]of Object.entries(maps))effect.setTexture(name,t)
        effect.setTexture('stones',page)
        effect.setMatrix('world',Matrix.Translation(x,0,0))
        effect.setFloat3('cameraPosition',x,d*.1,d)
        effect.setFloat3('sun',.3,.8,.5)
        effect.setFloat4('origin',0,0,0,1)
        effect.setFloat4('aperture',-2,-2,mode==='offset'?-1:2,2)
        effect.setFloat4('soil',.68,.37,0,0)
        effect.setFloat('arid',.76)
        effect.setFloat('curvature',fall(1))
        effect.setFloat('smallest',.0015)
        effect.setFloat('twoForms',1)
        effect.setFloat2('entering',3,mode==='arrival'?.58:1)
        effect.setFloat('faced',['atlas','missing'].includes(mode)?1:0)
        effect.setFloat('viewDistance',80000)
        effect.setFloat4('prevailing',0,0,0,0)
      },{clear:[0,0,0,0],indexCount:6})
      frames[(shade?'shade':theme||'plain')+'.'+mode]=shade?[(await pass.read(0)).toBase64()]:await record(pass)
      page.dispose();normal.dispose()
    }
    pass.dispose()
  }
  for(const t of Object.values(maps))t.dispose()
  pos.dispose();paint.dispose();study.dispose();engine._releaseBuffer(index)
  return frames
}
