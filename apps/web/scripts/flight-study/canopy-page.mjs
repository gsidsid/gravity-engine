import {forestProbe} from './forest-page.mjs'
import {canopyVariant,installCanopy} from './canopy-variant.mjs'
import {packSource,panelLayout,panelRuns,tilePanel,livePanels} from './canopy-pack.mjs'

// Score each panel against its original four actual clip corners. A
// padded pixel-centre miss is an opportunity count ONLY. Never use it
// to excuse a changed output or to skip work in the shader.
export function scoreCards(out,a,b,viewport,stride=64,packed=false){
  const [,,width,height]=viewport
  if(!(width>0&&height>0)||a.length!==b.length||a.length%(4*stride))
    throw Error('Unmatched viewport or transform feedback')
  const rawA=new Uint32Array(a.buffer,a.byteOffset,a.length)
  const rawB=new Uint32Array(b.buffer,b.byteOffset,b.length)
  for(let i=0;i<a.length;i+=4*stride){
    let mask=63,skip=0,flat=true,front=true
    let l=Infinity,r=-Infinity,d=Infinity,u=-Infinity
    for(let j=i;j<i+4*stride;j+=stride){
      const x=a[j],y=a[j+1],z=a[j+2],w=a[j+3],guard=w+1e-5*Math.max(1,Math.abs(w))
      if(!Number.isFinite(x+y+z+w))throw Error('Nonfinite original position')
      mask&=(x>guard?1:0)|(x< -guard?2:0)|(y>guard?4:0)|(y< -guard?8:0)|
        (z>guard?16:0)|(z< -guard?32:0)
      if(w<=0)front=false
      else{
        const px=(x/w+1)*width*.5,py=(y/w+1)*height*.5
        l=Math.min(l,px);r=Math.max(r,px);d=Math.min(d,py);u=Math.max(u,py)
      }
      flat&&=x===a[i]&&y===a[i+1]&&z===a[i+2]&&w===a[i+3]
      if(packed){
        if(a[j+5]!==b[j+5]||!Number.isSafeInteger(a[j+5]))throw Error('Different selected record')
      }else if(b[j+5]===1){
        skip++
        if(b[j]!==2||b[j+1]!==2||b[j+2]!==2||b[j+3]!==1)throw Error('Invalid rejected position')
      }else if(b[j+5]!==0)throw Error('Invalid rejection flag')
    }
    if(skip&&skip!==4)throw Error('Mixed decisions within one card')
    if(skip&&!mask)throw Error('Rejected a potentially visible card')
    out.cards++
    if(skip)out.rejected++
    if(mask)out.outside++
    if(!skip){
      for(let j=i;j<i+4*stride;j+=stride){
        // Unassigned varyings after an original early exit need not match.
        const exit=packed&&flat&&a[j]===2&&a[j+1]===2&&a[j+2]===2&&a[j+3]===1
        const inputs=(packed?exit:mask||flat)?4:stride
        for(let k=0;k<inputs;k++)if(rawA[j+k]!==rawB[j+k])
          throw Error('Changed '+(k<4?'clip corner':'vertex output')+' on card '+out.cards+' channel '+k)
      }
    }
    if(mask)continue
    if(flat){out.collapsed++;continue}
    out.retained++
    if(!front)continue
    out.projected++
    // AABB counts overestimate coverage. Gaps within the card, shape
    // discard and hidden samples are unknown on this geometry-only pass.
    const left=Math.max(0,Math.ceil(l-.625)),right=Math.min(width-1,Math.floor(r-.375))
    const bottom=Math.max(0,Math.ceil(d-.625)),top=Math.min(height-1,Math.floor(u-.375))
    if(left>right||bottom>top)out.noCentres++
    else out.boxSamples+=(right-left+1)*(top-bottom+1)
    if(r-l<1||u-d<1)out.thin++
  }
}

