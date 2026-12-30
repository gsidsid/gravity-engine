// A diagnostic fixture can time the synchronous work inside every terrain
// worker, even when several requests are awaiting storage at once. Keep
// async orchestration and cache waits out of the generator timings.
import assert from 'node:assert/strict'

const stages = {
  wasm: ['landscape', 'landscape_share', 'site_plan', 'lay_terrain', 'lay_roads', 'ground_seat',
    'planting_rows', 'planted_tile', 'ground_tile', 'ground_gravel', 'ground_rocks', 'ground_stones', 'regional_scan'],
  decode: ['decodeSite', 'unpack', 'unseat', 'unpackRubble', 'splitPlanting'],
  generate: ['gridTile', 'woodland', 'groundOf', 'grid', 'offSite', 'farStones'],
}

export function markLandscape(code) {
  const clock = `
function measured(name, call) {
  return (...args) => {
    const level = name === 'wasm.ground_tile' || name === 'wasm.ground_stones' ? '.' + args[1] : ''
    const label = 'flight-job:' + name + level
    performance.mark(label)
    try { return call(...args) }
    finally {
      performance.mark('flight-job:end')
      performance.clearMarks(label)
      performance.clearMarks('flight-job:end')
    }
  }
}
`
  let declarations = ''
  for (const [stage, names] of Object.entries(stages)) for (const name of names) {
    const alias = '__flight_' + name
    const pattern = new RegExp('^(import [^{]*\\{[^}\\n]*?\\b)' + name + '\\b(?=[,}])', 'm')
    assert(pattern.test(code), 'Missing worker operation ' + name)
    code = code.replace(pattern, '$1' + name + ' as ' + alias)
    declarations += 'const ' + name + ' = measured("' + stage + '.' + name + '", ' + alias + ')\n'
  }
  return clock + declarations + code
}

export function workerJobs() {
  let built = false
  return {
    name: 'flight-worker-jobs',
    config(config) {
      const existing = config.worker.plugins
      config.worker.plugins = () => [...existing(), {
        name: 'landscape-job-marks',
        enforce: 'pre',
        transform(code, id) {
          if (id.split('?')[0].endsWith('/view/landscape.worker.ts')) return markLandscape(code)
        },
        generateBundle(_, bundle) {
          if (Object.values(bundle).some(chunk => chunk.code?.includes('flight-job:end'))) built = true
        },
      }]
    },
    generateBundle() {
      assert(built, 'Missing instrumented terrain worker')
      this.emitFile({ type: 'asset', fileName: 'worker-jobs.json', source: JSON.stringify(stages) })
    },
  }
}
