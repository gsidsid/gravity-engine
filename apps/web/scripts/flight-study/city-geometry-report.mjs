// node scripts/flight-study/city-geometry-report.mjs VISTA_DIRECTORY [...]
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

export function inspectCity(log) {
  if (!log.done || log.errors?.length) throw Error('Incomplete camera study')
  const shots = log.frames.filter(f => f.requested.shot)
  if (!shots.length) throw Error('No requested views')
  const rows = shots.map(f => {
    const totals = f.draw?.passes.main, geometry = f.cityGeometry
    if (!totals?.asked || !geometry?.reject) throw Error('Use current vista.mjs --inspect --queries')
    const { groups, reject, truth } = geometry
    const sum = key => Object.values(groups).reduce((s,g) => s+g[key],0)
    if (truth?.missing.length) throw Error('Missing restored draws at '+f.index+' '+truth.missing.join(','))
    for (const list of truth ? [reject,truth.reject] : [reject]) {
      const entries = new Map()
      for (const item of list) {
        const group = entries.get(item.key) ?? { calls: 0, triangles: 0 }
        group.calls++
        group.triangles += item.triangles
        entries.set(item.key,group)
      }
      for (const [key,b] of entries) {
        // Duplicate labels are usable only if *every* occurrence was queried
        // and empty and every predicted triangle is accounted for.
        const actual = f.draw.meshes[key]
        if (!actual || actual.calls !== actual.asked || actual.empty !== actual.asked ||
            actual.rejected !== actual.triangles || actual.calls < b.calls || actual.triangles < b.triangles)
          throw Error('Unconfirmed reject at '+f.index+' / '+key+' '+JSON.stringify({b,actual}))
      }
    }
    const batch = sum('batchCull')/3, individual = sum('placementCull')/3
    if (sum('batchCalls') !== reject.length || reject.reduce((s,r) => s+r.triangles,0) !== batch ||
        !(individual >= batch && batch <= totals.rejected) || sum('violations'))
      throw Error('Inconsistent draw proof at '+f.index)
    return { index:f.index, range:Math.round(f.range), main:totals.triangles, zero:totals.rejected,
      truthChecks:truth?.tested, actualDraws:truth?.reject.length, actualTriangles:truth?.reject.reduce((s,r)=>s+r.triangles,0),
      tested:sum('tested')/3, offscreenInstances:individual, offscreenBatches:batch, discardedDraws:reject.length,
      visibleWindingChecks:sum('checked'), axisOpportunity:sum('sharedCull')/3,
      atlas:groups.atlas?.batchCull/3 || 0, profiles:groups.profile?.batchCull/3 || 0 }
  })
  if (rows.some(r => r.truthChecks !== undefined) && !rows.some(r => r.actualDraws > 0))
    throw Error('No production rejections exercised')
  return rows
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!process.argv[2]) throw Error('Pass at least one vista directory')
  for (const directory of process.argv.slice(2)) {
    const rows = inspectCity(JSON.parse(readFileSync(join(directory,'vista.json'),'utf8')))
    console.log(directory,JSON.stringify(rows))
  }
}
