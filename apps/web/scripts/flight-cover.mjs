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
  const image = '@group(0) @binding(9) var outputImage: texture_storage_2d<rgba16float, write>;'
  code = once(code, image, image+`
@group(0) @binding(11) var surfaceImage: texture_storage_2d<rgba16float, write>;
var<private> auditSurface: vec4f;`)
  // Private values start at zero, including a wholly invalid footprint.
  code = once(code, 'var distant = sky;', `auditSurface = vec4f(f32(code & 7), 0., 0., signedDepth(sky, ship, depth));
  var distant = sky;`)
  return once(code, 'textureStore(outputImage, id, result);',
    'textureStore(outputImage, id, result);\n  textureStore(surfaceImage, id, auditSurface);')
}

export function coverTemporal(code) {
  const layout = '{ binding: 10, visibility, texture: {} },'
  code = once(code, layout, layout+"\n      { binding: 11, visibility, storageTexture: { format: 'rgba16float' } },")
  return once(code, 'f.output.texture!, f.emission]', 'f.output.texture!, f.emission, f.auditSurface]')
}

export function coverImages(code) {
  // The display bank releases its own attachments on resize and shutdown.
  const reference = 'resolveReference: filters.compareResolve ?'
  assert(!code.includes('Surface before clouds'), 'Already instrumented')
  return once(code, reference, "audit: bank.single('Surface before clouds', size, true),\n    "+reference)
}

export function coverPipeline(code) {
  assert(!code.includes('auditSurface'), 'Already instrumented')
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
