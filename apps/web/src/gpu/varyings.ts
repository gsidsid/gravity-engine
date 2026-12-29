// Babylon has already expanded macros, assigned locations and linked missing
// inputs. Transform only those scalar/vector pairs whose layouts we understand.
const outputs = /layout\s*\([^)]*\blocation\s*=[^)]*\)\s*[^;{}]*\bout\b[^;{}]*;/g
const inputs = /layout\s*\([^)]*\blocation\s*=[^)]*\)\s*[^;{}]*\bin\b[^;{}]*;/g
const field = /^layout\(\s*location\s*=\s*(\d+)\s*\)\s*(flat\s+)?(?:in|out)\s+(float|vec[234])\s+(\w+);$/
const portableLimit = 16

function parse(line: string) {
  const match = field.exec(line)
  if (!match) return
  const [, location, flat, type, name] = match
  return { location: Number(location), flat: !!flat, type, name, width: type === 'float' ? 1 : Number(type[3]) }
}

function lanes(name: string, start: number, count: number, total: number) {
  return count === total ? name : name + '.' + 'xyzw'.slice(start, start + count)
}

/** Interpolation is component-wise. Pack consecutive lanes of the same
 * interpolation mode, even when a vec3 straddles two locations. Both stages
 * use the exact same plan. No quantization or extra texture reads. */
export function packVaryings(vertexCode: string, fragmentCode: string) {
  const original = { vertexCode, fragmentCode }
  const rows = vertexCode.match(outputs)
  if (!rows || rows.length <= portableLimit) return original
  const fields = rows.map(parse)
  const linked = (fragmentCode.match(inputs) ?? []).map(parse)
  // Matrices, arrays, integers and special qualifiers keep the original
  // interface as a whole. Renumbering only part can alias another input.
  if (!fields.every(f => !!f) || !linked.every(f => !!f)) return original
  const byLocation = new Map(linked.map(f => [f.location, f]))
  if (byLocation.size !== fields.length || linked.length !== fields.length) return original
  for (const { name, type, flat, location } of fields) {
    const input = byLocation.get(location)
    if (input?.name !== name || input.type !== type || input.flat !== flat) return original
    byLocation.delete(location)
  }

  const declarations: string[] = []
  const writes: string[] = []
  const reads: string[] = []
  for (const flat of [false, true]) {
    const group = fields.filter(f => f.flat === flat).sort((a, b) => b.width - a.width)
    let remaining = group.reduce((sum, f) => sum + f.width, 0)
    let used = 0, size = 0, wire = ''
    for (const { name, width } of group) {
      let start = 0
      while (start < width) {
        if (used === size) {
          used = 0
          size = Math.min(4, remaining)
          const i = declarations.length
          wire = 'gravityWire' + i
          const type = size === 1 ? 'float' : 'vec' + size
          declarations.push('layout(location=' + i + ') ' + (flat ? 'flat ' : '') + 'out ' + type + ' ' + wire + ';')
        }
        const n = Math.min(width - start, size - used)
        const destination = lanes(wire, used, n, size)
        const value = lanes(name, start, n, width)
        writes.push(destination + '=' + value + ';')
        reads.push(value + '=' + destination + ';')
        remaining -= n
        start += n
        used += n
      }
    }
  }
  if (declarations.length >= fields.length) return original
  const entry = /\bvoid\s+main\s*\(/
  function body(code: string, pattern: RegExp) {
    return code.replace(pattern, line => line.replace(field, '$3 $4;')).replace(entry, 'void gravityMaterial(')
  }
  const bindings = declarations.join('\n')
  return {
    vertexCode: [body(vertexCode, outputs), bindings, 'void main(){gravityMaterial();', ...writes, '}'].join('\n'),
    fragmentCode: [body(fragmentCode, inputs), bindings.replace(/\bout\b/g, 'in'), 'void main(){', ...reads, 'gravityMaterial();}'].join('\n'),
  }
}
