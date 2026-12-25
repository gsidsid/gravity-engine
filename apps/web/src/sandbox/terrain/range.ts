import type { Scene } from '@babylonjs/core/scene'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { PortFinish } from '../port/finish'
import type { Flux } from '../port/irradiance'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { scatterBasalt, span, occlusion } from './talus'
import { basin } from './pad'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { blend, sample } from './height'
import { landingRange } from '../simulation/relief'

export { heightAt, noise } from './height'

// Cast the baked sunlight through the same oxidised bedrock and fine
// windblown sand that coat the basin. All coordinates are metres measured
// from the test pad so the details survive changes to the scene origin.
const rock = String.raw`
{
  vec3 p=siteP;
  float footprint=max(.01,length(fwidth(p)));
  float distanceM=distance(vEyePosition.xyz,vPositionW);
  vec2 q=mat2(.851,.526,-.526,.851)*p.xz;
  float ridge=siteNoise(q*vec2(.00329,.00848));
  float dirt=siteNoise(q*.079+ridge*5.91);
  float fracture=siteNoise(p.xz*.286+3.1*dirt);
  float grit=siteNoise(p.xz*2.171+fracture);
  float dry=siteNoise(q*.026+vec2(fracture,dirt));
  float sunward=clamp(dot(normalW,normalize(vec3(.55,.68,-.48))),0.,1.);
  float height=p.y+33.*ridge+21.*dry+8.*dirt;
  float grade=smoothstep(.025,.286,1.-abs(normalW.y));
  float seam=siteNoise(vec2(.036*q.x,.108*height)+ridge);
  float cleft=smoothstep(.51,.92,seam)*grade;
  float shelf=siteNoise(vec2(.00281*q.y,.021*height));
  float scarp=mix(.91,1.14,shelf)-.42*cleft;
  vec3 dust=mix(vec3(.774,.713,.657),vec3(1.057,.976,.871),dry);
  vec3 mineral=mix(vec3(.584,.713,.763),vec3(.861,.904,.953),ridge);
  vec2 yard=abs(p.xz)-vec2(97.,91.);
  float margin=length(max(yard,vec2(0.)))+min(max(yard.x,yard.y),0.)-26.;
  float shoulder=max(abs(p.x)-17.,abs(p.z)-656.);
  float verge=1.-smoothstep(-6.,13.+11.*dry,min(margin,shoulder)+4.77*dirt+3.51*fracture);
  float gravel=.186*(dirt-.51)+.231*(fracture-.49)+.18*(grit-.5);
  float traces=siteNoise(q*vec2(.037,.019)+vec2(.39*ridge,.14*dry))-.5;
  float erosion=siteNoise(p.xz*.0048+ridge*vec2(-1.7,2.8));
  color.rgb*=mix(dust,mineral,grade)*scarp;
  color.rgb*=1.+gravel*(1.-smoothstep(.31,1.8,footprint))+.17*traces+.27*(erosion-.5);
  color.rgb*=.69+.28*sunward;
  color.rgb*=mix(vec3(1.),vec3(.636,.735,.87),verge*(.613+.344*grit));
  float haze=1.-exp(-distanceM*(.000106+.000048*ridge));
  color.rgb=mix(color.rgb,vec3(.657,.676,.704),haze);
}`

