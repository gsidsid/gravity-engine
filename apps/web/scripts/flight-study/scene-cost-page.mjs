// Serialized immediately after installMatrix. The first frame of every
// pass and all inter-pass warmups render normally, even on the deep cuts.
export function installSceneCost(plan) {
  let row, cut, installed, phase = false, dispatch = false, evaluating = false
  function install({scene, camera, lumen}) {
    const manager = scene.renderingManager, engine = scene.getEngine(), gl = engine._gl
    const mesh = scene.meshes.find(m => m.getClassName() === 'Mesh' && m.subMeshes?.length)
    const mp = Object.getPrototypeOf(mesh), sp = Object.getPrototypeOf(mesh.subMeshes[0])
    const world = mp.computeWorldMatrix, render = sp.render
    const submit = manager.render, evaluate = scene._evaluateActiveMeshes
    if (![world, render, submit, evaluate].every(f => typeof f === 'function')) throw Error('Missing Babylon hook')
    const pilot = () => row && scene.activeCamera === camera && !scene.metadata?.portCapture
    // Enclose both the deferred pipeline and its end-of-phase lighting
    // fallback. Outside this interval keep real surface baking and uploads.
    scene.onBeforeDrawPhaseObservable.add(() => {
      if (!pilot()) return
      phase = true
      row.phases++
    }, -1, true)
    scene.onAfterDrawPhaseObservable.add(() => { phase = false })
    for (const name of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced','drawRangeElements']) {
      const draw = gl[name]
      if (typeof draw !== 'function') throw Error('Missing ' + name)
      gl[name] = function() {
        if (phase) {
          row.draws++
          if (dispatch) row.managerDraws++
          if (cut.blank) { row.suppressed++; return }
        }
        return draw.apply(this, arguments)
      }
    }
    sp.render = function(alpha) {
      if (dispatch) {
        row.submeshes++
        if (cut.parts) { row.omitted++; return }
      }
      return render.call(this, alpha)
    }
    manager.render = function() {
      if (!phase || !lumen.drawing || engine._currentRenderTarget !== lumen.targets?.main)
        return submit.apply(this, arguments)
      row.managers++
      if (cut.queue) { row.bypassed++; return }
      dispatch = true
      try { return submit.apply(this, arguments) }
      finally { dispatch = false }
    }
    // An intentionally stale transform probe. Skip normal mesh calls only
    // during evaluation, never forced, camera, chart or parent-node updates.
    // The culling result can change. Later users can still pay the full cost.
    mp.computeWorldMatrix = function(force, camera) {
      if (evaluating && !force) {
        row.world++
        if (cut.world && this._worldMatrix) { row.reused++; return this._worldMatrix }
      }
      return world.call(this, force, camera)
    }
    const empty = {data: [], length: 0}
    scene._evaluateActiveMeshes = function() {
      if (!pilot()) return evaluate.apply(this, arguments)
      row.evaluations++
      const source = scene.getActiveMeshCandidates
      // Displace the one-shot candidate provider for exactly one main
      // evaluation. Leave all resets and pre/post observers in Babylon.
      if (cut.empty) scene.getActiveMeshCandidates = () => { row.emptied++; return empty }
      evaluating = true
      try { return evaluate.apply(this, arguments) }
      finally {
        evaluating = false
        if (cut.empty) scene.getActiveMeshCandidates = source
      }
    }
    installed = true
  }
  const link = (name, wrap) => {
    const hook = Object.getOwnPropertyDescriptor(window, name), next = hook.get()
    Object.defineProperty(window, name, {...hook, get: () => wrap(next)})
  }
  link('__beforeFlightFrame', next => (...args) => {
    const sample = next(...args), log = window.__routeLog
    if (sample && log?.frames.length && !log.done) {
      if (!installed || row || phase || dispatch || evaluating) throw Error('Unclean scene probe entry')
      cut = plan[log.sequence]
      row = {phases:0, managers:0, bypassed:0, submeshes:0, omitted:0, draws:0,
        managerDraws:0, suppressed:0, evaluations:0, world:0, reused:0, emptied:0}
    }
    return sample
  })
  link('__afterFlightFrame', next => f => {
    if (!installed && f.canvas.dataset.state === 'ready' && f.surface && f.lumen) install(f)
    const log = window.__routeLog, n = log?.frames.length
    const out = next(f)
    if (row && log.frames.length === n + 1) log.frames.at(-1).sceneCost = row
    row = cut = undefined
    return out
  })
}
