// Node 24. terrain-mix.mjs BUILD forest NEW_DIR --channel chrome --mode timed --at 60
// One disposable pose, no game shader edits. Do not combine with GPU queries.
import {mkdirSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {parseArgs} from 'node:util'
import {pathToFileURL} from 'node:url'
import {source,estimate} from './hidden-cost.mjs'
import {recordAlpine} from './terrain-alpine.mjs'
import {packetRange,decodeMix,mixCoverage,terrainMix} from './terrain-mix-page.mjs'

export function mixSource(options,at,omit,iterations){
  const code=source(options,at,1),marker='report.exact=true'
  const alpine=recordAlpine.toString()
  const inspect=alpine.slice(alpine.indexOf('function inspect('),alpine.indexOf('function poll('))
  if(!inspect.startsWith('function inspect(')||!inspect.includes('trace.packets.push')||
    code.split(marker).length!==2)throw Error('Replay or packet-inspection hook changed')
  return code.replace(marker,()=>marker+`;
    {
      const trace={frames:1,packets:[]},cache=new WeakMap()
      ${inspect}
      (${terrainMix})({scene,lumen,group,engine,gl,report,draw,clear,read,original,next,pack,healthy,
        compareSurfaces,signature,state:()=>({program:ids.get(program),depth,enabled:test,write}),w,h,all},
        ${packetRange},${decodeMix},${mixCoverage},(m,c)=>trace.packets[inspect(m,c)],${JSON.stringify(omit)},${iterations})
    }`)
}

async function main(){
  const arg={type:'string'},flag={type:'boolean'}
  const {values:v,positionals:[build,site,out]}=parseArgs({allowPositionals:true,options:{
    mode:arg,at:arg,steps:arg,warm:arg,width:arg,channel:arg,software:flag,lowStreet:flag,omit:arg,rounds:arg,timeout:arg,
  }})
  const query={forest:'forest&day=7',dune:'dune',city:'spaceport'}
  const mode=v.mode??'timed',steps=Number(v.steps??120),warm=Number(v.warm??45),width=Number(v.width??1280)
  const at=Number(v.at??steps/(mode==='zoom'?4:2)),rounds=Number(v.rounds??2),timeout=Number(v.timeout??420000)
  const omit=v.omit?.split(',')??[]
  const valid=(n,lo,hi)=>Number.isInteger(n)&&n>=lo&&n<=hi
  if(!out||!Object.hasOwn(query,site)||!['timed','zoom'].includes(mode)||v.lowStreet&&site!=='city'||
    !valid(steps,4,656)||steps%4||!valid(at,1,steps)||!valid(width,320,4096)||!valid(warm,1,1200)||
    !valid(rounds,1,8)||!valid(timeout,1000,3600000)||
    omit.some(k=>!['terrain','tiles','contact','near','crossing','far','general','ALPINE_TILE',
      'DUNE_TILE','WARM_TILE','NO_DESERT_TILE','mild','dry'].includes(k)))
    throw Error('Expected BUILD forest|city|dune NEW_DIR [--mode timed|zoom --at INDEX --omit contact,near,crossing,far]')
  const options={site,mode,query:query[site],steps,warm,rate:30,speed:160,lowStreet:!!v.lowStreet,settle:true}
  const content=mixSource(options,at,omit,rounds)
  const {preview}=await import('vite'),{chromium}=await import('playwright')
  mkdirSync(out)
  const server=await preview({configFile:false,logLevel:'error',build:{outDir:resolve(build)},preview:{host:'127.0.0.1',port:0}})
  const args=['--enable-gpu','--mute-audio']
  if(v.software)args.push('--use-angle=swiftshader','--enable-unsafe-swiftshader')
  else if(process.platform==='darwin')args.push('--use-angle=metal')
  const viewport={width,height:Math.round(width*9/16)}
  const log={options,at,omit,rounds,build,viewport,args,platform:process.platform,errors:[],
    scope:'One terminal release pose. Whole-packet input bounds, not shader branch counts. Distance bins use reconstructed jittered depth, subject to shore and contact offsets. Final terrain labels exclude ambiguous depth ties. Omission timing uses the final depth oracle with broken colour, ABBA and a synchronous read at the end. Includes submission. Not frame times or additive savings.'}
  const fail=e=>{if(log.errors.length<10)log.errors.push(String(e.stack||e).slice(0,1800))}
  let browser
  try{
    browser=await chromium.launch({channel:v.channel||'chromium',args})
    log.browser=browser.version()
    const page=await browser.newPage({viewport,deviceScaleFactor:1})
    page.on('pageerror',fail)
    page.on('console',m=>{if(m.type()==='error'||/CONTEXT_LOST_WEBGL|INVALID_|feedback loop|incomplete framebuffer/i.test(m.text()))fail(m.text())})
    await page.addInitScript({content})
    await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/sandbox.html?flight='+options.query,{waitUntil:'domcontentloaded',timeout})
    await page.waitForFunction(()=>window.__hidden?.done||window.__routeLog?.done,null,{polling:250,timeout})
    Object.assign(log,await page.evaluate(()=>{
      const {gpu,frames,launch,startup,errors,route}=window.__routeLog
      return {report:window.__hidden,gpu,launch,startup,routeErrors:errors,frame:frames.at(-1),evidence:route?.evidence}
    }))
    const {report:r,gpu,frame:f}=log
    log.routeErrors.forEach(fail)
    r.errors.forEach(fail)
    if(!r.done||!r.mix?.terrain||f?.index!==at||!f.active||!f.low||!f.whole||!f.tiles?.covered||
      f.theme!==(site==='dune'?'dune':'alpine')||f.mission!==options.query.split('&')[0]||
      !f.projection?.every(Number.isFinite)||!f.view?.every(Number.isFinite)||Math.abs(f.level-f.requested)>.001||
      f.render.join()!==r.size.join()||f.output.join()!==r.size.join()||r.size.join()!==[width,viewport.height].join()||
      v.lowStreet&&!(f.cameraHeight>5&&f.clearance>5))
      fail('Missing target pose or incomplete terrain mix')
    if(!gpu||!v.software&&/swiftshader|llvmpipe|software/i.test(gpu))fail('Missing hardware GPU')
    if(!log.errors.length)log.depthControl=estimate(r)
  }catch(e){fail(e)}
  finally{
    await browser?.close()
    await server.close()
    writeFileSync(join(out,'terrain-mix.json'),JSON.stringify(log,null,2))
    const m=log.report?.mix
    console.log(JSON.stringify({site,mode,at,gpu:log.gpu,size:log.report?.size,covered:log.report?.covered,
      ambiguous:m?.ambiguous,winners:Object.fromEntries(Object.entries(m?.groups??{}).map(([k,t])=>[k,t.winners])),
      omissions:m?.ablations.map(({key,wins,savings})=>({key,wins,savings})),errors:log.errors}))
    if(log.errors.length)process.exitCode=1
  }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main()
