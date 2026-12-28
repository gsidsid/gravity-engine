// Optional, diagnostics only. A second transform feedback draw shares the
// first draw's inputs. It never changes any shader used to produce pixels.
export function forestLimbs(){
  // A new build contains the early exits already. Restore the previous
  // root handover and zero-size pieces for the control. Keep the actual
  // production positions as an independent third set of observations.
  function original(source){
    if(!source.includes('bool emptyPiece=false;'))return source
    const begin=source.indexOf('{',source.indexOf('vec3 stood=cameraPosition-'))
    const start=source.indexOf('float branchLimit=branchEnd(origin.w)',begin)
    const limit=source.indexOf('if(form.w<=0.&&(turns.x>=1.',start)
    const end=source.indexOf('float standing=max(.001,length(stood));',limit)
    // Babylon inserts line breaks after semicolons in processed GLSL.
    const exit=/\{\s*emptyPiece=true;\s*return;\s*\}/g
    const skip=/if\(emptyPiece\)\{\s*gl_Position=vec4\(2\.,2\.,2\.,1\.\);\s*return;\s*\}/
    if(begin<0||start<begin||limit<start||end<limit||source.match(exit)?.length!==5||!skip.test(source))
      throw Error('Unexpected production limb gates')
    const old=source.slice(0,begin)+source.slice(end)
    return old.replace('bool emptyPiece=false;','').replace(exit,'return;')
      .replace(skip,'')
      .replace('grow=shown=turns.x<1.',source.slice(start,limit)+'grow=shown=turns.x<1.')
  }
  function trial(source){
    const once=(s,key,value)=>{
      if(s.split(key).length!==2)throw Error('Expected one limb expression '+key)
      return s.replace(key,value)
    }
    // Use exactly the original transition predicates. form.w>0 can override
    // grow for felled trees, so it always takes the original path.
    const start=source.indexOf('float branchLimit=branchEnd(origin.w)')
    const end=source.indexOf('grow=shown=turns.x<1.&&turns.y>0.',start)
    if(start<0||end<start)throw Error('Missing branch handover')
    let v=once(source,source.slice(start,end),'')
    v=once(v,'void limb(','float studyExit=0.;\nvoid limb(')
    const gate=`{
      float d=length(stood);
      vec4 habit=kindForm[kindAt(detail.w)];
      bool tall=kindTree(detail.w,origin.w);
      ${source.slice(start,end)}
      if(form.w<=0.&&(turns.x>=1.||turns.y<=0.)){
        studyExit=1.;gl_Position=vec4(2.,2.,2.,1.);return;
      }
    }`
    v=once(v,'float standing=max(.001,length(stood));',gate+'\nfloat standing=max(.001,length(stood));')
    // These exits leave position at zero on all four corners. Leave the
    // valid strips, including the manually tapered fronds, unmodified.
    for(const test of ['count<2||c>=wood+340','i>=count||open<=0.','open<=0.','other','other&&show_==1&&of.x>1.5']){
      const prefix='if('+test+')'
      v=once(v,prefix+'return;',prefix+'{studyExit=2.;return;}')
    }
    return once(v,'organ=own;',`if(studyExit==2.){gl_Position=vec4(2.,2.,2.,1.);return;}
      organ=own;`)
  }
  function compare(reference,candidate,production){
    if(candidate.length!==2*reference.length||reference.length%16)throw Error('Unpaired limb readback')
    const a=new Uint32Array(reference.buffer),b=new Uint32Array(candidate.buffer)
    if(production&&production.length!==reference.length)throw Error('Missing production vertices')
    const live=production&&new Uint32Array(production.buffer)
    let handoff=0,piece=0,mixed=0,unsafe=0,changed=0
    for(let i=0;i<a.length;i+=16){
      const j=2*i,reason=candidate[j+4]
      if(![0,1,2].includes(reason))throw Error('Unknown exit')
      if(reason===1)handoff++
      if(reason===2)piece++
      let split=false,drift=false
      for(let k=0;k<4;k++){
        if(candidate[j+8*k+4]!==reason)split=true
        for(let c=0;c<4;c++){
          if(live&&live[i+k*4+c]!==b[j+8*k+c])drift=true
          if(reason){
            if(a[i+k*4+c]!==a[i+c]||candidate[j+8*k+c]!==[2,2,2,1][c])drift=true
          }else if(a[i+k*4+c]!==b[j+8*k+c])drift=true
        }
      }
      if(split)mixed++
      if(drift&&reason)unsafe++
      if(drift&&!reason)changed++
    }
    return {handoff,piece,mixed,unsafe,changed}
  }
  window.__forestLimbs={trial,compare,original}
}