const sediment = [0.677, 0.56, 0.454, 1]
export function range(scene: Scene, root: TransformNode, flux: Flux) {
  // Continuous nonuniform grid avoids seams between near ground and ridges.
  const { east, south, vertices } = landingRange().base
  const n = east.length
  const pos = new Float32Array(n * n * 3),
    normal = new Float32Array(n * n * 3)
  const uv = new Float32Array(n * n * 2),
    colors = new Float32Array(n * n * 4),
    tri: number[] = []
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = j * n + i,
        x = east[i],
        z = south[j]
      pos.set([x, vertices[4 * k], z], k * 3)
      uv.set([0.5 + x / span, 0.5 + z / span], 2 * k)
      if (i < n - 1 && j < n - 1) tri.push(k, k + 1, k + n, k + n, k + 1, k + n + 1)
    }
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = j * n + i,
        x = pos[k * 3],
        h = pos[k * 3 + 1],
        z = pos[k * 3 + 2]
      const a = 3 * (k - (i ? 1 : 0)),
        b = 3 * (k + (i < n - 1 ? 1 : 0)),
        c = 3 * (k - (j ? n : 0)),
        d = 3 * (k + (j < n - 1 ? n : 0))
      const nx = (pos[a + 1] - pos[b + 1]) / (pos[b] - pos[a])
      const nz = (pos[c + 1] - pos[d + 1]) / (pos[d + 2] - pos[c + 2])
      // Sediment conceals the bedding where the raw triangles emerge
      // from the datum. Blend tangent and albedo without moving any vertex.
      const bedrock = blend(h / 38),
        relief = blend(h / 8)
      const len = Math.hypot(nx * relief, 1, nz * relief)
      normal.set([(nx * relief) / len, 1 / len, (nz * relief) / len], k * 3)
      const bed = sample(x / 107, z / 53)
      const iron = sample(x / 623 + 7, z / 416)
      const strata = sample(x / 188 + 4, (h + z * 0.033) / 37)
      const stone = blend((len - 1) * 3.6 + 0.61 * strata)
      const light = 0.91 + 0.18 * bed + 0.15 * strata - 0.18 * stone
      colors.set(
        [
          sediment[0] * (1 - bedrock) + (0.7 + 0.127 * iron - 0.183 * stone) * light * bedrock,
          sediment[1] * (1 - bedrock) + (0.531 + 0.089 * bed - 0.116 * stone) * light * bedrock,
          sediment[2] * (1 - bedrock) + (0.391 + 0.107 * (1 - iron) - 0.047 * stone) * light * bedrock,
          1,
        ],
        k * 4,
      )
    }
  const earth = new Mesh('Range • alluvial basin', scene)
  earth.setVerticesData('position', pos)
  earth.setVerticesData('normal', normal)
  earth.setVerticesData('color', colors)
  earth.setIndices(tri)
  earth.setVerticesData('uv', uv)
  const ground = new StandardMaterial('Range • iron-rich soil', scene)
  const basalt = scatterBasalt()
  const mask = occlusion(basalt.anchors)
  const contacts = RawTexture.CreateRGBATexture(mask.pixels, mask.n, mask.n, scene, true, false)
  contacts.name = 'Caldera • basin contact'
  contacts.wrapU = contacts.wrapV = Texture.CLAMP_ADDRESSMODE
  ground.diffuseTexture = contacts
  new PortFinish(ground, 'deck', { ...flux, site: { ...flux.site!, deck: rock } })
  ground.specularColor = new Color3(0.018, 0.012, 0.009)
  earth.material = ground
  earth.parent = root
  earth.isPickable = false
  // The contact solver clips negative survey facets at the spherical
  // datum. Draw the same cap under the original untouched triangles.
  const cap = new Mesh('Caldera • dry lake bed', scene)
  const { positions, indices } = basin(-east[0])
  cap.setVerticesData('position', positions)
  const count = positions.length / 3
  cap.setVerticesData('normal', Array(count).fill([0, 1, 0]).flat())
  cap.setVerticesData('color', Array(count).fill(sediment).flat())
  cap.setVerticesData(
    'uv',
    positions.filter((_, i) => i % 3 !== 1).map((x) => 0.5 + x / span),
  )
  cap.setIndices(indices)
  cap.parent = root
  cap.material = ground
  cap.isPickable = false
  const rockMesh = new Mesh('Caldera • basalt launch facilities', scene)
  rockMesh.setVerticesData('position', basalt.positions)
  rockMesh.setVerticesData('normal', basalt.normals)
  rockMesh.setVerticesData('uv', new Float32Array((basalt.positions.length / 3) * 2))
  rockMesh.setVerticesData('color', basalt.colors)
  rockMesh.setIndices(basalt.indices)
  rockMesh.parent = root
  rockMesh.material = ground
  rockMesh.isPickable = false
  return ground
}
