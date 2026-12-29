// Development fixture only. Vite constructs independent modules so both
// sides of a comparison share a device, camera, G-buffer and previous image.
// No variant switch, fallback pipeline or timestamp hook ships with the game.
import assert from 'node:assert/strict'

export const pathVariants = ['before', 'guide', 'powers', 'current', 'fused']

function once(code, text, value) {
  assert.equal(code.split(text).length, 2, 'Missing or ambiguous path fixture hook ' + text)
  return code.replace(text, () => value)
}

function section(code, start, end, value) {
  const a = code.indexOf(start), b = code.indexOf(end, a + 1)
  assert(a >= 0 && b > a, 'Missing path fixture section ' + start)
  return once(code, code.slice(a, b), value)
}

// Restore just the former operations. All four levels use exactly the
// production halo, bindings, weights, dispatches and half-float storage.
function wavelet(code, variant) {
  if (variant === 'before' || variant === 'powers') {
    code = once(code, "const skipSky = tiled ? 'if (g.z == 0.) { continue; }' : ''", "const skipSky = ''")
    code = once(code, "const sky = tiled ? '' :", "const sky = tiled ? 'textureStore(bounceOut, p, vec4f(0.)); textureStore(mirrorOut, p, vec4f(0.));' :")
  }
  if (variant === 'before' || variant === 'guide') {
    code = once(code, 'let angle = pow(cosine, 24.0);\n      let edge = angle *', 'let edge = pow(cosine, 24.0) *')
    code = section(code, '      if (glossy == 0.)', ' * edge * glossy * exp(',
      '      var v = k * pow(cosine, strength)')
  }
  return code
}

// In this study only, the trace dispatch also publishes the tile list.
// The return value comes from the actual path gates. No image estimate.
function trace(code) {
  code = once(code, 'fn tracePixel(p: vec2u) {', 'fn tracePixel(p: vec2u) -> bool {')
  const miss = 'storePath(p, vec4f(0.), vec4f(0.), vec4f(0.));\n    return;'
  assert.equal(code.split(miss).length, 3)
  code = code.replaceAll(miss, miss.replace('return;', 'return false;'))
  return once(code, 'min(depth, 65000.), sun));', 'min(depth, 65000.), sun));\n  return true;')
}

const fused = `const common = pathCamera + pathOutputs + pathMath + readTiles
const trace = pathCamera + pathInputs + pathOutputs + pathMath + publishTiles + tracePaths + \`
@group(0) @binding(16) var historyGuide: texture_storage_2d<rgba16float,write>;
var<workgroup> occupied: atomic<u32>;

@compute @workgroup_size(16,8)
fn trace(@builtin(workgroup_id) group: vec3u, @builtin(num_workgroups) groups: vec3u,
         @builtin(global_invocation_id) id: vec3u, @builtin(local_invocation_index) lane: u32) {
  if (all(id.xy < textureDimensions(guideOut))) {
    if (tracePixel(id.xy)) { atomicStore(&occupied, 1u); }
    else { textureStore(historyGuide, id.xy, vec4f(0.)); }
  }
  workgroupBarrier();
  if (lane == 0u && atomicLoad(&occupied) != 0u) { publishTile(group.xy, groups.x); }
}
\`

`

function combine(code) {
  code = section(code, 'const visibility = ', 'const gather = ', fused)
  code = once(code, '  classify: GPUBindGroup\n', '')
  code = once(code, 'classify: Kernel; ', '')
  code = once(code, "kernel('classify', visibility), ", '')
  code = once(code, '[classify, trace, gather, denoise]', '[trace, gather, denoise]')
  code = once(code, '{ classify, trace, gather, denoise }', '{ trace, gather, denoise }')
  code = section(code, '      const classify = bind(', '      const gather = bind(', '')
  code = once(code, 'return { classify, gather, filters }', 'return { gather, filters }')
  code = once(code, 'resource: this.sky }, ...images(13, raw),', 'resource: this.sky }, ...images(13, raw), ...images(16, [now[2]]),')
  return section(code, '      pass.setBindGroup(0, b.classify)', '      pass.setBindGroup(0, b.gather)', `
      if (extra?.stage === 'trace') throw Error('Measure the entire fused pass')
      pass.setBindGroup(0, b.trace)
      tiles.publish(pass, k.trace.pipeline, w, h)
`)
}

/** With no fixed variant, only tagged fixture imports are instrumented. */
export function pathControls(fixed) {
  if (fixed) assert(pathVariants.includes(fixed), 'Unknown path control ' + fixed)
  const seen = new Set()
  return {
    name: 'flight-path-controls', enforce: 'pre',
    transform(code, id) {
      const [file, query] = id.split('?')
      const variant = fixed || new URLSearchParams(query).get('pathProbe')
      if (!variant) return
      const path = file.replaceAll('\\', '/').split('/src/sandbox/light/')[1]
      if (!['paths.ts', 'wavelet.ts', 'trace.wgsl.ts'].includes(path)) return
      assert(pathVariants.includes(variant))
      seen.add(path)
      if (path === 'wavelet.ts') return wavelet(code, variant)
      if (path === 'trace.wgsl.ts') return variant === 'fused' ? trace(code) : code
      if (!fixed) {
        for (const module of ['wavelet.ts', 'trace.wgsl.ts'])
          code = once(code, "'./" + module + "'", "'./" + module + '?pathProbe=' + variant + "'")
        code = once(code, "label: 'Light • visible paths'", "label: 'Light • visible paths', timestampWrites: globalThis.__pathTimer?.()")
      }
      return variant === 'fused' ? combine(code) : code
    },
    buildEnd(error) {
      if (!error && fixed) for (const name of ['paths.ts', 'wavelet.ts', 'trace.wgsl.ts'])
        assert(seen.has(name), 'Missing path control ' + name)
    },
  }
}
