// From apps/web with production WASM. --pack checks the port exclusion and
// reports its three real packets, without rendering a disabled shader.
// node scripts/flight-study/terrain-alpine-shader.mjs FRESH_DIR [--crop] [--pack artifacts/port-packages]
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { mkdirSync,readFileSync,writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { gunzipSync } from 'node:zlib'
import { alpineInstaller } from './terrain-alpine-webgl.mjs'

const {positionals,values:{crop,pack}}=parseArgs({allowPositionals:true,
  options:{crop:{type:'boolean'},pack:{type:'string'}}})
if(positionals.length!==1)throw Error('Supply one fresh output directory')
const [out]=positionals
const query=pack?'flight=spaceport':'flight=forest&day=7'
const width=120,height=80,viewport=crop?[1920,1080]:[width,height]
const bytes=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength).toString('base64')
mkdirSync(out)
const server=await createServer({configFile:false,appType:'custom',logLevel:'error',
  server:{middlewareMode:true,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}})
let browser
async function study(){
  const load=path=>server.ssrLoadModule('/src/sandbox/'+path+'.ts')
  const engine=await server.ssrLoadModule('/src/pkg/gravity.js')
  engine.initSync({module:readFileSync('src/pkg/gravity_bg.wasm')})
  const {launchParameters}=await load('simulation/launch')
  const {worldFor}=await load('simulation/worlds')
  const world=worldFor(launchParameters(query).setup)
  ;(await load('simulation/body')).goTo(world)
  let key=JSON.stringify(world),site
  if(pack){
    const {packageKey}=await load('simulation/roadPlan')
    const {unpackRoads}=await load('simulation/roadEncoding')
    key=packageKey(world)
    const read=name=>gunzipSync(readFileSync(join(pack,'alpine',name+'.bin')))
    engine.lay_roads(key,unpackRoads(read('roads')))
    engine.lay_city(key,read('districts'))
    site=JSON.parse(engine.site_plan(key))
    if(!site?.districts?.length)throw Error('Missing paved site')
  }
  const {unpack}=await load('simulation/survey')
  const {groundOf,reliefSize,mix}=await load('land/groundwork')
  const {grid,castShadows}=await load('land/field')
  const {homes,numberOf}=await load('simulation/stations')
  const {seasonOf}=await load('land/sere')
  const {prevailing}=await load('simulation/weather')
  const {sunOver}=await load('simulation/sun')
  const {grain,look}=await load('view/detail')
  const {permits,launchClimate,climateDefines}=await load('land/climate')
  const {gridTile,tileIndices,tileLattice,spacing,quads,coarsened,woodland}=await load('land/tile')
  const {surveyAxis,axisColumn,below,axisWidth}=await load('land/footing')
  const {bend}=await load('land/curve')
  const {roofSize,tints,seasons}=await load('genesis/forest')
  const {bedTexels}=await load('land/gravel')
  const {bedSize}=await load('land/duff')
  const source=(await load('light/ground')).ground(await load('land/ground'))
  if(!source.fragmentSource.includes('lumenSurface(')||!source.fragmentSource.includes('ALPINE_TILE'))
    throw Error('Expected production deferred Alpine variant')
  const survey=unpack(engine.landscape(key,false,0,0))
  if(site)survey.site=site
  const land=groundOf(world,survey)
  const axes=surveyAxis(land.axis,land.south),geometry=grid(land),woods=woodland(world)
  if(!axes||!land.globe||!land.biomes||!land.soils||!!land.port!==!!pack||land.theme!=='alpine')
    throw Error('Unexpected launch survey')
  const selected=launchClimate(geometry,land)
  console.log('Launch program',selected)
  const tile=(level,x,z)=>({level,x,z,
    ...gridTile(engine.ground_tile(key,level,x,z),{level,x,z},woods)})
  const samples=[-2,0,2].map(level=>{
    const span=quads*spacing(level)
    const x=Math.floor((pack?-1800:-640)/span),z=Math.floor((pack?160:-2440)/span)
    const own=tile(level,x,z),far=coarsened(own,own,tile(level+1,x>>1,z>>1))
    return {own,far}
  })
  if(pack){
    if(selected!==launchClimate(geometry)||selected==='ALPINE_TILE')throw Error('Changed port selection')
    const report={query,selected,rendered:false,reason:'Port excluded from Alpine specialization',
      packets:samples.map(({own,far})=>{
        const {level,x,z}=own
        const channel=(a,c)=>a.filter((_,i)=>i%4===c)
        return {level,x,z,permitted:permits('ALPINE_TILE',own,far),existing:permits(selected,own,far),
          lowK:200+.5*Math.min(...channel(own.state,3)),
          ice:Math.max(...channel(own.state,1),...channel(far.farState,1)),
          snow:Math.max(...channel(own.arid,2),...channel(far.farArid,2)),
          noDesert:permits('NO_DESERT_TILE',own,far)}
      })}
    writeFileSync(join(out,'port-exclusion.json'),JSON.stringify(report))
    console.log(JSON.stringify(report))
    return
  }
  if(selected!=='ALPINE_TILE')throw Error('Unexpected Alpine launch selection for '+query)
  const define=[bend(),...['WEBGL2','GLOBE','WOODLAND','ECOTONE','TILED','SURVEY_AXIS',
    'CHARTED','FOREST_FLOOR'].map(s=>'#define '+s)]
  if(land.sea!==undefined)define.push('#define SHORE '+land.sea.toFixed(3))
  const around=homes(land.place,[0,0])
  const uniforms={
    homes:Array.from({length:8},(_,i)=>around[i]?.slice(0,4)??[1e9,1e9,1,0]).flat(),
    numbers:Array.from({length:8},(_,i)=>around[i]?.[4]??0),
    surveyGrid:[axes.x,axes.z,axes.extent],season:seasonOf(land),
    landed:numberOf(land.place),lay:prevailing(land),prevailing:[0,0,0,Math.hypot(...(land.wind??[0,0]))],
    smallest:.015,extent:[0,0,4096],focus:[1e6,1e6,1,0],viewDistance:20000,
    mist:[.66,.73,.82],pebbledFrame:[0,0,96,0],strewnFrame:[0,0,96,0],chartAt:[0,0,0,0],
  }
  const lights=[
    {sun:sunOver(world),climateAir:[.05,0,70]},
    {sun:[.8,.09,-.6],climateAir:[.32,0,29]},
    {sun:[-.32,.8,.46],climateAir:[.78,.22,12]},
  ]
  for(const light of lights){
    light.sun=light.sun.map(x=>x/Math.hypot(...light.sun))
    castShadows(land,geometry.illumination,...light.sun)
    light.exposure=bytes(geometry.illumination)
  }
  const fields=['normal','climate','pasture','arid','earth','state','shape','burnt']
  const shots=[],tiles=[],inventory=[]
  function add(own,far,control='real'){
    const {level,x,z}=own
    const accepted=permits('ALPINE_TILE',own,far)
    const rejected=control==='forbiddenSnow'||control==='forbiddenIce'
    if(accepted===rejected)throw Error('Unexpected guard result '+[control,level,x,z,accepted])
    const size=quads*spacing(level),mid=own.heights[(quads+2)*quads/2]
    const origin=[(x+.5)*size,mid,(z+.5)*size]
    const model=Matrix.Translation(...origin.map(v=>-v))
    const index=tiles.length
    tiles.push({level,x,z,origin,tileAt:[x*size,z*size,size],heights:bytes(own.heights),
      columns:Object.fromEntries([...fields,...Object.keys(far)].map(k=>[k,bytes(own[k]??far[k])]))})
    const lows=own.state.filter((_,i)=>i%4===3)
    inventory.push({level,x,z,control,accepted,origin,lowK:200+.5*Math.min(...lows),highK:200+.5*Math.max(...lows)})
    const poses=[
      ['grain',[.23,.71,-.37],.32,[0,0,0,0]],
      ['approach',[6,15,9],.88,[.05,.55,.85,.2]],
      ['ridge',[-.53*size,.36*size,-.84*size],.72,[0,0,0,0]],
      ['handoff',[.25*size,.28*size,1.85*size],.4,[1,1,1,1]],
    ]
    for(const [label,eye,fov,eased] of poses){
      if(control!=='real'&&label!=='approach'&&label!=='handoff')continue
      look(fov,viewport[1])
      const view=Matrix.LookAtRH(Vector3.FromArray(eye),Vector3.Zero(),Vector3.Up())
      const projection=Matrix.PerspectiveFovRH(fov,viewport[0]/viewport[1],.05,30000)
      const worldViewProjection=Array.from(model.multiply(view).multiply(projection).m)
      for(let light=0;light<(rejected?1:lights.length);light++)shots.push({
        index,label,light,control,accepted,fov,cameraPosition:eye,world:Array.from(model.m),worldViewProjection,
        eased,detailGrain:grain(),glimpse:light===1?[1,.86,.56,.43]:[0,0,0,0],reverse:!!(shots.length%2),
      })
    }
  }
  let sample
  for(const {own,far} of samples){
    if(!permits('ALPINE_TILE',own,far)){
      console.log('General only',own.level,own.x,own.z)
      continue
    }
    sample??={own,far}
    add(own,far)
  }
  if(!sample)throw Error('No eligible ordinary alpine ground found')
  // Exercise the guard at the least favourable vertex values and force
  // two rejected packets through both shaders to test sensitivity.
  for(const control of ['boundary','forbiddenSnow','forbiddenIce']){
    const {own,far}=structuredClone(sample)
    for(let i=0;i<own.state.length;i+=4){
      own.state[i+3]=145
      own.state[i+1]=far.farState[i+1]=control==='forbiddenIce'?255:75
      if(control==='forbiddenSnow'){
        own.arid[i+2]=far.farArid[i+2]=255
        own.climate[i+2]=126
      }
    }
    add(own,far,control)
  }
  const paint=mix(land.theme,land.seed)
  const maps={forest:[roofSize,roofSize,bytes(paint.roof)],forestKinds:[2*seasons*tints,tints,bytes(paint.climates)],
    gravel:[bedTexels,bedTexels,bytes(paint.gravel)],litter:[bedSize,bedSize,bytes(paint.soil.surface)],
    loam:[bedSize,bedSize,bytes(paint.soil.slope)]}
  const alpineDefine=[...define,...climateDefines('ALPINE_TILE')]
  define.push(...climateDefines('NO_DESERT_TILE'))
  const input={source,alpineDefine,width,height,viewport,define,uniforms,tiles,lights,quads,maps,
    positions:bytes(tileLattice()),indices:bytes(tileIndices()),size:land.axis.length,
    axis:{x:axisColumn,z:below,width:axisWidth,data:bytes(axes.values)},
    skin:bytes(paint.skin),crags:bytes(paint.crags),reliefSize}
  console.log(query,inventory,shots.length,'poses')
  browser=await chromium.launch({channel:process.env.GRAVITY_BROWSER,args:process.platform==='darwin'
    ?['--enable-gpu','--use-angle=metal']:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
  const page=await browser.newPage()
  page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')console.error(m.text())})
  const info=await page.evaluate(alpineInstaller(),input)
  console.log('Linked',JSON.stringify(info))
  const rows=[]
  for(const shot of shots){
    const {png,...result}=await page.evaluate(s=>window.terrainLab.alpine(s),shot)
    const file=String(rows.length).padStart(2,'0')+'.png'
    writeFileSync(join(out,file),Buffer.from(png.split(',')[1],'base64'))
    rows.push({shot,file,...result})
  }
  const summary={}
  for(const {shot,covered,repeat,delta} of rows){
    const m=summary[shot.control]??={views:0,covered:0,repeat:0,pixels:0,max:[0,0,0,0]}
    m.views++;m.covered+=covered;m.repeat+=repeat.pixels;m.pixels+=delta.pixels
    m.max=m.max.map((x,i)=>Math.max(x,delta.max[i]))
  }
  const median=v=>{v.sort((a,b)=>a-b);return (v[(v.length-1)>>1]+v[v.length>>1])/2}
  const timed=rows.filter(r=>r.shot.control==='real').slice(2).map(r=>r.samples)
  const warm={present:median(timed.map(x=>x.present)),alpine:median(timed.map(x=>x.alpine)),
    pairedSaving:median(timed.map(x=>x.present-x.alpine))}
  const limits='Isolated ordinary tiled ground. NO_DESERT_TILE then ALPINE_TILE in PNGs. Production lattice, WASM heights, covers, terrain maps, forestry and sun exposure. No geometry occluders, dynamic plant charts, local gravel, temporal or final lighting. Diagnostic times in ms include readback. No approval or full-frame speed claim.'
  writeFileSync(join(out,'shader.json'),JSON.stringify({approved:false,query,width,height,viewport,selected,define,alpineDefine,
    limits,info,inventory,summary,first:rows[0].samples,warm,rows}))
  console.log('Alpine material',JSON.stringify({summary,first:rows[0].samples,warm}))
  if(rows.some(r=>r.repeat.pixels||r.shot.accepted&&r.delta.pixels)||
     !summary.forbiddenSnow.pixels||!summary.forbiddenIce.pixels)process.exitCode=2
}
try{
  await study()
}finally{
  await browser?.close()
  await server.close()
}
