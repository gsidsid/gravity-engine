// From apps/web, Node 24 and release WASM. No production code changes.
// node scripts/flight-study/forest-contact.mjs FRESH_DIR [--crop] [--index 0..16]
import {chromium} from 'playwright'
import {createServer} from 'vite'
import {Matrix,Vector3} from '@babylonjs/core/Maths/math.vector.js'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {contactHeights} from './terrain-heights.mjs'
import {forestContact} from './forest-contact-guard.mjs'
import {forestInstaller} from './forest-contact-webgl.mjs'
import {alpineContact} from '../../src/sandbox/land/contactClimate.ts'

const {positionals,values}=parseArgs({allowPositionals:true,
  options:{crop:{type:'boolean'},index:{type:'string',default:'8'}}})
const index=Number(values.index),[out]=positionals
if(positionals.length!==1||!Number.isInteger(index)||index<0||index>16)throw Error('Use FRESH_DIR [--crop] [--index 0..16]')
mkdirSync(out)
const query='flight=forest&day=7',width=120,height=80,viewport=values.crop?[1920,1080]:[width,height]
const bytes=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength).toString('base64')
const server=await createServer({configFile:false,appType:'custom',logLevel:'error',
  server:{middlewareMode:true,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}})
let browser
try{
  const load=path=>server.ssrLoadModule('/src/sandbox/'+path+'.ts')
  const engine=await server.ssrLoadModule('/src/pkg/gravity.js')
  engine.initSync({module:readFileSync('src/pkg/gravity_bg.wasm')})
  const {launchParameters}=await load('simulation/launch'),{worldFor}=await load('simulation/worlds')
  const world=worldFor(launchParameters(query).setup),key=JSON.stringify(world)
  ;(await load('simulation/body')).goTo(world)
  const {unpack}=await load('simulation/survey')
  const {groundOf,mix,reliefSize}=await load('land/groundwork')
  const {grid,castShadows}=await load('land/field')
  const {gridTile,woodland,quads,cell,finest,spacing}=await load('land/tile')
  const {refine}=await load('land/detail'),{contactWindow}=await load('land/contact')
  const {insets,span,insetColumn,insetWidth,below,surveyAxis,axisWidth,axisColumn,
    width:atlasWidth,height:atlasHeight}=await load('land/footing')
  const {contactWater}=await load('renderer/contactWater')
  const {launchClimate,climateDefines}=await load('land/climate')
  const {grain,look}=await load('view/detail')
  const {bend}=await load('land/curve')
  const {homes,numberOf}=await load('simulation/stations')
  const {seasonOf}=await load('land/sere')
  const {prevailing}=await load('simulation/weather')
  const {sunOver}=await load('simulation/sun')
  const {roofSize,tints,seasons}=await load('genesis/forest')
  const {bedTexels}=await load('land/gravel'),{bedSize}=await load('land/duff')
  const source=(await load('light/ground')).ground(await load('land/ground'))
  const land=groundOf(world,unpack(engine.landscape(key,false,0,0)))
  const axes=surveyAxis(land.axis,land.south),geometry=grid(land),woods=woodland(world)
  const climate=launchClimate(geometry,land)
  if(!axes||!land.globe||!land.biomes||!land.soils||land.port||land.theme!=='alpine'||climate!=='ALPINE_TILE'||
      !['lumenSurface(','contactDepth(p.xz)','ALPINE_TILE'].every(t=>source.fragmentSource.includes(t)))
    throw Error('Unexpected survey, shader splice or launch selection')
  const define=[bend(),...['WEBGL2','GLOBE','WOODLAND','ECOTONE','CONTACT_GROUND','CHARTED','FOREST_FLOOR'].map(t=>'#define '+t)]
  if(land.sea!==undefined)define.push('#define SHORE '+land.sea.toFixed(3))
  const alpineDefine=[...define,...climateDefines(climate)]

  // The retained forest route starts at (-208,-2760), with 16 steps at
  // 160 m/s, 4 Hz. Check every refined patch. Render the selected one only.
  const course=Array.from({length:17},(_,i)=>[-208,-2760+40*i])
  const tile=(level,x,z)=>({level,x,z,...gridTile(engine.ground_tile(key,level,x,z),{level,x,z},woods)})
  const around=contactHeights(tile,quads,cell,course),ledger=contactWindow()
  const inventory=[]
  let patch,previous
  for(const [i,[x,z]] of course.entries()){
    const packet=unpack(engine.landscape(key,true,x,z))
    if(packet.east[128]!==x||packet.south[128]!==z)throw Error('Wrong contact centre')
    const high=refine(land,geometry,packet,around.height,previous,ledger)
    const start=performance.now(),eligible=alpineContact(high,ledger.keep),guardMs=performance.now()-start
    const proof=forestContact(high)
    if(!proof||proof.eligible!==eligible)throw Error('Malformed contact grid or invalid field reuse')
    inventory.push({i,x,z,...proof,guardMs})
    if(i===index)patch=structuredClone(high)
    previous=high
  }
  writeFileSync(join(out,'inventory.json'),JSON.stringify(inventory))
  console.log('Course',inventory.filter(p=>p.eligible).length,inventory[index])
  if(!inventory[index].eligible)throw Error('The selected patch needs the general material')
  const {east,south}=patch,[x,z]=course[index],contactBounds=[east[0],south[0],east[256],south[256]]
  const size=quads*spacing(finest),labels=insets(span),drawn=[]
  for(let b=Math.floor(south[0]/size);b<=Math.floor(south[256]/size);b++)
    for(let a=Math.floor(east[0]/size);a<=Math.floor(east[256]/size);a++){
      const t=tile(finest,a,b)
      labels.add(t,drawn.length)
      drawn.push(t)
    }
  if(drawn.length!==9)throw Error('Missing a 2 m page')
  const writes=[],map=new Float32Array(span*span)
  for(const [j,slot] of labels.parents)map[j]=-1-slot
  writes.push([0,below,span,span,bytes(map)],
    [insetColumn,below,insetWidth,labels.labels.length/insetWidth,bytes(labels.labels)])
  const water=tiles=>{
    const pages=[]
    const w=contactWater((values,u,v,n,m)=>pages.push([u,v,n,m,bytes(values)]))
    w.show(tiles);w.place(east[0],south[0])
    return pages
  }
  writes.push(...water(drawn))
  const wet=water(drawn.map(t=>{
    const shape=t.shape.slice()
    for(let i=3;i<shape.length;i+=4)shape[i]=230
    return {...t,shape}
  }))
  if(wet.length!==10)throw Error('Incomplete flooded control')
  const attributes={position:'position',normal:'normal',uv:'uv',climate:'climate',pasture:'grass',
    arid:'mineral',earth:'earth',state:'state',burnt:'burnt'}
  const contact={width:atlasWidth,height:atlasHeight,writes,indices:bytes(patch.indices),
    columns:Object.fromEntries(Object.entries(attributes).map(([name,field])=>[name,bytes(patch[field])]))}
  const negative={}
  for(const control of ['ice','snow','frost']){
    const state=patch.state.slice(),mineral=patch.mineral.slice(),climate=patch.climate.slice()
    for(let i=0;i<state.length;i+=4){
      if(control==='ice'){state[i+1]=1;mineral[i+3]=0}
      if(control==='snow'){mineral[i+2]=1;climate[i+2]=263}
      if(control==='frost')state[i+3]=126/255
    }
    if(forestContact({...patch,state,mineral})?.eligible!==false)throw Error('Bad negative guard '+control)
    negative[control]={state:bytes(state),arid:bytes(mineral),climate:bytes(climate)}
  }
  const stations=homes(land.place,[0,0])
  const uniforms={contactBounds,season:seasonOf(land),landed:numberOf(land.place),
    homes:Array.from({length:8},(_,i)=>stations[i]?.slice(0,4)??[1e9,1e9,1,0]).flat(),
    numbers:Array.from({length:8},(_,i)=>stations[i]?.[4]??0),
    lay:prevailing(land),prevailing:[0,0,0,Math.hypot(...(land.wind??[0,0]))],
    smallest:.015,extent:[0,0,4096],focus:[1e6,1e6,1,0],viewDistance:20000,
    mist:[.66,.73,.82],pebbledFrame:[0,0,96,0],strewnFrame:[0,0,96,0],chartAt:[0,0,0,0]}
  const lights=[{sun:sunOver(world),climateAir:[.05,0,70]},
    {sun:[.8,.09,-.6],climateAir:[.32,0,29]},{sun:[-.32,.8,.46],climateAir:[.78,.22,12]}]
  for(const light of lights){
    light.sun=light.sun.map(n=>n/Math.hypot(...light.sun))
    castShadows(land,geometry.illumination,...light.sun)
    light.exposure=bytes(geometry.illumination)
  }
  const paint=mix(land.theme,land.seed)
  const maps={forest:[roofSize,roofSize,bytes(paint.roof)],forestKinds:[2*seasons*tints,tints,bytes(paint.climates)],
    gravel:[bedTexels,bedTexels,bytes(paint.gravel)],litter:[bedSize,bedSize,bytes(paint.soil.surface)],
    loam:[bedSize,bedSize,bytes(paint.soil.slope)]}
  const tiles=drawn.map(t=>({columns:{},heights:bytes(t.heights)}))
  const input={source,define,alpineDefine,width,height,viewport,uniforms,tiles,lights,quads,maps,contact,negative,wet,
    positions:'',indices:'',size:land.axis.length,skin:bytes(paint.skin),crags:bytes(paint.crags),reliefSize,
    axis:{x:axisColumn,z:below,width:axisWidth,data:bytes(axes.values)}}
  const model=Matrix.Translation(-x,-patch.heights[128*258],-z),shots=[]
  for(const control of ['real','wet',...Object.keys(negative)]){
    for(const [label,eye,fov,contactShare] of [
      ['grain',[.23,.71,-.37],.32,1],['near',[0,3,-8],1.08,1],
      ['cockpit',[.8,7,-54],1.08,1],['follow',[0,46,-52],.82,1],
      ['turn',[52,28,22],.82,1],['oblique',[-36,40,37],.6,.85],
      ['landing',[0,59,4],.75,1],['rear',[-28,39,31],.75,.5],
      ['rising',[-10,120,62],.92,.35],['retract',[0,170,-80],.92,0],
      ['zoom',[40,160,-340],.82,1],['far',[0,340,-780],.82,1],
    ]){
      if(control!=='real'&&!['near','follow','retract'].includes(label))continue
      look(fov,viewport[1])
      const view=Matrix.LookAtRH(Vector3.FromArray(eye),Vector3.Zero(),Vector3.Up())
      const projection=Matrix.PerspectiveFovRH(fov,viewport[0]/viewport[1],.035,52000)
      for(let light=0;light<(negative[control]?1:lights.length);light++)shots.push({
        id:shots.length,reverse:!!(shots.length%2),control,label,light,fov,cameraPosition:eye,contactShare,
        world:Array.from(model.m),worldViewProjection:Array.from(model.multiply(view).multiply(projection).m),
        detailGrain:grain(),glimpse:light===1?[1,.86,.56,.43]:[0,0,0,0]})
    }
  }
  browser=await chromium.launch({channel:process.env.GRAVITY_BROWSER,args:process.platform==='darwin'
    ?['--enable-gpu','--use-angle=metal']:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
  const page=await browser.newPage()
  page.on('console',m=>{if(['warning','error'].includes(m.type()))console.error(m.text())})
  const info=await page.evaluate(forestInstaller(),input)
  console.log('Linked',JSON.stringify(info))
  const rows=[]
  for(const shot of shots){
    if(rows.at(-1)?.shot.control!==shot.control)
      await page.evaluate(label=>window.terrainLab.select(label),shot.control)
    const {png,...result}=await page.evaluate(s=>window.terrainLab.measure(s),shot)
    const file=String(rows.length).padStart(2,'0')+'.png'
    writeFileSync(join(out,file),Buffer.from(png.split(',')[1],'base64'))
    rows.push({shot,file,...result})
  }
  const gpu=await page.evaluate(async()=>{
    for(let i=0;i<50;i++){
      const result=window.terrainLab.poll()
      if(result)return result
      await new Promise(resolve=>setTimeout(resolve,20))
    }
    return {available:true,timeout:true}
  })
  const summary={}
  for(const {shot,covered,repeat,delta,againstReal} of rows){
    const s=summary[shot.control]??={views:0,covered:0,repeat:0,pixels:0,againstReal:0,max:[0,0,0,0],degrees:0}
    s.views++;s.covered+=covered;s.repeat+=repeat.pixels;s.pixels+=delta.pixels
    s.againstReal+=againstReal?.pixels??0
    s.max=s.max.map((v,i)=>Math.max(v,delta.max[i]))
    s.degrees=Math.max(s.degrees,delta.physical.material.normalDegrees.max)
  }
  const median=v=>{v.sort((a,b)=>a-b);return (v[(v.length-1)>>1]+v[v.length>>1])/2}
  const timing=records=>({pairs:records.length,present:median(records.map(x=>x.present)),
    alpine:median(records.map(x=>x.alpine)),pairedSaving:median(records.map(x=>x.present-x.alpine))})
  if(gpu.samples){
    for(const {id,variant,ms} of gpu.samples)(rows[id].gpuMs??={})[variant]=ms
    if(rows.some(r=>!(r.gpuMs?.present>0&&r.gpuMs?.alpine>0)))gpu.invalid=true
  }
  const warm=rows.filter(r=>r.shot.control==='real').slice(3)
  const metrics={first:rows[0].samples,readbackMs:timing(warm.map(r=>r.samples)),
    gpuMs:gpu.samples&&!gpu.invalid?timing(warm.map(r=>r.gpuMs)):null}
  const limits='Isolated nested forest contact. Real water pages, height atlas, forest textures, sun exposure and production deferred shaders. The comparison omits live grass charts, local gravel, vegetation occlusion, temporal and final lighting. First row in each PNG is the general shader, second the trial. Timings cover 120 × 80 only, include vertex work, and exclude all gameplay. Readback pairs also include synchronous transfer. No frame-time claim.'
  writeFileSync(join(out,'shader.json'),JSON.stringify({approved:false,query,index,inventory,width,height,viewport,
    define,alpineDefine,limits,info,summary,metrics,gpu,rows}))
  console.log('Contact',JSON.stringify({summary,metrics}))
  if(rows.some(r=>r.repeat.pixels||!r.covered)||!summary.wet.againstReal||
      Object.keys(negative).some(k=>!summary[k].pixels||!summary[k].againstReal))
    throw Error('Invalid repeat, coverage or negative control')
  if(summary.real.pixels||summary.wet.pixels)process.exitCode=2
}finally{
  await browser?.close()
  await server.close()
}
