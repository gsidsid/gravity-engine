import Ajv from 'ajv'
import { createHash, randomUUID } from 'node:crypto'
import {
  constants,
  closeSync,
  fstatSync,
  openSync,
  readSync,
  realpathSync,
  linkSync,
  mkdirSync,
  writeFileSync,
  unlinkSync,
  readFileSync,
  existsSync,
  lstatSync,
} from 'node:fs'
import { resolve, dirname, join, relative, isAbsolute, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { importGLB, verifyBindings } from './import.mjs'
import { MiB, MAX_GLB } from '../../src/presentation/glb.ts'
import schema from '../../content/assets.schema.json' with { type: 'json' }

export { schema }
export const project = fileURLToPath(new URL('../../../../', import.meta.url))
const validate = new Ajv().compile(schema)
export const digest = (v) => createHash('sha256').update(v).digest('hex')
const canonical = (obj) =>
  Buffer.from(
    JSON.stringify(obj, (_, v) =>
      v && typeof v === 'object' && !Array.isArray(v)
        ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
        : v,
    ),
  )
const fingerprint = (value) => digest(canonical(value))
const binaryInputs = [
  'import.mjs',
  'catalog.mjs',
  '../assets.mjs',
  '../../content/assets.schema.json',
  '../../src/presentation/glb.ts',
  '../../src/presentation/basis.ts',
  '../../package-lock.json',
]
function compilerId() {
  return fingerprint({
    inputs: binaryInputs.map((file) => digest(readFileSync(new URL(file, import.meta.url)))),
    node: process.version,
    platform: process.platform,
    arch: process.arch,
  })
}
const compiler = compilerId()
const parse = (bytes) => JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))

