import { Quaternion, Vector3, type Matrix } from '@babylonjs/core/Maths/math.vector.js'
import type { Scene } from '@babylonjs/core/scene.js'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import type { MeshInput, Model, Renderer, SceneObject } from 'raysynapse'
import type { Lens } from '../sandbox/vessel/navigation.ts'
import type { V } from '../sandbox/vessel/geometry.ts'
import { visibility } from '../sandbox/vessel/reveal.ts'

// One small mesh shared by every wing light, docking light and rotating
// beacon. Vertex alpha samples the measured centre, lens and outer halo.
// Drawing luminous glass in the native pass puts it behind obstructions,
// while leaving the housing in the shadow and reflection surveys.
export function lensMesh(): MeshInput {
  const sides = 12
  const positions = [0, 0, 0], colours = [1, 1, 1, 1], indices: number[] = []
  for (const radius of [.04, .08, .15, .25, .42, .7, 1]) {
    const d = radius * radius
    const intensity = .216 * Math.exp(-5.7 * d) + .41 * Math.exp(-33 * d) + 1.18 * Math.exp(-206 * d)
    const alpha = (intensity / 1.806) ** 2.2
    const start = positions.length / 3
    for (let i = 0; i < sides; i++) {
      const a = 2 * Math.PI * i / sides
      positions.push(radius * Math.cos(a), radius * Math.sin(a), 0)
      colours.push(1, 1, 1, alpha)
      const p = start + i, q = start + (i + 1) % sides
      if (start === 1) indices.push(0, p, q)
      else indices.push(p - sides, p, q, p - sides, q, q - sides)
    }
  }
  return {
    name: 'Navigation optics', positions, indices, colours,
    material: { unlit: true, doubleSided: true, blend: true, base: [0, 0, 0, 1] },
  }
}

interface Bulb {
  at: V | undefined
  radius: number
  tint: V
  flash: boolean
  gain: number
  draw?: SceneObject
}

const flights = new WeakMap<Scene, Navigation>()
export const navigationFor = (scene: Scene) => flights.get(scene)

export class Navigation {
  private readonly scene: Scene
  private readonly groups = new Set<{ parent: TransformNode; items: Bulb[]; pulse: number }>()
  private readonly turn = Quaternion.Identity()
  private readonly centre = Vector3.Zero()
  private model?: Model

  constructor(scene: Scene) {
    this.scene = scene
    flights.set(scene, this)
  }

  add(parent: TransformNode, lenses: Lens[]) {
    const channel = (n: number) => ((n & 255) / 255) ** 2.2
    const items: Bulb[] = lenses.map(([at, rgb, radius, flash]) => ({
      at, radius, flash: !!flash, gain: -1, tint: [channel(rgb >> 16), channel(rgb >> 8), channel(rgb)],
    }))
    const group = { parent, items, pulse: 0 }
    this.groups.add(group)
    return {
      update: (pulse: number) => { group.pulse = pulse },
      place(locate: (at: V) => V | undefined) {
        for (let i = 0; i < items.length; i++) items[i].at = locate(lenses[i][0])
      },
      dispose: () => {
        if (!this.groups.delete(group)) return
        for (const item of items) item.draw?.remove()
      },
    }
  }

  sync(renderer: Renderer, observer: Matrix, cut: boolean, near: number) {
    const m = observer.m
    Quaternion.FromRotationMatrixToRef(observer, this.turn)
    for (const { parent, items, pulse } of this.groups) {
      const reveal = parent.isEnabled() ? visibility(parent) : 0
      const world = reveal ? parent.computeWorldMatrix() : undefined
      for (const item of items) {
        const { at, radius, flash, tint } = item
        if (!at || !world) {
          if (item.draw?.visible) item.draw.visible = false
          continue
        }
        const p = this.centre
        Vector3.TransformCoordinatesFromFloatsToRef(at[0], at[1], at[2], world, p)
        const depth = (m[12] - p.x) * m[8] + (m[13] - p.y) * m[9] + (m[14] - p.z) * m[10]
        const ratio = Math.max(1, Math.abs(depth) * .009 / radius)
        const energy = (flash ? .57 + 1.53 * pulse : 1) * reveal
        const gain = Math.fround((1.806 * energy / ratio) ** 2.2)
        // The lifted billboard must still clear the actual flight near
        // plane when the native clip is held steady during a zoom.
        if (depth - radius * .18 <= near || gain < .0001) {
          if (item.draw?.visible) item.draw.visible = false
          continue
        }
        this.model ??= renderer.createMesh(lensMesh())
        const draw = item.draw ??= renderer.spawn(this.model, { pickable: false, weathers: false })
        // Lift off the bezel by the physical lens depth. Keep the screen
        // footprint bounded at long range as its brightness falls away.
        p.x += m[8] * radius * .18
        p.y += m[9] * radius * .18
        p.z += m[10] * radius * .18
        if (cut || !draw.visible) draw.teleport(p)
        else draw.position = p
        if (!draw.visible) draw.visible = true
        draw.rotation = this.turn
        const extent = radius * Math.min(3, ratio)
        if (extent !== draw.scale.x) draw.scale = extent
        if (gain !== item.gain) {
          draw.glow = [gain * tint[0], gain * tint[1], gain * tint[2]]
          item.gain = gain
        }
      }
    }
  }

  dispose() {
    // The native renderer is retired as a unit after its last submission.
    this.groups.clear()
    this.model = undefined
    flights.delete(this.scene)
  }
}
