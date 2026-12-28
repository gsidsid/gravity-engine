// node apps/web/scripts/probe-parity.mjs
// Compare horizontal cube cuts to their uncut grids with the same vertex shader.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { contactRows } from '../src/sandbox/illumination/contact.ts'
import { probeGrid, probeRanges } from '../src/sandbox/illumination/probeGrid.ts'
import { refine } from '../src/sandbox/land/detail.ts'
import { grid } from '../src/sandbox/land/field.ts'
import { quads, tileIndices, tileLattice } from '../src/sandbox/land/tile.ts'

const faces = [[0,1,0], [1,-1,0], [4,0,-1], [5,0,1]]
const ridge = (x,z) => 16 * Math.abs(Math.sin(.12*x + .08*z)) + 7 * Math.cos(.33*z - .19*x)

function terrain() {
  const position = tileLattice(), width = 2 * quads
  for (let i = 0; i < position.length; i += 3) {
    const x = position[i] = 2 * position[i] - width/2
    const z = position[i+2] = 2 * position[i+2] - width/2
    position[i+1] = 2 * position[i+1] + ridge(x,z) // keep the hanging skirt
  }
  const { indices, select } = probeRanges(2 * tileIndices().length)
  return [2,4,8].map(stride => {
    const views = []
    // Cross both seams of each face, right at each quarter-tile cut limit.
    for (const [,fx,fz] of faces) for (const sign of [-1,1]) for (let band = 1; band <= 6; band++) {
      const forward = 192, side = sign * (forward + 1 + (1 - band/4) * width)
      const x = -fx*forward - fz*side, z = -fz*forward + fx*side
      const reach = 1 + (forward - Math.abs(side) + 1) / width
      const range = select(stride, fx ? fx > 0 : x > 0, fz ? fz > 0 : z > 0, reach)
      views.push({ facing:[fx,fz], eye:[x,28+band,z], range })
    }
    return { name:'stride '+stride, position, skirt:(quads+1)**2, full:probeGrid(stride), indices, views }
  })
}

function contact() {
  // Worker detail_offsets in metres. Use refine's original grid as the reference.
  const axis = Float64Array.from({ length:257 }, (_,i) => {
    const k = Math.abs(i-128)
    return Math.sign(i-128) * (k<=48 ? k/4 : k<=80 ? 12+(k-48)/2 :
      k<=100 ? 28+k-80 : k<=116 ? 48+2*(k-100) : 80+4*(k-116))
  })
  const base = { axis:Float64Array.of(-128,0,128), vertices:new Float32Array(36), theme:'alpine', seed:1 }
  const vertices = new Float32Array(4*257*257)
  for (let i=0; i<257*257; i++) vertices[4*i] = ridge(axis[i%257],axis[Math.floor(i/257)])
  const { position, indices:full } = refine(base, grid(base), { east:axis, south:axis, vertices })
  const clip = contactRows(), part = { indexStart:0, indexCount:full.length }
  const mesh = {
    material:{ name:'Contact ecology', fillMode:0 }, position:{ x:0,y:0,z:0 },
    metadata:{ probeBelow:()=>true },
    subMeshes:[part], getTotalIndices:()=>full.length,
    getTotalVertices:()=>position.length/3, isVertexBufferUpdatable:()=>true,
    getWorldMatrix:()=>({ m:[1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1] }),
    getBoundingInfo:()=>({ boundingBox:{ minimum:{ x:-128,y:-7,z:-128 }, maximum:{ x:128,y:23,z:128 } } }),
    getVerticesData:()=>position,
  }
  const views = []
  // Offset each eye far enough to clip at least one full contact row.
  for (const [face,fx,fz] of faces) for (const [forward,side] of [[8,-2],[12,0],[16,7],[24,-20]]) {
    const x = fx*forward - fz*side, z = fz*forward + fx*side
    const eye = { x,y:25+forward,z }
    assert(clip.draw(mesh, face, eye, eye))
    const range = { start:part.indexStart, count:part.indexCount }
    views.push({ facing:[fx,fz], eye:[x,eye.y,z], range })
    clip.reset()
  }
  return { name:'contact', position, skirt:position.length/3, full, indices:full, views }
}

