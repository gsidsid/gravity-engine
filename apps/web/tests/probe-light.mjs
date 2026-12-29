import { registerHooks } from 'node:module'
import '@babylonjs/core/Materials/materialPluginBase.js'

// The cube scheduler runs on the NullEngine with a real material list. The
// lighting pipeline only supplies current sunlight and receives the front cube.
const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.(ts|json|js)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
  load(url, context, next) {
    if (url.endsWith('/sandbox/light/pipeline.ts'))
      return { format: 'module', shortCircuit: true, source: 'export const pipelineOf = s => s.metadata?.light' }
    return next(url, context)
  },
})
const { createRadiance } = await import('../src/sandbox/view/radiance.ts').finally(() => hooks.deregister())

export function flightRadiance(scene, port) {
  scene.metadata ??= {}
  scene.metadata.light = { frame: { sun: { r: 2.6, g: 2.1, b: 1.8 }, shown: 1 } }
  return createRadiance(scene, port)
}
