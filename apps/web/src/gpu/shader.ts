import { Tools } from '@babylonjs/core/Misc/tools.js'
import type { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine.js'
type Stage = 'vertex' | 'fragment' | 'compute'
interface Compilers {
  glslang: { compileGLSL(source: string, stage: Stage): Uint32Array }
  twgsl: { convertSpirV2WGSL(code: Uint32Array): string }
}

declare global {
  interface Window {
    glslang: (path: string) => Promise<Compilers['glslang']>
    twgsl: (path: string) => Promise<Compilers['twgsl']>
  }
}

// The material library builds variants at runtime. Ship the two pinned WASM
// compilers alongside the application and share one instance across remounts.
let loading: Promise<Compilers> | undefined
async function load() {
  const { default: assets } = await import('./compilers.ts')
  const { glslangJS, glslangWasm, tintJS, tintWasm } = assets
  // Both Emscripten loaders declare a global Module factory. Start one
  // before loading the next so each gets the correct set of WASM imports.
  await Tools.LoadBabylonScriptAsync(glslangJS)
  const compiler = await window.glslang(glslangWasm)
  await Tools.LoadBabylonScriptAsync(tintJS)
  const tint = await window.twgsl(tintWasm)
  const stages = new WeakMap<Uint32Array, Stage>()
  const glslang = {
    compileGLSL(source: string, stage: Stage) {
      const binary = compiler.compileGLSL(source, stage)
      stages.set(binary, stage)
      return binary
    },
  }
  const twgsl = {
    convertSpirV2WGSL(binary: Uint32Array) {
      // Tint bundled with the material compiler predates these WGSL
      // reservations. Binding locations are numeric and stay unchanged.
      const code = tint.convertSpirV2WGSL(binary)
        .replace(/\b(from|meta|target|pass|trait|of|as|self|in|is|type|namespace|module|enum|match|ref|handle|move|yield|use|union|method|class|alignas|shared|external|active|common|unsafe|signed|unsigned|this|static|extern|mut|readonly|writeonly|filter)\b/g, 'material_$1')
        // Only erase annotations equal to WGSL's intrinsic array stride.
        .replace(/@stride\(16\) (?=array<vec[34]<)/g, '')
        .replace(/@stride\(64\) (?=array<mat4x4<)/g, '')
      const stage = stages.get(binary)
      if (!stage || !code.includes('@' + stage)) throw Error('No WGSL entry point for ' + stage)
      return 'diagnostic(off, derivative_uniformity);\n' + code
    },
  }
  return { glslang, twgsl }
}

const compilers = new WeakMap<WebGPUEngine, Compilers>()

export async function materialCompilers(engine: WebGPUEngine) {
  loading ??= load().catch(error => {
    loading = undefined
    throw error
  })
  const tools = await loading
  compilers.set(engine, tools)
  return tools
}

/** Compile a Vulkan shader with explicit resource bindings for a native GPU pipeline. */
export function compile(engine: WebGPUEngine, source: string, stage: Stage): string {
  const tools = compilers.get(engine)
  if (!tools) throw Error('This WebGPU device has no material compiler')
  return tools.twgsl.convertSpirV2WGSL(tools.glslang.compileGLSL(source, stage))
}
