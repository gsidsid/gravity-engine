import { Logger, NodeIO } from '@gltf-transform/core'
import { getBounds, prune } from '@gltf-transform/functions'
import { validateBytes } from 'gltf-validator'
import sharp from 'sharp'
import { checkEnvelope, MAX_RESIDENT } from '../../src/presentation/glb.ts'
import { fromAsset, fromAssetRotation, distance } from '../../src/presentation/basis.ts'

const io = new NodeIO().setLogger(new Logger(Logger.Verbosity.SILENT))
const tolerance = 1e-5
const finite = (v) => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite)
const close = (a, b, eps) => finite(a) && finite(b) && distance(a, b) <= eps
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

function one(list, name) {
  if (list.length !== 1) throw Error((list.length ? 'Ambiguous ' : 'Missing ') + name)
  return list[0]
}

function socketPose(root, { node, outward, up }, animated) {
  const n = one(
    root.listNodes().filter((v) => v.getName() === node),
    'connector node ' + node,
  )
  for (let parent = n; parent; parent = parent.getParentNode())
    if (animated.has(parent)) throw Error(node + ' requires a static attachment chain')
  const m = n.getWorldMatrix()
  const [x, y, z] = [0, 4, 8].map((i) => m.slice(i, i + 3))
  const normal = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]]
  if (
    [x, y, z].some((v) => !finite(v) || Math.abs(dot(v, v) - 1) > tolerance) ||
    Math.abs(dot(x, y)) > tolerance ||
    !close(normal, z, tolerance) ||
    outward[1] === up[1]
  )
    throw Error(node + ' requires orthogonal axes and a rigid right-handed transform')
  const basis = (axis) =>
    fromAsset({ X: x, Y: y, Z: z }[axis[1]].map((v) => (axis[0] === '-' ? -v : v)))
  const position = n.getWorldTranslation()
  if (!finite(position) || position.some((v) => Math.abs(v) > 100000))
    throw Error(node + ' invalid position')
  return {
    node,
    position,
    at_m: fromAsset(position),
    rotation_xyzw: fromAssetRotation(n.getWorldRotation()),
    outward: basis(outward),
    up: basis(up),
  }
}

async function decode(bytes, sockets) {
  const stats = checkEnvelope(bytes)
  const { issues } = await validateBytes(bytes, { format: 'glb', maxIssues: 1024 })
  if (issues.numErrors || issues.numWarnings || issues.truncated) {
    const messages = issues.messages.filter((v) => v.severity < 2).slice(0, 8)
    throw Error('Khronos glTF Validator rejected input ' + JSON.stringify(messages))
  }
  const doc = await io.readBinary(bytes)
  const root = doc.getRoot()
  const images = []
  let resident_bytes = stats.decoded + bytes.byteLength
  for (const texture of root.listTextures()) {
    const input = texture.getImage()
    const image = sharp(input, { limitInputPixels: 4096 * 4096, failOn: 'warning' })
    const { format, width, height, pages } = await image.metadata()
    if ('image/' + format !== texture.getMimeType() || width > 4096 || height > 4096 || pages > 1)
      throw Error('Unsupported, animated or oversized texture')
    // Allow for mipmaps and independent linear / sRGB uploads.
    resident_bytes += width * height * 12
    if (resident_bytes > MAX_RESIDENT) throw Error('Decoded texture budget exceeded')
    await image.stats()
    images.push({ format, width, height })
  }
  if (resident_bytes > MAX_RESIDENT) throw Error('GLB resident estimate exceeds 64 MiB')
  const animated = new Set()
  const clips = root.listAnimations().map((clip) => ({
    name: clip.getName(),
    targets: clip.listChannels().map((c) => {
      const target = c.getTargetNode()
      animated.add(target)
      return { node: target.getName(), path: c.getTargetPath() }
    }),
  }))
  const poses = sockets.map((socket) => socketPose(root, socket, animated))
  const bounds = getBounds(root.listScenes()[0])
  for (const v of [bounds.min, bounds.max])
    if (!finite(v) || v.some((n) => Math.abs(n) > 100000))
      throw Error('Invalid or oversized mesh bounds')
  return {
    doc,
    descriptor: {
      format: 1,
      unit: 'm',
      bounds,
      poses,
      clips,
      images,
      materials: root.listMaterials().map((m) => m.getName()),
      stats: { ...stats, resident_bytes },
      validator: { errors: issues.numErrors, warnings: issues.numWarnings, infos: issues.numInfos },
    },
  }
}

