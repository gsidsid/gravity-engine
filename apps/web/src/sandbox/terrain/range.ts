import type { Scene } from '@babylonjs/core/scene'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Apron } from '../port/apron/material.ts'
import type { Flux } from '../port/irradiance'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { scatterBasalt, span, occlusion } from './talus'
import { basin } from './pad'
import { blend, sample } from './height'
import { landingRange } from '../simulation/relief'

export { heightAt, noise } from './height'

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
  const basalt = scatterBasalt()
  const mask = occlusion(basalt.anchors)
  const contacts = RawTexture.CreateRGBATexture(mask.pixels, mask.n, mask.n, scene, true, false)
  contacts.name = 'Caldera • basin contact'
  contacts.wrapU = contacts.wrapV = Texture.CLAMP_ADDRESSMODE
  const ground = new Apron('Range • iron-rich soil',scene,flux,contacts,{kind:'BASALT'})
  ground.onDisposeObservable.addOnce(()=>contacts.dispose())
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
