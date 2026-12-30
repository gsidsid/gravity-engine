import type { Scene } from '@babylonjs/core/scene.js'
import type { Pipeline } from './pipeline.ts'

// A rigid mesh can also be built in an editor or a headless geometry test.
// Query its current scene without importing the full flight renderer there.
export const pipelines = new WeakMap<Scene, Pipeline>()
export const pipelineOf = (scene: Scene) => pipelines.get(scene)
