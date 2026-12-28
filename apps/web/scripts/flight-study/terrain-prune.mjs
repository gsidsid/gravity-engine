// Serialize this function directly into shaderSource. It sees the post-
// Babylon fragment, with the #if choices already made. Never guess at an
// unsupported input in the cold launch. A measurement must separately
// require replacements and zero errors. These are GLSL counts, not ISA.
export function pruneTerrain(text, report = {}) {
  report.seen ??= 0
  report.eligible ??= 0
  report.replaced ??= 0
  report.programs ??= []
  report.errors ??= []
  if (!text.includes('vec3 p=landPoint;')) return text
  const defined = name => new RegExp('^#define[ \\t]+' + name + '\\b', 'm').test(text)
  const tiled = defined('TILED'), contact = defined('CONTACT_GROUND')
  if (!tiled && !contact) return text
  report.seen++
  const alpine = defined('ALPINE_TILE'), warm = defined('WARM_TILE')
  if (!alpine && !warm) return text
  report.eligible++
  const variant = alpine ? 'ALPINE_TILE' : defined('DUNE_TILE') ? 'DUNE_TILE' : 'WARM_TILE'
  const geometry = tiled ? 'TILED' : 'CONTACT_GROUND'
  const check = (ok, detail) => { if (!ok) throw Error(detail) }
  // Ignore braces, names and numeric assertions appearing in comments.
  // Preserve all original text outside removed statements/functions.
  const code = s => s.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, m => ' '.repeat(m.length))
  function end(s, open) {
    let depth = 0
    for (let i = open; i < s.length; i++) {
      if (s[i] === '{') depth++
      if (s[i] === '}' && --depth === 0) return i + 1
    }
    throw Error('Unclosed block')
  }
  function omit(s, intervals) {
    let start = 0, out = ''
    for (const {a,b} of intervals) {
      check(start <= a && a < b && b <= s.length, 'Overlapping edits')
      out += s.slice(start,a) + '\n'
      start = b
    }
    return out + s.slice(start)
  }
  try {
    check(tiled !== contact && warm !== alpine, 'Conflicting defines')
    const src = code(text), compact = src.replace(/\s/g,'')
    check(!/^\s*#\s*if.*\b(?:ALPINE_TILE|WARM_TILE)\b/m.test(src),'Unresolved climate')
    for (const proof of [
      'floatglacial(){return0.;}', 'floatoldIce=glacial(),clear=-1.;',
      'constfloatpackedSnow=0.;', 'form.snow=packedSnow;', 'constfloatsupply=0.;',
      'floatthick_=smoothstep(.5,.92,oldIce);',
      'floatcliff=thick_*smoothstep(.12,.3,grade)*(1.-snow);',
      'Hewnform=Hewn(0.,frozen(1.-n.y),0.,1.,p.xz,Wedge(99.,0.,1.,vec2(0.)),0.,',
      alpine ? 'floatfrozen(floatgrade){return0.;}' : 'floatyearly(){return277.5;}',
      ...(warm ? ['floatfrozen(floatgrade){return(1.-smoothstep(264.,271.,yearly()))*',
        'knolls=yearly()<277.?(1.-packedSnow)*(1.-smoothstep(.03,.12,1.-n.y)):0.;',
        'floatcold=1.-smoothstep(270.,277.,yearly());'] : []),
    ]) check(compact.includes(proof),'Missing climate proof '+proof)

    const cuts = []
    function remove(guard, expected = 1) {
      let n = 0
      for (let a = src.indexOf(guard); a !== -1; a = src.indexOf(guard,a+1)) {
        const b = guard.endsWith('{') ? end(src,a+guard.length-1) : src.indexOf(';',a)+1
        check(b > a && !src.slice(a,b).includes('#'),'Unexpected statement '+guard)
        cuts.push({a,b})
        n++
      }
      check(n===expected,'Expected '+expected+' occurrences of '+guard+', saw '+n)
    }
    // Neither climate has glacier ice or a positive packed snow supply.
    // For ALPINE frozen() is identically zero. For WARM its first factor
    // is zero because the existing yearly() is 277.5 K. Do not alter
    // still-reachable moss, colour, wetness or coast arithmetic.
    remove('if(oldIce>.01)clear=swept(')
    remove('if(thick_>.02&&footing<4.)rift=riftAt(')
    remove('if(cliff>.01){')
    remove('if(clear>-.12){')
    remove('if(supply>.02){',2)
    remove('if(supply>.02&&worn<=0.)lain=lying(')
    remove('if(form.cracked>0.)form.dry=')
    remove('if(form.cracked>.01)form.crack=wedgeAt(')
    remove('if(form.cracked>0.){')
    remove('if(form.cracked>.01){',2)
    remove('if(r.snow>0.)h+=')
    remove('if(r.cracked>0.)h+=')
    if (warm) {
      remove('if(found&&yearly()<272.)marshy=lowland(')
      remove('if(knolls>0.)form.mound=')
      remove('if(form.snow+form.cracked+form.mound>.01){')
      remove('if(!found&&yearly()<277.&&living>0.&&!(hidden&&(walled||snowed&&biome.z<271.))){')
      remove('if(form.mound>.01&&footing<1.5){')
      remove('if(cold*living>.01){')
    }
    const reduced = omit(text,cuts.sort((x,y)=>x.a-y.a))

    // Follow references conservatively, retaining *all* overloads of a
    // called name (notably hummocks). Allowlist terrain helpers only. Any
    // reference outside this set is a root, including macros. This pass
    // also measures which helpers were already dead before the edits.
    const names = new Set((
      'downwind sastrugi flowing strained blocksAt riftAt grime swept blueIce breaks crustAt lying '+
      'wedges wedgeAt wedged lowland lake pool meet past reliefAt hummocks boils tundra '+
      'domes leaflets shoots billow coral heathAt heavedAt '+
      'brokenAt lobeAt ropyAt blockyAt cinderAt rillsAt bedsAt columnsAt '+
      'panned drifted clayOf saltAt driedAt sandAt pavedAt strew strewPieces '+
      'forestLight readBed districtPad apronDistance rimInk paintGrain'
    ).split(' '))
    function unused(s) {
      const functions = []
      for (const m of s.matchAll(/\b(?:void|vec[234]|float|Block|Rift|Wedge|Dome|Bed|Lobe)\s+(\w+)\s*\([^;{}]*\)\s*\{/g)) {
        if (!names.has(m[1])) continue
        const a = m.index, b = end(s,a+m[0].length-1)
        if (!s.slice(a,b).includes('#')) functions.push({name:m[1],a,b})
      }
      const live = new Set()
      function references(part) {
        for (const m of part.matchAll(/\b(\w+)\s*\(/g)) if (names.has(m[1])) live.add(m[1])
      }
      references(omit(s,functions))
      // Set iteration visits newly appended names as well.
      for (const name of live) for (const f of functions) if (f.name===name) references(s.slice(f.a,f.b))
      return functions.filter(f=>!live.has(f.name))
    }
    const before = new Set(unused(src).map(f=>f.name))
    const dropped = unused(code(reduced))
    const result = omit(reduced,dropped)
    check(dropped.some(f=>f.name==='riftAt') && dropped.some(f=>f.name==='blueIce'),'Ice still referenced')
    report.programs.push({variant,geometry,bytesBefore:text.length,bytesAfter:result.length,
      branches:cuts.length,functions:dropped.length,
      removed:dropped.map(f=>f.name),newlyUnreachable:dropped.filter(f=>!before.has(f.name)).map(f=>f.name)})
    report.replaced++
    return result
  } catch (e) {
    report.errors.push({variant,geometry,message:String(e.message ?? e)})
    return text
  }
}
