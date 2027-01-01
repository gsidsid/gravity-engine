import type { Scene } from '@babylonjs/core/scene'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import type { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'

// Feed the very same textures to the housing shader. No canvas readback,
// screen capture, extra render pass or CPU-side exposure estimate.
type Source = 'instrumentsLight' | 'maneuverLight'
type Circuit = {
  materials: ShaderMaterial[]
  dark: RawTexture
  connected: Partial<Record<Source, DynamicTexture>>
}
const active = new WeakMap<TransformNode, Circuit>()
export function connectDeck(root: TransformNode, scene: Scene, materials: ShaderMaterial[]) {
  const dark = RawTexture.CreateRGBATexture(new Uint8Array(4), 1, 1, scene, false, false)
  for (const m of materials) {
    m.setTexture('instrumentsLight', dark)
    m.setTexture('maneuverLight', dark)
  }
  active.set(root, { materials, dark, connected: {} })
  return () => {
    active.delete(root)
    dark.dispose()
  }
}
export function wire(root: TransformNode, name: Source, source: DynamicTexture) {
  const circuit = active.get(root)
  if (!circuit) return
  circuit.connected[name] = source
  for (const m of circuit.materials) m.setTexture(name, source)
}
export function unplug(root: TransformNode, name: Source, source?: DynamicTexture) {
  const circuit = active.get(root)
  if (!circuit || source !== circuit.connected[name]) return
  delete circuit.connected[name]
  for (const m of circuit.materials) m.setTexture(name, circuit.dark)
}
