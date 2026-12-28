import { EMBER } from '../../light/embers'
import type { Prototype } from '../../urban/batches'

/** Explicit utility-light models only. Do not key off a colour, stock
 * number, or the presence of a lamp on an unrelated prototype. */
const models = /^(?:(?:civic silhouette|fixture|hardware) street lantern|(?:Expressway street lantern (?:flood|span|underpass)|Interurban A1 street lantern (?:mast|route|approach(?:\/gate)?)|Interurban regional street lantern [123]\/(?:lamp|repair|(?:lift|route)-[1-8]))\/[012])$/

/** This is the same buffer used by both the forward and material passes.
 * Switch just the downward optical quads to glass. Other lenses, runway
 * markers and signal beacons on the same prototype remain live. */
export function roadSwitch() {
  const active = new Set<(on: boolean) => void>()
  let lit = false
  function install(model: Prototype) {
    const mesh = model.mesh
    if (!mesh || !models.test(model.key)) return
    const face = mesh.getVerticesData('portFace')
    const normal = mesh.getVerticesData('normal')
    if (!face || !normal) return
    const night = Float32Array.from(face)
    const day = night.slice()
    let lenses = 0
    for (let i = 0; i < day.length; i += 4) {
      if (day[i + 2] !== 70 || normal[(i / 4) * 3 + 1] >= -.99) continue
      day[i + 2] = 71
      day[i + 3] = .096
      lenses++
    }
    if (!lenses) return
    // sources() processes each downward quad first, followed by any
    // unrelated panel emitters and finally explicit safety fittings.
    const full = model.sources
    const first = Math.floor(lenses / 4) * EMBER
    const standby = full && full.length > first ? full.subarray(first) : undefined
    const switchLens = (on: boolean) => {
      mesh.updateVerticesData('portFace', on ? night : day, false, false)
      model.sources = on ? full : standby
    }
    mesh.setVerticesData('portFace', lit ? night : day, true, 4)
    if (!lit) model.sources = standby
    active.add(switchLens)
    mesh.onDisposeObservable.addOnce(() => active.delete(switchLens))
  }
  function update(sun: number): boolean {
    // Sun input is the sine of elevation. One degree of hysteresis
    // handles grazing horizons without leaving lamps burning by day.
    const next = sun < (lit ? 0 : -.017452406)
    if (next === lit) return false
    lit = next
    for (const apply of active) apply(lit)
    return active.size > 0
  }
  return { install, update }
}
