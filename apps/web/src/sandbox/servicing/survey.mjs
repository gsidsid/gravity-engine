// Run from repo root with node apps/web/src/sandbox/servicing/survey.mjs
import { writeFileSync } from 'node:fs'
import { servicePlan } from './plan.ts'

const fields = ['alpine', 'ice', 'badlands'].map((theme) => {
  const rows = servicePlan(theme).map((row) => '    ' + JSON.stringify(row))
  return '  "' + theme + '": [\n' + rows.join(',\n') + '\n  ]'
})
writeFileSync(new URL('./footprints.json', import.meta.url), '{\n' + fields.join(',\n') + '\n}\n')
