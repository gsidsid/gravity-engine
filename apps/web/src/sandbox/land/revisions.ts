import type { Scene } from '@babylonjs/core/scene'

// A paused flight can still replace a parent tile with four children.
// The reflection capture and the film need to know which ground they saw.
const changed = new WeakMap<Scene, number>()

export function terrainChanged(scene: Scene) {
  changed.set(scene, scene.getFrameId())
}

export function terrainFrame(scene: Scene) {
  return changed.get(scene) ?? -1
}
