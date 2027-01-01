import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js'
import { bathymetry } from '../src/sandbox/ocean/bathymetry.ts'
import { shoreSounding } from '../src/sandbox/ocean/swell.wgsl.ts'
import { below } from '../src/sandbox/land/footing.ts'
import { quads } from '../src/sandbox/land/tile.ts'

export async function compare(fixture) {
  const { scene, RawTexture, Constants, fragment } = fixture
  const material = new ShaderMaterial('Depth chart', scene, {})
  const root = new TransformNode('Shore', scene)
  const beds = bathymetry(scene, material, root)
  function chart(n, depth, span) {
    const axis = Float64Array.from({ length: n }, (_, i) => span * ((i / (n - 1)) ** 2 - 0.5))
    const vertices = new Float32Array(n * n * 4)
    for (let k = 0; k < vertices.length; k += 4) vertices[k] = 12 - depth
    return { east: axis, south: axis, vertices }
  }
  // One drawn tile of height 6, so unloaded neighbours exercise
  // the shelf fallback and the same triangle lies beyond its edge.
  const width = quads + 1
  const tile = new Float32Array(width * (below + 8))
  tile.fill(6, 0, width * width)
  tile[(below + 4) * width + 4] = 1
  const terrain = RawTexture.CreateRTexture(
    tile,
    width,
    below + 8,
    scene,
    false,
    false,
    Constants.TEXTURE_NEAREST_SAMPLINGMODE,
    Constants.TEXTURETYPE_FLOAT,
  )
  const fx = await fragment({
    width: 64,
    height: 64,
    outputs: ['rgba32float'],
    samplers: ['terrain', 'shelf', 'shallows'],
    uniforms: ['shelfBox', 'shallowsBox', 'shallowShelf', 'contactBand', 'shoreOrigin', 'seaLevel'],
    source:
      shoreSounding +
      `
      @fragment
      fn main(input: FragmentInputs) -> FragmentOutputs {
        let p = input.position.xy*12.-384.;
        let k = i32(input.position.x)+i32(input.position.y)*64;
        let box = uniforms.shelfBox;
        let n = i32(box.w);
        let u = (f32(k)+.5)/4096.;
        let cell = bedGrid(shelf,vec2f(u)-.5,vec4f(-.5,-.5,1.,box.w));
        let a = textureLoad(shelf,vec2i(k%n,n+k/n),0);
        let exact = min(vec2f(box.w-1.0001),mix(a.xz,a.yw,.5));
        fragmentOutputs.color = vec4f(shoreDepth(p),abs(cell-exact),1.);
      }`,
  })
  const out = []
  for (const [n, depth, contact] of [
    [5, 4, 0],
    [257, 4, 1],
    [353, 4, 2],
    [353, 53, 0],
  ]) {
    beds.set(chart(n, depth, 512), 12)
    beds.set(contact ? chart(257, 9, 128) : undefined, 12, true)
    const read = async (quick) => {
      fx.draw((e) => {
        e.setTexture('terrain', terrain)
        for (const key of ['shelf', 'shallows']) {
          e.setTexture(key, material._textures[key])
          e.setVector4(key + 'Box', material._vectors4[key + 'Box'])
        }
        e.setFloat('seaLevel', 12).setFloat('shallowShelf', quick).setFloat2('shoreOrigin', 0, 0)
        e.setFloat4('contactBand', -64, -64, contact === 2 ? 1 : 0, 0.5)
      })
      return fx.read()
    }
    const full = await read(0),
      quick = await read(material._floats.shallowShelf)
    const at = (x, y) => quick[4 * (32 + x + 64 * (32 + y))]
    let changed = 0,
      max = 0
    for (let k = 0; k < quick.length; k += 4) {
      if (quick[k] !== full[k] || quick[k + 3] !== 1) changed++
      max = Math.max(max, quick[k + 1], quick[k + 2])
    }
    out.push([changed, max, at(10, 10), at(-10, -10), at(25, 25), at(-25, -25), at(0, 0)])
  }
  fx.dispose()
  terrain.dispose()
  beds.dispose()
  material.dispose()
  root.dispose()
  return out
}
