interface Field {
  name: string
  type: string
  width: number
  flat: boolean
}

interface Slot {
  flat: boolean
  width: number
  fields: Field[]
}

// The processor has already expanded macros, split declarations and assigned
// locations. Only touch its scalar/vector interface, never arbitrary GLSL.
const vertexOutput = /layout\(location = \d+\)\s+(flat\s+)?out (float|vec[234]) (\w+);/g
const fragmentInput = /layout\(location = \d+\)\s+(flat\s+)?in (float|vec[234]) (\w+);/g

/** Pack the two stages together. A fragment can never interpolate a flat
 * value, or inherit an attribute belonging to a different material variant. */
export function packVaryings(vertexCode: string, fragmentCode: string) {
  const declarations = [...vertexCode.matchAll(vertexOutput)]
  if (declarations.length <= 16) return { vertexCode, fragmentCode }
  const fields = declarations.map(([, flat, type, name]) => ({
    name, type, flat: !!flat, width: type === 'float' ? 1 : Number(type[3]),
  }))
  const slots: Slot[] = []
  // Largest first is optimal for these power-of-two slots and widths 1..4.
  for (const field of fields.sort((a, b) => b.width - a.width)) {
    let slot = slots.find(s => s.flat === field.flat && s.width + field.width <= 4)
    if (!slot) {
      slot = { flat: field.flat, width: 0, fields: [] }
      slots.push(slot)
    }
    slot.fields.push(field)
    slot.width += field.width
  }
  if (slots.length === fields.length) return { vertexCode, fragmentCode }

  function stage(code: string, fragment: boolean) {
    const variables = code.replace(fragment ? fragmentInput : vertexOutput, '$2 $3;')
    const bindings = []
    const transfer = []
    for (const [i, slot] of slots.entries()) {
      const direction = fragment ? 'in' : 'out'
      const type = slot.width === 1 ? 'float' : 'vec' + slot.width
      const wire = 'packedOutput' + i
      bindings.push('layout(location=' + i + ') ' + (slot.flat ? 'flat ' : '') + direction + ' ' + type + ' ' + wire + ';')
      let offset = 0
      for (const { name, width } of slot.fields) {
        const lane = wire + (width === slot.width ? '' : '.' + 'xyzw'.slice(offset, offset + width))
        transfer.push((fragment ? name + '=' + lane : lane + '=' + name) + ';')
        offset += width
      }
    }
    const body = variables.replace(/\bvoid\s+main\s*\(/, 'void shadeMaterial(')
    transfer.splice(fragment ? transfer.length : 0, 0, 'shadeMaterial();')
    return [body, ...bindings, 'void main(){', ...transfer, '}'].join('\n')
  }
  return { vertexCode: stage(vertexCode, false), fragmentCode: stage(fragmentCode, true) }
}
