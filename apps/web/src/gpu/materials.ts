import { packVaryings } from './varyings.ts'
import { WebGPUShaderProcessorGLSL } from '@babylonjs/core/Engines/WebGPU/webgpuShaderProcessorsGLSL.js'

type Defines = Record<string, string>

// Assign one location per name, including any declarations inserted by
// material plugins after preprocessing the original source.
const declaration = /\b((?:flat\s+)?(?:uniform|varying|attribute))\s+(?:(?:highp|mediump|lowp)\s+)?(\w+)\s+([\w\s,[\]]+);/g

function split(line: string, process: (declaration: string) => string) {
  const expanded = line.replace(declaration, (_, kind, type, list: string) =>
    list.split(',').map(name => [kind, type, name.replace(/\s/g, '')].join(' ') + ';').join('\n'),
  )
  return expanded.split('\n').map(process).join('\n')
}

export class MaterialProcessor extends WebGPUShaderProcessorGLSL {
  // Otherwise the engine classifies a comma followed by a space as a
  // uniform block, before it gives uniformProcessor the declaration.
  readonly uniformRegexp = /^uniform\s+[^{};]+;/

  override attributeProcessor(line: string, defines: Defines) {
    return split(line, item => super.attributeProcessor(item, defines))
  }

  override varyingProcessor(line: string, fragment: boolean, defines: Defines) {
    return split(line, item => super.varyingProcessor(item, fragment, defines))
  }

  override uniformProcessor(line: string, fragment: boolean, defines: Defines) {
    return split(line, item => super.uniformProcessor(item, fragment, defines))
  }

  override finalizeShaders(vertex: string, fragment: string) {
    const { vertexCode, fragmentCode } = super.finalizeShaders(vertex, fragment)
    return packVaryings(vertexCode, fragmentCode)
  }

  override postProcessor(...args: Parameters<WebGPUShaderProcessorGLSL['postProcessor']>) {
    const [code, , fragment] = args
    // The processor appends the render-target Y correction at the end of
    // main. Keep it reachable when a vertex takes an early visibility exit.
    if (!fragment && /\bvoid\s+main\s*\([^)]*\)[^]*\breturn\s*;/.test(code)) {
      args[0] = code.replace(/\bvoid\s+main\s*\(/, 'void positionVertex(')
      args[0] += '\nvoid main() { positionVertex(); }\n'
    }
    return super.postProcessor(...args)
  }
}
