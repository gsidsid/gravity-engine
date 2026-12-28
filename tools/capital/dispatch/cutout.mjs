// Hosted Node 24 only. Keep cabinetLight's SwiftShader meter, inspection
// table and official pass criteria, but feed it the registered street
// build. A raw Works can illuminate while the wrapped product is dark.
// The hook is confined to this probe, all game modules load unmodified.
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'

const meter=new URL('./cabinetLight.mjs',import.meta.url)
const hooks=registerHooks({load(url,ctx,next){
  const page=next(url,ctx)
  if(url!==meter.href)return page
  let source=typeof page.source==='string'?page.source:new TextDecoder().decode(page.source)
  function adapt(from,to){
    assert.equal(source.split(from).length,2,'Missing cabinet meter anchor '+from)
    source=source.replace(from,()=>to)
  }
  adapt("const {services}=await library('streetside/services.ts')",`
const {services}=await library('streetside/services.ts')
const {serviceRegister,municipalPrefix}=await library('streetside/register.ts')
const {finishedWorks}=await library('surface.ts')
`)
  adapt('  previous[theme][k](shop(plain,theme,id,fine))\n  item.build(works,fine)',`
  const code=municipalPrefix+id
  const product=serviceRegister.find(q=>q.id===code&&q.themes.includes(theme))
  if(!product)throw Error('unregistered '+code)
  previous[theme][k](shop(finishedWorks(plain,theme,code),theme,id,fine))
  product.draw(works,theme,fine)
  const reference=new Works()
  item.build(reference,fine)
  for(const key of ['pos','norm','idx','tint','finish']){
    if(g[key].length!==reference.g[key].length||g[key].some((v,i)=>v!==reference.g[key][i]))
      fail(label,'registered model changed '+key+' relative to its shop drawing')
  }
  let raw=reference.g.uv
  for(let j=1;j<raw.length;j+=2)if(raw[j]<-48&&raw[j]>-50){
    if(g.uv[j]!==raw[j]||g.uv[j-1]>=-.5)fail(label,'cityTop rejected a wrapped chart')
  }
  for(let j=0;j<g.idx.length;j+=3){
    const ids=g.idx.slice(j,j+3),v=ids.map(i=>g.uv[i*2+1])
    if(v.some(q=>q<-48&&q>-50)&&v.some(q=>q!==v[0]))
      fail(label,'unequal task bands on a triangle')
  }
  `)
  // Lumen applies the current window gain to all metallic work after
  // this shader pass. Feed the exact full-night limit and a reduced
  // dusk value, then resolve linear light through the same multiplier.
  adapt('uniform vec3 citySun;', '#define CITY_COVER\n      uniform vec4 citySun;')
  adapt("gl.uniform3f(field('citySun'),.11,sun,.43)",
    "gl.uniform4f(field('citySun'),.11,sun,.43,sun<0?Math.pow(24,.6):sun<.15?3.6:1)")
  adapt('vec3 added=unpack(energy);','vec3 added=unpack(energy)*citySun.w;')
  adapt('uv.y< -49.?1.:0.','uv.y< -49.?luminance(added):0.')
  // Check the exposed rotary tie bar and conservator cooling fins,
  // as well as each regulator's service handle, readout and labels.
  adapt('[-.749,1.276]', '[-.749,1.276],[.619,1.138]')
  adapt('[-.981,1.386]', '[-.981,1.386],[.517,1.105]')
  adapt("??'cabinetLight'", "??'cutout'")
  return {...page,source}
}})
try{await import(meter.href)}
finally{hooks.deregister()}
