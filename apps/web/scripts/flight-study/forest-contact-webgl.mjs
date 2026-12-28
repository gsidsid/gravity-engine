// Keep the existing four-target readback and physical diagnostics. This
// adapts only the known lab installer, never externally supplied JS.
import {runInThisContext} from 'node:vm'
import {alpineInstaller} from './terrain-alpine-webgl.mjs'

export function forestInstaller(){
  let source=alpineInstaller().toString()
  function replace(anchor,text){
    if(source.split(anchor).length!==2)throw Error('Lost terrain rig anchor '+anchor)
    source=source.replace(anchor,()=>text)
  }
  replace("patch?{warm:link('warm'),contact:link('contact')}:", "patch?{present:link('present'),alpine:link('alpine')}:")
  replace("const contact=variant==='contact'||variant==='sand'",'const contact=true')
  replace('return {covered,samples,repeat,delta,png:preview([a,b])}',`
      const key=shot.label+'/'+shot.light
      if(shot.control==='real')originals.set(key,a)
      const againstReal=shot.control==='real'?undefined:diff(originals.get(key),a)
      return {covered,samples,repeat,delta,againstReal,png:preview([a,b])}`)
  replace('window.terrainLab={',`
  const timer=gl.getExtension('EXT_disjoint_timer_query_webgl2')
  const pending=[]
  let measuring=null
  const original=patch.fields
  const originals=new Map()
  const alternatives={real:original,wet:original}
  for(const [label,fields] of Object.entries(data.negative)){
    alternatives[label]={...original}
    for(const [key,value] of Object.entries(fields))alternatives[label][key]=buffers(f32(value))
  }
  window.terrainLab={
    select(label){
      if(!alternatives[label])throw Error('Unknown packet '+label)
      patch.fields=alternatives[label]
      gl.activeTexture(gl.TEXTURE1)
      for(const args of pages(label==='wet'?data.wet:data.contact.writes.slice(2)))heights(...args)
      check('control uploads')
    },
    measure(shot){
      const holder=measuring={id:shot.id,n:0}
      const result=window.terrainLab.alpine(shot)
      measuring=null
      if(holder.n!==3)throw Error('Unexpected comparison draw count')
      return result
    },
    poll(){
      if(!timer)return {available:false}
      if(gl.getParameter(timer.GPU_DISJOINT_EXT))return {available:true,disjoint:true}
      if(pending.some(q=>!gl.getQueryParameter(q.query,gl.QUERY_RESULT_AVAILABLE)))return null
      const samples=pending.map(({query,id,variant})=>{
        const ms=gl.getQueryParameter(query,gl.QUERY_RESULT)/1e6
        gl.deleteQuery(query)
        return {id,variant,ms}
      })
      return {available:true,samples}
    },`)
  replace('    submit(variant,shot,flood)\n',`    // GPU intervals exclude the clear and readback. The repeated
    // reference is a noise control only, never another candidate pair.
    const measured=measuring&&measuring.n++<2&&timer
    if(measured){
      const query=gl.createQuery()
      if(!query)throw Error('Missing timer query')
      gl.beginQuery(timer.TIME_ELAPSED_EXT,query)
      pending.push({query,id:measuring.id,variant})
    }
    submit(variant,shot,flood)
    if(measured)gl.endQuery(timer.TIME_ELAPSED_EXT)
`)
  return runInThisContext('('+source+')')
}
