import type { Engine } from '@babylonjs/core/Engines/engine'
import type { InternalTexture } from '@babylonjs/core/Materials/Textures/internalTexture'

/** Keep the original RG8 body and RGBA32UI branch writes in order within
 * each texture. The caller must flush before publishing live slot links
 * and before handing either texture to another chart. No frame latency. */
export function woodStaging(engine: Engine, targets: readonly [InternalTexture, InternalTexture],
  report?: (writes: number, bytes: number, staged: boolean) => void) {
  const gl = engine._gl
  if (!gl || engine.webGLVersion < 2 || !gl.PIXEL_UNPACK_BUFFER) return
  const unpack = gl.PIXEL_UNPACK_BUFFER, texture = gl.TEXTURE_2D
  const limit = 1024 * 1024
  const bytes = new Uint8Array(limit)
  const queues: [number[], number[]] = [[], []]
  let end = 0, buffer: WebGLBuffer | null = null, stopped = false
  function clear() {
    end = queues[0].length = queues[1].length = 0
  }
  const lost = engine.onContextLostObservable.add(() => {
    buffer = null
    clear()
  })
  function flush() {
    if (!end) return
    const count = (queues[0].length + queues[1].length) / 5
    buffer ??= gl.createBuffer()
    if (buffer) {
      // This renderer otherwise uses client memory for texture uploads.
      // Keep the unpack buffer private to this synchronous operation.
      engine._unpackFlipY(false)
      gl.bindBuffer(unpack, buffer)
      try {
        gl.bufferData(unpack, bytes.subarray(0, end), gl.STREAM_DRAW)
        for (let i = 0; i < 2; i++) {
          const q = queues[i]
          if (!q.length) continue
          const format = i ? gl.RGBA_INTEGER : gl.RG, type = i ? gl.UNSIGNED_INT : gl.UNSIGNED_BYTE
          engine._bindTextureDirectly(texture, targets[i], true)
          try {
            for (let j = 0; j < q.length; j += 5)
              gl.texSubImage2D(texture, 0, q[j], q[j+1], q[j+2], q[j+3], format, type, q[j+4])
          } finally {
            engine._bindTextureDirectly(texture, null)
          }
        }
      } finally {
        gl.bindBuffer(unpack, null)
      }
    } else {
      for (let i = 0; i < 2; i++) {
        const q = queues[i]
        for (let j = 0; j < q.length; j += 5) {
          const at = q[j+4], n = q[j+2] * q[j+3]
          const pixels = i ? new Uint32Array(bytes.buffer, at, n * 4) : bytes.subarray(at, at + n * 2)
          engine.updateTextureData(targets[i], pixels, q[j], q[j+1], q[j+2], q[j+3])
        }
      }
    }
    report?.(count, end, !!buffer)
    clear()
  }
  function write(i: 0 | 1, data: Uint8Array | Uint32Array, x: number, y: number, w: number, h: number) {
    if (stopped) return
    const n = data.byteLength
    if (end + n > limit) flush()
    // Wood strips always have whole 32-bit words, including RG8 rows.
    if (n > limit || n !== w * h * (i ? 16 : 2) || (!i && w % 2)) {
      flush()
      engine.updateTextureData(targets[i], data, x, y, w, h)
      return
    }
    bytes.set(new Uint8Array(data.buffer, data.byteOffset, n), end)
    queues[i].push(x, y, w, h, end)
    end += n
  }
  function dispose() {
    if (stopped) return
    stopped = true
    lost.remove()
    clear()
    if (buffer) gl.deleteBuffer(buffer)
    buffer = null
  }
  return { write, flush, dispose }
}
