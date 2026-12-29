import { registerHooks } from 'node:module'
import { readFileSync } from 'node:fs'
import '@babylonjs/core/Materials/materialPluginBase.js'

// The cube scheduler runs on the NullEngine with a real material list. The
// lighting pipeline only supplies current sunlight and receives the front cube.
const load = {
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
}
const hooks = registerHooks(load)
const { createRadiance } = await import('../src/sandbox/view/radiance.ts').finally(() => hooks.deregister())

export async function observerFixture(name, control) {
  const file = new URL('../src/sandbox/view/radiance.ts', import.meta.url)
  const variant = file.href + '?' + name
  const hooks = registerHooks({ ...load, load(url, context, next) {
    if (url !== variant) return load.load(url, context, next)
    const source = control.transform(readFileSync(file, 'utf8'), file.pathname)
    return { format: 'module-typescript', shortCircuit: true, source }
  } })
  return (await import(variant).finally(() => hooks.deregister())).createRadiance
}

export function flightRadiance(scene, port, create = createRadiance) {
  scene.metadata ??= {}
  scene.metadata.light = { frame: { sun: { r: 2.6, g: 2.1, b: 1.8 }, shown: 1 } }
  return create(scene, port)
}
