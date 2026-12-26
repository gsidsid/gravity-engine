import type { Engine } from '@babylonjs/core/Engines/engine'
import type { WebGLPipelineContext } from '@babylonjs/core/Engines/WebGL/webGLPipelineContext'

/** Characters of source. Below this a shader is compiled within a frame or two. */
const small = 40000

/** The browser compiles shaders on as many threads as there are cores. A port
 * brings a dozen large ones at about the same time, and then no core is left for
 * the pictures. Once `drawing` is true, this starts a large shader only when few
 * others are at work, so that one core in four is busy with them. Babylon skips
 * what isn't compiled yet, as it does anyway. */
export function takeTurns(engine: Engine, drawing: () => boolean, cores = navigator.hardwareConcurrency || 4) {
  const gl = engine._gl
  const status = engine.getCaps().parallelShaderCompile?.COMPLETION_STATUS_KHR
  if (!status) return
  const most = Math.max(1, cores >> 2)
  const start = engine._preparePipelineContextAsync.bind(engine)
  const queue: { pipeline: WebGLPipelineContext; begin: () => void }[] = []
  let busy: WebGLPipelineContext[] = []
  const gone = (p: WebGLPipelineContext) => (p as unknown as { _isDisposed: boolean })._isDisposed
  // The answer for a deleted program is null.
  const compiles = (p: WebGLPipelineContext) =>
    !gone(p) && !!p.program && !!p.onCompiled && gl.getProgramParameter(p.program, status) === false

  engine._preparePipelineContextAsync = (context, vertex, fragment, ...rest) => {
    const pipeline = context as WebGLPipelineContext
    const begin = () => start(pipeline, vertex, fragment, ...rest)
    if (!pipeline.isParallelCompiled || vertex.length + fragment.length < small) return begin()
    queue.push({ pipeline, begin })
    advance()
  }
  function advance() {
    const free = !drawing()
    if (!free) busy = busy.filter(compiles)
    while (queue.length && (free || busy.length < most)) {
      const { pipeline, begin } = queue.shift()!
      if (gone(pipeline)) continue
      try {
        begin()
        busy.push(pipeline)
      } catch (e) {
        // Only when the context is lost, after which all shaders are asked for
        // again. The others must still get their turn.
        console.error(e)
      }
    }
  }
  engine.onBeginFrameObservable.add(() => {
    if (queue.length) advance()
  })
  // All shaders are asked for again after this.
  engine.onContextLostObservable.add(() => {
    queue.length = busy.length = 0
  })
}
