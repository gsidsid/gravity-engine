import assert from 'node:assert/strict'
import ts from 'typescript'

// Scope whole synchronous operations, never individual objects, triangles
// or GPU calls. Only the diagnostic build pays for these hooks.
export const operations = {
  'view/surface': { update: 'surface', receive: 'survey.receive' },
  'view/crew': { hand: 'survey.queue', 'worker.onmessage': 'survey.reply' },
  'land/index': { update: 'land', follow: 'land.follow', setDetail: 'land.accept' },
  'land/tiles': { update: 'tiles', flush: 'tiles.flush', install: 'tiles.install', dispatch: 'tiles.dispatch' },
  'land/morph': { advance: 'morph', choose: 'morph.choose' },
  'land/footings': { finishHeights: 'tiles.heights' },
  'land/springs': { dispatch: 'tiles.springs' },
  'land/detail': { refine: 'contact.refine' },
  'land/contactGPU': { upload: 'contact.upload' },
  'land/boulders': { update: 'boulders' },
  'land/deadwood': { update: 'deadwood', start: 'deadwood.start', carry: 'deadwood.carry',
    'lane.onmessage': 'deadwood.reply' },
  'land/inview': { plan: 'clumps.plan', show: 'clumps.show' },
  'land/stands': { update: 'stands', settle: 'stands.settle',
    ground: 'stands.ground', gather: 'stands.gather', groves: 'stands.groves' },
  'land/sowing': { 'worker.onmessage': 'stands.reply' },
  'land/crownField': { gather: 'crowns.gather' },
  'genesis/lawn': { update: 'lawn', complete: 'lawn.reply', pump: 'lawn.pump' },
  'genesis/afar': { update: 'lawn.afar' },
  'avionics/terrain': { renderSurvey: 'radar', layer: 'radar.layer', chart: 'radar.structures' },
  'port/mount': { update: 'port' },
  'port/raise': { update: 'port.placements' },
  'port/beams': { update: 'port.contact' },
  'urban/index': { update: 'boroughs' },
  'urban/capital': { update: 'city', populate: 'city.populate', reserve: 'city.reserve' },
  'urban/daylight/projection': { update: 'city.daylight' },
  'urban/exchangers': { publish: 'city.vents', update: 'city.heat' },
  'urban/batches': { begin: 'city.begin', end: 'city.publish', stream: 'city.stream', light: 'city.windows' },
  'urban/horizon': { visible: 'city.sectors' },
  'urban/motorways': { draw: 'city.motorways', retain: 'city.distantMotorways', update: 'city.express' },
  'urban/viaducts/cable': { draw: 'city.cables', update: 'city.cars' },
  'urban/carriageways': { update: 'city.traffic' },
  'urban/promenade/walkers': { update: 'city.walkers' },
  'urban/galleries/traffic': { update: 'city.freight' },
  'urban/media': { update: 'city.media' },
  'urban/beacons': { draw: 'city.signs', update: 'city.signals' },
  'visibility/index': { enabledMeshes: 'scene.candidates' },
  'settlementLight/raster': { bake: 'settlement.bake' },
  'light/pipeline': { prepare: 'lighting.prepare', light: 'lighting', finish: 'lighting.finish',
    rain: 'lighting.rain', charts: 'lighting.charts' },
  'scene.pure.js': { render: 'scene', _evaluateActiveMeshes: 'scene.active', _renderForCamera: 'scene.camera' },
  'Rendering/renderingManager.js': { render: 'scene.draw' },
  'Engines/webgpuEngine.pure.js': { flushFramebuffer: 'submit' },
}

const key = file => file.endsWith('.js') ? '/@babylonjs/core/' + file : '/src/sandbox/' + file + '.ts'
const targets = new Map(Object.keys(operations).map(file => [key(file), file]))

function mark(code, text, replacement) {
  assert.equal(code.split(text).length, 2, 'Missing or ambiguous CPU hook ' + text)
  return code.replace(text, () => replacement)
}

