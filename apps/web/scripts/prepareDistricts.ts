import { createHash, randomUUID } from 'node:crypto'
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { promisify } from 'node:util'
import { gzip, gzipSync } from 'node:zlib'
import { districtOverview } from '../src/sandbox/aloft/districtPlans.ts'
import { districtMip, districtPixels } from './cityFootprint.ts'

type Site = { revision: string, theme: string }
const digest = (bytes: Buffer) => createHash('sha256').update(bytes).digest('base64')
const mipBytes = districtOverview ** 2 * 2
export const districtRoute = '/__gravity__/district/'

// The release and the live service use the same planner, chart and pixel
// projection. Only the release requires every port before emitting a map.
export function districtVersion(root: string, sites: Site[], source?: string) {
  return createHash('sha256')
    .update(sites.map(s => s.revision).join(','))
    .update(source ?? readFileSync(resolve(root, 'src/sandbox/aloft/districtPlans.ts')))
    .update(readFileSync(resolve(root, 'scripts/cityFootprint.ts')))
    .update(readFileSync(resolve(root, 'src/sandbox/urban/chart.ts')))
    .digest('hex')
}

export function liveDistricts(root: string, sites: Site[]) {
  const path = districtRoute + districtVersion(root, sites)
  return { local: true, overview: path + '/overview', sites: sites.map((_, i) => path + '/site/' + i) }
}

export function districtImage(data: { city: Buffer, roads: Buffer }) {
  const layer = districtPixels(data.city, data.roads)
  return { overview: Buffer.from(districtMip(layer)), detail: gzipSync(layer, { level: 6 }) }
}

// A developer may only ever visit one city. Keep that city's layer and
// exact second mip separately, outside the complete release manifest.
export function saveDistrict(root: string, site: Site, version: string, data: { city: Buffer, roads: Buffer }) {
  const dir = resolve(root, 'artifacts/port-coverage', site.theme)
  const { overview, detail } = districtImage(data)
  mkdirSync(dir, { recursive: true })
  function put(name: string, bytes: Buffer | string) {
    const path = resolve(dir, name), staging = path + '.' + randomUUID()
    writeFileSync(staging, bytes)
    renameSync(staging, path)
  }
  put('detail.bin', detail)
  put('overview.bin', overview)
  put('manifest.json', JSON.stringify({ version, detail: digest(detail), overview: digest(overview) }))
}

function cached(root: string, site: Site, version: string) {
  const dir = resolve(root, 'artifacts/port-coverage', site.theme)
  try {
    const book = JSON.parse(readFileSync(resolve(dir, 'manifest.json'), 'utf8'))
    if (book.version !== version) return
    const detail = readFileSync(resolve(dir, 'detail.bin')), overview = readFileSync(resolve(dir, 'overview.bin'))
    if (overview.length === mipBytes && digest(overview) === book.overview && digest(detail) === book.detail)
      return { detail, overview }
  } catch { /* An unopened or interrupted layer is not part of the overview. */ }
}

/** The overview alone never starts a bake. A close approach asks for
 * that one missing city. Keep earlier visits at their original indices. */
export async function districtResponse<T extends Site>(
  root: string, sites: T[], path: string, prepare: (site: T, version: string) => Promise<void>,
) {
  const address = /^([0-9a-f]{64})\/(overview|site)(?:\/(\d+))?$/.exec(path)
  if (!address || address[1] !== districtVersion(root, sites)) return
  const [, version, kind, index] = address
  const focus = index === undefined ? -1 : Number(index)
  if (focus >= sites.length || (focus === -1 && kind === 'site')) return
  let selected: ReturnType<typeof cached>
  if (focus >= 0) {
    const site = sites[focus]
    selected = cached(root, site, version)
    if (!selected) {
      await prepare(site, version)
      selected = cached(root, site, version)
      if (!selected) throw Error('Incomplete district survey')
    }
  }
  if (kind === 'site') return selected?.detail
  const layers = sites.map((site, i) => (i === focus ? selected : cached(root, site, version))?.overview ?? Buffer.alloc(mipBytes))
  return promisify(gzip)(Buffer.concat(layers), { level: 6 })
}
