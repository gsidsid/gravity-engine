// After the game and Babylon have made all their substitutions. Sharing
// is only for two reads of the same root. The offset root uses a different
// triangle and remains mandatory wherever the ORIGINAL weight is nonzero.
export function sprayVariant(v,treatment,proof=false){
  if(!['stock','share','foot','both'].includes(treatment))throw Error('Unknown spray treatment')
  if(!v.includes('float over=q.y*origin.w;'))return null
  const category=v.includes('void limb(')?'Woods':v.includes('void leafAt(')?'Leaves':
    v.includes('usampler2D stock;')?'Meadow':'Grove'
  const double=category==='Woods'||category==='Leaves'
  const share=double&&(treatment==='both'||treatment==='share')
  const foot=treatment==='both'||treatment==='foot'
  const main=/void\s+main\s*\(\s*(?:void)?\s*\)\s*\{/
  const root='landPoint(origin.xyz)',p='vec3 p='+root+';'
  const stood='vec3 stood=cameraPosition-(world*vec4('+root+',1.)).xyz'
  const grow='if(grow>.001){',start='vec2at_=p.xz+q.xz*origin.w;'
  const weight='(1.-smoothstep(0.,kindTree(species,origin.w)?1.3:max(1.6,2.*origin.w),max(0.,over)))'
  const add='p.y+=clamp(rise,-far_,far_)*'
  const begin=v.indexOf(grow),end=v.indexOf(add+weight+';')
  if(!main.test(v)||v.split(root).length!==(double?3:2)||v.split(p).length!==2||
     double&&(v.indexOf(stood)<0||v.indexOf(stood)>v.indexOf(p))||
     begin<v.indexOf(p)||end<begin||v.split(grow).length!==2||v.split(weight).length!==2||
     v.slice(begin+grow.length,end).replace(/\s/g,'')!==
       start+'floatrise=landPoint(vec3(at_.x,p.y,at_.y)).y-p.y,far_=1.2*length(q.xz)*origin.w+.05;')
    throw Error('Unexpected '+category+' root queries')
  const original=v
  if(proof)v=v.replace(main,'highp vec4 studyQueries=vec4(0.);\n$&')
  if(double)v=v.replace(stood,(proof?'studyQueries.y=1.;':'')+
    (share?'vec3 sharedFoot='+root+';'+stood.replace(root,'sharedFoot'):stood))
  v=v.replace(p,(proof?'studyQueries.x=1.;':'')+(share?'vec3 p=sharedFoot;':p))
  if(foot||proof){
    v=v.replace(grow,grow+'float footWeight='+weight+';'+
      (proof?'studyQueries.z=1.;studyQueries.w=footWeight==0.?1.:0.;':'')+
      (foot?'if(footWeight!=0.){':''))
    if(foot)v=v.replace(add+weight+';',add+'footWeight;}')
  }
  return {category,v,changed:v!==original}
}

// A Grove VAO addresses noncontiguous slots. Transform feedback disallows
// indexed draws, so recover each referenced run of corners, preserving the
// original vertex IDs, multiplicity and instance IDs. The second topology
// is the tapered Woods frond. Each group of six uses all four corners.
export function sprayRuns(indices){
  if(!indices.length||indices.length%6)throw Error('Incomplete spray quads')
  const runs=[]
  for(let i=0;i<indices.length;i+=6){
    const a=indices[i]
    if(a%4||indices[i+1]!==a+1||indices[i+4]!==a+2||indices[i+5]!==a+3||
        !(indices[i+2]===a+2&&indices[i+3]===a||indices[i+2]===a+3&&indices[i+3]===a+1))
      throw Error('Unknown spray quad at index '+i)
    const last=runs.at(-1)
    if(last&&last[0]+last[1]===a)last[1]+=4
    else runs.push([a,4])
  }
  return runs
}

// Feedback layout starts with clip and four path flags. Count calls
// according to the source, independent of hardware caching or compiler CSE.
export function sprayCompare(a,b,stride,category,treatment){
  if(!a.length||stride<8||a.length!==b.length||a.length%stride)throw Error('Incomplete spray feedback')
  const bits=x=>new Uint32Array(x.buffer,x.byteOffset,x.length)
  const u=bits(a),v=bits(b)
  const row={vertices:a.length/stride,clip:0,fields:0,early:0,queries:0,shared:0,skipped:0,remaining:0}
  const double=category==='Woods'||category==='Leaves'
  for(let i=0;i<a.length;i+=stride){
    const x=a[i+4],y=a[i+5],z=a[i+6],zero=a[i+7]
    if(y!==Number(double)||!(x===1||double&&x===0)||!(z===0||z===1&&x===1)||!(zero===0||zero===1&&z===1))
      throw Error('Invalid spray path flags')
    if(a[i]===2&&a[i+1]===2&&a[i+2]===2&&a[i+3]===1)row.early++
    row.queries+=x+y+z
    if(treatment==='both'||treatment==='share')row.shared+=x*y
    if(treatment==='both'||treatment==='foot')row.skipped+=zero
    let clip=false,fields=false
    for(let j=0;j<stride;j++){
      if(!Number.isFinite(a[i+j])||!Number.isFinite(b[i+j]))throw Error('Nonfinite spray output '+j)
      if(u[i+j]!==v[i+j]){
        if(j<4)clip=true
        else fields=true
        row.first??={vertex:i/stride,component:j,a:a[i+j],b:b[i+j]}
      }
    }
    if(clip)row.clip++
    if(fields)row.fields++
  }
  row.remaining=row.queries-row.shared-row.skipped
  return row
}
