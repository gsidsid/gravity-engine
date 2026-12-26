import type { Scene } from '@babylonjs/core/scene'
import type { Effect } from '@babylonjs/core/Materials/effect'

export const liftUniforms = [
  'inverseProjection',
  'packedFlow',
  'phaseShift',
  'cameraToLift',
  'eye',
  'jets',
  'foreJets',
  'belly',
  'clearanceM',
  'clipRange',
  'extent',
  'sun',
  'thrust',
  'nozzles',
  'ducts',
  'room',
  'shutter',
  'seams',
  'rails',
  'drift',
  'advection',
  'airflow',
  'settling',
  'warning',
]

// In deferred light the camera post-process chain is bypassed. Feed the
// same moving room into the depth-aware atmosphere before reconstruction.
type Deck = { active: () => boolean; apply: (effect: Effect) => void }
const receivers = new WeakMap<Scene, Deck>()
export function registerDeck(scene: Scene, deck: Deck) {
  receivers.set(scene, deck)
  return () => {
    if (receivers.get(scene) === deck) receivers.delete(scene)
  }
}
export function deckFor(scene: Scene) {
  const deck = receivers.get(scene)
  return deck?.active() ? deck : undefined
}
