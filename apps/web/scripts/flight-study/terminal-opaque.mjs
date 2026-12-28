// Native diagnostic only. Reuse the linked-program twins and isolated MRT
// targets from cityBound. No launch, capture, fade or unproved program is
// switched. The stock arm also switches programs, to an identical relink.
export function terminalOpaque(arm,warm){
  const check=(ok,msg)=>{if(!ok)throw Error('Terminal opacity: '+msg)}
  check(['stock','opaque'].includes(arm)&&Number.isInteger(warm)&&warm>=6,'expected stock|opaque and warm >= 6')
  const match=text=>/^#define[ \t]+PORT_FINISH[ \t]+3[ \t]*\r?$/m.test(text)&&
    ['THIN_INSTANCES','LUMEN'].every(k=>new RegExp('^#define[ \\t]+'+k+'(?:[ \\t]+1)?[ \\t]*\\r?$','m').test(text))&&
    !/^#define[ \t]+(?:CITY_COVER|CITY_SHAPES|CITY_OPAQUE|WALL_PANES|PROFILE_PANES|ALPHATEST|CLIPPLANE\d*)\b/m.test(text)
  function fragment(text){
    check(match(text),'wrong program')
    // Babylon may trim indentation. The condition and body must match the
    // production plugin exactly. Do not remove other kinds of alpha test.
    const gate='if(portShare<1.&&fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))>=portShare)discard;'
    const pattern=new RegExp(gate.replace(/[.*+?^$()|[\]\\]/g,'\\$&').replace('discard','\\s*discard'))
    check(pattern.test(text),'unrecognized share mask')
    const clean=text.replace(pattern,'')
    check(!/\b(discard|gl_FragDepth\w*|gl_SampleMask\w*)\b/.test(clean),'additional clip/depth logic')
    return clean
  }
  let gl,lumen,mesh,tested=false,proven=false
  function install(scene,pipeline,api){
    lumen=pipeline;gl=api
    const proto=Object.getPrototypeOf(scene.meshes.find(m=>m.getClassName()==='Mesh'))
    const draw=proto._draw
    check(typeof draw==='function','no mesh draw')
    proto._draw=function(){
      const prior=mesh
      mesh=this
      try{return draw.apply(this,arguments)}finally{mesh=prior}
    }
  }
  // Read the original share once per linked program on the paused proof.
  // Track subsequent writes through the same tap as the ordinary uniforms.
  // For UBOs also verify physical block data and the matching Babylon slot.
  function read(set,program,info){
    const address=gl.getUniformLocation(program,'portShare')
    if(address){
      info.shareKind='uniform'
      info.share=set.share=gl.getUniform(program,address)
      return
    }
    const n=gl.getProgramParameter(program,gl.ACTIVE_UNIFORMS)
    const index=Array.from({length:n},(_,i)=>i).find(i=>/(^|\.)portShare$/.test(gl.getActiveUniform(program,i).name))
    check(index!==undefined,'inactive share')
    const block=gl.getActiveUniforms(program,[index],gl.UNIFORM_BLOCK_INDEX)[0]
    const offset=gl.getActiveUniforms(program,[index],gl.UNIFORM_OFFSET)[0]
    const slot=gl.getActiveUniformBlockParameter(program,block,gl.UNIFORM_BLOCK_BINDING)
    const buffer=gl.getIndexedParameter(gl.UNIFORM_BUFFER_BINDING,slot)
    const base=gl.getIndexedParameter(gl.UNIFORM_BUFFER_START,slot)
    const prior=gl.getParameter(gl.COPY_READ_BUFFER_BINDING),data=new Float32Array(1)
    check(buffer&&offset>=0&&offset%4===0,'invalid share UBO')
    try{
      gl.bindBuffer(gl.COPY_READ_BUFFER,buffer)
      gl.getBufferSubData(gl.COPY_READ_BUFFER,base+offset,data)
    }finally{gl.bindBuffer(gl.COPY_READ_BUFFER,prior)}
    set.offset=offset/4
    info.shareKind='block'
    info.share=set.share=data[0]
  }
  function write(set,key,values){
    set.share=key==='uniform1f'?values[0]:key==='uniform1fv'?values[0]?.[values[1]??0]:undefined
  }
  function begin(log){
    if(!log||log.done||log.ready<2)return
    const proof=!tested&&log.start==null&&log.ready===2
    if(proof)tested=true
    if(!proof&&!proven)return
    return {index:log.frames.length,mode:'live',arm:proof?'proof':arm==='stock'?'general':'candidate',
      proof:proof?'clear':null,calls:0,copies:0,indices:0,switched:0,spans:0,emptyCalls:0,unprovedCalls:0,unprovedIndices:0}
  }
  function accept(row,set,args){
    if(mesh?.material?.name!=='Terminal • shell and glazing')return false
    // Concourse emits empty index ranges even with many active instances.
    // Preserve the original call. It contributes no proof pixels or work.
    if(args&&(args[1]===0||args[4]===0)){row.emptyCalls++;return false}
    if(!row.proof&&!set){
      row.unprovedCalls++
      row.unprovedIndices+=args[1]*args[4]
      return false
    }
    return true
  }
  function guard(set){
    const m=mesh?.metadata
    check(lumen.portShare===1&&!m?.cityEntry&&!m?.daylight&&!m?.cityShapes,'live fade or city overlay')
    check(set.share===1,'share was '+set.share)
    if(set.offset!=null){
      const ubo=mesh.material._uniformBuffer
      check(ubo?.useUbo&&ubo.isSync&&ubo._uniformLocations?.portShare===set.offset&&
        ubo.getData()[set.offset]===1,'stale or fading UBO')
    }
  }
  function verify(summary){
    check(summary.calls>0&&summary.hitDepth>0&&[summary.relinked,summary.opaque].every(r=>
      r.covered===summary.hitDepth&&!r.missing&&!r.added&&!r.depth&&
      r.changed?.length===4&&r.changed.every(n=>n===0)),'proof differs')
    proven=true
  }
  function record(log,f,row,result){
    if(!row||result.errors.length)return
    if(!proven||f.portShare!==1||f.planetScene?.auditSketch)
      result.errors.push('No exact proof, active fade or live preview')
    if(row.proof)result.proofRow=row
    else if(log.start==null)result.warmed=(result.warmed??0)+1
  }
  return {selected:match,fragment,install,read,write,begin,accept,guard,verify,record}
}

