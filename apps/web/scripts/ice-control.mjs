// Fixture only. Retain the real sea, camera, swell displacement, temperature,
// foam and all bindings. The live frame counter is always nonnegative, so
// the driver still compiles the ice code but no fragment takes this branch.
export const marker = 'icy>0.&&seaState.y<0.'
export function iceControl(source) {
  const start = 'if(icy>0.){\n    Pack pack=seeIce('
  if (source.split(start).length !== 2) throw Error('Cannot isolate the frozen ocean path')
  return source.replace(start, 'if(' + marker + '){\n    Pack pack=seeIce(')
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
