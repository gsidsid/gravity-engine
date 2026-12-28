// A destructive cost diagnostic, never a player shader. Use one linked
// program per material for the control, no-op and all bypass fractions.
// The raster, depth and aperture still run for every fragment. No lighting
// pass consumes any of the altered colour attachments.
export function rateShader(text, cube=false) {
  if (!text.includes('vec3 p=landPoint;') || !text.includes('void lumenSurface(')) return
  const defined = key => new RegExp('^\\s*#define\\s+' + key + '\\b', 'm').test(text)
  const contact = defined('CONTACT_GROUND')
  if (!contact && !defined('TILED')) return
  const entry = 'sown=uint(landed);'
  const [head, body, extra] = text.split(entry)
  const colour = text.match(/(\w+)\s*=\s*glimpse\.a>0\.\?seenAround\(/)?.[1]
  const hole = 'if(p.x>aperture.x&&p.x<aperture.z&&p.z>aperture.y&&p.z<aperture.w)discard;'
  const main = /\bvoid\s+main\s*\(\s*(?:void\s*)?\)\s*\{/g
  if (!body || extra !== undefined || !colour || head.match(main)?.length !== 1 ||
      /\bdiscard\b/.test(head.replace(hole, '') + body) ||
      /\b(gl_FragDepth\w*|gl_SampleMask\w*|studyRate|studyTiles)\b/.test(text) ||
      defined('PRIME_CONTACT') && !head.includes('if(contactDepthOnly!=0)'))
    throw Error('Unsupported terrain rate coverage')
  const block = [
    'if(studyRate.x!=0 && glimpse.a'+(cube?'>':'<=')+'0.){',
    '  ivec2 tile=ivec2(gl_FragCoord.xy)/8;',
    '  int rank=(((tile.x^tile.y)&1)*2+(tile.y&1)+studyRate.w)&3;',
    // Keep the material branch uniform within every derivative quad,
    // including hidden fragments and extrapolated lanes on an edge.
    '  bool eligible=true;',
    '  if(studyRate.x>1){',
    '    ivec2 cell=tile>>(studyRate.x-2);',
    '    int i=cell.y*studyRate.z+cell.x;',
    '    highp uint bits=studyTiles[i>>7][(i>>5)&3];',
    '    eligible=((bits>>(i&31))&1u)!=0u;',
    '  }',
    '  if(eligible&&rank>=studyRate.y){',
    '    bool shortRay=length(eye)<400.;',
    '    lumenNormal=vec4(0.);lumenBase=vec4(1.,0.,1.,1.);',
    '    lumenMeta=vec4(shortRay?1.:0.,' + (contact?'1.':'0.') + ',1.,1.);',
    '    ' + colour + (cube?'=vec4(shortRay?1.:0.,'+(contact?'1.':'0.')+',1.,0.);return;':'=vec4(0.);return;'),
    '  }',
    '}',
  ].join('\n')
  return head.replace(main, 'uniform highp ivec4 studyRate;\nuniform highp uvec4 studyTiles[113];\n$&') + entry + '\n' + block + '\n' + body
}

export function installRate(transform,cube=false) {
  const p = WebGL2RenderingContext.prototype, source = p.shaderSource
  let modified = 0
  p.shaderSource = function(shader, text) {
    const next = transform(text,cube)
    if (next) modified++
    return source.call(this, shader, next ?? text)
  }
  window.__rateLinks = () => modified
}

// Keep the real contact / wall seed. Never use the final depth as an
// occlusion oracle. Save only the depth attachment before the first draw.
export function saveSeed(gl, w, h, target, report) {
  if (!report.productionSeeds.walls && !report.productionSeeds.contact) return () => {}
  const old = gl.getParameter(gl.RENDERBUFFER_BINDING)
  const copy = gl.createFramebuffer(), z = gl.createRenderbuffer()
  gl.bindRenderbuffer(gl.RENDERBUFFER, z)
  gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT32F, w, h)
  gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, copy)
  gl.framebufferRenderbuffer(gl.DRAW_FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, z)
  gl.drawBuffers([gl.NONE])
  if (gl.checkFramebufferStatus(gl.DRAW_FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
    throw Error('Cannot save live depth seed')
  const transfer = () => gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.DEPTH_BUFFER_BIT,gl.NEAREST)
  transfer()
  gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, target)
  gl.bindRenderbuffer(gl.RENDERBUFFER, old)
  return () => {
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, copy)
    gl.readBuffer(gl.NONE)
    transfer()
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, target)
  }
}

