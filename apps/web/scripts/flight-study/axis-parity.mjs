// Run from apps/web with release WASM and Playwright, no game build.
// node scripts/flight-study/axis-parity.mjs OUTPUT.json [--crop] [--webkit]
// Each pair differs only in the index buffer of full, regular tiles.
import { chromium, webkit } from 'playwright'
import { createServer } from 'vite'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { readFileSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { tileBands } from './axis-bands.mjs'
import { installTerrain } from './terrain-webgl.mjs'
import { addContact } from './terrain-contact.mjs'

// Inject this method only into the test page copy of the existing WebGL
// fixture. It shares the real framebuffer, uniforms, shader linker and draws.
function compareOrder(shots) {
  const row = elements
  const proposed = new Uint16Array(u8(data.banded).buffer)
  if (proposed.length!==indices.length || proposed.every((v,i)=>v===indices[i])) throw Error('No EBO change')
  const banded = buffers(proposed,gl.ELEMENT_ARRAY_BUFFER)
  const empty = buffers(new Uint16Array(indices.length),gl.ELEMENT_ARRAY_BUFFER)
  // The production colour pass below is untouched. In a separate diagnostic
  // pass, record depth bits and one vertex of the winning triangle. Any two
  // reordered cells are vertex-disjoint, so a changed winner is detectable
  // even where all four material attachments have the same colour.
  const {vertexSource,fragmentSource}=source
  source.vertexSource=vertexSource.replace('void main(){',
    'flat out highp uint axisVertex; void main(){axisVertex=uint(gl_VertexID+1);')
  if (source.vertexSource===vertexSource) throw Error('Missing tile vertex entry')
  source.fragmentSource=`
    flat in highp uint axisVertex;
    uniform int axisTile, tie;
    layout(location=1) out vec4 depthBits;
    layout(location=2) out vec4 winner;
    layout(location=3) out vec4 marker;
    void main(){
      uint bits=floatBitsToUint(gl_FragCoord.z);
      depthBits=vec4(uvec4(bits,bits>>8,bits>>16,bits>>24)&255u)/255.;
      winner=vec4(axisVertex&255u,axisVertex>>8,uint(axisTile),255u)/255.;
      marker=vec4(float(tie)/255.,0.,0.,1.);
      gl_FragColor=vec4(0.);
    }`
  programs.ids=link('ids')
  source.vertexSource=vertexSource
  source.fragmentSource=fragmentSource
  const rows=[]
  for (const shot of shots) {
    const {label,light}=shot
    const base=(order,variant='warm',tie=1)=>{
      elements=order
      for (const index of shot.order) submit(variant,{...shot,index,axisTile:index+1,tie})
    }
    const clear=()=>gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
    const count=image=>{
      let n=0
      for(let i=3;i<image[3].length;i+=4)if(image[3][i])n++
      return n
    }
    const material=order=>{
      clear()
      base(order)
      const tiles=read('tile material')
      submit('contact',shot)
      return {tiles,final:read('contact above tiles')}
    }
    const ids=order=>{
      clear()
      base(order,'ids')
      return read('depth and winner')
    }
    const a=material(row), b=material(banded)
    const original=ids(row), candidate=ids(banded)
    const covered=count(a.tiles)
    if (!covered || !count(original) || !count(a.final)) throw Error('Missing coverage '+label)
    const result={label,light,covered,finalCovered:count(a.final),
      material:diff(a.tiles,b.tiles),final:diff(a.final,b.final),diagnostic:diff(original,candidate)}
    if (!rows.length) {
      // Deliberately resubmit the exact winning depths. A strict test must
      // keep the old marker and LEQUAL must accept every new marker.
      gl.depthFunc(gl.LESS)
      base(banded,'ids',2)
      const strict=diff(candidate,read('strict tie')).pixels
      gl.depthFunc(gl.LEQUAL)
      base(banded,'ids',2)
      const equal=diff(candidate,read('accepted tie')).pixels
      const omitted=diff(a.tiles,material(empty).tiles).pixels
      result.control={strict,equal,expected:count(candidate),omitted}
      if (strict || equal!==count(candidate) || !equal || !omitted) throw Error('Insensitive tie or omission control '+JSON.stringify(result.control))
    }
    rows.push(result)
  }
  elements=row
  check('complete')
  return rows
}

const {values,positionals:[file]}=parseArgs({allowPositionals:true,options:{crop:{type:'boolean'},webkit:{type:'boolean'}}})
if(!file)throw Error('Expected a new output filename')
const bytes = a => Buffer.from(a.buffer,a.byteOffset,a.byteLength).toString('base64')
const query='flight=dune&day=7', width=120, height=80
const viewport=values.crop?[1920,1080]:[width,height]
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
  const { gridTile, tileIndices, tileLattice, quads, woodland } = await load('land/tile')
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
  const original=tileIndices(), tiles=[], poses=[]
  const input={source,width,height,viewport,define,uniforms,tiles,lights,quads,rings:[],
    positions:bytes(tileLattice()),indices:bytes(original),banded:bytes(tileBands(original,quads)),
    size:land.axis.length,axis:{x:axisColumn,z:below,width:axisWidth,data:bytes(survey.values)},
    skin:bytes(skin(relief(land.seed,reliefSize),reliefSize)),reliefSize}
  await addContact(input,poses,{load,bytes,engine,key,land,geometry,unpack,tile})
  // Add opposing grazing views and a narrow lens from beyond the normal
  // handoff. Test long sight lines with the same high-detail geometry.
  for(const [label,x,y,z,fov] of [
    ['east',260,14,-102,.5],['west',-260,14,102,.5],
    ['distant',2200,240,-1350,.11],['reverse',-2200,240,1350,.11],
  ]){
    const pose=poses.at(-1), eye=new Vector3(x,y,z), near=.12
    const view=Matrix.LookAtRH(eye,Vector3.Zero(),Vector3.Up())
    const projection=Matrix.PerspectiveFovRH(fov,viewport[0]/viewport[1],near,52000)
    const model=Matrix.FromArray(pose.world)
    look(fov,viewport[1])
    poses.push({...pose,label,near,fov,cameraPosition:[x,y,z],detailGrain:grain(),
      worldViewProjection:Array.from(model.multiply(view).multiply(projection).m),
      order:tiles.map((_,i)=>i).sort((a,b)=>{
        const range=i=>Math.hypot((tiles[i].x+.5)*128-x,(tiles[i].z+.5)*128-z)
        return range(a)-range(b)
      })})
  }
  const shots=poses.filter(s=>!values.crop || !['cockpit','near','rim'].includes(s.label))
    .map((s,i)=>({...s,light:i%lights.length}))
  browser=values.webkit?await webkit.launch():await chromium.launch({channel:process.env.GRAVITY_BROWSER,
    args:process.platform==='darwin'?['--enable-gpu','--use-angle=metal']:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
  const page=await browser.newPage()
  const fixture=installTerrain.toString()
    .replace('const elements=buffers(', 'let elements=buffers(')
    .replace('window.terrainLab={',()=> 'window.terrainLab={axis:'+compareOrder.toString()+',')
  if (!fixture.includes('let elements=buffers(') || !fixture.includes('axis:function compareOrder('))
    throw Error('Unexpected terrain fixture')
  await page.addScriptTag({content:'window.setupAxis='+fixture})
  const info=await page.evaluate(input=>window.setupAxis(input),input)
  console.log('Terrain order comparison',info.renderer,shots.length)
  const rows=await page.evaluate(shots=>window.terrainLab.axis(shots),shots)
  const sum=fn=>rows.reduce((n,r)=>n+fn(r),0)
  const totals={covered:sum(r=>r.covered),finalCovered:sum(r=>r.finalCovered),
    material:sum(r=>r.material.pixels),final:sum(r=>r.final.pixels),
    depthBits:sum(r=>r.diagnostic.changed[1]),winners:sum(r=>r.diagnostic.changed[2]),
    diagnostic:sum(r=>r.diagnostic.pixels)}
  writeFileSync(file,JSON.stringify({approved:false,query,info,totals,rows,
    scope:'Full 2 m regular tiles around the parked Dune contact surface. Production warm shader, WASM heights and original depth offset. Four colour attachments before and after contact, plus a separate DEPTH32F fragment-depth bit and winning vertex test for tiles. No cut grids, temporal lighting, live motion, hardware cost or general equivalence claim.'},null,2)+'\n',{flag:'wx'})
  console.log(JSON.stringify({totals,control:rows[0].control}))
  if (totals.material||totals.final||totals.diagnostic) process.exitCode=2
} finally {
  await browser?.close()
  await server.close()
}
