import { Matrix } from '@babylonjs/core/Maths/math.vector.js'
import type { Scene } from '@babylonjs/core/scene.js'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import type { Effect } from '@babylonjs/core/Materials/effect.js'
import type { PortTheme } from '../../berths/reserve.ts'
import { RADIUS } from '../../simulation/body.ts'
import type { StreetOutlook } from '../tenants/returnsOutlook'

export const capacity = 14
type Eye = {x:number;y:number;z:number}

// The reflection contains both sides of the road, including the one
// behind the observer. Keep a small set of oriented envelopes from the
// same street index that supplies the shop glass. No second spatial index,
// geometry upload, cubemap render or dependence on view direction.
export class StreetFaces {
  private readonly score = new Float32Array(capacity)
  readonly rows = new Float32Array(8 * capacity)
  count = 0
  // Taper the last row before a nearer one displaces it. The ranking
  // distance is at most the physical distance from the lens to that wall.
  get range() { return Math.max(.5, Math.min(123, Math.sqrt(this.score[capacity - 1]))) }
  private x = Infinity
  private y = Infinity
  private z = Infinity

  update(eye:Eye, nearby?:StreetOutlook['nearby']) {
    if (!nearby) {
      this.count = 0
      this.x = Infinity
      return
    }
    const {x,y,z} = eye
    if ((x-this.x)**2 + (z-this.z)**2 + (y-this.y)**2 < 2.25) return
    this.x = x
    this.y = y
    this.z = z
    this.count = 0
    const {rows,score} = this
    score.fill(Infinity)
    for (const [a,b,u,v,floor,h,c,s] of nearby(x,z)) {
      if (u < 2 || v < 2 || h < 3.5) continue
      const dx = Math.max(0,Math.abs(c*(x-a)-s*(z-b))-u)
      const dz = Math.max(0,Math.abs(c*(z-b)+s*(x-a))-v)
      const dy = Math.max(0,floor-y,y-floor-h)
      const d2 = dx*dx + dz*dz + dy*dy
      if (d2 > 124**2) continue
      // Rank by distance with a modest bias towards tall walls instead of
      // allowing kiosks at an intersection to evict the whole skyline.
      const rank = d2 / (1 + .009*Math.min(h,130))
      let j = capacity-1
      if (rank >= score[j]) continue
      while (j && rank < score[j-1]) j--
      if (j < capacity-1) {
        rows.copyWithin(8*(j+1),8*j,8*(capacity-1))
        score.copyWithin(j+1,j,capacity-1)
      }
      score[j] = rank
      const k = 8*j
      rows[k]=a
      rows[k+1]=b
      rows[k+2]=c
      rows[k+3]=s
      rows[k+4]=u
      rows[k+5]=v
      rows[k+6]=floor
      rows[k+7]=floor+h
      if (this.count < capacity) this.count++
    }
  }
}

type District = { root: TransformNode; faces: StreetFaces; oxide: number; inverse: Matrix }
const districts = new WeakMap<Scene, Set<District>>()

/** Share the shopfront survey, including retired plots. A previous
 * capital may still be visible while a new one is being prepared. */
export function streetMirrors(root: TransformNode, theme: PortTheme, nearby?: StreetOutlook['nearby']) {
  const scene = root.getScene()
  let group = districts.get(scene)
  if (!group) districts.set(scene, group = new Set())
  const faces = new StreetFaces()
  const oxide = theme === 'badlands' ? .94 : theme === 'ice' ? .08 : .39
  const district = { root, faces, oxide, inverse: Matrix.Identity() }
  group.add(district)
  const dispose = () => group.delete(district)
  root.onDisposeObservable.addOnce(dispose)
  return { update: (eye: Eye) => faces.update(eye, nearby), dispose }
}

export function streetCoat(scene: Scene, share: number) {
  const group = districts.get(scene)
  if (!group || share <= .01) return
  for (const entry of group) if (entry.faces.count && entry.root.isEnabled()) return entry
}

export function bindStreet(effect: Effect, district: District, share: number) {
  const { root, inverse, faces, oxide } = district
  root.computeWorldMatrix().invertToRef(inverse)
  effect.setMatrix('blockFrame', inverse)
  effect.setFloatArray4('blockRow', faces.rows)
  effect.setFloat4('blockField', faces.count, .5 / RADIUS, oxide, faces.range)
  effect.setFloat('blockShare', share)
}
