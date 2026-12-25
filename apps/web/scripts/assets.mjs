import { parseArgs } from 'node:util'
import { compileCatalog, migrate, schema } from './content/catalog.mjs'

try {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { root: { type: 'string' }, out: { type: 'string' }, force: { type: 'boolean' } },
  })
  const [action, file] = positionals
  const options = { ...values, file }
  if (action === 'schema' && positionals.length === 1) console.log(JSON.stringify(schema, null, 2))
  else if (
    positionals.length !== 2 ||
    !['migrate', 'inspect', 'pack'].includes(action) ||
    (action === 'pack') !== Boolean(options.out) ||
    (options.force && action !== 'pack')
  )
    throw Error(
      'Expected schema | migrate FILE | inspect FILE | pack FILE --out DIRECTORY [--force] with optional --root PROJECT',
    )
  else if (action === 'migrate') console.log(JSON.stringify(migrate(options), null, 2))
  else console.log(JSON.stringify(await compileCatalog(options), null, 2))
} catch (e) {
  console.error(JSON.stringify({ error: e.message }))
  process.exitCode = 1
}
