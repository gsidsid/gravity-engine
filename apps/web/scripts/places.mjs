// Find places of each kind of land on the globe, for the views of tour.mjs.
//
//   node scripts/places.mjs [TRIES]
//
// Run it after any change to the size, land or climate of the globe. It takes about
// a minute and writes latitude and longitude, best places first, to places.json.
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'

const seed = '2026'
const text = execFileSync(
  'cargo',
  ['run', '--release', '-q', '-p', 'gravity-environment', '--example', 'globe_map', '--', '-', process.argv[2] ?? '2400', seed, 'find'],
  { cwd: new URL('../../..', import.meta.url), encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] },
)
const places = {}
let kind
for (const line of text.split('\n')) {
  if (/^\w+$/.test(line)) places[(kind = line)] = []
  const at = line.match(/^ +\d+\/49 (-?[\d.]+),(-?[\d.]+) /)
  if (at) places[kind].push([+at[1], +at[2]])
}
if (!places.Shore?.length) throw Error('No places found')
const rows = Object.entries(places).map(([name, list]) => `  "${name}": ${JSON.stringify(list)}`)
writeFileSync(new URL('places.json', import.meta.url), `{\n${rows.join(',\n')}\n}\n`)
console.log(rows.length, 'kinds of land')
