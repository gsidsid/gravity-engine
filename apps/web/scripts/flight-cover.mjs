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

// Resolve the pre-cloud material and signed depth with the same nearest
// tap as the visible pixel. Only this fixture adds a second storage output.
export function coverMaterial(code) {
  assert(!code.includes('auditSurface'), 'Already instrumented')
  code = once(code, 'void resolvePixel(ivec2 id,out vec4 outColor){',
    'void resolvePixel(ivec2 id,out vec4 outColor,out vec4 auditSurface){\n  auditSurface=vec4(0.);')
  code = once(code, 'bool distant=sky;', `auditSurface.r=float(code&7);
  auditSurface.a=sky?0.:(ship?-1.:1.)*min(depth,65000.);
  bool distant=sky;`)
  code = once(code, 'void main(){resolvePixel(ivec2(gl_FragCoord.xy),resolved);}',
    'void main(){vec4 unused;resolvePixel(ivec2(gl_FragCoord.xy),resolved,unused);}')
  const image = 'layout(set=0,binding=9,rgba16f) writeonly uniform image2D outputImage;'
  code = once(code, image, image+'\nlayout(set=0,binding=11,rgba16f) writeonly uniform image2D surfaceImage;')
  return once(code, 'resolvePixel(id,result);',
    'vec4 audit;resolvePixel(id,result,audit);\n  imageStore(surfaceImage,id,audit);')
}

export function coverTemporal(code) {
  const layout = '{ binding: 10, visibility, texture: {} },'
  code = once(code, layout, layout+"\n      { binding: 11, visibility, storageTexture: { format: 'rgba16float' } },")
  return once(code, 'f.output.texture!, f.emission]', 'f.output.texture!, f.emission, f.auditSurface]')
}

export function coverPipeline(code) {
  assert(!code.includes('auditSurface'), 'Already instrumented')
  const reference = 'resolveReference: this.temporalCheck ?'
  code = once(code, reference, "audit: single('Surface before clouds', { width, height }, true),\n      "+reference)
  code = once(code, 't.resolveReference?.dispose()', 't.audit.dispose()\n    t.resolveReference?.dispose()')
  return once(code, 'this.temporal.run({', `this.auditSurface = { texture: t.audit.texture, frame: this.count }
      this.temporal.run({
        auditSurface: t.audit.texture,`)
}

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
