// Procedural reference model, authored in glTF metres. No evaluator or remote resources.
import { Document, NodeIO } from '@gltf-transform/core'
import { join } from '@gltf-transform/functions'
import { CreateBoxVertexData } from '@babylonjs/core/Meshes/Builders/boxBuilder.js'
import { CreateCylinderVertexData } from '@babylonjs/core/Meshes/Builders/cylinderBuilder.js'
import { validateBytes } from 'gltf-validator'
import { readFileSync, writeFileSync, existsSync, mkdirSync, renameSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import Ajv from 'ajv'

const validate = new Ajv().compile(
  JSON.parse(readFileSync(new URL('../content/relay.schema.json', import.meta.url))),
)
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex')

export function definition(input) {
  if (input.schema === 0 && typeof input.panelCount === 'number') {
    const { panelCount, ...prev } = input
    input = { ...prev, schema: 1, arraySegments: panelCount }
  }
  if (!validate(input)) throw Error(JSON.stringify(validate.errors))
  const sockets = new Set(input.sockets.map((socket) => socket.id))
  if (sockets.size !== input.sockets.length) throw Error('/sockets duplicate connector')
  if (!sockets.has(input.instance.connector))
    throw Error('/instance/connector missing connector ' + input.instance.connector)
  return input
}

export async function compile(input) {
  const craft = definition(input)
  const doc = new Document()
  const buffer = doc.createBuffer(),
    scene = doc.createScene(craft.name)
  const materials = {}
  for (const [name, rgb] of Object.entries({
    ...craft.palette,
    frame: [0.42, 0.49, 0.56],
    dark: [0.026, 0.045, 0.075],
    traces: [0.165, 0.36, 0.67],
    signal: [1, 0.08, 0.01],
  })) {
    materials[name] = doc
      .createMaterial(name)
      .setBaseColorFactor([...rgb, 1])
      .setMetallicFactor(0.12)
      .setRoughnessFactor(0.55)
  }
  function part(material, translation, geometry, rotation) {
    const accessor = (type, arr) => doc.createAccessor().setBuffer(buffer).setType(type).setArray(arr)
    const { positions, normals, indices } = geometry
    // Babylon primitive builders use clockwise faces, glTF uses counterclockwise.
    const primitive = doc
      .createPrimitive()
      .setAttribute('POSITION', accessor('VEC3', new Float32Array(positions)))
      .setAttribute('NORMAL', accessor('VEC3', new Float32Array(normals)))
      .setIndices(accessor('SCALAR', new Uint16Array(indices).reverse()))
      .setMaterial(materials[material])
    const node = doc
      .createNode()
      .setMesh(doc.createMesh().addPrimitive(primitive))
      .setTranslation(translation)
    if (rotation) node.setRotation(rotation)
    scene.addChild(node)
  }
  const box = (mat, at, width, height, depth) =>
    part(mat, at, CreateBoxVertexData({ width, height, depth }))
  const tube = (mat, at, height, diameterBottom, diameterTop = diameterBottom, axis = 'z') =>
    part(
      mat,
      at,
      CreateCylinderVertexData({ diameterTop, diameterBottom, height, tessellation: 24 }),
      axis === 'z'
        ? [Math.SQRT1_2, 0, 0, Math.SQRT1_2]
        : axis === 'x'
          ? [0, 0, Math.SQRT1_2, Math.SQRT1_2]
          : undefined,
    )
  box('foil', [0, 0, 0], 1.42, 1.32, 2.0)
  for (const z of [-1.05, -0.47, 0.67, 1.05]) box('bus', [0, 0, z], 1.53, 1.43, 0.13)
  for (const x of [-0.69, 0.69]) for (const y of [-0.64, 0.64]) box('frame', [x, y, 0], 0.1, 0.1, 2.13)
  tube('bus', [0, 0, 1.38], 0.54, 1.23)
  tube('dark', [0, 0, 1.69], 0.13, 1.21)
  tube('foil', [0, 0, 1.82], 0.18, 1.12, 0.84)
  tube('bus', [0, 0, 2.07], 0.36, 0.8)
  tube('dark', [0, 0, 2.26], 0.04, 0.64)
  tube('panel', [0, 0, 2.29], 0.04, 0.55)
  tube('dark', [0, 0, -1.29], 0.37, 0.57, 0.78)
  tube('frame', [0, 0, -1.7], 0.55, 0.98, 0.53)
  tube('dark', [0, 0, -1.99], 0.05, 0.92)
  tube('frame', [0, 0, 0.1], 2.65, 0.19, 0.19, 'x')
  for (const side of [-1, 1]) {
    box('bus', [side * 0.78, -0.31, -0.2], 0.21, 0.4, 1.12)
    for (let i = 0; i < craft.arraySegments; i++) {
      const cx = (1.86 + 1.39 * i) * side
      box('frame', [cx, 0, 0], 1.37, 0.07, 2.46)
      for (const d of [-1, 1]) {
        box('panel', [cx, d * 0.043, 0], 1.29, 0.021, 2.36)
        for (let j = -3; j <= 3; j++) box('traces', [cx, d * 0.058, j * 0.298], 1.28, 0.008, 0.016)
        for (let j = -1; j <= 1; j++) box('traces', [cx + j * 0.327, d * 0.058, 0], 0.016, 0.008, 2.35)
      }
    }
  }
  tube('foil', [0.33, 1.04, -0.64], 0.62, 0.16, 0.16, 'y')
  tube('bus', [0.33, 1.41, -0.64], 0.28, 0.52, 1.36, 'y')
  tube('frame', [0.33, 1.73, -0.64], 0.35, 0.04, 0.04, 'y')
  tube('signal', [0.33, 1.96, -0.64], 0.12, 0.14, 0.14, 'y')
  box('signal', [0.73, 0.57, 0.25], 0.1, 0.13, 0.56)
  await doc.transform(join())
  for (const socket of craft.sockets)
    scene.addChild(doc.createNode('socket.' + socket.id).setTranslation(socket.position))
  const bytes = await new NodeIO().writeBinary(doc)
  const { issues } = await validateBytes(bytes)
  if (issues.numErrors || issues.numWarnings || bytes.length > 1048576)
    throw Error(JSON.stringify(issues))
  return { bytes, craft, issues }
}

function publish(filename, bytes) {
  if (existsSync(filename) && hash(readFileSync(filename)) === hash(bytes)) return 'unchanged'
  const tmp = filename + '.' + process.pid
  writeFileSync(tmp, bytes)
  renameSync(tmp, filename)
  return 'updated'
}

if (resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const definitionFile = readFileSync('content/relay.json')
  if (definitionFile.length > 16384) throw Error('oversized definition')
  const { bytes, craft, issues } = await compile(JSON.parse(definitionFile))
  const files = ['earth.jpg', 'night.jpg'].map((file) => {
    const data = readFileSync('public/' + file)
    if (data.length > 2 * 1024 ** 2) throw Error('oversized texture ' + file)
    return { file, sha256: hash(data), bytes: data.length, credit: 'NASA Earth Observatory' }
  })
  const manifest = {
    schema: 1,
    definition: hash(definitionFile),
    id: craft.id,
    name: craft.name,
    sockets: craft.sockets,
    instance: craft.instance,
    model: {
      file: 'relay.glb',
      sha256: hash(bytes),
      bytes: bytes.length,
      credit: 'Gravity Engine procedural model',
    },
    maps: files,
  }
  const model = publish('public/relay.glb', bytes)
  const index = publish('src/assets.json', JSON.stringify(manifest, null, 2) + '\n')
  mkdirSync('artifacts', { recursive: true })
  publish('artifacts/restricted.json', JSON.stringify({ schema: 1, assets: [] }) + '\n')
  console.log(JSON.stringify({ model, index, issues, manifest }))
}
