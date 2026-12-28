// Six indices in the game reference records 0,1,2,0,2,3. The driver
// receives the same sequence over 16 adjacent groups of four vertices.
// An incomplete last group reuses the first six indices with pick.x.
export function packSource(text){
  const attr=/\b(?:in|attribute)\s+(?:highp\s+)?float\s+pick\s*;/
  const selection='int pick_=int(pick+.5);'
  if(!text.includes('crownTree=crownBare')||!attr.test(text)||!text.includes(selection)||
    /\bgl_(VertexID|InstanceID)\b/.test(text))
    throw Error('Canopy vertex layout changed')
  return text.replace(attr,'in highp vec4 pick,packB,packC,packD;').replace(selection,`
    int panelSlot=gl_VertexID>>2;
    vec4 panelIds=panelSlot<4?pick:panelSlot<8?packB:panelSlot<12?packC:packD;
    int pick_=int(panelIds[panelSlot&3]+.5);`)
}

export function tilePanel(position,index){
  if(position.length!==12||!position.every(Number.isFinite)||index.join(',')!=='0,1,2,0,2,3')
    throw Error('Wrong panel topology')
  const corners=new Float32Array(16*12),indices=new Uint16Array(16*6)
  for(let i=0;i<16;i++){
    corners.set(position,i*12)
    for(let k=0;k<6;k++)indices[6*i+k]=4*i+index[k]
  }
  return {corners,indices}
}

// Build once from the actual bound Babylon VAO. No record copying, no
// changes to Babylon buffers or the original VAO. Both treatments bind
// this same private VAO, identical replicated corner data and live picks.
export function panelLayout(gl,original,packed,type){
  const active=gl.getParameter(gl.VERTEX_ARRAY_BINDING),old=gl.getParameter(gl.ARRAY_BUFFER_BINDING)
  const loc=name=>gl.getAttribLocation(packed,name)
  const pos=loc('position'),ids=['pick','packB','packC','packD'].map(loc)
  if(pos<0||ids.some(i=>i<0)||pos!==gl.getAttribLocation(original,'position')||
    ids[0]!==gl.getAttribLocation(original,'pick')||
    ![gl.UNSIGNED_SHORT,gl.UNSIGNED_INT].includes(type))
    throw Error('Unmatched canopy attribute layout')
  function read(key,n,step){
    const get=what=>gl.getVertexAttrib(key,what)
    const buffer=get(gl.VERTEX_ATTRIB_ARRAY_BUFFER_BINDING)
    if(!buffer||![0,n*4].includes(get(gl.VERTEX_ATTRIB_ARRAY_STRIDE))||
      get(gl.VERTEX_ATTRIB_ARRAY_DIVISOR)!==step||get(gl.VERTEX_ATTRIB_ARRAY_SIZE)!==n||
      get(gl.VERTEX_ATTRIB_ARRAY_TYPE)!==gl.FLOAT||get(gl.VERTEX_ATTRIB_ARRAY_NORMALIZED)||
      !get(gl.VERTEX_ATTRIB_ARRAY_ENABLED))throw Error('Unknown card stream')
    return {buffer,offset:gl.getVertexAttribOffset(key,gl.VERTEX_ATTRIB_ARRAY_POINTER)}
  }
  const pick=read(ids[0],1,1),vertex=read(pos,3,0)
  const vao=gl.createVertexArray(),positions=gl.createBuffer(),elements=gl.createBuffer()
  try{
    const position=new Float32Array(12),index=type===gl.UNSIGNED_SHORT?new Uint16Array(6):new Uint32Array(6)
    gl.getBufferSubData(gl.ELEMENT_ARRAY_BUFFER,0,index)
    gl.bindBuffer(gl.ARRAY_BUFFER,vertex.buffer)
    gl.getBufferSubData(gl.ARRAY_BUFFER,vertex.offset,position)
    const {corners,indices}=tilePanel(position,index)
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER,positions)
    gl.bufferData(gl.ARRAY_BUFFER,corners,gl.STATIC_DRAW)
    gl.enableVertexAttribArray(pos)
    gl.vertexAttribPointer(pos,3,gl.FLOAT,false,12,0)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,elements)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW)
    for(const id of ids)gl.vertexAttribDivisor(id,1)
  }finally{
    gl.bindVertexArray(active)
    gl.bindBuffer(gl.ARRAY_BUFFER,old)
  }
  return function select(start,bundle){
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER,pick.buffer)
    for(let j=0;j<4;j++){
      const key=ids[j]
      if(!bundle&&j){gl.disableVertexAttribArray(key);continue}
      gl.enableVertexAttribArray(key)
      gl.vertexAttribPointer(key,bundle?4:1,gl.FLOAT,false,bundle?64:4,pick.offset+4*start+16*j)
    }
  }
}

export function panelRuns(cards,pack,draw){
  const groups=pack?Math.floor(cards/16):0
  if(groups)draw(0,16,groups)
  if(cards>16*groups)draw(16*groups,1,cards-16*groups)
}

