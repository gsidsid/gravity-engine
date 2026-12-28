import {forestProbe} from './forest-page.mjs'
import {sprayVariant,sprayRuns,sprayCompare} from './spray-variant.mjs'

function observe(treatment,sample){
  const trace=window.__spray={treatment,sample,rows:[],errors:[],programs:[],recognized:{},planted:{}}
  const sources=new WeakMap(),programs=new WeakMap(),active=new WeakMap()
  const proto=WebGL2RenderingContext.prototype
  const shader=proto.shaderSource,attach=proto.attachShader,use=proto.useProgram
  proto.shaderSource=function(s,text){
    try{
      const entry=sprayVariant(text,treatment)
      if(entry){
        const {category,v}=entry
        trace.recognized[category]=(trace.recognized[category]??0)+1
        sources.set(s,{category,v:text})
        if(!sample)text=v
      }
    }catch(e){trace.errors.push(String(e))}
    return shader.call(this,s,text)
  }
  proto.attachShader=function(p,s){
    const entry=sources.get(s)
    if(entry)programs.set(p,{...entry})
    return attach.call(this,p,s)
  }
  proto.useProgram=function(p){
    active.set(this,p)
    return use.call(this,p)
  }
  // REPLAY_HELPERS
  function probe(gl,p,entry,offset,type,count,copies){
    if(gl.getParameter(gl.CURRENT_PROGRAM)!==p||gl.isEnabled(gl.RASTERIZER_DISCARD)||
       gl.getParameter(gl.TRANSFORM_FEEDBACK_ACTIVE))throw Error('Unexpected spray draw state')
    const prior=gl.getParameter(gl.TRANSFORM_FEEDBACK_BINDING)
    const buffer=gl.getParameter(gl.TRANSFORM_FEEDBACK_BUFFER_BINDING)
    try{
      if(type!==gl.UNSIGNED_INT&&type!==gl.UNSIGNED_SHORT)throw Error('Unknown index type')
      const ids=type===gl.UNSIGNED_INT?new Uint32Array(count):new Uint16Array(count)
      gl.getBufferSubData(gl.ELEMENT_ARRAY_BUFFER,offset,ids)
      const runs=sprayRuns(ids),vertices=count/6*4
      const {category,v}=entry
      const make=name=>setup(gl,p,sprayVariant(v,name,true))
      entry.original??=make('stock')
      entry.candidate??=make(treatment)
      const read=program=>replay(gl,program,vertices,copies,runs)
      const compare=out=>sprayCompare(ref,out,entry.original.stride,category,treatment)
      const ref=read(entry.original)
      const result=compare(read(entry.candidate))
      if(!trace.planted[category]){
        // Alter the position on *every* vertex, including early exits.
        const plant=sprayVariant(v,'stock',true)
        const bad=setup(gl,p,{...plant,negative:true})
        const check=compare(read(bad))
        if(check.clip!==result.vertices)throw Error('Missed planted '+category+' position changes')
        trace.planted[category]=check.clip
        gl.deleteBuffer(bad.buffer)
        gl.deleteTransformFeedback(bad.feedback)
        gl.deleteProgram(bad.probe)
      }
      return result
    }finally{
      if(gl.getParameter(gl.TRANSFORM_FEEDBACK_ACTIVE))gl.endTransformFeedback()
      gl.disable(gl.RASTERIZER_DISCARD)
      gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK,prior)
      gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER,buffer)
      gl.useProgram(p)
    }
  }
  for(const name of ['drawElements','drawElementsInstanced']){
    const draw=proto[name]
    proto[name]=function(mode,count,type,offset,copies=1){
      const result=draw.apply(this,arguments)
      const p=active.get(this),entry=programs.get(p)
      if(!entry||!count||!copies||trace.errors.length)return result
      const log=window.__routeLog,index=log?.frames?.length
      if(!index||log.done||!log.whole||sample&&index%sample)return result
      try{
        if(mode!==this.TRIANGLES||count%6)throw Error('Unexpected spray topology')
        const row={mode:log.mode,index,category:entry.category,count,copies}
        trace.rows.push(row)
        if(sample)Object.assign(row,probe(this,p,entry,offset,type,count,copies))
      }catch(e){trace.errors.push(String(e.stack||e))}
      return result
    }
  }
}

// Reuse the forest probe's exact uniform and VAO handling. Keep its draw
// hooks, other experiments and all feedback code out of the timing arm.
function helpers(){
  const source=forestProbe.toString()
  function part(a,b){
    const start=source.indexOf(a),end=source.indexOf(b,start+1)
    if(start<0||end<0)throw Error('Changed forest helper '+a)
    return source.slice(start,end)
  }
  const fields=['gl_Position','studyQueries','vec4(pLocal,shown)','vec4(ladenAt,ladenHeap)',
    'vec4(organEye,root)','vec4(illumination,bough.x)','vec4(tint,bough.y)','vec4(bulge,scale.x)',
    'vec4(barkAxis,scale.y)','vec4(organ.xy,scale.zw)']
  const body=fields.map((s,i)=>'studySpray'+i+'='+s+';').join('')
  const skipped=fields.slice(2).map((_,i)=>'studySpray'+(i+2)+'=vec4(0.);').join('')
  // All early-return paths set a clip sentinel and leave other varyings
  // undefined. Check position and flags there too, without reading garbage.
  const code='void main(){studyMain();studySpray0=gl_Position;studySpray1=studyQueries;'+
    'if(all(equal(gl_Position,vec4(2.,2.,2.,1.)))){'+skipped+'}else{'+body+'}'
  const replay=part('function replay(gl,','glp.drawElementsInstanced=function')
  if(!replay.includes('gl.drawArraysInstanced(gl.POINTS,0,vertices,copies)'))throw Error('Changed forest replay')
  return part('function setup(gl,','const fields=roots?')+
    'const fields='+JSON.stringify(fields.map((_,i)=>'studySpray'+i))+';\n'+
    part('const add=fields','const limit=category')+
    'const code=vertex+"\\n"+add+"\\n"+'+JSON.stringify(code)+
    '+(entry.negative?"studySpray0.x+=max(1.,abs(studySpray0.x));":"")+"}";\n'+
    part('for(const [type,text] of','// Eliminate height')+
    replay.replace('vertices,copies){','vertices,copies,runs){').replace('gl.drawArraysInstanced(gl.POINTS,0,vertices,copies)',
      'for(const [start,n] of runs)gl.drawArraysInstanced(gl.POINTS,start,n,copies)')
}

export function sprayScript(treatment,sample){
  if(!Number.isInteger(sample)||sample<0)throw Error('Invalid spray interval')
  sprayVariant('',treatment)
  let src=observe.toString()
  const start=src.indexOf('// REPLAY_HELPERS'),end=src.indexOf("for(const name of ['drawElements'")
  if(start<0||end<start)throw Error('Changed spray observer')
  src=sample?src.replace('// REPLAY_HELPERS',()=>helpers()):src.slice(0,start)+src.slice(end)
  return {content:'(()=>{'+[sprayVariant,...sample?[sprayRuns,sprayCompare]:[]].join('\n')+
    ';('+src+')(...'+JSON.stringify([treatment,sample])+')})()'}
}
