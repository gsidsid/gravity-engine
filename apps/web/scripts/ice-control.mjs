// Fixture only. Retain the real sea, camera, swell displacement, temperature,
// foam and all bindings. The live frame counter is always nonnegative, so
// the driver still compiles the ice code but no fragment takes this branch.
export const marker = 'icy>0.&&seaState.y<0.'
export const firstMarker = 'float packRim=0.;'

// Keep the shared water slope derivatives and the underwater exit together.
// Only open leads need the subsequent foam, refraction and wet-bed work.
export function packFirst(source) {
  const before = source.indexOf('  // Lean a face')
  const pack = source.indexOf('  if(icy>0.){\n    Pack pack=seeIce(')
  const rim = source.indexOf('    // Under the rim', pack)
  const end = source.indexOf('  // The last centimetres', rim)
  if (!(before > 0 && pack > before && rim > pack && end > rim)) throw Error('Cannot isolate the opaque ice result')
  return source.slice(0, before) + '  ' + firstMarker + '\n' + source.slice(pack, rim) +
    '    packRim=pack.under;\n  }\n' + source.slice(before, pack) + '  if(icy>0.){\n' +
    source.slice(rim, end).replaceAll('pack.under', 'packRim') + source.slice(end)
}

export function iceControl(source) {
  const start = 'if(icy>0.){\n    Pack pack=seeIce('
  if (source.split(start).length !== 2) throw Error('Cannot isolate the frozen ocean path')
  return source.replace(start, 'if(' + marker + '){\n    Pack pack=seeIce(')
}

export function recordIce(source, first = false) {
  const assignment = "water.setVector4('ice', frozen)"
  if (!source.includes('beat++ % 4096')) throw Error('Ice control requires a nonnegative frame counter')
  if (source.split(assignment).length !== 2) throw Error('No unique ice uniform')
  return source.replace(assignment, `
    if (globalThis.__commandTrace) globalThis.__commandTrace.iceControl = {
      skipPack: ${!first}, packFirst: ${first}, ice: frozen.asArray(), beat, at: performance.now(),
    }
    ${assignment}`)
}
