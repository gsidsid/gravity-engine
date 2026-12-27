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
import { districtImage, districtResponse, districtRoute, districtVersion, liveDistricts, saveDistrict } from './prepareDistricts.ts'
import { cityLanes, cityPackages, cityQueue } from './prepareCities.ts'
import { prepareElevations } from './releaseElevations.ts'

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
const planner = (root: string) => resolve(root, 'src/sandbox/simulation/releasePlans.ts')
function ordered(sites: Site[]) {
  const result = ports.map(port => sites.find(site => site.theme === port.layout))
  if (result.length && result.every((s): s is Site => !!s)) return result
}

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

/** The job receives only a revision, never a recipe from a browser. Read the
 * same locked inputs as the release and publish the same verified bytes. */
export async function preparePort(root: string, revision: string, coverage?: string) {
  const input = inputs(planner(root))
  const site = input?.sites.find(s => s.revision === revision)
  if (!input || !site) throw Error('The flight worker changed during port preparation')
  if (coverage) {
    const sites = ordered(input.sites), data = cached(site)
    if (!data || !sites || districtVersion(root, sites) !== coverage) throw Error('The district survey changed')
    return saveDistrict(root, site, coverage, data)
  }
  if (cached(site)) return
  const api = await import(input.url.href) as Planner
  api.initSync({ module: input.module })
  bake(site, api)
  if (!cached(site)) throw Error('Could not verify the prepared ' + site.theme + ' port')
}

/** Bake the three landing sites with the WASM that ships in this release.
 * The flight worker requests only the active port. Its terrain workers share
 * the same signed-off cuts and need neither the full city nor its contacts. */
export function releaseRoads(): Plugin {
  return {
    name: 'flight:release-roads',
    enforce: 'pre',
    apply: (config, env) => {
      return cityPackages() && env.command === 'build' && env.mode === 'production' && !config.build?.watch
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

/** Start development immediately. Visiting a port without a current bake
 * prepares only that port in the background. Meadow flights pay nothing. */
export function developmentRoads(): Plugin {
  let queue: ReturnType<typeof cityQueue> | undefined
  const route = '/__gravity__/prepare-port/'
  return {
    name: 'flight:development-roads',
    apply: 'serve',
    enforce: 'pre',
    configureServer(server) {
      if (!cityPackages()) return
      const { root, logger } = server.config
      if (!existsSync(resolve(root, 'src/pkg/gravity.js')) || !existsSync(resolve(root, 'src/pkg/gravity_bg.wasm'))) {
        logger.warn('Missing flight worker. Run ./gravity sandbox --dev from the repository root to build it and start the flight sandbox.')
        return
      }
      const lanes = cityLanes()
      const work = queue = cityQueue(root, line => logger.info(line), Math.max(1, lanes - 1))
      let roofs: Promise<void> | undefined
      const stop = new AbortController()
      server.httpServer?.once('close', () => {
        stop.abort()
        work.close()
      })
      function prepare(site: Site) {
        if (lanes > 1) roofs ??= prepareElevations(root, stop.signal).catch(error => {
          if (!stop.signal.aborted) logger.warn('Using live city elevations. ' + String(error))
        })
        return work.prepare(site)
      }
      server.middlewares.use(async (req, res, next) => {
        if (req.url?.startsWith(districtRoute)) {
          res.setHeader('Cache-Control', 'no-store')
          try {
            const sites = req.method === 'GET' && ordered(inputs(planner(root))?.sites ?? [])
            const bytes = sites && await districtResponse(root, sites, req.url.slice(districtRoute.length), async (site, version) => {
              if (!cached(site)) await prepare(site)
              await work.prepare(site, version)
            })
            if (!bytes) res.writeHead(404).end()
            else {
              res.setHeader('Content-Type', 'application/octet-stream')
              res.end(bytes)
            }
          } catch (error) {
            if (!stop.signal.aborted) logger.warn('Could not prepare the orbital survey. ' + String(error))
            res.writeHead(503).end()
          }
          return
        }
        if (!req.url?.startsWith(route)) return next()
        const revision = req.url.slice(route.length)
        res.setHeader('Cache-Control', 'no-store')
        try {
          const site = req.method === 'GET' && /^[0-9a-f]{64}$/.test(revision)
            ? inputs(planner(root))?.sites.find(s => s.revision === revision)
            : undefined
          if (!site) {
            res.writeHead(404).end()
            return
          }
          let data = cached(site)
          if (!data) {
            await prepare(site)
            data = cached(site)
          }
          if (!data) throw Error('Missing port package')
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ revision, roads: data.raw, city: digest(data.city) }))
        } catch (error) {
          logger.warn('Using the live flight planner. ' + String(error))
          res.writeHead(503).end()
        }
      })
    },
    load(id) {
      const input = inputs(id)
      if (!input) return
      const plans = Object.fromEntries(input.sites.flatMap(site => {
        const data = cached(site)
        if (!data && !queue) return []
        const file = (name: string) => '/' + site.path + '/' + name + '.bin?v=' + site.revision
        return [[site.key, data ? {
          url: file('roads'), digest: data.raw,
          city: { url: file('districts'), digest: digest(data.city) },
        } : {
          prepare: route + site.revision, revision: site.revision,
          url: file('roads'), city: { url: file('districts') },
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
    async configResolved(config) {
      root = config.root
      build = config.command === 'build'
      bakeSites = build && config.mode === 'production' && !config.build.watch && cityPackages()
      if (!bakeSites || config.isWorker) return
      const missing = inputs(planner(root))?.sites.filter(site => !cached(site))
      if (!missing?.length) return
      const queue = cityQueue(root, line => config.logger.info(line))
      // Read-only checkouts can still bake into the release in memory.
      await Promise.all(missing.map(site => queue.prepare(site).catch(error => config.logger.warn(String(error)))))
    },
    async transform(source, id) {
      if (!id.endsWith('/sandbox/aloft/districtPlans.ts')) return
      const input = inputs(planner(root))
      if (!input) return
      const sites = ordered(input.sites)
      if (!sites) return
      const dir = resolve(root, 'artifacts/port-packages')
      const names = ['district-overview.bin',...sites.map(s=>'district-cover-'+s.theme+'.bin')]
      const version = districtVersion(root, sites, source)
      const cache = resolve(dir, 'district-cover.json')
      let files:Buffer[] | undefined
      try {
        const entry = JSON.parse(readFileSync(cache,'utf8'))
        if (entry.version === version) {
          const known = names.map(name=>readFileSync(resolve(dir,name)))
          if (known.every((file,i)=>digest(file)===entry.signatures[i])) files=known
        }
      } catch { /* No complete set yet. */ }
      if (!files && !build && cityPackages()) {
        return source.replace('districts: Plan | undefined = undefined',
          'districts: Plan | undefined = ' + JSON.stringify(liveDistricts(root, sites)))
      }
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
          const image = districtImage(data)
          overview.push(image.overview)
          detail.push(image.detail)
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
