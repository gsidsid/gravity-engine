// Lab only. Install before navigation with page.addInitScript(terrainRadiance).
// Applies to deferred shading, including the atmosphere. The second exposure
// conversion is algebraically redundant but floating-point rounding can change.
// Require matched captures and the same shader bindings before comparing time.
export function terrainRadiance({ linear = true, defer = true } = {}) {
  const gl = WebGL2RenderingContext.prototype, source = gl.shaderSource
  const report = window.__terrainRadiance = { candidates: 0, replaced: 0, pairs: 0, linear, defer }
  gl.shaderSource = function (shader, text) {
    if (!text.includes('vec3 throughDust(') || !text.includes('float brightness(vec3 d)'))
      return source.call(this, shader, text)
    report.candidates++
    let patch = text, pairs = 0
    const change = (from, to) => {
      if (patch.split(from).length !== 2) throw Error('Unexpected shape in shade shader near ' + from)
      patch = patch.replace(from, to)
    }
    if (linear) {
      change('vec3 adopt(vec3 shown){', 'vec3 linearAdopt(vec3 shown){')
      change('return pack(toneInverse(unpack(min(d,vec3(.97))))+3.4*max(d-.97,vec3(0.)));',
        `return max(toneInverse(unpack(min(d,vec3(.97))))+3.4*max(d-.97,vec3(0.)),vec3(0.));
}
vec3 adopt(vec3 shown){
  return pack(linearAdopt(shown));`)
      // Leave all standalone display and emission conversions in place.
      const begin = 'unpack(adopt('
      for (let i = patch.indexOf(begin); i !== -1; i = patch.indexOf(begin)) {
        const start = i + begin.length
        let depth = 1, j = start
        for (; depth && j < patch.length; j++) {
          if (patch[j] === '(') depth++
          else if (patch[j] === ')') depth--
        }
        if (depth || patch[j] !== ')') throw Error('Unpaired radiance conversion')
        patch = patch.slice(0, i) + 'linearAdopt(' + patch.slice(start, j) + patch.slice(j + 1)
        pairs++
      }
      if (pairs !== 9) throw Error('Unexpected conversion count ' + pairs)
    }
    if (defer) {
      change('vec3 seen=pack(light);', '')
      change('if(low.a<1.){light=light*low.a+low.rgb;seen=pack(light);}', 'if(low.a<1.)light=light*low.a+low.rgb;')
      change('mix(adopt(fogTint),seen,exp(', 'mix(adopt(fogTint),pack(light),exp(')
    }
    report.pairs += pairs
    report.replaced += Number(patch !== text)
    return source.call(this, shader, patch)
  }
}
