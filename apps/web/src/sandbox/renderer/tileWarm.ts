import type { Engine } from '@babylonjs/core/Engines/engine'
import type { Effect } from '@babylonjs/core/Materials/effect'
import type { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture'
import type { Scene } from '@babylonjs/core/scene'

// The synthetic contact mesh announces its real draw at onBeforeDraw.
// When an earlier cold variant took this frame it must try again later.
const busy = new WeakSet<Scene>()
export const terrainBusy = (scene: Scene) => busy.has(scene)
const staging = new WeakSet<Scene>()

// The port rehearses one material before clearing the main targets.
// On a virtual device the sea and terrain can also become ready on
// that same turn. Share one first draw across the three producers.
export function openingTurn(scene: Scene) {
  if (!staging.has(scene)) return true
  if (busy.has(scene)) return false
  busy.add(scene)
  return true
}

// A linked program can still be cold for a specific Metal attachment
// layout. Rehearse the first indexed triangle of an actual tile, after
// the draw adapter has selected its VAO, range and exact climate shader.
// Limit the first submission to a single pixel and a single new layout.
// The normal launch fence retires it before another hidden frame.
export function tileWarm(scene: Scene, engine: Engine) {
  // Only the virtual Apple device exhibited the repeated graphics process
  // exits on first use. Preserve the ordinary path on unknown renderers.
  if (engine.version !== 2 || !/ANGLE Metal Renderer: Apple Paravirtual device/i.test(engine.getGlInfo().renderer))
    return
  let main = new WeakSet<object>(), reflected = new WeakSet<object>()
  const restored = engine.onContextRestoredObservable.add(() => {
    main = new WeakSet()
    reflected = new WeakSet()
  })
  scene.onDisposeObservable.addOnce(() => restored.remove())
  let active = false, clipped = false, incomplete = false
  let cube: RenderTargetTexture | undefined
  let release: (() => boolean) | undefined

  // Never shorten a live reflection. Hold the write cube back and retry
  // all six faces if a tiled draw was shortened or a tile is still linking.
  function capture(target: RenderTargetTexture) {
    if (!active || scene._viewHistoryIsReadOnly || target === scene.metadata?.gravityRadiance ||
        !target.renderTarget?.isCube) return
    cube = target
    incomplete = false
    const check = target.customIsReadyFunction
    target.customIsReadyFunction = function (this: unknown, mesh, rate, preWarm) {
      // Same check as ObjectRenderer, including its separate readiness pass.
      const ready = check ? check.call(this, mesh, rate, preWarm) : mesh.isReady(!!preWarm || rate === 0)
      if (!ready && !preWarm && (mesh.name === 'Contact surface' ||
          (mesh.name.startsWith('Ground ') && mesh.material?.name === 'Mountain ecology'))) incomplete = true
      return ready
    }
    release = () => {
      target.customIsReadyFunction = check
      cube = undefined
      release = undefined
      // A missing shader alone must never hold the launch latch. Keep
      // the old observation and let the next capture retry the full cube.
      return incomplete
    }
    return release
  }

  function begin() {
    const camera = scene.activeCamera, gl = engine._gl
    if (!camera || camera.cameraRigMode || scene.activeCameras?.length ||
        scene._viewHistoryIsReadOnly || engine.getRenderingCanvas()?.dataset.launch !== 'preparing') return
    const draw = engine.drawElementsType
    let trial: { layouts: WeakSet<object>; program: object } | undefined
    let deferred = false
    active = true
    staging.add(scene)
    clipped = false
    engine.drawElementsType = (mode, start, count, instances) => {
      const target = engine._currentRenderTarget
      const layouts = cube && target === cube.renderTarget ? reflected :
        target?.isMulti && target.textures?.length === 5 &&
          engine.currentRenderPassId === camera.renderPassId ? main : undefined
      const effect = (engine as unknown as { _currentEffect?: Effect })._currentEffect
      // Identify the continuous ocean by its own bound uniforms. No
      // source, material or vertex layout changes on the ordinary path.
      const program = layouts && !instances && mode === 0 && count >= 3 && effect &&
        (/^#define (?:TILED|CONTACT_GROUND)\s*$/m.test(effect.defines) ||
          (effect.getUniform?.('seaState') && effect.getUniform?.('gustOrigin'))) &&
        effect.getPipelineContext()
      if (!layouts || !program || layouts.has(program))
        return draw.call(engine, mode, start, count, instances)
      // prepareLanding already submits a zero-area triangle. Keep its
      // remaining cube faces intact when it was the selected layout.
      if (count === 3 && trial?.program === program && trial.layouts === layouts)
        return draw.call(engine, mode, start, count, instances)
      if (!busy.has(scene)) {
        // Leave someone else's scissored render completely alone.
        if (gl.isEnabled(gl.SCISSOR_TEST)) return draw.call(engine, mode, start, count, instances)
        // A real cut tile may also have exactly one triangle. A draw
        // we count as complete must retain every one of its pixels.
        if (count > 3) engine.enableScissor(0, 0, 1, 1)
        try {
          // The contact rehearsal is a zero-area triangle embedded in an
          // otherwise complete city draw. Give its first use on each target
          // a separate submission without a readback or extra camera turn.
          const landing = count === 3 && /^#define CONTACT_GROUND\s*$/m.test(effect!.defines)
          if (landing) gl.flush()
          draw.call(engine, mode, start, 3)
          if (landing) gl.flush()
          // The actual contact grid can be the last cold program on the
          // cube, after the tiled variants. Its first reflected draw can
          // coincide with the first full pass over the plants. A synthetic
          // zero-area contact triangle does not need a whole frame.
          // Babylon runs the private observation before the main camera.
          // Yield the whole camera once per reflected program on a frame
          // that already needs a complete retry. The normal launch fence
          // retires this clipped frame without a synchronous wait.
          if (count > 3 && layouts === reflected && cube &&
              /^#define (?:TILED|CONTACT_GROUND)\s*$/m.test(effect!.defines) && scene.customRenderTargets.includes(cube) &&
              scene.activeCamera === camera && camera._skipRendering === false &&
              !camera.outputRenderTarget && !scene.customRenderFunction && !scene.frameGraph) {
            gl.flush()
            camera._skipRendering = true
            deferred = true
          }
          trial = { layouts, program }
          busy.add(scene)
        } finally {
          if (count > 3) engine.disableScissor()
        }
        if (count === 3) return
      }
      clipped = true
      if (layouts === reflected) incomplete = true
    }
    return () => {
      engine.drawElementsType = draw
      if (deferred) camera._skipRendering = false
      active = false
      staging.delete(scene)
      busy.delete(scene)
      release?.()
      if (trial && !gl.isContextLost()) trial.layouts.add(trial.program)
      return clipped
    }
  }
  return { begin, capture }
}