function compareSockets(original, changed) {
  for (const expected of original.poses) {
    const pose = one(
      changed.poses.filter((s) => s.node === expected.node),
      'replacement socket ' + expected.node,
    )
    if (
      !close(pose.at_m, expected.at_m, 0.001) ||
      !close(pose.outward, expected.outward, tolerance) ||
      !close(pose.up, expected.up, tolerance)
    )
      throw Error(expected.node + ' replacement socket moved')
  }
}

export async function importGLB(bytes, recipe) {
  const { doc, descriptor } = await decode(bytes, recipe.sockets)
  if (!recipe.prune && !recipe.colors?.length) return { bytes, descriptor }
  for (const { material, rgba } of recipe.colors ?? []) {
    const m = one(
      doc
        .getRoot()
        .listMaterials()
        .filter((m) => m.getName() === material),
      'material ' + material,
    )
    m.setBaseColorFactor(rgba)
  }
  if (recipe.prune)
    await doc.transform(prune({ keepLeaves: true, keepAttributes: true, keepSolidTextures: true }))
  const output = await io.writeBinary(doc)
  const changed = await decode(output, recipe.sockets)
  compareSockets(descriptor, changed.descriptor)
  if (JSON.stringify(descriptor.clips) !== JSON.stringify(changed.descriptor.clips))
    throw Error('Animation targets changed on export')
  return { bytes: output, descriptor: changed.descriptor }
}

// This adapter checks the bindings that require the actual GLB. Only the
// workshop compiler validates the physical blueprint and issues its digest.
export function verifyBindings(assets, models, workshop) {
  for (const asset of assets)
    if (asset.fallback) compareSockets(models.get(asset.id), models.get(asset.fallback))
  if (!workshop) return []
  if (
    workshop.schema !== 1 ||
    workshop.units !== 'SI' ||
    !Array.isArray(workshop.artwork) ||
    !workshop.artwork.length ||
    workshop.artwork.length > 512 ||
    !Array.isArray(workshop.parts) ||
    workshop.parts.length > 512
  )
    throw Error('Expected SI workshop 1 artwork and parts')
  const seen = new Set()
  const errors = []
  for (const art of workshop.artwork) {
    const desc = models.get(art.asset)
    const asset = assets.find((a) => a.id === art.asset)
    if (!desc || desc.model.sha256 !== art.sha256)
      throw Error('Workshop asset revision mismatch ' + art.asset)
    if (
      seen.has(art.part) ||
      !Array.isArray(art.anchors) ||
      art.anchors.length > 128 ||
      Object.keys(asset.credit).some((k) => art.credit?.[k] !== asset.credit[k])
    )
      throw Error('Invalid workshop binding or credit ' + art.part)
    seen.add(art.part)
    const part = one(
      workshop.parts.filter((p) => p.kind === art.part),
      'workshop part ' + art.part,
    )
    const used = new Set(),
      nodes = new Set()
    for (const anchor of art.anchors) {
      const pose = one(
        desc.poses.filter((s) => s.node === anchor.node),
        'artwork node ' + anchor.node,
      )
      const port = one(
        (part.connectors ?? []).filter((c) => c.id === anchor.connector),
        'connector ' + anchor.connector,
      )
      if (
        used.has(port.id) ||
        nodes.has(pose.node) ||
        !close(pose.position, anchor.position, 0.001) ||
        !close(pose.at_m, port.at_m, 0.001) ||
        !close(fromAsset(anchor.position), port.at_m, 0.001) ||
        !close(pose.outward, port.outward, tolerance) ||
        !close(pose.up, port.up, tolerance)
      )
        throw Error(
          art.part + '.' + pose.node + ' duplicate or misaligned workshop connector ' + port.id,
        )
      used.add(port.id)
      nodes.add(pose.node)
      errors.push({
        part: art.part,
        connector: port.id,
        asset: art.asset,
        node: pose.node,
        error_m: distance(pose.at_m, port.at_m),
        outward_error: distance(pose.outward, port.outward),
        up_error: distance(pose.up, port.up),
      })
    }
  }
  return errors
}
