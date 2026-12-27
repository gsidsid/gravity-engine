import { createHash, randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { gzipSync } from 'node:zlib'
import type { Plugin } from 'vite'
import { approaches, siteFor, worldFor } from '../src/sandbox/simulation/worlds.ts'
import { packRoads } from '../src/sandbox/simulation/roadEncoding.ts'
import { packageKey } from '../src/sandbox/simulation/roadPlan.ts'
import { ports } from '../src/sandbox/simulation/home.ts'
import { districtMip, districtPixels } from './cityFootprint.ts'

type Planner = typeof import('../src/pkg/gravity.js')
type Checks = { revision: string; raw: string; roads: string; city: string }
const digest = (data: NodeJS.ArrayBufferView) => createHash('sha256').update(data).digest('base64')

function inputs(id: string) {
  if (!id.endsWith('/sandbox/simulation/releasePlans.ts')) return
  const pkg = resolve(dirname(id), '../../pkg')
  const js = resolve(pkg, 'gravity.js')
  const wasm = resolve(pkg, 'gravity_bg.wasm')
  if (!existsSync(js) || !existsSync(wasm)) return
  const module = readFileSync(wasm)
  const version = createHash('sha256')
    .update('port-package-v1')
    .update(readFileSync(js))
    .update(module)
    .update(readFileSync(resolve(dirname(id), 'roadEncoding.ts')))
    .digest('hex')
  const sites = Object.keys(approaches).flatMap(mission => {
    const world = worldFor({ mission, ...siteFor(mission) })
    if (!world?.port) return []
    const key = packageKey(world)
    const revision = createHash('sha256').update(version).update(key).digest('hex')
    const path = 'artifacts/port-packages/' + world.theme
    const dir = resolve(pkg, '../..', path)
    const { theme } = world
    return [{ key, revision, dir, theme, path }]
  })
  const url = pathToFileURL(js)
  url.search = version
  return { sites, url, module }
}

type Site = NonNullable<ReturnType<typeof inputs>>['sites'][number]

/** The two files can survive changes to the visual renderer. Never reuse a
 * package from another planner, encoding, city seed, layout or location. */
function cached({ dir, revision }: Site) {
  try {
    const record: Checks = JSON.parse(readFileSync(resolve(dir, 'manifest.json'), 'utf8'))
    if (record.revision !== revision || !/^[a-z0-9+/]{43}=$/i.test(record.raw)) return
    const roads = readFileSync(resolve(dir, 'roads.bin'))
    const city = readFileSync(resolve(dir, 'districts.bin'))
    if (digest(roads) === record.roads && digest(city) === record.city) return { ...record, roads, city }
  } catch {
    // Empty or partially written development cache.
  }
}

function bake({ key, revision, dir }: Site, api: Planner) {
  const data = api.planned_roads(key)
  const roads = gzipSync(packRoads(data), { level: 9 })
  const city = gzipSync(api.planned_city(key), { level: 6 })
  const record = { revision, raw: digest(data), roads: digest(roads), city: digest(city) }
  try {
    // Keep a single release per port. The manifest is published last.
    mkdirSync(dir, { recursive: true })
    const put = (name: string, bytes: Buffer | string) => {
      const file = resolve(dir, name)
      const staging = file + '.' + randomUUID()
      writeFileSync(staging, bytes)
      renameSync(staging, file)
    }
    put('roads.bin', roads)
    put('districts.bin', city)
    put('manifest.json', JSON.stringify(record))
  } catch {
    // A read-only checkout can still produce a complete release.
  }
  return { ...record, roads, city }
}

/** Bake the three landing sites with the WASM that ships in this release.
 * The flight worker requests only the active port. Its terrain workers share
 * the same signed-off cuts and need neither the full city nor its contacts. */
export function releaseRoads(): Plugin {
  return {
    name: 'flight:release-roads',
    enforce: 'pre',
    apply: (config, env) => {
      const release = process.env.npm_lifecycle_event === 'build' && !process.env.CI
      const bake = process.env.GRAVITY_PACKAGE_ROADS ?? (release ? '1' : '0')
      return bake === '1' && env.command === 'build' && env.mode === 'production' && !config.build?.watch
    },
    async load(id) {
      const input = inputs(id)
      if (!input) return
      let api: Planner | undefined
      const plans: string[] = []
      for (const site of input.sites) {
        let data = cached(site)
        if (!data) {
          if (!api) {
            api = await import(input.url.href) as Planner
            api.initSync({ module: input.module })
          }
          data = bake(site, api)
        }
        const { theme, key } = site
        const ref = this.emitFile({ type: 'asset', name: 'roads-' + theme + '.bin', source: data.roads })
        const cityRef = this.emitFile({ type: 'asset', name: 'districts-' + theme + '.bin', source: data.city })
        plans.push(
          `${JSON.stringify(key)}:{url:import.meta.ROLLUP_FILE_URL_${ref},digest:'${data.raw}',` +
          `city:{url:import.meta.ROLLUP_FILE_URL_${cityRef},digest:'${digest(data.city)}'}}`,
        )
      }
      return 'export default {' + plans.join(',') + '}'
    },
  }
}

/** A dev server uses an existing bake, but starting it must never trigger a
 * multi-minute build. A missing package falls back to the live planner. */
export function developmentRoads(): Plugin {
  return {
    name: 'flight:development-roads',
    apply: 'serve',
    enforce: 'pre',
    load(id) {
      const input = inputs(id)
      if (!input) return
      const plans = Object.fromEntries(input.sites.flatMap(site => {
        const data = cached(site)
        if (!data) return []
        const file = (name: string) => '/' + site.path + '/' + name + '.bin?v=' + site.revision
        return [[site.key, {
          url: file('roads'), digest: data.raw,
          city: { url: file('districts'), digest: digest(data.city) },
        }]]
      }))
      return 'export default ' + JSON.stringify(plans)
    },
  }
}


// The planetary pass needs only filtered land use and rooftop density.
// Build the layers in the order of home.places, independent of the order
// in which the worker happened to generate its site packages.
export function releaseDistricts(): Plugin {
  let root = '', build = false, bakeSites = false
  return {
    name: 'flight:district-coverage',
    enforce: 'pre',
    configResolved(config) {
      root = config.root
      build = config.command === 'build'
      const release = process.env.npm_lifecycle_event === 'build' && !process.env.CI
      bakeSites = build && config.mode === 'production' && !config.build.watch &&
        (process.env.GRAVITY_PACKAGE_ROADS ?? (release ? '1' : '0')) === '1'
    },
    async transform(source, id) {
      if (!id.endsWith('/sandbox/aloft/districtPlans.ts')) return
      const input = inputs(resolve(root, 'src/sandbox/simulation/releasePlans.ts'))
      if (!input || !ports.length) return
      const sites = ports.map(port => input.sites.find(site => site.theme === port.layout))
      if (!sites.every((s):s is Site => !!s)) return
      const dir = resolve(root, 'artifacts/port-packages')
      const names = ['district-overview.bin',...sites.map(s=>'district-cover-'+s.theme+'.bin')]
      const version = createHash('sha256')
        .update(sites.map(s => s.revision).join(','))
        .update(source)
        .update(readFileSync(resolve(root, 'scripts/cityFootprint.ts')))
        .update(readFileSync(resolve(root, 'src/sandbox/urban/chart.ts')))
        .digest('hex')
      const cache = resolve(dir, 'district-cover.json')
      let files:Buffer[] | undefined
      try {
        const entry = JSON.parse(readFileSync(cache,'utf8'))
        if (entry.version === version) {
          const known = names.map(name=>readFileSync(resolve(dir,name)))
          if (known.every((file,i)=>digest(file)===entry.signatures[i])) files=known
        }
      } catch { /* No complete set yet. */ }
      if (!files) {
        const overview:Uint8Array[]=[], detail:Buffer[]=[]
        let api: Planner | undefined
        for (const site of sites) {
          let data = cached(site)
          if (!data) {
            if (!bakeSites) return
            if (!api) {
              api = await import(input.url.href) as Planner
              api.initSync({ module: input.module })
            }
            data = cached(site) ?? bake(site,api)
          }
          const layer = districtPixels(data.city,data.roads)
          overview.push(districtMip(layer))
          detail.push(gzipSync(layer,{level:6}))
        }
        files=[gzipSync(Buffer.concat(overview),{level:6}),...detail]
        const commit = (path:string, data:string|Buffer) => {
          const staging = path+'.'+randomUUID()
          writeFileSync(staging,data)
          renameSync(staging,path)
        }
        try {
          files.forEach((file,i)=>commit(resolve(dir,names[i]),file))
          commit(cache,JSON.stringify({version,signatures:files.map(digest)}))
        } catch {
          if (!build) return
        }
      }
      const [overview,...detail] = files.map((source,i)=>build
        ? 'import.meta.ROLLUP_FILE_URL_' + this.emitFile({ type:'asset',name:names[i],source })
        : JSON.stringify('/artifacts/port-packages/' + names[i] + '?v=' + version))
      return source.replace('districts: Plan | undefined = undefined',
        'districts: Plan | undefined = {overview:' + overview + ', sites:[' + detail.join(',') + ']}')
    },
  }
}
