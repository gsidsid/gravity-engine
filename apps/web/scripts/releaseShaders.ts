import type { Plugin } from 'vite'

// Babylon imports two backend-specific modules for every stock material.
// Only intercept *dynamic* GLSL loads. Keep static side effects intact and
// make an unexpected attempt to select a different backend fail explicitly.
const unavailable = '\0gravity:unsupported-shader-language'

export function releaseShaders(): Plugin {
  return {
    name: 'flight:wgsl',
    apply: 'build',
    enforce: 'pre',
    resolveDynamicImport(source, importer) {
      if (typeof source === 'string' && importer?.includes('/@babylonjs/core/') &&
          /^(?:\.\.\/)+Shaders\/.+\.js$/.test(source)) return unavailable
    },
    load(id) {
      if (id === unavailable) return 'throw new Error("This renderer only supports WGSL")'
    },
  }
}
