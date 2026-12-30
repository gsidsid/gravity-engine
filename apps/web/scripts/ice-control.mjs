// Fixture only. Retain the real sea, camera, swell displacement, temperature,
// foam and all bindings. The live frame counter is always nonnegative, so
// the driver still compiles the ice code but no fragment takes this branch.
export const marker = 'uniforms.seaState.y<0.'
export function iceControl(source) {
  // seeIce uses derivatives, so its guard must be uniform across the quad.
  const start = 'uniforms.ice.x>0. || any(uniforms.ice.yz!=vec2f(0.))'
  if (source.split(start).length !== 2) throw Error('Cannot isolate the frozen ocean path')
  return source.replace(start, marker + ' && (' + start + ')')
}

export function recordIce(source) {
  const assignment = "water.setVector4('ice', frozen)"
  if (!source.includes('beat++ % 4096')) throw Error('Ice control requires a nonnegative frame counter')
  if (source.split(assignment).length !== 2) throw Error('No unique ice uniform')
  return source.replace(assignment, `
    if (globalThis.__commandTrace) globalThis.__commandTrace.iceControl = {
      skipPack: true, ice: frozen.asArray(), beat, at: performance.now(),
    }
    ${assignment}`)
}
