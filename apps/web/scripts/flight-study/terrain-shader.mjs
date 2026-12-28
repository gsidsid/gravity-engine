// From apps/web with release WASM. No game page, fixture build or live simulation.
// node scripts/flight-study/terrain-shader.mjs NEW_DIRECTORY [--noise|--contact|--contact-material|--prepass|--rings] [--crop] | --faces
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { terrainNoise } from './terrain-noise.mjs'
import { installTerrain } from './terrain-webgl.mjs'

const [out, ...flags] = process.argv.slice(2)
const rings = flags.includes('--rings') ? [12,28,48] : []
const faces=flags.includes('--faces'),prepass = rings.length > 0 || flags.includes('--prepass')
const contactMaterial=flags.includes('--contact-material')
const contact = contactMaterial || faces || prepass || flags.includes('--contact')
if (!out || flags.some(f=>!['--noise','--crop','--contact','--contact-material','--prepass','--rings','--faces'].includes(f)) ||
    contact && flags.includes('--noise') || faces && flags.length!==1 || contactMaterial&&(prepass||flags.includes('--contact')))
  throw Error('Supply a fresh directory with optional --noise, --contact, --contact-material, --prepass or --rings, plus --crop, or --faces alone')
mkdirSync(out)
const bytes = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64')
const query = 'flight=dune&day=7', width = faces?64:120, height = faces?64:80
const viewport = flags.includes('--crop') ? [1920,1080] : [width,height]
const server = await createServer({ configFile: false, appType: 'custom', logLevel: 'error',
  server: { middlewareMode: true, hmr: false, watch: null }, optimizeDeps: { noDiscovery: true } })
