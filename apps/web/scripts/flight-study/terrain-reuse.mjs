// Held-pose experiment only. Memoize the integer result of lots() on a
// finite lattice. One RGBA32UI texel covers all four corners of swell().
// No interpolation, wrapping or conversion to a reduced-precision format.
// This function must remain self-contained for page.addInitScript.
export function terrainReuse(gl) {
  const name = 'terrainLattice_', side = 1024, half = side / 2, slab = 64
  const need = (ok, why) => { if (!ok) throw Error(why) }
  let trial, texture

  // Rows include the *next* corner at +half. A square crossing the table
  // edge has the same last gradient as its procedurally evaluated neighbour.
  function fill(data, start, seed) {
    const hash = (x, y) => {
      let h = Math.imul(Math.imul(x, 1597334673) ^ y ^ seed, 1597334673)
      h = Math.imul(h ^ (h >>> 15), 2246822519)
      return (h ^ (h >>> 13)) >>> 0
    }
    let i = 0
    for (let y = start - half; y < start - half + slab; y++) {
      const a = Math.imul(y, 3812015801), b = Math.imul(y + 1, 3812015801)
      let lo = hash(-half, a), hi = hash(-half, b)
      for (let x = 1 - half; x <= half; x++) {
        data[i++] = lo
        data[i++] = lo = hash(x, a)
        data[i++] = hi
        data[i++] = hi = hash(x, b)
      }
    }
  }
  function upload(info) {
    const target = gl.TEXTURE_2D_ARRAY
    const old = gl.getParameter(gl.ACTIVE_TEXTURE)
    const buffer = gl.getParameter(gl.PIXEL_UNPACK_BUFFER_BINDING)
    const unpack = [gl.UNPACK_ALIGNMENT, gl.UNPACK_FLIP_Y_WEBGL, gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,
      gl.UNPACK_ROW_LENGTH, gl.UNPACK_IMAGE_HEIGHT, gl.UNPACK_SKIP_ROWS,
      gl.UNPACK_SKIP_PIXELS, gl.UNPACK_SKIP_IMAGES].map(k => [k, gl.getParameter(k)])
    try {
      gl.activeTexture(gl.TEXTURE0 + info.unit)
      need(!gl.getParameter(gl.TEXTURE_BINDING_2D_ARRAY) && !gl.getParameter(gl.SAMPLER_BINDING),
        'Reserved terrain sampler already occupied')
      texture = gl.createTexture()
      need(texture, 'Cannot allocate terrain lattice')
      gl.bindTexture(target, texture)
      gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
      gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
      gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null)
      for (const [k] of unpack) gl.pixelStorei(k, k === gl.UNPACK_ALIGNMENT ? 4 : 0)
      gl.texStorage3D(target, 1, gl.RGBA32UI, side, side, info.seeds.length)
      const data = new Uint32Array(side * slab * 4)
      info.scratchBytes = data.byteLength
      for (const [layer, seed] of info.seeds.entries()) {
        for (let y = 0; y < side; y += slab) {
          fill(data, y, seed)
          gl.texSubImage3D(target, 0, 0, y, layer, side, slab, 1, gl.RGBA_INTEGER, gl.UNSIGNED_INT, data)
        }
      }
    } finally {
      for (const [k, value] of unpack) gl.pixelStorei(k, value)
      gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, buffer)
      gl.activeTexture(old)
    }
  }
  function begin(log, snapshots) {
    need(!trial, 'Unclosed terrain lattice trial')
    if (!['reuse', 'reuse-swell', 'reuse-census'].includes(log.mode)) return
    const start = performance.now()
    const chart = new Set()
    // All selected snapshots come from one live chart. Check it instead
    // of silently accepting part of a different world's lattice.
    const unit = gl.getParameter(gl.MAX_COMBINED_TEXTURE_IMAGE_UNITS) - 1
    need(unit > 0, 'Missing spare terrain sampler')
    for (const entry of snapshots) if (entry) {
      const { pair: { bindings }, values } = entry
      const at = bindings.findIndex(b => b.n === 'landed')
      need(at >= 0 && Number.isInteger(values[at]), 'No chart seed')
      chart.add(values[at] >>> 0)
      for (let i = 0; i < bindings.length; i++) {
        // The mirror represents all sampler inputs as integer scalars.
        need(!bindings[i].sampler || values[i] !== unit, 'Reserved terrain unit used by a captured input')
      }
    }
    need(chart.size === 1, 'Expected one terrain chart')
    const [key] = chart, seeds = key === 0 ? [0] : [0, key]
    const cells = side * side * seeds.length
    trial = log
    const info = log.reuse = { unit, seeds, side, cells, bytes: cells * 16, bound: 0,
      singleCorners: log.mode !== 'reuse-swell', verifiedBinding: false }
    upload(info)
    // CPU fill and enqueue only. The warm-up draw pays any deferred upload.
    info.prepareSubmitMs = performance.now() - start
  }
  function source(fs, flags) {
    need(trial && !fs.includes(name), 'Missing trial or duplicate lattice sampler')
    const census = trial.mode === 'reuse-census', singles = trial.reuse.singleCorners
    const compact = s => s.replace(/\s/g, '')
    const body = fs.match(/vec2\s+lots\s*\(\s*ivec2\s+c\s*\)\s*\{[^{}]*\}/g)
    need(body?.length === 1 && compact(body[0]) === compact(`vec2 lots(ivec2 c){
      uvec2 q=uvec2(c)*uvec2(1597334673u,3812015801u);
      uint h=(q.x^q.y^sown)*1597334673u;
      h^=h>>15;h*=2246822519u;h^=h>>13;
      return vec2(h&65535u,h>>16)/65535.-.5;
    }`), 'Changed terrain lattice')
    function once(marker, replacement) {
      need(fs.split(marker).length === 2, 'Changed terrain shader near ' + marker)
      fs = fs.replace(marker, () => replacement)
    }
    // Do not change how floats are formed, coordinates are rounded or
    // interpolation is evaluated. The original integer function remains
    // the fallback for every unrepresented cell and every unrelated seed.
    const count = lane => census ? 'latticeTally_.' + lane + '++;' : ''
    once(body[0], `
uniform highp usampler2DArray ${name};
${census ? 'highp uvec4 latticeTally_=uvec4(0u);' : ''}
bool resident_(ivec2 c){
  return (sown==0u||sown==uint(landed))&&all(greaterThanEqual(c,ivec2(-${half})))&&all(lessThan(c,ivec2(${half})));
}
highp uvec4 latticeRead_(ivec2 c){
  return texelFetch(${name},ivec3(c+${half},sown==0u?0:1),0);
}
vec2 gradientOf_(highp uint h){return vec2(h&65535u,h>>16)/65535.-.5;}
${body[0].replace('lots', 'fallbackLots_')}
vec2 lots(ivec2 c){
  ${singles ? `if(resident_(c)){${count('z')}return gradientOf_(latticeRead_(c).x);}
  ${count('w')}` : ''}
  return fallbackLots_(c);
}`)
    once('vec2 a=lots(c),b=lots(c+ivec2(1,0)),g=lots(c+ivec2(0,1)),h=lots(c+1);',
      `vec2 a,b,g,h;
  if(resident_(c)){
    ${count('x')}
    highp uvec4 corners_=latticeRead_(c);
    a=gradientOf_(corners_.x);b=gradientOf_(corners_.y);g=gradientOf_(corners_.z);h=gradientOf_(corners_.w);
  }else{
    ${count('y')}
    a=fallbackLots_(c);b=fallbackLots_(c+ivec2(1,0));g=fallbackLots_(c+ivec2(0,1));h=fallbackLots_(c+1);
  }`)
    if (!census) return fs
    // Measure accesses on unambiguous winning pixels, never on helpers.
    // The existing MRT witness verifier also checks every other attachment.
    for (const [which, n] of [['swell hits', 7], ['swell misses', 7], ['single hits', 8], ['single misses', 8]])
      for (let i = 0; i < n; i++) flags.push(which + ' ' + i)
    flags.push('lattice overflow')
    once('void main(){', 'void measuredTerrain_(){')
    return fs + `
void main(){
  measuredTerrain_();
  highp uvec4 limit_=uvec4(127u,127u,255u,255u),n_=min(latticeTally_,limit_);
  highp uint bits_=2147483648u|n_.x|(n_.y<<7)|(n_.z<<14)|(n_.w<<22);
  if(any(greaterThan(latticeTally_,limit_)))bits_|=1073741824u;
  lumenMeta=vec4(uvec4(bits_,bits_>>8,bits_>>16,bits_>>24)&255u)/255.;
}`
  }
  function bind(program) {
    if (!trial) return
    const previous = gl.getParameter(gl.CURRENT_PROGRAM)
    const location = gl.getUniformLocation(program, name)
    need(location, 'Terrain sampler inactive')
    try {
      gl.useProgram(program)
      gl.uniform1i(location, trial.reuse.unit)
      trial.reuse.bound++
    } finally { gl.useProgram(previous) }
  }
  function end() {
    if (!trial) return
    const { reuse } = trial
    trial = undefined
    if (!texture) return
    const old = gl.getParameter(gl.ACTIVE_TEXTURE)
    try {
      gl.activeTexture(gl.TEXTURE0 + reuse.unit)
      const same = gl.getParameter(gl.TEXTURE_BINDING_2D_ARRAY) === texture
      reuse.verifiedBinding = same && !gl.getParameter(gl.SAMPLER_BINDING)
      if (same) gl.bindTexture(gl.TEXTURE_2D_ARRAY, null)
    } finally {
      gl.activeTexture(old)
      gl.deleteTexture(texture)
      texture = undefined
    }
    need(reuse.verifiedBinding, 'Terrain lattice binding changed during replay')
  }
  return { begin, source, bind, end, active: () => !!trial, allow: n => !!trial && n === name }
}

export function reuseCounts(log) {
  if (log.mode !== 'reuse-census' || !log.counts) return
  function total(which, bits) {
    let n = 0
    for (let i = 0; i < bits; i++) n += log.counts[which + ' ' + i] * 2 ** i
    return n
  }
  const swell = { hits: total('swell hits', 7), misses: total('swell misses', 7) }
  const singles = { hits: total('single hits', 8), misses: total('single misses', 8) }
  const hits = swell.hits * 4 + singles.hits, misses = swell.misses * 4 + singles.misses
  const overflowPixels = log.counts['lattice overflow']
  return { swell, singles, hits, misses, overflowPixels,
    active: hits > 0 && log.reuse?.verifiedBinding && !log.error,
    cornerHitFraction: overflowPixels === 0 && hits + misses > 0 ? hits / (hits + misses) : null }
}