function instrument(code, file) {
  if (file === 'view/crew') {
    code = mark(code, 'ask(q:SurveyRequest){', "ask(q:SurveyRequest){globalThis.__flightWork.stone('ask',q);")
    code = mark(code, 'const [job]=queue.splice(best,1)',
      "const [job]=queue.splice(best,1);globalThis.__flightWork.stone('send',job)")
  }
  if (file === 'view/surface') {
    for (const name of ['receiveRubble', 'receiveGravel']) {
      const receiver = code.match(new RegExp('(\\w+\\(reply\\.to\\))\\?\\.' + name))?.[1]
      code = mark(code, receiver + '?.' + name,
        `const target=${receiver};globalThis.__flightWork.stone('reply',reply,target?.root.uniqueId??null);target?.` + name)
    }
  }
  if (file === 'land/index') {
    code = mark(code, 'const high = eye.y - (tiles?.height(eye.x, eye.z) ?? -Infinity) > 300',
      'const clearance = eye.y - (tiles?.height(eye.x, eye.z) ?? -Infinity), high = clearance > 300\n' +
      '    globalThis.__flightWork.gravel(root,eye,clearance,pebbledFrame)')
  }
  if (file === 'urban/daylight/projection') {
    code = mark(code, 'dark !== job.night))) job = undefined',
      "dark !== job.night))) {globalThis.__flightWork.daylight('drop',job.field,eye); job = undefined}")
    code = mark(code, 'if (job.lines.next().done)',
      "globalThis.__flightWork.daylight('paint',job.field,eye)\n      " +
      "if (globalThis.__flightWork.run('city.daylight.paint',()=>job.lines.next().done))")
    code = mark(code, 'const current = job', 'const current = job, measured = {x:eye.x, z:eye.z}')
    code = mark(code, 'const packet = volumes.finish(current.index)',
      "const packet = globalThis.__flightWork.run('city.daylight.pack',()=>volumes.finish(current.index))\n" +
      "          globalThis.__flightWork.daylight('publish',current.field,measured,packet.reduce((n,a)=>n+a.byteLength,0))")
  }
  if (file === 'urban/capital') {
    // Count only placements accepted by the current frustum. Pending
    // buildings still receive their completed profile for this frame.
    const house = 'stand(mesh,i)'
    code = mark(code, house, 'const before=mesh.count\n      ' + house +
      '\n      if(mesh.count>before&&sharedWall(f,k))globalThis.__flightWork.wall(type,level,distance)')
    code = mark(code, 'let distant=false', 'let distant=false,awaiting=-1')
    const within = 'dist<reach*1.125'
    code = mark(code, 'if(' + within + '&&near(j,dist,h,ward,tier))continue',
      'if(' + within + '){if(near(j,dist,h,ward,tier))continue;if(sharedWall(type>>2,type&3))awaiting=dist}')
    const profile = 'stand(profile,j)'
    code = mark(code, profile, 'const before=profile.count;stand(profile,j);' +
      'if(awaiting>=0&&profile.count>before)globalThis.__flightWork.wall(type,0,awaiting)')
    code = mark(code, '    const wall=streetLens()', "    globalThis.__flightWork.run('city.wards',()=>{\n    const wall=streetLens()")
    code = mark(code, '      seen.set(settled)', "      globalThis.__flightWork.run('city.reuse',()=>seen.set(settled))")
    code = mark(code, '      if(capture){', "      if(capture){globalThis.__flightWork.run('city.distant',()=>{")
    code = mark(code, '        streets.endDistant()', '        streets.endDistant()\n        })')
    code = mark(code, '    streetLife.draw(eye)', '    })\n    streetLife.draw(eye)')
    code = mark(code, '    signs.draw()', "    signs.draw()\n    globalThis.__flightWork.run('city.links',()=>{")
    code = mark(code, '    lower.finish()', '    lower.finish()\n    })')
  }
  if (file === 'port/raise') {
    const held = 'if (retained && retained === this.flyby.current) return'
    code = mark(code, held, held + ' globalThis.__flightWork.placements(true, buffer.length/16, 0, 0, mesh.thinInstanceCount, steps, true)')
    code = mark(code, 'let nearest = Infinity', 'let nearest = Infinity, rejected = 0')
    code = mark(code, 'if (cells && !cells[i / 16].visible) continue',
      'if (cells && !cells[i / 16].visible) {rejected++;continue}')
    const draw = 'mesh.isVisible = far > 0'
    code = mark(code, draw, 'globalThis.__flightWork.placements(!!fixed,buffer.length/16,rejected,near/16,far/16,steps)\n' + draw)
  }
  if (file === 'visibility/index') {
    code = mark(code, '    return candidates',
      '    globalThis.__flightWork.candidates(length, count)\n    return candidates')
    const draw = 'batch.draw(view, focus)'
    code = mark(code, draw, draw +
      '\n      if(mesh.metadata?.fittingBands&&mesh.subMeshes[0].indexCount)' +
      'globalThis.__flightWork.fittings(mesh.getTotalIndices(),mesh.subMeshes[0].indexCount)')
  }
  if (file === 'land/deadwood') {
    code = mark(code, 'reset() { count = sent = 0 }', 'get rows() { return count }, reset() { count = sent = 0 }')
    code = mark(code, 'if (!moved && !changed) return',
      'const report = () => globalThis.__flightWork.wood({areas:areas.length, pending:work.length-cursor,' +
      'available:available.length, completed:completed.length, threaded:!!worker, ' +
      'near:near.reduce((n,r)=>n+r.rows,0), far:far.rows})\n    if (!moved && !changed) return report()')
    const contact = 'if (cursor < work.length && travelling) {'
    const background = 'if (!worker && cursor < work.length) {'
    const camera = 'const moved = travelling || !inFrame({ edges }, { edges: now }, swing) ||'
    code = mark(code, contact, "globalThis.__flightWork.run('deadwood.contact', () => {\n    " + contact)
    code = mark(code, background, "})\n    globalThis.__flightWork.run('deadwood.background', () => {\n    " + background)
    code = mark(code, camera, '})\n    ' + camera)
    const upload = 'for (const draw of near) draw.upload()\n    far.upload()'
    code = mark(code, upload, "globalThis.__flightWork.run('deadwood.upload', () => {\n    " + upload + '\n    })\n    report()')
  }
  if (file === 'land/inview') {
    const plan = 'plan(x, z, view)', pop = 'add(...wanted.pop()!)'
    code = mark(code, plan, plan + '\n      const queued = wanted.length')
    code = mark(code, pop, pop + '\n      globalThis.__flightWork.clumps(!!view?.priority, queued, forecast, wanted.length)')
  }
  if (file === 'land/stands') {
    code = mark(code, 'ready?.clumps(i, j) ?? growBed(i, j)',
      'globalThis.__flightWork.bed(ready?.clumps(i, j)) ?? growBed(i, j)')
    const range = 'const range = shelf && !preparing ? herbRange() : 0'
    code = mark(code, range, range + '\n    globalThis.__flightWork.stand({x,y,z,above,passing,passed,patches:patches.length,planted:planted.size,active:root.isEnabled(),focus:[focus.x,focus.y,focus.w],waiting:clumps?.waiting})')
    for (const [name, call] of [
      ['stands.plant', 'advance(planting, Math.min(8, 1.5 + behind / 6))'],
      ['stands.clumps', 'clumps.advance(x, z, Math.min(6, 1 + clumps.waiting / 60), view)'],
      ['stands.outer', 'advance(outer, 0.55)'],
    ]) code = mark(code, call, "globalThis.__flightWork.run('" + name + "', () => " + call + ')')
  }
  if (file === 'genesis/lawn') code = mark(code, 'stats.sown++', 'globalThis.__flightWork.lawn(data.ms)\n    stats.sown++')
  if (file === 'genesis/afar') {
    code = mark(code, 'const kept = new Set<string>()', 'let deferred = 0, sampled = 0\n    const kept = new Set<string>()')
    code = mark(code, 'if (!rank) continue', 'if (!rank) {deferred++; continue}')
    code = mark(code, 'reading = { p, steps: survey(p) }', 'sampled++; reading = { p, steps: survey(p) }')
    code = mark(code, 'stats.plots = fields.size', 'stats.plots = fields.size\n    ' +
      'globalThis.__flightWork.fields({swept:!!priority, plots:fields.size, deferred, sampled, missing:missing.length, ' +
      'queued:ready.length, fields:stats.draws, blades:stats.blades})')
  }
  // Work on script boundaries so comments, nested objects and shader
  // literals cannot terminate a scope. Always close on early return/throw.
  const source = ts.createSourceFile(key(file), code, ts.ScriptTarget.Latest, true)
  const wanted = operations[file], found = new Set(), insertions = []
  function visit(node) {
    if (ts.isFunctionDeclaration(node) || ts.isMethodDeclaration(node) ||
        (ts.isArrowFunction(node) && ts.isBinaryExpression(node.parent))) {
      const name = ts.isArrowFunction(node) ? node.parent.left.getText(source) : node.name?.getText(source)
      if (Object.hasOwn(wanted, name) && node.body?.statements?.length) {
        assert(!found.has(name), 'Ambiguous CPU scope ' + file + '/' + name)
        assert(!node.asteriskToken && !node.modifiers?.some(m => m.kind === ts.SyntaxKind.AsyncKeyword),
          'CPU scopes must be synchronous ' + file + '/' + name)
        found.add(name)
        insertions.push([node.body.getStart(source) + 1, 'const __startWork=globalThis.__flightWork.enter();try{\n'])
        insertions.push([node.body.end - 1, "\n}finally{globalThis.__flightWork.leave('" + wanted[name] + "',__startWork)}"])
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  for (const name in wanted) assert(found.has(name), 'Missing CPU scope ' + file + '/' + name)
  for (const [at, text] of insertions.sort((a, b) => b[0] - a[0])) code = code.slice(0, at) + text + code.slice(at)
  return code
}

export function workScopes() {
  const seen = new Set()
  return {
    name: 'flight-work', enforce: 'pre',
    transform(code, id) {
      const path = id.replaceAll('\\', '/')
      for (const [suffix, file] of targets) if (path.endsWith(suffix)) {
        seen.add(file)
        return instrument(code, file)
      }
    },
    generateBundle() {
      for (const file of targets.values()) assert(seen.has(file), 'Missing CPU source ' + file)
      this.emitFile({ type: 'asset', fileName: 'frame-work.json', source: JSON.stringify(operations) })
    },
  }
}
