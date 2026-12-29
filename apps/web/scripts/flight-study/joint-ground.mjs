// One disposable renderer-fixture browser. No new GL queries or waits.
// JOINT_GROUND=stock|source|shared node --import ./scripts/flight-study/joint-ground.mjs \
//   scripts/flight-study/cold-launch.mjs BUILD city OUT --channel chrome --capacity
// source = identical fragment strings, two compile calls. shared = one
// actual WebGLShader. Both keep independent links, VAOs and native layouts.
import {registerHooks} from 'node:module'

export function jointGround(gl,arm,emit){
  const report={arm,errors:[],contact:0,tile:0,compiles:0,skipped:0,attachments:[]}
  const check=(ok,why)=>{if(!ok)throw Error(why)}
  const record=error=>{report.errors.push(error.message);emit(report)}
  const sources=new WeakMap(),alias=new WeakMap(),vertices=new WeakMap()
  let base,common,owner
  const contactPool='float pooled=contactDepth(p.xz);',tilePool='float pooled=tilePool;'
  const layout=/^#[ \t]*define[ \t]+(?:TILED|SURVEY_AXIS|CONTACT_GROUND)[ \t]*\r?$/gm
  const water=/uniform\s+highp\s+sampler2D\s+terrain;\s*uniform\s+vec4\s+contactBounds;\s*float\s+contactDepth\s*\(\s*vec2\s+p\s*\)\s*\{[^{}]*\}/g
  // Babylon already resolved the #if arms. Compare everything outside
  // these three defines, the contact helper and one scalar initializer.
  function fragment(text,kind){
    const body=text.replace(layout,'')
    check(!/\b(TILED|CONTACT_GROUND|SURVEY_AXIS|PRIME_CONTACT)\b/.test(body),'Unresolved geometry define')
    check(/\bin\s+float\s+tilePool\s*;/.test(body),'No interpolated pool')
    for(const [i,k] of ['glFragColor','lumenNormal','lumenBase','lumenMeta'].entries())
      check(new RegExp('layout\\s*\\(\\s*location\\s*=\\s*'+i+'\\s*\\)\\s*out\\s+vec4\\s+'+k+'\\s*;').test(body),'Missing MRT '+k)
    const contact=kind==='contact',init=contact?contactPool:tilePool
    check(body.split(init).length===2,'Unexpected pooling code')
    check((body.match(water)??[]).length===(contact?1:0),'Unexpected contact depth function')
    const clean=body.replace(water,'').replace(init,tilePool)
    check(!/\b(contactDepth|contactBounds)\b/.test(clean),'Additional contact code')
    const normalized=clean.replace(/\/\/[^\n]*/g,'').replace(/[ \t]*[\r\n]+[ \t]*/g,'\n').replace(/\n+/g,'\n')
    if(base===undefined){
      check(contact,'First generic fragment must be contact')
      base=normalized
      // Each tiled program starts with contactBounds=(0,0,0,0), never
      // written by its material. Both the contact rehearsal (-1..1) and
      // actual patches have strictly positive x extent. No new sampler
      // binding. Both vertices already read the existing terrain atlas.
      common=body.replace(contactPool,tilePool+'\n  if(contactBounds.z>contactBounds.x)pooled=contactDepth(p.xz);')
    }
    if(normalized!==base){
      let i=0
      while(normalized[i]===base[i])i++
      throw Error('Source mismatch at '+i+' '+JSON.stringify([base.slice(i,i+55),normalized.slice(i,i+55)]))
    }
    return common
  }
  const source=gl.shaderSource.bind(gl),compile=gl.compileShader.bind(gl)
  const attach=gl.attachShader.bind(gl),release=gl.deleteShader.bind(gl)
  gl.shaderSource=(shader,text)=>{
    if(!text.includes('tilePool')||!/^#define GRADED_SITE\b/m.test(text)||
       !/^#define GLOBE\b/m.test(text)||/^#define (?:CUT|PRIME_CONTACT|NO_DESERT_TILE|WARM_TILE|ALPINE_TILE|DUNE_TILE)\b/m.test(text))
      return source(shader,text)
    const kind=/^#define CONTACT_GROUND\b/m.test(text)?'contact':/^#define TILED\b/m.test(text)?'tile':null
    if(!kind)return source(shader,text)
    try{
      const vertex=!text.includes('vec3 p=landPoint;')
      if(vertex){
        check(/uniform\s+highp\s+sampler2D\s+terrain;/.test(text)&&text.includes('texelFetch(terrain,'),'No existing vertex atlas')
        check(text.includes('contactBounds')===(kind==='contact'),'Unexpected vertex discriminator')
      }else{
        const shared=fragment(text,kind)
        report[kind]++
        report[kind+'Length']=text.length
        if(arm!=='stock')text=shared
        if(arm==='shared'&&owner)alias.set(shader,owner)
        else if(arm==='shared')owner=shader
      }
      sources.set(shader,{vertex,kind})
    }catch(e){record(e)}
    return source(shader,text)
  }
  gl.compileShader=shader=>{
    if(alias.has(shader)){report.skipped++;return}
    if(sources.get(shader)?.vertex===false)report.compiles++
    return compile(shader)
  }
  gl.attachShader=(program,shader)=>{
    const info=sources.get(shader)
    if(info?.vertex)vertices.set(program,info.kind)
    else if(info){
      if(vertices.get(program)!==info.kind)record(Error('Wrong vertex pairing'))
      report.attachments.push({kind:info.kind,reused:alias.has(shader)})
      emit(report)
    }
    return attach(program,alias.get(shader)??shader)
  }
  // Babylon deletes each shader after its link completes. Keep only
  // the common owner alive until this cold page is discarded.
  gl.deleteShader=shader=>{if(shader!==owner)return release(shader)}
  for(const name of ['getShaderParameter','getShaderInfoLog']){
    const raw=gl[name].bind(gl)
    gl[name]=(shader,...args)=>raw(alias.get(shader)??shader,...args)
  }
  const detach=gl.detachShader.bind(gl)
  gl.detachShader=(program,shader)=>detach(program,alias.get(shader)??shader)
  return report
}

export function hooked(source,file,arm){
  if(!['stock','source','shared'].includes(arm))throw Error('Invalid JOINT_GROUND')
  function before(match,insert){
    if(source.split(match).length!==2)throw Error('Unexpected '+file+' hook: '+match)
    source=source.replace(match,()=>insert+match)
  }
  if(file==='cold-page.mjs'){
    before('\n    return result\n  }\n}', '\n    log.joint=('+jointGround.toString()+')(gl,'+JSON.stringify(arm)+",x=>send('joint',{report:x}))")
  }else if(file==='cold-launch.mjs'){
    before('  const cube=[',"  if(site!=='city'||options.mode!=='passive'||v.prune)throw Error('Joint experiment requires passive city')\n")
    before('      log.summary=interval(log.trace)',[
      '      const q=log.trace.joint',
      "      console.log('Joint ground',JSON.stringify(q))",
      "      if(log.trace.status==='ready'&&(!q?.contact||!q.tile||q.errors.length||q.attachments.length!==q.contact+q.tile||",
      "        (q.arm==='shared'?q.compiles!==1||!q.skipped||!q.attachments.some(x=>x.kind==='tile'&&x.reused):q.skipped||q.compiles!==q.attachments.length)))",
      "        fail('Invalid fragment comparison')",
      '',
    ].join('\n'))
  }
  return source
}

if(process.argv[1]?.endsWith('/cold-launch.mjs'))registerHooks({load(url,ctx,next){
  const part=next(url,ctx)
  if(!/\/flight-study\/cold-(?:page|launch)\.mjs$/.test(url))return part
  return {...part,source:hooked(Buffer.from(part.source).toString(),url.split('/').at(-1),process.env.JOINT_GROUND??'shared')}
}})
