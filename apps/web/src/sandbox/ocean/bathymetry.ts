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

export const bathymetrySource = `
uniform highp sampler2D shelf,shallows;
uniform vec4 shelfBox,shallowsBox;
uniform vec2 shoreOrigin;
// Chart coordinates name cells, never a blend between cells. While a new
// coast arrives only one of the two charts may have float texels. A load
// avoids a filtering sampler constraint across both arguments of depthHere.
vec4 fetchBed(texture2D bedTex,sampler bedFilter,vec2 at){
   return texelFetch(sampler2D(bedTex,bedFilter),ivec2(round(at)),0);
}
vec2 axisCell(float i,float n){return vec2(mod(i,n),n+floor(i/n));}
float depthHere(texture2D bedTex,sampler bedFilter,vec2 location,vec4 bounds){
   float n=bounds.w;
   vec2 a=clamp((location-bounds.xy)*bounds.z,0.,.999999)*${intervals}.;
   vec2 x=fetchBed(bedTex,bedFilter,axisCell(floor(a.x),n)).xy;
   vec2 z=fetchBed(bedTex,bedFilter,axisCell(floor(a.y),n)).zw;
   vec2 grid=min(vec2(n-1.0001),mix(vec2(x.x,z.x),vec2(x.y,z.y),fract(a)));
   vec4 h=fetchBed(bedTex,bedFilter,floor(grid));
   vec2 u=fract(grid);
   if(u.x+u.y<=1.)return h.x+(h.y-h.x)*u.x+(h.z-h.x)*u.y;
   return h.w+(h.y-h.w)*(1.-u.y)+(h.z-h.w)*(1.-u.x);
}
float edgeDistance(vec2 p,vec4 bounds){
   vec2 uv=(p-bounds.xy)*bounds.z;
   return .5-max(abs(uv.x-.5),abs(uv.y-.5));
}
float bedDepth(vec2 at){
   vec2 p=at+shoreOrigin;
   if(shelfBox.w==0.||edgeDistance(p,shelfBox)<=0.)return 100.;
   float base=depthHere(shelfTexture,shelfSampler,p,shelfBox);
   float rim=edgeDistance(p,shallowsBox);
   if(shallowsBox.w==0.||rim<=0.)return base;
   return mix(base,depthHere(shallowsTexture,shallowsSampler,p,shallowsBox),smoothstep(.0,.09,rim));
}
`
