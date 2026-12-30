// Optional --cover instrument for renderer-fixture. A cloud switches the
// history depth to zero over opaque ground. Capture that exact tap BEFORE
// the switch, without changing lighting, reprojection or the displayed tag.
// Keep this out of cadence studies. It adds a full-size colour attachment,
// a second readback and a second bilateral motion check.
import assert from 'node:assert/strict'

function once(source, from, to) {
  assert.equal(source.split(from).length, 2, 'Expected one hook for '+from)
  return source.replace(from, () => to)
}

export function coverMaterial(code) {
  assert(!code.includes('auditSurface'), 'Already instrumented')
  const index = code.indexOf('export const resolveShader =')
  const tail = code.indexOf('export const shrinkShader =', index)
  assert(index >= 0 && tail > index)
  let part = code.slice(index, tail)
  const color = 'layout(location=0) out vec4 outColor;'
  part = once(part, color, color+'layout(location=1) out vec4 auditSurface;')
  part = once(part, 'void main(){', 'void main(){\n  auditSurface=vec4(0.);')
  part = once(part, 'bool distant=sky;', `auditSurface.r=float(code&7);
  auditSurface.a=sky?0.:(ship?-1.:1.)*min(depth,65000.);
  bool distant=sky;`)
  return code.slice(0,index)+part+code.slice(tail)
}

// A second framebuffer exposes the renderbuffer as attachment zero to
// depthReader. Defer replacement until the drawable actually changes.
export function captureSurface(gl, owner, target, draw) {
  const {width,height} = target
  let item=owner.auditSurface
  if (!item || item.width!==width || item.height!==height) {
    const buffer=gl.getParameter(gl.RENDERBUFFER_BINDING)
    const read=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING)
    if (item) {
      gl.deleteFramebuffer(item._framebuffer)
      gl.deleteRenderbuffer(item.color)
    }
    item={width,height,_framebuffer:gl.createFramebuffer(),color:gl.createRenderbuffer()}
    try {
      gl.bindRenderbuffer(gl.RENDERBUFFER,item.color)
      gl.renderbufferStorage(gl.RENDERBUFFER,gl.RGBA16F,width,height)
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER,item._framebuffer)
      gl.framebufferRenderbuffer(gl.READ_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,item.color)
      if(gl.checkFramebufferStatus(gl.READ_FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)
        throw Error('Cannot read the cover diagnostic')
    } finally {
      gl.bindRenderbuffer(gl.RENDERBUFFER,buffer)
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER,read)
    }
    owner.auditSurface=item
  }
  item.frame=undefined
  gl.framebufferRenderbuffer(gl.DRAW_FRAMEBUFFER,gl.COLOR_ATTACHMENT1,gl.RENDERBUFFER,item.color)
  try {
    gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1])
    if(gl.checkFramebufferStatus(gl.DRAW_FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)
      throw Error('Cannot attach the cover diagnostic')
    draw()
    item.frame=owner.count
  } finally {
    gl.drawBuffers([gl.COLOR_ATTACHMENT0])
    gl.framebufferRenderbuffer(gl.DRAW_FRAMEBUFFER,gl.COLOR_ATTACHMENT1,gl.RENDERBUFFER,null)
  }
}

export function coverPipeline(code) {
  assert(!code.includes('auditSurface'), 'Already instrumented')
  const start=code.indexOf("this.bind('resolve', t.image[now])")
  const end=code.indexOf('let source = t.image[now]',start)
  assert(start>=0 && end>start)
  const draw='this.draw()'
  return code.slice(0,start)+once(code.slice(start,end),draw,
    ';('+captureSurface.toString()+')(engine._gl,this,t.image[now],()=>this.draw())') + code.slice(end)
}

// Sky can replace positive ground. No other signed depth may change.
// A stale or incomplete capture must fail instead of clearing a raw flag.
export function coverSamples(visible, surface) {
  if(!visible || !surface || visible.length!==surface.length || !visible.length)
    throw Error('Incomplete depth pair')
  let occluded=0, exposed=0
  for(let i=0;i<visible.length;i++){
    const z=surface[i], shown=visible[i]
    if(!Number.isFinite(z)||!Number.isFinite(shown))throw Error('Non-finite depth')
    if(z>0 && shown===0) occluded++
    else if(z!==shown)throw Error('Unpaired surface at sample '+i)
    else if(z>0) exposed++
  }
  return {occluded,exposed}
}
