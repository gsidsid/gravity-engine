// Roads from the production planner on land that a test describes.
import { readFileSync } from 'node:fs'
import { initSync, road_plan } from '../src/pkg/gravity.js'

initSync({ module: readFileSync(new URL('../src/pkg/gravity_bg.wasm', import.meta.url)) })

/** The same land with the roads that the simulation would lay on it. */
export function withRoads(data) {
  const { theme, axis, vertices } = data
  const parcels = data.districts.map(({ x, z, halfX, halfZ }) => [x, z, halfX, halfZ])
  const heights = Float32Array.from({ length: axis.length ** 2 }, (_, k) => vertices[4 * k])
  return { ...data, roads: JSON.parse(road_plan(JSON.stringify({ theme, parcels }), axis, heights)) }
}
