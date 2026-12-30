import { registerHooks } from 'node:module'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

export const root = new URL('../../../apps/web/src/sandbox/', import.meta.url)

// Match the project's Vite extensionless imports directly under Node 24.
// Load the actual Works, Shell and metalwork. Never construct a scene or upload.
registerHooks({
  resolve(spec, context, next) {
    if (spec.endsWith('.json')) return { ...next(spec,context), importAttributes: {type:'json'} }
    if (spec.startsWith('.') && context.parentURL?.startsWith(root.href)) {
      const url = new URL(spec, context.parentURL)
      for (const suffix of ['.ts','/index.ts','.js']) {
        if (existsSync(fileURLToPath(url) + suffix)) return { url: url.href + suffix, shortCircuit: true }
      }
    }
    if (spec.startsWith('@babylonjs/') && !spec.endsWith('.js')) {
      return next(spec + '.js',context)
    }
    return next(spec, context)
  }
})
export const { Works } = await import(new URL('port/kit.ts', root))
export async function library(path = 'index.ts') {
  return import(new URL('citykit/' + path, root))
}
