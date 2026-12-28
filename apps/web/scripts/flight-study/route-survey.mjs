// Offline validation against the flight worker's packaged capital, roads
// and WASM terrain. No browser, renderer, or generated building meshes.
// node scripts/flight-study/route-survey.mjs [artifacts/port-packages]
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { initSync, landscape, lay_city, lay_roads, site_plan } from '../../src/pkg/gravity.js'
import { goTo } from '../../src/sandbox/simulation/body.ts'
import { packageKey } from '../../src/sandbox/simulation/roadPlan.ts'
import { unpackRoads } from '../../src/sandbox/simulation/roadEncoding.ts'
import { soundingAt } from '../../src/sandbox/simulation/relief.ts'
import { structures, urbanStructures } from '../../src/sandbox/simulation/sites.ts'
import { unpack } from '../../src/sandbox/simulation/survey.ts'
import { siteFor, worldFor } from '../../src/sandbox/simulation/worlds.ts'
import { address, building } from '../../src/sandbox/urban/chart.ts'
import { routeObstacles } from '../flight-paths.mjs'
import { planStreet } from './route-street.mjs'

const root=process.argv[2]??'artifacts/port-packages'
initSync({module:new WebAssembly.Module(readFileSync(new URL('../../src/pkg/gravity_bg.wasm',import.meta.url)))})
const mission='spaceport',world=worldFor({mission,...siteFor(mission)})
goTo(world)
const key=packageKey(world),read=name=>gunzipSync(readFileSync(join(root,'alpine',name+'.bin')))
lay_roads(key,unpackRoads(read('roads')))
lay_city(key,read('districts'))
const site=JSON.parse(site_plan(key)),base=unpack(landscape(key,false,0,0))
const start=performance.now()
const {points,...route}=planStreet({site:'city',steps:120,rate:30,speed:160},
  {sounding:{base,site},soundingAt,readers:{structures,urbanStructures,address,building}},null,routeObstacles)
const agl=points.map(p=>p.altitude-p.ground)
console.log(JSON.stringify({...route,agl:[Math.min(...agl),Math.max(...agl)],ms:performance.now()-start}))