// Classify by visible winners before any timing. Split probes keep a whole
// cell if it straddles the distance boundary. One bit per 8x8 at 720p fits
// 113 uvec4s. Larger pictures coarsen only the eligibility grid. The rate
// pattern remains 8x8. Empty cells are never bypassed by a split probe.
export function splitMasks(w,h,field) {
  let shift=0,span=8
  while(Math.ceil(w/span)*Math.ceil(h/span)>113*128){shift++;span*=2}
  const stride=Math.ceil(w/span)
  const group=i=>Math.floor(i%w/span)+Math.floor(i/(span*w))*stride
  const ids=new Uint8Array(stride*Math.ceil(h/span))
  for(let i=0;i<field.length;i++) ids[group(i)]|=field[i]
  const close=new Uint32Array(113*4), remote=new Uint32Array(close.length)
  for(let j=0;j<ids.length;j++){
    if(ids[j]===1)close[j>>5]|=1<<(j&31)
    if(ids[j]===2)remote[j>>5]|=1<<(j&31)
  }
  // CPU verification uses unpacked labels, not the uploaded bit stream.
  const eligible={close:0,remote:0},mixed=new Uint8Array(field.length)
  for(let i=0;i<field.length;i++){
    if(!field[i])continue
    if(ids[group(i)]===3)mixed[i]=1
    else eligible[field[i]===1?'close':'remote']++
  }
  return {shift,stride,span,close,remote,eligible,mixed}
}

// Build the domain from a separate all-bypassed draw. Exact byte checks on
// every retained and every foreign fragment include signed-zero emission.
// The two witness bits distinguish true ray length and contact vs chart.
export function rateProof(w, h, original, witness, makeMasks=splitMasks) {
  const words = array => array.map(a => new Uint32Array(a.buffer, a.byteOffset, a.byteLength/4))
  const [e, n, b, m, z] = words(original), tag = witness[3]
  const field = new Uint8Array(w*h), order = new Uint8Array(w*h)
  const coverage = {close:0, remote:0, contact:0, tile:0, ship:0, sky:0, other:0}
  for (let i=0; i<w*h; i++) {
    const k=i*4, code=original[3][k+3]
    const x=(i%w)>>3, y=Math.floor(i/w)>>3
    order[i]=[0,2,3,1][(x&1)+2*(y&1)]
    const marks=tag[k+3]===255 && tag[k+2]===255 && witness[2][k]===255 &&
      witness[2][k+1]===0 && witness[2][k+2]===255 && witness[2][k+3]===255
    if (marks) {
      if (![1,5].includes(code) || original[0][k+3]!==0 ||
          ![0,255].includes(tag[k]) || ![0,255].includes(tag[k+1]))
        throw Error('Non-terrain witness at '+i+' code '+code)
      field[i] = tag[k] ? 1 : 2
      coverage[tag[k]?'close':'remote']++
      coverage[tag[k+1]?'contact':'tile']++
    } else if ((code>>3)===1) coverage.ship++
    else if (!code && z[i]===0x3f800000) coverage.sky++
    else coverage.other++
  }
  if (!coverage.tile && !coverage.contact) throw Error('Empty terrain domain')
  const masks=makeMasks(w,h,field)
  const [E,N,B,M] = words(witness).slice(0,4).map(a => a.slice())
  function verify(sample, arm) {
    const [a,v,c,d,f] = words(sample)
    let close=0, remote=0
    for (let i=0;i<field.length;i++) {
      if (z[i]!==f[i]) throw Error('Depth mismatch at '+i)
      const k=i*4, id=field[i]
      const cut=id && (arm.close===arm.remote || !masks.mixed[i]) &&
        ((order[i]+arm.phase)&3) >= (id===1 ? arm.close : arm.remote)
      if (cut) {
        if (id===1) close++
        else remote++
      }
      const colour=cut?E:e
      if (v[i] !== (cut?N:n)[i] || c[i] !== (cut?B:b)[i] || d[i] !== (cut?M:m)[i] ||
          a[k]!==colour[k] || a[k+1]!==colour[k+1] || a[k+2]!==colour[k+2] || a[k+3]!==colour[k+3]){
        const actual=[v[i],c[i],d[i],...a.subarray(k,k+4)]
        const expected=[(cut?N:n)[i],(cut?B:b)[i],(cut?M:m)[i],...colour.subarray(k,k+4)]
        throw Error('Wrong '+(cut?'bypassed':id?'retained':'foreign')+' fragment at '+i+' in '+arm.key+' '+
          JSON.stringify({x:i%w,y:Math.floor(i/w),id,mixed:masks.mixed[i],rank:order[i],actual,expected}))
      }
    }
    return {close,remote}
  }
  return {coverage,verify,masks}
}

