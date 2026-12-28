import {identifySunPass,sunSource,sunGraph,checkSun} from './sun-source.mjs'
import {sunCauses} from './sun-causes.mjs'
import {irradianceSource,irradiancePair,probeCache,checkCache} from './sun-irradiance.mjs'

// Never swap Babylon's reference shader. For an image trial compile one
// private program with the live vertex shader, VAO layout and sampler units.
// Uniform inspection is deliberately confined to the untimed experiment.
export function privateSun(variant,edit,graph,inspect,convolve,probe,cache){
  const {skip,remap,edited,mark}=graph
  const raw=t=>t._hardwareTexture.underlyingResource
  const api=WebGL2RenderingContext.prototype,source=api.shaderSource,attach=api.attachShader
  const sources=new WeakMap(),programs=new WeakMap(),clones=new WeakMap()
  function link(gl,p,stage,vs,changed){
    const trial=gl.createProgram()
    for(const [type,text] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,changed]]){
      const s=gl.createShader(type)
      source.call(gl,s,text)
      gl.compileShader(s)
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(stage+' '+gl.getShaderInfoLog(s))
      attach.call(gl,trial,s)
      gl.deleteShader(s)
    }
    for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_ATTRIBUTES);i++){
      const {name}=gl.getActiveAttrib(p,i)
      if(!name.startsWith('gl_'))gl.bindAttribLocation(trial,gl.getAttribLocation(p,name),name)
    }
    gl.linkProgram(trial)
    if(!gl.getProgramParameter(trial,gl.LINK_STATUS))throw Error(stage+' '+gl.getProgramInfoLog(trial))
    return trial
  }
  function compile(gl,p,stage){
    const {vs,fs,pass}=programs.get(p)??{}
    if(!vs||!fs||stage!==pass)throw Error('Unrecognized '+stage+' program')
    const changed=edit(fs,stage,variant)
    if(changed===fs)throw Error('No change to '+stage)
    const trial=link(gl,p,stage,vs,changed)
    const setters=new Map([[gl.FLOAT,'uniform1f'],[gl.FLOAT_VEC2,'uniform2fv'],[gl.FLOAT_VEC3,'uniform3fv'],
      [gl.FLOAT_VEC4,'uniform4fv'],[gl.INT,'uniform1i'],[gl.BOOL,'uniform1i'],[gl.SAMPLER_2D,'uniform1i'],
      [gl.SAMPLER_CUBE,'uniform1i'],[gl.FLOAT_MAT4,'uniformMatrix4fv'],[gl.FLOAT_MAT3,'uniformMatrix3fv']])
    const copy=[]
    for(let i=0;i<gl.getProgramParameter(trial,gl.ACTIVE_UNIFORMS);i++){
      const u=gl.getActiveUniform(trial,i)
      const set=setters.get(u.type)
      if(!set||u.size>1&&!u.name.includes('[0]'))throw Error('Unsupported '+stage+' uniform '+u.name)
      for(let j=0;j<u.size;j++){
        const name=u.name.replace('[0]','['+j+']')
        const from=gl.getUniformLocation(p,name),to=gl.getUniformLocation(trial,name)
        if(!from||!to)throw Error('Missing shared '+stage+' uniform '+name)
        copy.push(set.startsWith('uniformMatrix')?()=>gl[set](to,false,gl.getUniform(p,from)):
          ()=>gl[set](to,gl.getUniform(p,from)))
      }
    }
    const entry={trial,copy}
    if(variant==='C'&&stage==='trace')entry.irradiance=probe(gl,link(gl,p,'irradiance',vs,convolve(fs)),cache)
    clones.set(p,entry)
    return entry
  }
  return {
    inspect,
    source(s,text,pass){
      if(edited(pass))sources.set(s,{pass,fs:text})
      else if(text.includes('gl_Position'))sources.set(s,{vs:text})
    },
    attach(p,s){
      if(sources.has(s))programs.set(p,{...programs.get(p),...sources.get(s)})
    },
    skip,
    remap(stage,tex,t,frame){return remap(stage,tex,t,frame,raw)},
    draw(gl,p,stage,frame,draw){
      if(!edited(stage))return draw()
      const {trial,copy,irradiance}=clones.get(p)??compile(gl,p,stage)
      gl.useProgram(trial)
      try{
        for(const setter of copy)setter()
        if(irradiance)irradiance(trial,frame,draw)
        else draw()
        mark(frame,stage)
      }finally{gl.useProgram(p)}
    }
  }
}

export const sunPair={
  args:{variant:{type:'string'},attribute:{type:'string'}},
  scope:'Stock 2x2 renderer, mandatory byte-identical control and trial on the same opaque and transparent geometry. A uses direct sun and cube light without secondary paths or wavelets. B adds a shorter temporal filter and cheaper bloom. C uses A with pre-integrated 17x17 probe irradiance. D retains the original rays, gather and first two wavelets.',
  config(v){
    const variant=v.variant??'A'
    if(v.grid||!['A','B','C','D'].includes(variant))throw Error('Expected --variant A, B, C or D with fixed 2x2 grid')
    const attribute=v.attribute===undefined?[]:v.attribute.split(',').map(Number)
    if(attribute.length&&(!/^\d+(,\d+)*$/.test(v.attribute)||new Set(attribute).size!==attribute.length||
      attribute.some(n=>n>Number(v.steps??16))))throw Error('Expected unique frame indices after --attribute')
    return {variant,grid:2,attribute}
  },
  transform:identifySunPass,
  check(row,options,previous){
    checkSun(row,options)
    if(options.variant==='C'&&!(row.probe?.writes>0&&row.probe.energy>0&&row.probe.levels>0))
      throw Error('Missing irradiance map at '+row.index)
    if(options.variant==='C')checkCache(previous?[previous,row]:[row])
    if(row.guide?.checked!==2||!(row.guide.valid>0)||!Number.isFinite(row.guide.sun))
      throw Error('Missing guide controls at '+row.index)
    if(options.attribute?.includes(row.index)){
      const c=row.causes
      if(c?.checks!==2||['bounce','direct','mirror'].some(k=>
        !Number.isFinite(c[k]?.mae+c[k]?.hot?.mae+c.input?.[k]?.mae)))
        throw Error('Missing isolated controls at '+row.index)
    }
  },
  script({variant,attribute=[]}){
    return '('+privateSun+')('+JSON.stringify(variant)+','+sunSource+',('+sunGraph+')('+JSON.stringify(variant)+
      '),('+sunCauses+')('+JSON.stringify(attribute)+','+JSON.stringify(variant)+'),'+irradianceSource+','+
      irradiancePair+',('+probeCache+')())'
  }
}
