import assert from 'node:assert/strict'

// Isolate fragment costs. The camera still submits each original mesh with
// its own transforms, coverage, frame ID and all four G-buffer attachments.
// These deliberately incomplete finishes are never production variants.
const cases = {
  hull: ['vessel/surface.ts', source => section(source,
    '  vec3 body=normalize(N*mat3(world))', '  glow+=boreRadiance();', `
  bool diagnosticHull=kind>2.5;
  float solid=diagnosticHull?2.:1.;
  if(diagnosticHull){base=vec3(.01,.013,.016);rough=kind<3.125?.02:.12;metal=0.;}
  vec3 glow=vec3(0.);
  vec3 side=vec3(local.xy,abs(local.z));
`)],
  terminal: ['light/port.ts', source => section(source,
    '  float stockRough=-1.,finishMix=1.;', '  glow+=albedo*lumenLamps;', `
  vec3 diagnosticTerminal=pow(max(baseColor.rgb,vec3(0.)),vec3(2.2));
  vec3 albedo=diagnosticTerminal;
  #if defined(DIFFUSE) && PORT_FINISH==3
    if(vDiffuseUV.x<-.5 || vDiffuseUV.y<0.)albedo=pow(paint,vec3(2.2));
    if(portPane(vDiffuseUV)){kindOut=2.;rough=.09;}
  #endif
`)],
  'city-light': ['urban/daylight/shading.ts', source => section(source,
    '  cityLight(siteP,nCity);', '  terminalFlood(siteP,nCity,', '  // diagnosticCityLight\n')],
  ground: ['land/appearance.wgsl.ts', source => {
    // The biome mix, interpolated exposure, contact cuts, water coverage
    // and reflected colour still use the normal renderer. Neutral samples
    // remove grain and slope. Skip canopy, route and floor decoration.
    source = section(source, '  let view = -fragmentInputs.sight / range;', '#ifdef CUT', `
  let diagnosticGround = vec4f(.5);
  let mid = diagnosticGround;
  let fine = diagnosticGround;
`)
    source = section(source, '  var surface = ground(p,n,footprint,big,mid,fine);', '#ifdef CONTACT_GROUND',
      '  var surface = ground(p,n,8.,diagnosticGround,mid,fine);\n')
    return section(source, '  floorDetail(p,n,range,', '  if (pooled > -.09)', '  let crowns = 0.;\n')
  }],
}

function section(source, start, end, substitute) {
  const a = source.indexOf(start), b = source.indexOf(end, a + start.length)
  assert(a >= 0 && b > a && a === source.lastIndexOf(start) && b === source.lastIndexOf(end),
    'Missing or ambiguous material control ' + start)
  return source.slice(0, a) + substitute + source.slice(b)
}

export function materialControls(arg) {
  const selected = arg === 'all' ? Object.keys(cases) : arg.split(',')
  const edits = new Map()
  for (const name of selected) {
    assert(Object.hasOwn(cases, name), 'Unknown --material-control ' + name)
    const [file, transform] = cases[name]
    assert(!edits.has(file), 'Duplicate material control ' + name)
    edits.set(file, transform)
  }
  return {
    name: 'flight-material-controls', enforce: 'pre',
    transform(source, id) {
      const file = id.replaceAll('\\', '/').split('/src/sandbox/')[1]
      return edits.get(file)?.(source)
    },
    generateBundle(_options, bundle) {
      for (const name of selected) {
        const marker = 'diagnostic' + name.split('-').map(s => s[0].toUpperCase() + s.slice(1)).join('')
        assert(Object.values(bundle).some(chunk => chunk.code?.includes(marker)),
          'Built fixture lacks ' + name + ' material control')
      }
    },
  }
}