function safeSource(path) {
  if (
    typeof path !== 'string' ||
    !path.length ||
    path.length > 512 ||
    /[\\:?#\0-\x1f]/.test(path) ||
    path.split('/').some((s) => s === '' || s === '.' || s === '..')
  )
    throw Error('Expected project-relative local file ' + path)
}

export function recipeFor(source) {
  let data = source
  if (data?.schema === 1) {
    if (data.basis !== undefined || !Array.isArray(data.assets)) throw Error('Ambiguous legacy basis')
    data = {
      ...data,
      schema: 2,
      basis: 'RH +Y up +Z forward',
      assets: data.assets.map(({ file, ...old }) => {
        if (old.source !== undefined || typeof file !== 'string')
          throw Error('Expected legacy file only')
        return { ...old, source: file }
      }),
    }
  }
  if (!validate(data)) throw Error('Asset recipe ' + JSON.stringify(validate.errors))
  if (data.workshop !== undefined) safeSource(data.workshop)
  const byId = new Map()
  for (const a of data.assets) {
    safeSource(a.source)
    if (byId.has(a.id)) throw Error('Duplicate asset ' + a.id)
    byId.set(a.id, a)
    const names = a.sockets.map((s) => s.node),
      colors = a.colors?.map((c) => c.material) ?? []
    if (new Set(names).size !== names.length || new Set(colors).size !== colors.length)
      throw Error(a.id + ' duplicate connector or material edit')
    for (const v of [...names, ...colors, ...Object.values(a.credit)])
      if (/[\x00-\x1f\x7f]/.test(v) || Buffer.byteLength(v) > 256)
        throw Error(a.id + ' invalid metadata')
  }
  for (const model of data.assets) {
    const seen = new Set([model.id])
    for (let next = model.fallback; next; next = byId.get(next).fallback) {
      if (!byId.has(next)) throw Error('Unresolved fallback ' + next)
      if (seen.has(next) || seen.size >= 8) throw Error('Cyclic or excessive fallback chain at ' + next)
      seen.add(next)
    }
  }
  return data
}

// Verify the resolved file against its explicit import root. Descriptor reads
// are capped even if a writer grows the file after fstat.
function read(path, limit) {
  const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
  try {
    const stat = fstatSync(fd)
    if (!stat.isFile() || stat.size > limit) throw Error('Not a regular file within budget ' + path)
    const buf = Buffer.alloc(stat.size + 1)
    let offset = 0
    while (offset < buf.length) {
      const n = readSync(fd, buf, offset, buf.length - offset, null)
      if (!n) break
      offset += n
    }
    if (offset !== stat.size) throw Error('Source changed during read ' + path)
    return buf.subarray(0, offset)
  } finally {
    closeSync(fd)
  }
}

function within(root, name, limit) {
  safeSource(name)
  const path = realpathSync(resolve(root, name))
  const tail = relative(root, path)
  if (tail === '..' || tail.startsWith('..' + sep) || isAbsolute(tail))
    throw Error('Outside import root ' + name)
  return read(path, limit)
}

function ensure(base, scope) {
  const path = join(base, scope)
  mkdirSync(path, { recursive: true, mode: 0o700 })
  if (!lstatSync(path).isDirectory()) throw Error('Invalid output directory ' + scope)
  return path
}

// Same-directory hard link provides atomic publication without replacing a
// different writer's immutable output. A collision must be byte identical.
function place(path, raw) {
  if (raw.byteLength > MAX_GLB) throw Error('Oversized output ' + path)
  const same = () => {
    if (!read(path, MAX_GLB).equals(raw)) throw Error('Immutable artifact mismatch ' + path)
  }
  if (existsSync(path)) return same()
  const temp = join(dirname(path), '.tmp-' + randomUUID())
  writeFileSync(temp, raw, { flag: 'wx', mode: 0o600, flush: true })
  try {
    try {
      linkSync(temp, path)
    } catch (e) {
      if (e.code !== 'EEXIST') throw e
      same()
    }
  } finally {
    unlinkSync(temp)
  }
}

function bundle(out, scope) {
  const entries = new Map()
  const folder = out && ensure(out, scope)
  const objects = folder && ensure(folder, 'objects')
  function add(id, schema, credit, value, requires = []) {
    const raw = canonical(value)
    if (raw.length > MiB) throw Error('Descriptor exceeds 1 MiB ' + id)
    const sha256 = digest(raw),
      name = sha256 + '.json'
    if (objects) place(join(objects, name), raw)
    entries.set(id, {
      id,
      schema,
      credit,
      requires,
      sha256,
      bytes: raw.byteLength,
      location: 'objects/' + name,
    })
    return sha256
  }
  function commit() {
    const raw = canonical({ format: 1, scope, entries: Object.fromEntries(entries) })
    const sha256 = digest(raw),
      file = sha256 + '.manifest.json'
    if (folder) place(join(folder, file), raw)
    return { sha256, bytes: raw.byteLength, ...(folder && { path: join(folder, file) }) }
  }
  return { add, commit, objects }
}

function recall(cache, key, objects, force) {
  if (!cache || force) return
  const path = join(cache, key + '.json')
  if (!existsSync(path)) return
  const record = parse(read(path, 4096))
  const hash = record.descriptor
  if (
    record.recipe !== key ||
    !/^[\da-f]{64}$/.test(hash) ||
    record.checksum !== fingerprint([key, hash])
  )
    throw Error('Invalid local asset cache record ' + key)
  const raw = read(join(objects, hash + '.json'), MAX_GLB)
  if (digest(raw) !== hash) throw Error('Cached descriptor mismatch ' + hash)
  const descriptor = parse(raw)
  const { sha256, bytes } = descriptor.model
  if (!/^[\da-f]{64}$/.test(sha256)) throw Error('Invalid cached GLB reference')
  const blob = read(join(objects, sha256 + '.glb'), MAX_GLB)
  if (blob.length !== bytes || digest(blob) !== sha256) throw Error('Cached GLB mismatch ' + sha256)
  return descriptor
}

export function migrate({ root = project, file }) {
  return recipeFor(parse(within(realpathSync(root), file, MiB)))
}

export async function compileCatalog({ root = project, file, out, force = false }) {
  const start = performance.now()
  root = realpathSync(root)
  if (out) out = resolve(root, out)
  const sources = new Map()
  const current = (name, limit) => {
    const bytes = within(root, name, limit)
    const sha256 = digest(bytes)
    if (sources.has(name) && sources.get(name).sha256 !== sha256) throw Error('Input changed ' + name)
    sources.set(name, { sha256, bytes: bytes.length, limit })
    return { bytes, sha256 }
  }
  const recipe = recipeFor(parse(current(file, MiB).bytes))
  const workshop = recipe.workshop && parse(current(recipe.workshop, MAX_GLB).bytes)
  const pub = bundle(out, 'public'),
    priv = bundle(out, 'restricted')
  const cache = out && ensure(ensure(out, 'restricted'), 'imports')
  const models = new Map(),
    imports = []
  let declared = 0,
    emitted = 0
  for (const item of recipe.assets) {
    const at = performance.now()
    try {
      const { bytes, sha256 } = current(item.source, MAX_GLB)
      if ((declared += bytes.length) > 64 * MiB) throw Error('Catalog input exceeds 64 MiB')
      const { sockets, colors = [], prune = false } = item
      const key = fingerprint({ sha256, sockets, colors, prune, compiler })
      let model = recall(cache, key, pub.objects, force)
      const action = model ? 'reused' : 'imported'
      if (!model) {
        const compiled = await importGLB(bytes, item)
        const version = digest(compiled.bytes)
        const name = version + '.glb'
        if (pub.objects) place(join(pub.objects, name), compiled.bytes)
        model = {
          ...compiled.descriptor,
          model: {
            location: 'objects/' + name,
            sha256: version,
            bytes: compiled.bytes.byteLength,
          },
        }
      }
      if ((emitted += model.model.bytes) > 64 * MiB) throw Error('Catalog output exceeds 64 MiB')
      models.set(item.id, model)
      const deps = item.fallback ? [item.fallback] : []
      const descriptor = pub.add(item.id, 'gravity.glb.1', item.credit, model, deps)
      if (cache)
        place(
          join(cache, key + '.json'),
          canonical({ recipe: key, descriptor, checksum: fingerprint([key, descriptor]) }),
        )
      priv.add(
        item.id,
        'gravity.glb.source.2',
        item.credit,
        {
          compiler,
          source: item,
          sha256,
          bytes: bytes.length,
          descriptor,
          workshop: recipe.workshop
            ? { source: recipe.workshop, sha256: sources.get(recipe.workshop).sha256 }
            : null,
        },
        deps,
      )
      imports.push({
        id: item.id,
        action,
        key,
        descriptor,
        elapsed_ms: performance.now() - at,
        ...model,
      })
    } catch (e) {
      throw Error(item.id + ' (' + item.source + ') ' + e.message, { cause: e })
    }
  }
  const bindings = verifyBindings(recipe.assets, models, workshop)
  for (const [name, { sha256, limit }] of sources)
    if (digest(within(root, name, limit)) !== sha256) throw Error('Input changed during import ' + name)
  if (compilerId() !== compiler) throw Error('Importer changed during build')
  const manifests = { restricted: priv.commit(), public: pub.commit() }
  return {
    compiler,
    revision: fingerprint({ compiler, files: Object.fromEntries(sources) }),
    manifests,
    bindings,
    imports,
    elapsed_ms: performance.now() - start,
  }
}
