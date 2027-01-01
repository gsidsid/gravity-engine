import { Constants } from '@babylonjs/core/Engines/constants'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { Vector4 } from '@babylonjs/core/Maths/math.vector'
import type { Scene } from '@babylonjs/core/scene'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { coordinateIndex, type Elevations } from '../simulation/relief'

// Each texel packs a pair of triangles. Append the inverse nonuniform axis
// lookup to the same texture. No readback, per-frame resampling or extra
// camera. Heights are depths relative to chart datum, positive underwater.
const intervals = 4096
type Chart = { texture: RawTexture; window: Vector4; cells: Float32Array }

// Only the coarse chart needs this proof, once per change of landscape.
// The triangles interpolate convex combinations. Bound both ends and
// reserve 25 cm for f32 subtraction, products and sums at 32 km relief.
function shallowShelf({ vertices }: Elevations, mean: number) {
  for (let k = 0; k < vertices.length; k += 4) {
    const d = mean - vertices[k]
    if (!(d >= -32768 && d <= 29.75)) return false
  }
  return true
}

function seabed(scene: Scene, surface: Elevations, mean: number, previous?: Chart): Chart {
  const { east, south, vertices } = surface,
    n = east.length
  const width = east[n - 1] - east[0],
    height = south[n - 1] - south[0]
  const reuse = previous?.window.w === n
  const cells = reuse ? previous.cells : new Float32Array(4 * n * (n + Math.ceil(intervals / n)))
  for (let j = 0; j < n - 1; j++)
    for (let i = 0; i < n - 1; i++) {
      const k = (i + j * n) * 4
      cells[k] = mean - vertices[k]
      cells[k + 1] = mean - vertices[k + 4]
      cells[k + 2] = mean - vertices[k + 4 * n]
      cells[k + 3] = mean - vertices[k + 4 * n + 4]
    }
  let x = 0,
    z = 0
  for (let i = 0; i < intervals; i++) {
    const k = (n * n + i) * 4,
      t = (i + 1) / intervals
    cells[k] = x
    cells[k + 2] = z
    x = i + 1 === intervals ? n - 1 : coordinateIndex(east, east[0] + t * width)
    z = i + 1 === intervals ? n - 1 : coordinateIndex(south, south[0] + t * height)
    cells[k + 1] = x
    cells[k + 3] = z
  }
  // Moving contacts refill the same cells and inverse-axis lookup. The
  // unused final row and column of cells stay zero. RawTexture.update
  // keeps the latest buffer available for a graphics context restore.
  if (reuse) {
    previous.window.set(east[0], south[0], 1 / width, n)
    previous.texture.update(cells)
    return previous
  }
  const texture = RawTexture.CreateRGBATexture(
    cells,
    n,
    cells.length / (4 * n),
    scene,
    false,
    false,
    Texture.NEAREST_SAMPLINGMODE,
    Constants.TEXTURETYPE_FLOAT,
  )
  texture.name = 'Submerged terrain'
  texture.wrapU = texture.wrapV = Texture.CLAMP_ADDRESSMODE
  return { texture, cells, window: new Vector4(east[0], south[0], 1 / width, n) }
}

export function bathymetry(scene: Scene, water: ShaderMaterial, root: TransformNode) {
  // Keep the same float binding class when the contact survey arrives.
  const empty = RawTexture.CreateRGBATexture(new Float32Array(4), 1, 1, scene, false, false,
    Texture.NEAREST_SAMPLINGMODE, Constants.TEXTURETYPE_FLOAT)
  let coast: Chart | undefined, near: typeof coast
  let pending: { base: Elevations; mean: number } | undefined
  const none = new Vector4()
  function set(name: string, map?: Chart) {
    water.setTexture(name, map?.texture ?? empty)
    water.setVector4(name + 'Box', map?.window ?? none)
  }
  set('shelf')
  water.setFloat('shallowShelf', 0)
  set('shallows')
  function detailAt(base: Elevations | undefined, mean: number) {
    pending = undefined
    const next = base?.east.length ? seabed(scene, base, mean, near) : undefined
    set('shallows', next)
    if (near !== next) near?.texture.dispose()
    near = next
  }
  // The water is disabled between coasts, but the moving terrain still
  // sends full surveys. Bind the latest one synchronously on enable, before
  // any camera can draw the sheet. A release cancels the pending survey.
  const wake = root.onEnabledStateChangedObservable.add(enabled => {
    if (enabled && pending) detailAt(pending.base, pending.mean)
  })
  return {
    set(base: Elevations | undefined, mean: number, detail = false) {
      if (detail) {
        if (base?.east.length && !root.isEnabled(false)) pending = { base, mean }
        else detailAt(base, mean)
      } else {
        const next = base?.east.length ? seabed(scene, base, mean) : undefined
        set('shelf', next)
        water.setFloat('shallowShelf', base?.east.length && shallowShelf(base, mean) ? 1 : 0)
        coast?.texture.dispose()
        coast = next
      }
    },
    dispose() {
      wake.remove()
      pending = undefined
      empty.dispose()
      near?.texture.dispose()
      coast?.texture.dispose()
    },
  }
}

export const seabedSource = /* wgsl */ `
var shelf: texture_2d<f32>;
var shallows: texture_2d<f32>;
uniform shelfBox: vec4f;
uniform shallowsBox: vec4f;
uniform shoreOrigin: vec2f;

// Chart coordinates name cells, never a blend between cells. The same
// unfiltered inverse map locates the coast, shelf and contact triangles.
fn bedGrid(map: texture_2d<f32>, p: vec2f, bounds: vec4f) -> vec2f {
  let n = i32(bounds.w);
  let a = clamp((p-bounds.xy)*bounds.z,vec2f(0.),vec2f(.999999))*${intervals}.;
  let i = vec2i(a);
  // Move to the centre of each entry before dividing. For all 4096
  // entries the half-cell margin exceeds the f32 quotient error by
  // over two orders of magnitude, even on a non-power-of-two chart.
  let row = vec2i((vec2f(i)+.5)/bounds.w);
  let column = i-row*n;
  let x = textureLoad(map,vec2i(column.x,n+row.x),0).xy;
  let z = textureLoad(map,vec2i(column.y,n+row.y),0).zw;
  return min(vec2f(bounds.w-1.0001),mix(vec2f(x.x,z.x),vec2f(x.y,z.y),fract(a)));
}
fn depthHere(map: texture_2d<f32>, p: vec2f, bounds: vec4f) -> f32 {
  let grid = bedGrid(map,p,bounds);
  let h = textureLoad(map,vec2i(floor(grid)),0);
  let u = fract(grid);
  if (u.x+u.y<=1.) { return h.x+(h.y-h.x)*u.x+(h.z-h.x)*u.y; }
  return h.w+(h.y-h.w)*(1.-u.y)+(h.z-h.w)*(1.-u.x);
}
fn edgeDistance(p: vec2f, bounds: vec4f) -> f32 {
  let uv = abs((p-bounds.xy)*bounds.z-.5);
  return .5-max(uv.x,uv.y);
}
`
