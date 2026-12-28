import { Engine } from '@babylonjs/core/Engines/engine.js'
import { Scene } from '@babylonjs/core/scene.js'
import { Geometry } from '@babylonjs/core/Meshes/geometry.js'
import { Buffer, VertexBuffer } from '@babylonjs/core/Buffers/buffer.js'
import { packedFields } from '../src/sandbox/land/tileFields.ts'
import { tileStreams } from './tile-streams.ts'

// A diagnostic draw reads every normalized attribute of every vertex.
// Keep one point per pixel so the first and last skirt vertices are used.
function program(gl, names) {
  const p = gl.createProgram()
  function stage(type, text) {
    const s = gl.createShader(type)
    gl.shaderSource(s, '#version 300 es\nprecision highp float;\n' + text)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s))
    gl.attachShader(p, s)
    gl.deleteShader(s)
  }
  const columns = names.map((_, i) => 'a' + i)
  stage(gl.VERTEX_SHADER, columns.map((c,i) => 'layout(location='+i+') in vec4 '+c+';').join('\n') + `
    out vec4 value;
    void main(){
      value=(${columns.join('+')})*.06+.14;
      vec2 xy=vec2(gl_VertexID%128,gl_VertexID/128);
      gl_Position=vec4((xy+.5)/vec2(64.,32.)-1.,0.,1.);
      gl_PointSize=1.;
    }`)
  stage(gl.FRAGMENT_SHADER, 'in vec4 value;out vec4 outColor;void main(){outColor=value;}')
  gl.linkProgram(p)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p))
  gl.useProgram(p)
  gl.deleteProgram(p)
}

function unpack(group, count) {
  const raw = atob(group.bytes), buffer = new ArrayBuffer(raw.length), bytes = new Uint8Array(buffer)
  for (let i=0; i<raw.length; i++) bytes[i]=raw.charCodeAt(i)
  return Object.fromEntries(group.keys.map((key,i) => {
    const Column = key === 'normal' || key === 'farNormal' ? Int8Array : Uint8Array
    return [key, new Column(buffer, i*count*4, count*4)]
  }))
}

function distribution(values) {
  const sorted=[...values].sort((a,b)=>a-b)
  return { median:sorted[sorted.length>>1], p95:sorted[Math.ceil(.95*sorted.length)-1], values }
}

window.testTileStreams = ({ groups, corners }) => {
  const packets = groups.map(pair => pair.map(g => unpack(g,corners)))
  const names = packets[0].flatMap(Object.keys), batch=8
  if (names.length!==12 || packets.length%batch) throw Error('Need batches of eight tiles with twelve columns')
  const canvas = document.createElement('canvas')
  canvas.width=128
  canvas.height=64
  const engine=new Engine(canvas,false,{ antialias:false, preserveDrawingBuffer:true },false)
  const gl=engine._gl, scene=new Scene(engine)
  if (engine.webGLVersion < 2) throw Error('Need WebGL2')
  const ext=gl.getExtension('WEBGL_debug_renderer_info')
  const renderer=gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL??gl.RENDERER)
  gl.viewport(0,0,128,64)
  gl.disable(gl.DEPTH_TEST)
  gl.disable(gl.BLEND)
  program(gl,names)
  let bytes=0,calls=0
  const create=engine.createVertexBuffer.bind(engine)
  engine.createVertexBuffer=(data,...args)=>{
    bytes+=data.byteLength
    calls++
    return create(data,...args)
  }
  function original(shape,fields) {
    const stream=new Buffer(engine,packedFields(Object.values(fields),corners),false,4,false,false,true)
    Object.keys(fields).forEach((kind,i)=>shape.setVerticesBuffer(new VertexBuffer(engine,stream,kind,{
      size:4,type:fields[kind] instanceof Int8Array?gl.BYTE:gl.UNSIGNED_BYTE,
      normalized:true,useBytes:true,offset:corners*4*i,stride:4,takeBufferOwnership:!i,
    }),corners))
  }
  const sentry = new Uint8Array(4), snapshots=[]
  const modes=['reference','shared'], rows={ reference:[],shared:[] }
  function pass(mode,check,record) {
    const shared=mode==='shared', streams=tileStreams(engine,corners)
    const shapes=packets.map((_,i)=>new Geometry('tile '+i,scene))
    for(let at=0;at<packets.length;at+=batch){
      bytes=calls=0
      const start=performance.now()
      for(let i=at;i<at+batch;i++){
        const [own,far]=packets[i], shape=shapes[i]
        if(shared) {
          streams.bind(shape,own,corners,true)
          streams.bind(shape,far,corners,true,own)
        } else {
          original(shape,own)
          original(shape,far)
        }
      }
      const submit=performance.now()-start
      for(let i=at;i<at+batch;i++){
        const shape=shapes[i]
        const vao=gl.createVertexArray()
        gl.bindVertexArray(vao)
        names.forEach((key,j)=>{
          const v=shape.getVertexBuffer(key)
          gl.bindBuffer(gl.ARRAY_BUFFER,v.getBuffer().underlyingResource)
          if(check){
            const source=packets[i][j<8?0:1][key]
            const data=new Uint8Array(source.byteLength)
            gl.getBufferSubData(gl.ARRAY_BUFFER,v.byteOffset,data)
            if(data.some((b,k)=>b!==(source[k]&255)))throw Error('WebGL buffer mismatch '+key)
          }
          gl.vertexAttribPointer(j,4,v.type,v.normalized,v.byteStride,v.byteOffset)
          gl.enableVertexAttribArray(j)
        })
        gl.drawArrays(gl.POINTS,0,corners)
        if(check){
          const img=new Uint8Array(128*64*4)
          gl.readPixels(0,0,128,64,gl.RGBA,gl.UNSIGNED_BYTE,img)
          if(!img[1] || !img[4*corners-3])throw Error('Missing diagnostic points')
          if(!shared)snapshots[i]=img
          else if(img.some((v,k)=>v!==snapshots[i][k]))throw Error('Diagnostic draw mismatch')
        }
        gl.bindVertexArray(null)
        gl.deleteVertexArray(vao)
      }
      gl.bindBuffer(gl.ARRAY_BUFFER,null)
      gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,sentry)
      const total=performance.now()-start
      if(gl.isContextLost()||gl.getError()!==gl.NO_ERROR||!sentry[1])throw Error('WebGL submission failed')
      if(record)rows[mode].push({at,bytes,calls,submit,total})
    }
    for(const shape of shapes)shape.dispose()
  }
  try {
    for(const mode of modes)pass(mode,true,false)
    for(let r=0;r<10;r++)for(const mode of modes.reverse())pass(mode,false,r>=2)
    const out={renderer,batch,verifiedTiles:packets.length}
    for(const mode of modes){
      const data=rows[mode]
      out[mode]={batchSubmitMs:distribution(data.map(r=>r.submit)),
        batchWithDrawAndReadbackMs:distribution(data.map(r=>r.total)),
        cycleBytes:data.reduce((n,r)=>n+r.bytes,0)/8,cycleCalls:data.reduce((n,r)=>n+r.calls,0)/8}
    }
    return out
  }finally{scene.dispose();engine.dispose()}
}
