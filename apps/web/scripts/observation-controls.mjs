import assert from 'node:assert/strict'

function once(source, from, to) {
  assert.equal(source.split(from).length, 2, 'Missing or ambiguous observation hook ' + from)
  return source.replace(from, () => to)
}

// The generated game owns exactly one observation policy. No runtime branch,
// synthetic readiness or changes to the flight, camera or lighting pass.
export function probeControls(mode) {
  assert(['none','sky','hold'].includes(mode), 'Choose --probe-control none, sky or hold')
  const marker = 'flight-probe-' + mode
  const start = 'export function createRadiance(scene:Scene,station:TransformNode){'
  return {
    name: 'observation-control', enforce: 'pre',
    transform(source, id) {
      if (!id.replaceAll('\\','/').endsWith('/src/sandbox/view/radiance.ts')) return
      const mark = `scene.getEngine().getRenderingCanvas().dataset.probeControl='${marker}'`
      const code = once(source, start, start + '\n ' + mark)
      if (mode === 'none') {
        // All real consumers see an absent probe, including hull, cockpit,
        // terminal glazing and indirect illumination. No cube allocation.
        return `export function createRadiance(scene){
          ${mark}
          scene.metadata??={}
          scene.metadata.gravityRadianceTarget='none'
          return {update(){},staging:false,dispose(){delete scene.metadata.gravityRadianceTarget}}
        }`
      }
      if (mode === 'sky') {
        // Keep the same sky, lens, resolution and mip generator. A zero-area
        // landing layout still has to warm behind the startup cover.
        return once(code, '   append(list,station)\n   if(ground&&ground!==station)append(list,ground)', `
   if(ground&&needsLandingCapture(ground)){
     const trial=ground.getChildMeshes().find(m=>m.name==='Landing shader trial'&&m.isEnabled())
     if(!trial)throw Error('Missing observation trial')
     list.push(trial)
   }`)
      }
      // Isolate steady-state cost with one genuinely complete lit world.
      // Finish pending work. This control intentionally becomes stale.
      const preparing = "   const preparing=flags?.launch==='preparing'"
      return once(code, preparing, preparing + `
   if(!preparing&&warmed&&!staging&&!write.field.pending&&scene.metadata.gravityRadiance?.isReady()){
     off()
     return
   }`)
    },
    generateBundle(_, bundle) {
      assert(Object.values(bundle).some(chunk => chunk.code?.includes(marker)),
        'Build omitted observation control ' + mode)
    },
  }
}