let browser
try {
  const load = path => server.ssrLoadModule('/src/sandbox/' + path + '.ts')
  const engine = await server.ssrLoadModule('/src/pkg/gravity.js')
  engine.initSync({ module: readFileSync('src/pkg/gravity_bg.wasm') })
  const { launchParameters } = await load('simulation/launch')
  const { worldFor } = await load('simulation/worlds')
  const world = worldFor(launchParameters(query).setup), key = JSON.stringify(world)
  ;(await load('simulation/body')).goTo(world)
  const { unpack } = await load('simulation/survey')
  const { groundOf, reliefSize } = await load('land/groundwork')
  const { grid, castShadows } = await load('land/field')
  const { homes, numberOf } = await load('simulation/stations')
  const { seasonOf } = await load('land/sere')
  const { prevailing } = await load('simulation/weather')
  const { sunOver } = await load('simulation/sun')
  const { relief, skin } = await load('land/relief')
  const { grain, look } = await load('view/detail')
  const { permits } = await load('land/climate')
  const { gridTile, tileIndices, tileLattice, spacing, quads, coarsened, woodland } = await load('land/tile')
  const { surveyAxis, axisColumn, below, axisWidth } = await load('land/footing')
  const { bend } = await load('land/curve')
  const source = (await load('light/ground')).ground(await load('land/ground'))
  if (!source.fragmentSource.includes('lumenSurface(') || !source.fragmentSource.includes('DUNE_TILE'))
    throw Error('Missing deferred splice or Dune variant')
  const land = groundOf(world, unpack(engine.landscape(key, false, 0, 0)))
  const survey = surveyAxis(land.axis, land.south), geometry = grid(land), woods = woodland(world)
  if (!survey || !land.globe || !land.biomes || !land.soils || land.port || land.theme !== 'dune')
    throw Error('Unexpected launch survey')
  const define = [bend(), ...['GLOBE','DESERT','ECOTONE','TILED','SURVEY_AXIS','CHARTED','WARM_TILE']
    .map(s => '#define ' + s)]
  if (land.sea !== undefined) define.push('#define SHORE ' + land.sea.toFixed(3))
  const around = homes(land.place, [0, 0])
  const uniforms = {
    homes: Array.from({length:8}, (_,i) => around[i]?.slice(0,4) ?? [1e9,1e9,1,0]).flat(),
    numbers: Array.from({length:8}, (_,i) => around[i]?.[4] ?? 0),
    surveyGrid: [survey.x, survey.z, survey.extent], season: seasonOf(land),
    landed: numberOf(land.place), lay: prevailing(land), prevailing: [0,0,0,Math.hypot(...(land.wind ?? [0,0]))],
    smallest: .015, extent: [0,0,4096], focus: [1e6,1e6,1,0], viewDistance: 20000,
    mist: [.66,.73,.82], pebbledFrame: [0,0,96,0], strewnFrame: [0,0,96,0], chartAt: [0,0,0,0],
  }
  const lights = [
    { sun: sunOver(world), climateAir: [.05,0,70] },
    { sun: [.8,.09,-.6], climateAir: [.32,0,29] },
    { sun: [-.32,.8,.46], climateAir: [.78,.22,12] },
  ]
  for (const light of lights) {
    light.sun = light.sun.map(x => x / Math.hypot(...light.sun))
    castShadows(land, geometry.illumination, ...light.sun)
    light.exposure = bytes(geometry.illumination)
  }
  const tile = (level,x,z) => {
    const id = {level,x,z}
    return {...id,...gridTile(engine.ground_tile(key, level, x, z), id, woods)}
  }
  const fields = ['normal','climate','pasture','arid','earth','state','shape','burnt']
  const tiles = [], shots = []
  if (!contact) for (const [level,x,z] of [[-2,0,0],[0,-1,-1]]) {
    const own = tile(level,x,z), far = coarsened(own, own, tile(level+1,x>>1,z>>1))
    if (!permits('DUNE_TILE',own,far) || !permits('WARM_TILE',own,far)) throw Error('Unqualified control tile')
    // A deliberately flooded clone must bypass DUNE_TILE. Force it only
    // in the lab to check that the comparator catches a wrong result.
    const flood = own.shape.slice()
    for (let k=3; k<flood.length; k+=4) flood[k] = 230
    if (permits('DUNE_TILE',{...own,shape:flood},far)) throw Error('Flooded packet was accepted')
    const span = quads*spacing(level), mid = own.heights[(1+quads)*quads/2+quads/2]
    const origin = [(x+.5)*span,mid,(z+.5)*span]
    const model = Matrix.Translation(...origin.map(a => -a))
    const index = tiles.length
    tiles.push({level,x,z,origin,tileAt:[x*span,z*span,span], heights:bytes(own.heights), flood:bytes(flood),
      columns:Object.fromEntries([...fields,...Object.keys(far)].map(k=>[k,bytes(own[k] ?? far[k])]))})
    for (const [label,eye,fov,eased] of [
      ['grain',[.23,.71,-.37],.32,[0,0,0,0]],
      ['approach',[6,15,9],.88,[.05,.55,.85,.2]],
      ['ridge',[-.53*span,.36*span,-.84*span],.72,[0,0,0,0]],
      ['handoff',[.25*span,.28*span,1.85*span],.4,[1,1,1,1]],
    ]) {
      look(fov,viewport[1])
      const view = Matrix.LookAtRH(Vector3.FromArray(eye),Vector3.Zero(),Vector3.Up())
      const projection = Matrix.PerspectiveFovRH(fov,viewport[0]/viewport[1],.05,10000)
      const worldViewProjection = Array.from(model.multiply(view).multiply(projection).m)
      for (let light=0; light<lights.length; light++) shots.push({
        index, label, light, fov, cameraPosition:eye, world:Array.from(model.m), worldViewProjection,
        eased, detailGrain:grain(), glimpse:light === 1 ? [1,.86,.56,.43] : [0,0,0,0],
      })
    }
  }
  const input = { source, width, height, viewport, define, uniforms, tiles, lights, quads, prepass, rings, faces, contactMaterial,
    positions:bytes(tileLattice()), indices:bytes(tileIndices()), size:land.axis.length,
    axis:{x:axisColumn,z:below,width:axisWidth,data:bytes(survey.values)},
    skin:bytes(skin(relief(land.seed,reliefSize),reliefSize)), reliefSize }
  if(contact) {
    const {addContact}=await import('./terrain-contact.mjs')
    await addContact(input,shots,{load,bytes,engine,key,land,geometry,unpack,tile})
  }
  console.log('Terrain inputs ready', define.join(' '), shots.length, 'poses')
  browser = await chromium.launch({channel:process.env.GRAVITY_BROWSER, args:process.platform==='darwin'&&contactMaterial
    ?['--enable-gpu','--use-angle=metal']:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
  const page = await browser.newPage()
  page.on('console',m=>{if(m.type()==='error'||m.type()==='warning') console.error(m.text())})
  const info = await page.evaluate(installTerrain, input)
  if (flags.includes('--noise')) {
    await page.evaluate(terrainNoise)
    info.noise = await page.evaluate(()=>window.terrainLab.addNoise())
    if (info.noise.candidates !== 1 || info.noise.replaced !== 1) throw Error('Noise probe inactive')
  }
  console.log('Linked', JSON.stringify(info))
  const rows = []
  for (const shot of shots) {
    if(contactMaterial)shot.reverse=!!(rows.length%2)
    const {png,...metrics} = await page.evaluate(({key,shot}) => window.terrainLab[key](shot),
      {key:contactMaterial?'material':faces?'faces':contact?'contact':'compare',shot})
    const file = String(rows.length).padStart(2,'0')+'.png'
    writeFileSync(join(out,file), Buffer.from(png.split(',')[1],'base64'))
    rows.push({shot,file,...metrics})
  }
  const summary = {}
  for (const mode of Object.keys(rows[0].diff)) {
    const cases = rows.map(r=>r.diff[mode])
    summary[mode] = { views:cases.length, affected:cases.filter(c=>c.pixels).length,
      pixels:cases.reduce((sum,c)=>sum+c.pixels,0),
      maxima:cases[0].max.map((_,i)=>Math.max(...cases.map(c=>c.max[i]))) }
  }
  const result = {approved:false,query,width,height,viewport,info,define,summary,rows,
    lights:lights.map(({sun,climateAir})=>({sun,climateAir})), tiles:tiles.map(({level,x,z,origin})=>({level,x,z,origin})),
    limits:'Isolated deferred material on SwiftShader. Production tile lattice, WASM heights and covers, mineral skin, survey and sun shadows. Empty grass, trees, stone maps, no contact mesh, motion, temporal, sky lighting or final display pass. The low sun probes the reflection output. Each PNG row shows emission, normal bytes, base and metadata. Rows are warm, dune, optional warm with noise, then warm and forced dune on a deliberately flooded clone. RGB previews omit alpha. Counts use all channels, absolute emission units and raw byte steps elsewhere. No timing or equivalence claim.'}
  if(contactMaterial){
    result.trial='contact-material'
    result.limits='One parked contact mesh with real tile height and water tables. Both variants sample contact water. The wet control replaces all nine pages. The planted control deliberately violates the guard. Draw times include synchronous readback of all four attachments. One program is linked for each variant in the lab. No end-to-end frame measurement.'
    const median=values=>values.slice().sort((a,b)=>a-b)[values.length>>1]
    result.firstMs=rows[0].samples
    const warm=rows.slice(2)
    result.medianMs=Object.fromEntries(['contact','sand'].map(k=>[k,median(warm.map(r=>r.samples[k]))]))
    result.pairedSavingMs=median(warm.map(r=>r.samples.contact-r.samples.sand))
    console.log('Contact first, warm median and paired savings',result.firstMs,result.medianMs,result.pairedSavingMs)
  }else if(faces){
    const sum=active=>Object.fromEntries(Object.keys(rows[0].work).map(k=>[k,active.reduce((n,r)=>n+r.work[k],0)]))
    const active=rows.filter(r=>r.shot.active)
    result.trial='faces'
    result.work=sum(active)
    result.byFace=Array.from({length:6},(_,i)=>sum(active.filter(r=>r.shot.face===i)))
    result.extraIndexBytes=Object.fromEntries([12,28].map(k=>[k,4*(input.contact.wedges[k+'_0'].count+input.contact.wedges[k+'_1'].count)]))
    result.limits='Contact-only 64 px cube faces. Babylon ReflectionProbe matrices with synthetic anchor positions. RGBA8 reflection plus three diagnostic outputs. Counts are triangles on faces admitted by the usual bounding sphere. PNG rows show full, row clip, estimated Y bound, 12 m wedge and 28 m wedge. Height bounds assume all current drawn tile heights are known. Wedges use additional index data. No frame timings or approval.'
    console.log('Face counts',active.length,JSON.stringify(result.work),JSON.stringify(result.byFace),JSON.stringify(result.extraIndexBytes))
  }else if(contact){
    const {summarizeContact}=await import('./terrain-contact.mjs')
    result.work=summarizeContact(rows)
    result.limits='Isolated Dune study on SwiftShader with the general contact material, warm 2 m tiles and the real parked height lookup. Layer counts are unique covered samples with depth writes. They ignore overdraw within each layer, other objects, soft lighting and hardware scheduling. PNG rows show current order, reverse, tiles, contact, contact passing over tiles and tiles passing over contact. Each row shows emission, normal bytes, base and metadata in RGB. The numeric comparisons include alpha. Camera poses are controlled, not live flight frames. No timing or equivalence claim.'
    if(prepass){
      result.trial='prepass'
      result.limits+=' The seventh row adds a colour-masked contact draw first, then keeps both colour draws in their original order under LEQUAL. The eighth shows reversed order with LESS on tiles. Prepass counts exclude the additional depth work and do not imply the driver skips shading. The rim case also seeds coincident depth and magenta prior colour to test ties with an earlier solid.'
      if(rings.length){
        result.trial='rings'
        result.rings=input.contact.rings
        result.limits+=' Remaining rows restrict only the depth draw to exact outer rings of contact triangles. Counts for ringN include both colour layers and exclude the depth draw.'
        console.log('Ring subsets',JSON.stringify(result.rings))
      }
      console.log('Prior tie',JSON.stringify(rows.find(r=>r.prior)?.prior))
    }
    console.log('Layers',JSON.stringify(result.work))
  }
  writeFileSync(join(out,'shader.json'), JSON.stringify(result,null,2))
  console.log('Covered pixels',rows.reduce((n,r)=>n+r.covered,0),JSON.stringify(summary))
  if (summary.repeat.pixels || summary.reverseCheck?.pixels ||
      !(contactMaterial?summary.planted.pixels&&summary.flood.pixels:contact ? summary.omitContact.pixels : summary.flood.pixels) ||
      !faces&&rows.some(r=>!r.covered))
    throw Error('Invalid repeat, negative or coverage control')
  if(faces){
    if(!summary.omitContact.maxima[0]||result.work.rows>=result.work.baseline||result.work.wedge12>=result.work.rows)
      throw Error('Missing reflection output or inactive clip')
    if(Object.entries(summary).some(([k,v])=>k!=='omitContact'&&v.pixels))process.exitCode=2
  }
  const prior=rows.find(r=>r.prior)?.prior
  if (prepass && (!prior || !prior.strict.pixels || prior.prepass.pixels)) throw Error('Prior solid tie failed')
  if (prepass && !(result.work.prepassColour<result.work.tilesFirst &&
      rings.every(n=>result.work['ring'+n]<result.work.tilesFirst))) throw Error('Missing depth rejection')
  if (summary.sand?.pixels || summary.wet?.pixels || summary.dune?.pixels || summary.noise?.pixels || (prepass ? summary.prepass.pixels : summary.order?.pixels) ||
      rings.some(n=>summary['ring'+n].pixels)) process.exitCode = 2
} finally {
  await browser?.close()
  await server.close()
}
