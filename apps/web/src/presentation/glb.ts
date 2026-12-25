// Resource policy shared by the offline compiler and the untrusted browser
// byte stream. Inspect the GLB JSON envelope before either library allocates
// accessors, resolves a URI, initializes a decoder or walks a scene graph.
export const MiB = 1024 * 1024
export const MAX_GLB = 8 * MiB
export const MAX_RESIDENT = 64 * MiB

export function checkEnvelope(bytes: Uint8Array) {
  if (bytes.byteLength < 28 || bytes.byteLength > MAX_GLB) throw Error('GLB size exceeds bounds')
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const word = (i: number) => view.getUint32(i, true)
  const end = 20 + word(12)
  if (
    word(0) !== 0x46546c67 ||
    word(4) !== 2 ||
    word(8) !== bytes.byteLength ||
    word(16) !== 0x4e4f534a ||
    end > MiB ||
    end % 4 ||
    end + 8 > bytes.byteLength ||
    word(end + 4) !== 0x004e4942 ||
    word(end) % 4 ||
    end + 8 + word(end) !== bytes.byteLength
  )
    throw Error('Expected GLB 2 with bounded JSON and a single embedded BIN chunk')
  const data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(20, end)))
  const inspect = (value: unknown, depth: number) => {
    if (depth > 32) throw Error('GLB metadata nesting exceeds 32')
    if (typeof value === 'number' && !Number.isFinite(value)) throw Error('Non-finite GLB value')
    if (value === null || typeof value !== 'object') return
    for (const [key, field] of Object.entries(value)) {
      if (/^(uri|script|extensions|__proto__|constructor|prototype)$/i.test(key))
        throw Error('GLB requires embedded core resources only, found ' + key)
      if (key === 'name' && typeof field === 'string' && field.length > 256)
        throw Error('GLB name exceeds 256 characters')
      inspect(field, depth + 1)
    }
  }
  inspect(data, 0)
  if (
    data?.asset?.version !== '2.0' ||
    data.extensionsUsed ||
    data.extensionsRequired ||
    !Array.isArray(data.buffers) ||
    data.buffers.length !== 1 ||
    !Array.isArray(data.scenes) ||
    data.scenes.length !== 1 ||
    !(data.buffers[0]?.byteLength > 0 && data.buffers[0].byteLength <= word(end))
  )
    throw Error('Expected one GLB scene, one embedded buffer and no decoder extensions')

  function list(value: unknown, limit: number, name: string): any[] {
    if (value === undefined) return []
    if (!Array.isArray(value) || value.length > limit) throw Error('Invalid GLB ' + name + ' count')
    return value
  }
  const nodes = list(data.nodes, 2048, 'node')
  const meshes = list(data.meshes, 512, 'mesh')
  const accessors = list(data.accessors, 4096, 'accessor')
  list(data.bufferViews, 4096, 'buffer view')
  list(data.materials, 256, 'material')
  list(data.textures, 64, 'texture')
  for (const image of list(data.images, 16, 'image')) {
    if (!['image/jpeg', 'image/png'].includes(image.mimeType) || !Number.isInteger(image.bufferView))
      throw Error('Expected embedded PNG or JPEG')
  }
  for (const skin of list(data.skins, 32, 'skin')) list(skin.joints, 256, 'joint')
  // Conservative decoded size, including sparse and implicit zero accessors.
  let decoded = 0
  const widths = new Map([
    ['SCALAR', 1],
    ['VEC2', 2],
    ['VEC3', 3],
    ['VEC4', 4],
    ['MAT2', 4],
    ['MAT3', 9],
    ['MAT4', 16],
  ])
  for (const a of accessors) {
    const width = widths.get(a.type)
    if (!width || !Number.isSafeInteger(a.count) || a.count < 1 || a.count > 1_500_000)
      throw Error('Invalid GLB accessor type or count')
    decoded += a.count * width * 4
    if (decoded > MAX_RESIDENT) throw Error('GLB accessor allocation exceeds budget')
  }
  let keys = 0
  for (const clip of list(data.animations, 64, 'animation')) {
    const samplers = list(clip.samplers, 1024, 'animation sampler')
    for (const channel of list(clip.channels, 1024, 'animation channel')) {
      keys += accessors[samplers[channel.sampler]?.output]?.count ?? Infinity
      if (keys > 250_000) throw Error('GLB animation key budget exceeded')
    }
  }
  let vertices = 0,
    elements = 0,
    draws = 0
  const visited = new Set<number>()
  function visit(id: number, depth: number) {
    if (depth > 64 || visited.has(id) || !Number.isInteger(id) || !nodes[id])
      throw Error('Invalid, repeated or deeply nested GLB node ' + id)
    visited.add(id)
    const n = nodes[id]
    if (n.mesh !== undefined) {
      const mesh = meshes[n.mesh]
      if (!mesh) throw Error('Missing GLB mesh')
      for (const p of list(mesh.primitives, 256, 'primitive')) {
        const count = accessors[p.attributes?.POSITION]?.count
        vertices += count ?? Infinity
        elements += (p.indices === undefined ? count : accessors[p.indices]?.count) ?? Infinity
        list(p.targets, 16, 'morph target')
        if (++draws > 2048 || vertices > 500_000 || elements > 1_500_000)
          throw Error('GLB submitted geometry exceeds budget')
      }
    }
    for (const child of list(n.children, 2048, 'child')) visit(child, depth + 1)
  }
  for (const root of list(data.scenes[0].nodes, 2048, 'root')) visit(root, 1)
  if (!draws || visited.size !== nodes.length) throw Error('Expected reachable geometry and nodes')
  return { vertices, elements, draws, nodes: nodes.length, decoded, keys }
}
