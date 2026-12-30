import type { Lens } from './raster.ts'

export type Scale = 'native' | 'percent67'

/** Match the native reconstruction sizes instead of resampling one
 * adaptive grid into another. Never lower a 720p view or jump back and
 * forth on a small budget adjustment. */
export function selectScale(width: number, height: number, budget: number, previous: Scale): Scale {
  if (width * height * .67 * .67 < 1280 * 720) return 'native'
  return budget < width * (previous === 'native' ? .81 : .94) ? 'percent67' : 'native'
}

// Layout of engine/device/shaders/constants.slang at db56dccc. The caller
// lends its upload for this call only. Never keep a view into growing Wasm
// memory. In particular the two axes have opposite signs on Babylon RTTs.
export function readLens(lens: Lens, bytes: Uint8Array, offset: number, size: number) {
  if (size !== 1024) throw Error('Unexpected RaySynapse frame layout')
  const f = new Float32Array(bytes.buffer, bytes.byteOffset + offset, 120)
  const width = f[88], height = f[89], jx = f[108], jy = -f[109]
  if (!(width >= 1 && height >= 1 && Number.isInteger(width) && Number.isInteger(height) &&
      Math.abs(width * jx) <= .501 && Math.abs(height * jy) <= .501 && f[119] > 0 && Number.isFinite(f[119])))
    throw Error('Invalid RaySynapse camera constants')
  lens.width = width
  lens.height = height
  lens.jx = jx
  lens.jy = jy
  lens.phase = f[101]
  lens.preExposure = f[119]
}
