// Test instrumentation is confined to each scratch Vite subprocess. Install
// before importing Vite and restore on exit. Count Node file calls separately
// from Vite transforms and HTTP transfers. These are not kernel I/O counters.
import fs from 'node:fs'
import promises from 'node:fs/promises'
import { syncBuiltinESMExports } from 'node:module'
import { resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { hash } from './fixture.mjs'

export function instrument(root) {
  let sample
  const undo = []
  const nameOf = (path) => {
    if (path instanceof URL) path = fileURLToPath(path)
    if (typeof path !== 'string') return
    const file = resolve(path)
    if (file === root) return '.'
    if (file.startsWith(root + sep)) return file.slice(root.length + 1)
  }
  function note(s, name, type, value) {
    if (!s || name === undefined) return
    s.files.add(name)
    if (name === 'unrelated' || name.startsWith('unrelated' + sep)) s.unrelated.add(name)
    if (type === 'read' && value != null) s.read_bytes += Buffer.byteLength(value)
    if (type === 'write') s.write_bytes += Buffer.byteLength(value)
    if (type === 'scan') s.scans.add(name)
    if (type === 'metadata') s.metadata++
  }
  function wrap(target, method, fn) {
    const base = target[method]
    target[method] = fn(base)
    undo.push(() => {
      target[method] = base
    })
  }
  for (const [method, type] of Object.entries({
    readFile: 'read',
    readdir: 'scan',
    opendir: 'scan',
    stat: 'metadata',
    lstat: 'metadata',
  })) {
    wrap(
      fs,
      method + 'Sync',
      (fn) =>
        function (path, ...args) {
          const result = fn.call(this, path, ...args)
          if (sample) note(sample, nameOf(path), type, result)
          return result
        },
    )
    wrap(
      promises,
      method,
      (fn) =>
        function (path, ...args) {
          if (!sample) return fn.call(this, path, ...args)
          const snapshot = sample,
            name = nameOf(path)
          return fn.call(this, path, ...args).then((value) => {
            note(snapshot, name, type, value)
            return value
          })
        },
    )
    wrap(
      fs,
      method,
      (fn) =>
        function (path, ...args) {
          if (sample && typeof args.at(-1) === 'function') {
            const snapshot = sample,
              callback = args.pop(),
              name = nameOf(path)
            args.push(function (err, value) {
              note(snapshot, name, type, value)
              return callback.call(this, err, value)
            })
          }
          return fn.call(this, path, ...args)
        },
    )
  }
  wrap(
    fs,
    'writeFileSync',
    (fn) =>
      function (path, value, ...args) {
        const result = fn.call(this, path, value, ...args)
        if (sample) note(sample, nameOf(path), 'write', value)
        return result
      },
  )
  syncBuiltinESMExports()
  const totals = { transforms: 0, requests: 0, asset_requests: 0 }
  const plugin = {
    name: 'gravity-edit-evidence',
    enforce: 'pre',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const s = sample
        const path = req.url.split('?')[0]
        totals.requests++
        if (path.endsWith('.glb')) totals.asset_requests++
        if (s) {
          s.http.push(path)
          let sent = 0
          for (const method of ['write', 'end']) {
            const original = res[method]
            res[method] = function (chunk, ...args) {
              if (typeof chunk === 'string' || ArrayBuffer.isView(chunk))
                sent += Buffer.byteLength(chunk)
              return original.call(this, chunk, ...args)
            }
          }
          res.on('finish', () => {
            if (!sent) s.unknown_http_bytes++
            else s.http_bytes += sent
          })
        }
        next()
      })
    },
    handleHotUpdate(ctx) {
      if (sample) sample.watch.push({ name: nameOf(ctx.file), at: performance.now() })
    },
    transform(code, id) {
      totals.transforms++
      const name = nameOf(id.split('?')[0])
      if (sample)
        sample.transforms.push({ name, at: performance.now(), bytes: Buffer.byteLength(code) })
      if (!['projection.ts', 'camera.ts', 'zero.ts'].includes(name)) return
      const match = '__METERED_REVISION__'
      if (code.split(match).length !== 2) throw Error('Missing source stamp ' + name)
      const digest = hash(code)
      return { code: code.replace(match, digest), map: null }
    },
  }
  return {
    plugin,
    totals,
    begin() {
      if (sample) throw Error('Overlapping samples')
      sample = {
        files: new Set(),
        unrelated: new Set(),
        scans: new Set(),
        metadata: 0,
        read_bytes: 0,
        write_bytes: 0,
        http: [],
        http_bytes: 0,
        unknown_http_bytes: 0,
        watch: [],
        transforms: [],
      }
    },
    end() {
      const result = sample
      sample = undefined
      return result
    },
    dispose() {
      sample = undefined
      while (undo.length) undo.pop()()
      syncBuiltinESMExports()
    },
  }
}