// Standalone timing lane, never installed alongside the proof. No
// per-frame readback. Track bindings to avoid synchronous state queries
// after initial discovery of an original VAO. A real control render still
// uses the unmodified shader via --treatment stock in a separate launch.
export function livePanels(treatment,timers,reverseAfter){
  const proto=WebGL2RenderingContext.prototype
  const raw=treatment==='stock'
  const sources=new WeakSet(),programs=new WeakSet(),states=new WeakMap()
  const shader=proto.shaderSource,attach=proto.attachShader,draw=proto.drawElementsInstanced
  const trace=window.__canopyTreatment={treatment,recognized:0,frames:[],layouts:0,errors:[],pending:0}
  function state(gl){
    let s=states.get(gl)
    if(!s){s={vao:null,buffer:null,program:null,layouts:new WeakMap()};states.set(gl,s)}
    return s
  }
  proto.shaderSource=function(s,v){
    if(v.includes('crownTree=crownBare')){
      if(!raw)v=packSource(v)
      sources.add(s)
      trace.recognized++
    }
    return shader.call(this,s,v)
  }
  proto.attachShader=function(p,s){
    if(sources.has(s))programs.add(p)
    return attach.call(this,p,s)
  }
  for(const [key,field] of [['bindVertexArray','vao'],['useProgram','program'],['bindBuffer','buffer']]){
    const fn=proto[key]
    proto[key]=function(a,b){
      if(field!=='buffer'||a===this.ARRAY_BUFFER)state(this)[field]=field==='buffer'?b:a
      return fn.apply(this,arguments)
    }
  }
  let ext,driver
  const pending=[]
  window.__panelPoll=()=>{
    if(!driver||!ext)return
    if(driver.getParameter(ext.GPU_DISJOINT_EXT))trace.errors.push('GPU timer disjoint')
    while(pending.length){
      const {query,row}=pending[0]
      if(!driver.getQueryParameter(query,driver.QUERY_RESULT_AVAILABLE))break
      row.gpu=driver.getQueryParameter(query,driver.QUERY_RESULT)/1e6
      driver.deleteQuery(query)
      pending.shift()
    }
    trace.pending=pending.length
  }
  proto.drawElementsInstanced=function(mode,count,type,offset,cards){
    const gl=this,s=state(gl),{program,vao,buffer}=s
    if(!programs.has(program)||!cards)return draw.apply(gl,arguments)
    if(mode!==gl.TRIANGLES||count!==6||offset!==0||(!raw&&!vao))throw Error('Unknown live canopy draw')
    let layout=s.layouts.get(vao)
    if(!raw&&(!layout||layout.program!==program)){
      if(gl.getParameter(gl.VERTEX_ARRAY_BINDING)!==vao||gl.getParameter(gl.CURRENT_PROGRAM)!==program||
        gl.getParameter(gl.ARRAY_BUFFER_BINDING)!==buffer)throw Error('Lost browser binding')
      layout={program,select:panelLayout(gl,program,program,type)}
      s.layouts.set(vao,layout)
      trace.layouts++
    }
    const log=window.__routeLog,index=log?.frames?.length
    const measuring=!!(index&&log?.startup?.warm&&!log.done)
    // ABBA blocks rotate around the periodic activity of the scheduler.
    const phase=measuring?index-1+(reverseAfter&&log.sequence>=reverseAfter?4:0):trace.turns??0
    const packed=treatment==='pack'||treatment==='toggle'&&[1,2,4,7].includes(phase%8)
    const row={mode:log?.mode,sequence:log?.sequence,index,cards,packed,raw,calls:0,instances:0}
    trace.turns=(trace.turns??0)+1
    if(timers&&!driver){
      driver=gl
      ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')
      if(!ext)trace.errors.push('No WebGL timer')
    }
    if(timers)window.__panelPoll()
    const query=measuring&&ext?gl.createQuery():null
    if(query)gl.beginQuery(ext.TIME_ELAPSED_EXT,query)
    const start=performance.now()
    try{
      if(raw){
        draw.apply(gl,arguments)
        row.calls=1
        row.instances=cards
      }else panelRuns(cards,packed,(first,width,n)=>{
        layout.select(first,width===16)
        draw.call(gl,gl.TRIANGLES,6*width,gl.UNSIGNED_SHORT,0,n)
        row.calls++
        row.instances+=n
      })
    }finally{
      row.submit=performance.now()-start
      if(query){
        gl.endQuery(ext.TIME_ELAPSED_EXT)
        pending.push({query,row})
        trace.pending=pending.length
      }
      if(!raw){
        gl.bindVertexArray(vao)
        gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
      }
      if(measuring)trace.frames.push(row)
    }
  }
}

// Same commanded motion, opposite layout on each paired pose. The
// worker may supply different record lists. Keep these observations
// separate from the same-input vertex comparisons in the proof lane.
export function panelPairs(a,b,trace){
  const frames=route=>trace.filter(r=>r.mode===route.mode&&r.sequence===route.sequence)
  const left=frames(a),right=frames(b)
  if(!left.length||left.length!==right.length||a.steps!==left.length)throw Error('Incomplete paired lanes')
  return left.map((x,j)=>{
    const y=right[j],index=j+1
    if(x.index!==index||y.index!==index||x.packed===y.packed)throw Error('Unmatched layout at '+index)
    const [single,pack]=x.packed?[y,x]:[x,y]
    const f=a.frames[index],g=b.frames[index]
    return {index,single,pack,sameCount:x.cards===y.cards,samePhase:f.phase===g.phase,
      sameSize:String(f.render)===String(g.render)}
  })
}
