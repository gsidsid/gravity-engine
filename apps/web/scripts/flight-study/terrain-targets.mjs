// Lab only. page.addInitScript(terrainTargets, mode) alongside recordRoute.
// Check __terrainTargets.draws in every run. Compare the matched frames
// with 'poison' first. Magenta surviving a pass disproves full overwrite.
export function terrainTargets(mode = 'invalidate') {
  if (!['baseline', 'invalidate', 'poison'].includes(mode)) throw Error('Unknown load probe')
  const stats = window.__terrainTargets = { mode, draws: {}, bytes: 0 }
  addEventListener('DOMContentLoaded', () => {
    const next = window.__afterFlightFrame
    if (typeof next !== 'function') throw Error('Load probe requires renderer fixture')
    let installed = false
    function attach({ scene, lumen }) {
      const gl = scene.getEngine()._gl, bind = lumen.bind
      // These draws cover the entire destination without blending or
      // discard. Never invalidate the default FBO, depth, a partial pass,
      // cloudsOver, or the opposite side of a history pair.
      const counts = new Map(Object.entries({
        trace: 3, gather: 3, smooth: 2, shade: 1, resolve: 1,
        shrink: 1, grow: 1, meter: 1,
      }))
      const lists = [1, 2, 3].map(n => Array.from({ length: n }, (_, i) => gl.COLOR_ATTACHMENT0 + i))
      const poison = new Float32Array([8, 0, 8, 1])
      lumen.bind = function (name, target) {
        const result = bind.call(this, name, target)
        const count = counts.get(name)
        if (!count) return result
        if (!target || (target.isMulti ? target.textures.length : 1) !== count)
          throw Error('Unexpected attachment count for ' + name)
        stats.draws[name] = (stats.draws[name] ?? 0) + 1
        stats.bytes += 8 * count * target.width * target.height
        if (mode === 'invalidate') gl.invalidateFramebuffer(gl.DRAW_FRAMEBUFFER, lists[count - 1])
        if (mode === 'poison') for (let i = 0; i < count; i++) gl.clearBufferfv(gl.COLOR, i, poison)
        return result
      }
    }
    Object.defineProperty(window, '__afterFlightFrame', {
      configurable: true, writable: true,
      value(f) {
        if (!installed) {
          attach(f)
          installed = true
        }
        return next(f)
      },
    })
  }, { once: true })
}