export async function installTerminal(page,arm,warm){
  terminalOpaque(arm,warm)
  const {cityBound}=await import('./city-bound-page.mjs')
  const options={family:'TERMINAL_OPAQUE',arms:[arm]}
  await page.addInitScript({content:'('+cityBound.toString()+')('+JSON.stringify(options)+',('+
    terminalOpaque.toString()+')('+JSON.stringify(arm)+','+warm+'))'})
}

export function terminalEvidence(log,trace,arm){
  const fail=m=>log.errors.push('Terminal opacity: '+m)
  if(!trace||trace.family!=='TERMINAL_OPAQUE'||trace.arms?.join()!==arm||!Array.isArray(trace.errors))return fail('missing trial')
  log.errors.push(...trace.errors)
  const {programs,proof,proofRow,warmed}=trace
  if(!programs?.length||programs.some(p=>p.share!==1||!['uniform','block'].includes(p.shareKind))||
     proof?.length!==1||proofRow?.calls!==proof[0]?.calls||proofRow?.indices!==proof[0]?.indices||
     proof[0].depth!=='clear'||!(warmed>0))return fail('invalid proof or warmup')
  try{terminalOpaque(arm,6).verify(proof[0])}catch(e){return fail(String(e))}
  const frames=log.frames
  if(!frames?.length||frames.some(({portShare,bound:b},i)=>portShare!==1||b?.index!==i||b.proof||
      b.arm!==(arm==='stock'?'general':'candidate')||!(b.calls>0&&b.indices>0&&b.copies>=b.calls)||
      b.switched!==b.calls||!(b.unprovedCalls>=0&&b.unprovedIndices>=0)))return fail('unverified native activation')
  const total=k=>frames.reduce((s,f)=>s+f.bound[k],0)
  return {arm,programs:programs.length,warmed,frames:frames.length,matched:total('calls'),indices:total('indices'),
    emptyCalls:total('emptyCalls'),unprovedCalls:total('unprovedCalls'),unprovedIndices:total('unprovedIndices'),samples:proof[0].hitDepth}
}