function compare(grids) {
  const size = 128, gl = document.createElement('canvas').getContext('webgl2')
  if (!gl) throw Error('WebGL 2 required')
  gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer())
  for (const [slot,format] of [[gl.COLOR_ATTACHMENT0,gl.RGBA8],[gl.DEPTH_ATTACHMENT,gl.DEPTH_COMPONENT24]]) {
    gl.bindRenderbuffer(gl.RENDERBUFFER, gl.createRenderbuffer())
    gl.renderbufferStorage(gl.RENDERBUFFER, format, size, size)
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, slot, gl.RENDERBUFFER, gl.getParameter(gl.RENDERBUFFER_BINDING))
  }
  gl.viewport(0,0,size,size)
  gl.enable(gl.DEPTH_TEST)
  gl.disable(gl.DITHER)
  const program = gl.createProgram()
  function attach(type, source) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, '#version 300 es\n'+source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
    gl.attachShader(program, shader)
  }
  attach(gl.VERTEX_SHADER, `
    layout(location=0) in vec3 position;
    uniform vec3 eye;
    uniform vec2 facing;
    uniform int skirt;
    out vec4 tint;
    void main(){
      vec3 d = position - eye;
      float z = dot(d.xz, facing);
      gl_Position = vec4(dot(d.xz,vec2(-facing.y,facing.x)), d.y, z-.5, z);
      tint = vec4(fract(position*.13), gl_VertexID>=skirt ? .5 : 1.);
    }`)
  attach(gl.FRAGMENT_SHADER, `
    precision highp float;
    in vec4 tint;
    out vec4 color;
    void main(){ color = tint; }`)
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  function upload(data, target=gl.ELEMENT_ARRAY_BUFFER) {
    const buffer = gl.createBuffer()
    gl.bindBuffer(target,buffer)
    gl.bufferData(target,data,gl.STATIC_DRAW)
    return buffer
  }
  return grids.map(({ name, position, skirt, full, indices, views }) => {
    upload(position,gl.ARRAY_BUFFER)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0)
    gl.uniform1i(gl.getUniformLocation(program,'skirt'),skirt)
    const original = upload(full), clipped = upload(indices), bytes = full.BYTES_PER_ELEMENT
    function draw(buffer,start,count) {
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,buffer)
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      gl.drawElements(gl.TRIANGLES,count,bytes===2 ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT,start*bytes)
      const pixels = new Uint8Array(size*size*4)
      gl.readPixels(0,0,size,size,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
      if (gl.getError()) throw Error('WebGL error drawing '+name)
      return pixels
    }
    let covered = 0, skirts = 0, rejected = 0
    for (const [i,{ eye, facing, range }] of views.entries()) {
      gl.uniform3fv(gl.getUniformLocation(program,'eye'),eye)
      gl.uniform2fv(gl.getUniformLocation(program,'facing'),facing)
      const a = draw(original,0,full.length), b = draw(clipped,range.start,range.count)
      const diff = a.findIndex((v,j)=>v!==b[j])
      if (diff>=0) throw Error(name+' view '+i+' RGBA mismatch at byte '+diff)
      let seam = 0
      for (let j=3; j<a.length; j+=4) if (a[j]) {
        covered++
        if (a[j]<255) skirts++
        const x = (j>>2)%size
        if (x===0 || x===size-1) seam++
      }
      if (!seam || !(range.count<full.length)) throw Error(name+' view '+i+' missed seam or cut')
      rejected += (full.length-range.count)/3
    }
    if (skirt<position.length/3 && !skirts) throw Error('No visible skirts on '+name)
    return { name, pairs:views.length, covered, skirts, rejectedTriangles:rejected }
  })
}

const inputs = [...terrain(), contact()]
const browser = await chromium.launch({ executablePath:process.env.GRAVITY_CHROME, channel:process.env.GRAVITY_BROWSER })
try {
  const page = await browser.newPage()
  console.table(await page.evaluate(compare,inputs))
} finally {
  await browser.close()
}