export function ratesHeld({gl,w,h,ids,report,healthy,check,draw,clear,read,original,next,restore,signature,cube=false},
                          choices, rounds, proof, makeMasks) {
  const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2')
  const results = report.rate = {timer:!!ext,linked:window.__rateLinks(),programs:[],arms:[],restored:false}
  const queries = []
  if (ext) {
    check(!gl.getQuery(ext.TIME_ELAPSED_EXT,gl.CURRENT_QUERY),'Nested timer')
    gl.getParameter(ext.GPU_DISJOINT_EXT)
  }
  window.__rateDrain = async () => {
    const limit = performance.now()+30000
    while (queries.length && performance.now()<limit) {
      await new Promise(resolve=>setTimeout(resolve,25))
      if (gl.isContextLost() || gl.getParameter(ext.GPU_DISJOINT_EXT)) {
        results.disjoint = true
        break
      }
      while (queries.length && gl.getQueryParameter(queries[0].query,gl.QUERY_RESULT_AVAILABLE)) {
        const {query,measurement} = queries.shift()
        measurement.gpuMs=gl.getQueryParameter(query,gl.QUERY_RESULT)/1e6
        gl.deleteQuery(query)
      }
    }
    results.pending=queries.length
    if (gl.isContextLost() || gl.getError()) report.errors.push('GL failure while collecting timers')
  }
  const controls = []
  for (const [program,{id,label}] of ids) {
    const loc=gl.getUniformLocation(program,'studyRate')
    const eligible=label==='TILED'||label==='CONTACT_GROUND'
    check(!!loc===eligible,'Wrong domain for program '+id+' ('+label+')')
    if (!loc) continue
    const calls=signature.filter(r=>r[1]===id)
    check(calls.length&&calls.every(r=>r[2]===gl.LEQUAL&&r[3]&&r[4]&&r[5]===!cube),'Invalid terrain depth/MRT state')
    const glimpse=gl.getUniformLocation(program,'glimpse')
    check(glimpse&&(cube?gl.getUniform(program,glimpse)[3]>0:gl.getUniform(program,glimpse)[3]===0),'Wrong terrain camera')
    check(gl.getUniform(program,loc).every(v=>v===0),'Dirty release control')
    const tiles=gl.getUniformLocation(program,'studyTiles[0]')
    check(tiles,'Missing tile mask')
    controls.push({program,loc,tiles})
    results.programs.push({id,label,calls:calls.length})
  }
  check(controls.length>0,'No terrain programs')
  const full={key:'full',close:4,remote:4,phase:0}, zero={key:'witness',close:0,remote:0,phase:0}
  const endpoint=cube?new Uint8Array(4):new Float32Array(4)
  let masks
  function switchTo(a) {
    const prev=gl.getParameter(gl.CURRENT_PROGRAM)
    const split=a.close!==a.remote
    for (const {program,loc,tiles} of controls) {
      gl.useProgram(program)
      if(split)gl.uniform4uiv(tiles,a.close<a.remote?masks.close:masks.remote)
      gl.uniform4i(loc,split?2+masks.shift:Number(a!==full),Math.min(a.close,a.remote),split?masks.stride:0,a.phase)
    }
    gl.useProgram(prev)
  }
  function replay(a, measured) {
    switchTo(a)
    clear(false)
    restore()
    healthy()
    const sync=()=>gl.readPixels(0,0,1,1,gl.RGBA,cube?gl.UNSIGNED_BYTE:gl.FLOAT,endpoint)
    // Drain the clears, restored depth seed and switch before either clock.
    sync()
    const query=measured && ext ? gl.createQuery() : null
    const begin=performance.now()
    if (query) gl.beginQuery(ext.TIME_ELAPSED_EXT,query)
    try { draw() } finally { if (query) gl.endQuery(ext.TIME_ELAPSED_EXT) }
    const submitted=performance.now()
    sync()
    const end=performance.now()
    healthy()
    const measurement={trial:a!==full,wallMs:end-begin,submitMs:submitted-begin}
    if (query) queries.push({query,measurement})
    return measurement
  }
  replay(zero,false)
  read(next)
  const proofResult=proof(w,h,original,next,makeMasks)
  const {coverage,verify}=proofResult
  masks=proofResult.masks
  results.coverage=coverage
  results.split={span:masks.span,eligible:masks.eligible}
  // A pixel mismatch disqualifies that entire treatment. Readbacks, draw
  // order, GL errors or a failed control still invalidate the entire run.
  function inspect(a,stage) {
    read(next)
    try {return verify(next,a)}
    catch(e){
      if(a===full||a.key==='noop')throw e
      a.rejected??={stage,error:String(e)}
    }
  }
  const audit=(a,stage='before')=>{
    replay(a,false)
    return inspect(a,stage)
  }
  verify(next,zero)
  audit(full)
  for (const a of choices) {
    const arm={...a,rounds:[]}
    results.arms.push(arm)
    arm.cut=audit(arm)
    // Small classes may not intersect any selected 8x8. Verification above
    // still requires every independently predicted skipped pixel to change.
    if (arm.cut&&!arm.cut.close&&!arm.cut.remote&&a.key!=='noop') arm.inactive=true
    audit(full)
  }
  // Reverse the treatment order and the pair order between rounds. Uploads,
  // linked programs, material order, draws and the depth seed stay fixed.
  for (let i=0;i<rounds;i++) {
    const order=results.arms.slice()
    if (i&1) order.reverse()
    for (const arm of order) {
      if(arm.rejected)continue
      const reverse=(i+results.arms.indexOf(arm))&1
      const pair=reverse?[arm,full,full,arm]:[full,arm,arm,full]
      arm.rounds.push(pair.map(a=>{
        const measurement=replay(a,true)
        // The image is still held. Read all attachments outside the
        // clocks, symmetrically after every full and treatment draw.
        inspect(a,'round '+i)
        return measurement
      }))
    }
  }
  for (const a of results.arms) {
    if(!a.rejected)audit(a,'after')
    if(a.rejected)a.rounds=[]
  }
  audit(full)
  results.restored=true
}
