import assets from './compilers.ts'
import type { ShaderJob, ShaderReply, Stage } from './shader.ts'

type Tools = {
  glslang: (path: string) => Promise<{ compileGLSL(source: string, stage: Stage): Uint32Array }>
  twgsl: (path: string) => Promise<{ convertSpirV2WGSL(code: Uint32Array): string }>
}

// Both pinned loaders publish their factory on self. Loading the actual
// assets as separate ES modules gives each its own top-level 'var Module'.
// No script injection, eval, importScripts or compiler globals on the page.
async function load() {
  const scope = self as typeof self & Tools
  const { glslangJS, glslangWasm, tintJS, tintWasm } = assets
  await Promise.all([import(/* @vite-ignore */ glslangJS), import(/* @vite-ignore */ tintJS)])
  const [compiler, tint] = await Promise.all([scope.glslang(glslangWasm), scope.twgsl(tintWasm)])
  return (source: string, stage: Stage) => {
    const binary = compiler.compileGLSL(source, stage)
    const code = tint.convertSpirV2WGSL(binary)
      // Tint predates these WGSL reservations. Binding locations are numeric.
      .replace(/\b(from|meta|target|pass|trait|of|as|self|in|is|type|namespace|module|enum|match|ref|handle|move|yield|use|union|method|class|alignas|shared|external|active|common|unsafe|signed|unsigned|this|static|extern|mut|readonly|writeonly|filter)\b/g, 'material_$1')
      // Only erase annotations equal to WGSL's intrinsic array stride.
      .replace(/@stride\(16\) (?=array<vec[34]<)/g, '')
      .replace(/@stride\(64\) (?=array<mat4x4<)/g, '')
    if (!code.includes('@' + stage)) throw Error('No WGSL entry point for ' + stage)
    return 'diagnostic(off, derivative_uniformity);\n' + code
  }
}

const reply = (message: ShaderReply) => self.postMessage(message)
void load().then(translate => {
  self.onmessage = ({ data }: MessageEvent<ShaderJob>) => {
    const { id, source, stage } = data
    try {
      reply({ id, code: translate(source, stage) })
    } catch (error) {
      reply({ id, error: stage + ' shader translation failed: ' + String(error) })
    }
  }
  reply({ id: 0, code: '' })
}, error => reply({ id: 0, error: 'Flight shader compiler failed to start: ' + String(error) }))
