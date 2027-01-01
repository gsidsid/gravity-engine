// Compile the immutable approach drawings. A bearing depends on the
// terrain beneath the individual site and is never part of this library.
import { existsSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { gzipSync } from 'node:zlib'
import { MeshoptEncoder } from 'meshoptimizer/encoder'
import { simplerLevels, simplifierReady } from '../src/raysynapse/assets/simpler.mjs'
import { digest } from '../src/raysynapse/detailStock.ts'
import { terminalSource } from '../src/raysynapse/terminalStock.ts'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (name.endsWith('.json')) return { ...next(name, context), importAttributes: { type: 'json' } }
      if (/^\.\.?\//.test(name) && !/\.(ts|js)$/.test(name))
        name += existsSync(new URL(name + '.ts', context.parentURL)) ? '.ts' : '/index.ts'
    }
    return next(name, context)
  },
})
const { Works } = await import('../src/sandbox/port/kit.ts')
const { drawSection, harbourLots } = await import('../src/sandbox/urban/admiralty/drawing.ts')
const { prepareWorks } = await import('../src/sandbox/port/prepared.ts')
const { finish } = await import('../src/sandbox/view/slices.ts')
hooks.deregister()

// The ordinary meshopt error metric cannot see a change of categorical
// stock. Interpolating two IDs can manufacture a third material, including
// lights. Lock every shared position along such seams, across all copies
// of a vertex split for flat shading. Keep every pane, optic, marking,
// road treatment and atlas tile on its original triangles.
export function terminalLevels({ data, panel }) {
  const { position, normal, color, uv, indices } = data
  const n = position.length / 3
  if (!panel || !n || indices.length < 9000 * 3) return []
  const held = new Uint8Array(n), vertex = new Float32Array(16 * n)
  const material = i => panel[4 * i + 2]
  const fixed = i => {
    const m = material(i)
    return m < 64 || m >= 75 || m === 70 || m === 71 || uv[2 * i] >= 0 || uv[2 * i + 1] < -1.87
  }
  const positionKey = i => position[3 * i] + ',' + position[3 * i + 1] + ',' + position[3 * i + 2]
  const seams = new Map()
  for (let i = 0; i < n; i++) {
    const k = 16 * i
    for (let c = 0; c < 3; c++) {
      vertex[k + c] = position[3 * i + c]
      vertex[k + 3 + c] = normal[3 * i + c]
    }
    vertex[k + 6] = uv[2 * i]
    vertex[k + 7] = uv[2 * i + 1]
    for (let c = 0; c < 4; c++) vertex[k + 12 + c] = color[4 * i + c]
    const key = positionKey(i)
    const first = seams.get(key)
    if (fixed(i) || (first !== undefined && first !== material(i))) seams.set(key, -1)
    else if (first === undefined) seams.set(key, material(i))
  }
  for (let i = 0; i < n; i++) if (seams.get(positionKey(i)) === -1) held[i] = 1
  const preserved = new Set()
  const face = (a, b, c) => a + '/' + b + '/' + c
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i], b = indices[i + 1], c = indices[i + 2]
    if (fixed(a) || fixed(b) || fixed(c)) preserved.add(face(a, b, c))
  }
  // The drawings span kilometres. A UV unit on a service panel covers
  // centimetres, not the full width of a terminal.
  const levels = simplerLevels(vertex, indices, 0, { held, flags: ['Permissive'], weight: .00012, ratio: .65 })
  const usable = []
  for (const level of levels) {
    if (!(level.error < 16)) break
    const missing = new Set(preserved)
    const { index } = level
    for (let i = 0; i < index.length; i += 3) {
      const a = index[i], b = index[i + 1], c = index[i + 2]
      if (a >= n || b >= n || c >= n || material(a) !== material(b) || material(a) !== material(c)) return usable
      if (fixed(a) || fixed(b) || fixed(c)) {
        if (!preserved.has(face(a, b, c))) return usable
        missing.delete(face(a, b, c))
      }
    }
    if (missing.size) break
    usable.push(level)
  }
  return usable
}

export function* terminalDrawings(theme) {
  for (const section of ['command', 'apron', 'exchange', 'freight', ...harbourLots(theme).map(p => ({ harbour: p.name }))]) {
    const works = new Works()
    finish(drawSection(works, { theme, section, level: 0, rise: 0 }))
    if (works.g.idx.length < 9000 * 3) continue
    const part = finish(prepareWorks(works, false, true))
    if (part.rigid && !part.optical && !part.bands) {
      yield [typeof section === 'string' ? section : 'harbour ' + section.harbour, part]
    }
  }
}

export async function terminalArchive(theme, models = terminalDrawings(theme)) {
  await simplifierReady
  const blocks = [], drawings = {}
  let offset = 0
  for (const [name, part] of models) {
    const chain = terminalLevels(part)
    if (!chain.length) continue
    const source = await terminalSource(part.data.position, part.data.indices, part.panel)
    const levels = chain.map(({ index, error }) => {
      const raw = new Uint8Array(index.buffer, index.byteOffset, index.byteLength)
      const bytes = MeshoptEncoder.encodeIndexSequence(raw, index.length, 4)
      blocks.push(bytes)
      return { count: index.length, bytes: bytes.length, error }
    })
    drawings[name] = { source, offset, levels }
    for (const level of levels) offset += level.bytes
  }
  const bytes = gzipSync(Buffer.concat(blocks))
  return { drawings, bytes: bytes.length, unpacked: offset, payload: await digest(bytes), data: bytes.toString('base64') }
}

if (import.meta.main) {
  const stock = {}
  for (const theme of ['alpine', 'ice', 'badlands']) stock[theme] = await terminalArchive(theme)
  if (process.argv.includes('--release')) console.log(JSON.stringify(stock))
  else for (const [theme, { bytes, drawings }] of Object.entries(stock)) {
    console.log(theme, bytes, Object.keys(drawings).length)
    for (const [name, { levels }] of Object.entries(drawings))
      console.log(name, levels.map(l => [l.count / 3, Number(l.error.toFixed(3))]))
  }
}