function study(gl,program,copies,entry,setup,replay,treatment,type){
  const viewport=Array.from(gl.getParameter(gl.VIEWPORT))
  const row={cards:0,outside:0,rejected:0,collapsed:0,retained:0,projected:0,
    noCentres:0,thin:0,boxSamples:0,copies,viewport}
  const key=gl.getAttribLocation(program,'pick')
  if(key<0||gl.getParameter(gl.MAX_TRANSFORM_FEEDBACK_INTERLEAVED_COMPONENTS)<64)
    throw Error('Missing record index or insufficient feedback room')
  const read=what=>gl.getVertexAttrib(key,what)
  const pick=read(gl.VERTEX_ATTRIB_ARRAY_BUFFER_BINDING)
  const stride=read(gl.VERTEX_ATTRIB_ARRAY_STRIDE)
  const offset=gl.getVertexAttribOffset(key,gl.VERTEX_ATTRIB_ARRAY_POINTER)
  const old=gl.getParameter(gl.ARRAY_BUFFER_BINDING)
  if(treatment==='pack'){
    const vao=gl.getParameter(gl.VERTEX_ARRAY_BINDING)
    const text=canopyVariant(entry.v,'stock',true).replace('int pick_=int(pick+.5);',
      'int pick_=int(pick+.5);canopySkipped=float(pick_);')
    entry.control??=setup(gl,program,{category:'Canopy',v:text})
    entry.trial??=setup(gl,program,{category:'Canopy',v:packSource(text)})
    const select=panelLayout(gl,program,entry.trial.probe,type)
    // Replay sequential vertices on the very same private VAO. The index
    // topology was checked when copying it, before changing any binding.
    row.packedGroups=0
    row.tail=0
    try{
      for(let i=0;i<copies;i+=16384){
        panelRuns(Math.min(16384,copies-i),true,(first,width,n)=>{
          select(i+first,false)
          const a=replay(gl,entry.control,4,n*width)
          select(i+first,width===16)
          const b=replay(gl,entry.trial,4*width,n)
          scoreCards(row,a,b,viewport,64,true)
          if(width===16)row.packedGroups+=n
          else row.tail+=n
        })
      }
    }finally{
      gl.bindVertexArray(vao)
      gl.bindBuffer(gl.ARRAY_BUFFER,old)
    }
    return row
  }
  if(!pick||![0,4].includes(stride)||read(gl.VERTEX_ATTRIB_ARRAY_DIVISOR)!==1||
      read(gl.VERTEX_ATTRIB_ARRAY_SIZE)!==1||read(gl.VERTEX_ATTRIB_ARRAY_TYPE)!==gl.FLOAT||
      read(gl.VERTEX_ATTRIB_ARRAY_NORMALIZED)||!read(gl.VERTEX_ATTRIB_ARRAY_ENABLED))
    throw Error('Unknown canopy pick layout')
  const make=variant=>setup(gl,program,{category:'Canopy',v:canopyVariant(entry.v,variant,true)})
  entry.control??=make('stock')
  entry.trial??=make(treatment)
  // Bound each feedback buffer to 16 MiB. Only change the offset of the
  // packed index attribute. All draws keep the original instance order.
  gl.bindBuffer(gl.ARRAY_BUFFER,pick)
  try{
    for(let i=0;i<copies;i+=16384){
      const n=Math.min(16384,copies-i)
      gl.vertexAttribPointer(key,1,gl.FLOAT,false,stride,offset+4*i)
      const a=replay(gl,entry.control,4,n),b=replay(gl,entry.trial,4,n)
      scoreCards(row,a,b,viewport)
    }
  }finally{
    gl.vertexAttribPointer(key,1,gl.FLOAT,false,stride,offset)
    gl.bindBuffer(gl.ARRAY_BUFFER,old)
  }
  return row
}

// Reuse the forest worker's launch, real program discovery, uniform
// mirroring, texture units, current VAO and transform feedback machinery.
// Change only the output layout and replay for this dedicated comparison.
export function canopyScript(treatment,sample,timers=false,reverseAfter=0){
  const packing=[packSource,tilePanel,panelLayout,panelRuns]
  if(!sample&&(['single','pack','toggle'].includes(treatment)||treatment==='stock'&&timers))
    return {content:'(()=>{'+packing.join('\n')+';('+livePanels+')(...'+JSON.stringify([treatment,!!timers,reverseAfter])+')})()'}
  if(!['stock','root','clip','pack'].includes(treatment))throw Error('Invalid canopy treatment')
  if(!sample)return {content:'(()=>{'+canopyVariant+';('+installCanopy+')('+JSON.stringify(treatment)+')})()'}
  if(!Number.isInteger(sample)||sample<1)throw Error('Invalid sample interval')
  let src=forestProbe.toString()
  function section(from,to,body){
    const a=src.indexOf(from),b=src.indexOf(to,a+1)
    if(a<0||b<a)throw Error('Forest harness changed at '+from)
    src=src.slice(0,a)+body+src.slice(b)
  }
  section('if(category)programs.set','return attach.call',"if(category==='Canopy')programs.set(p,{v,category})\n    }\n    ")
  if(treatment==='pack')section('if(gl.getAttribLocation(probe,name)!==','throw Error(\'Changed attribute ',
    "if(!['packB','packC','packD'].includes(name)&&gl.getAttribLocation(probe,name)!==gl.getAttribLocation(p,name))")
  section('const fields=roots?', 'const add=fields', `const fields=['studyPosition','studyRoot',
    ...Array.from({length:14},(_,i)=>'studyCanopy'+i)]\n    `)
  const pack=['vec4(illumination,crownTree)','vec4(hue,crownBare)','vec4(wood,crownTall)',
    'vec4(clump,crownTrunk)','vec4(lookAt,underneath)','vec4(coordinates,crownSpan.x)',
    'vec4(light,crownSpan.y)','vec4(crownAt,crownSpan.z)','vec4(ladenAt,cardCover.x)',
    'vec4(neighbours,cardCover.y)','crownForm','crownKind','crownOwn','crownAxis']
  section('const limit=category', 'const code=vertex', 'const limit='+JSON.stringify(
    'studyRoot.y=canopySkipped;'+pack.map((v,i)=>'studyCanopy'+i+'='+v+';').join(''))+'\n    ')
  section('entry.saved??=setup', 'trace.rows.push', `
      if(quads!==1||uniform('layer')!==0||indices.join(',')!=='0,1,2,0,2,3')throw Error('Unknown card topology')
      const row=study(gl,p,copies,entry,setup,replay,${JSON.stringify(treatment)},type)
      `)
  return {content:'(()=>{'+[...packing,canopyVariant,scoreCards,study].join('\n')+';('+src+')({sample:'+sample+'})})()'}
}
