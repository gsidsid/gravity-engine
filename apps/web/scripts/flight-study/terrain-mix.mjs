// Node 24. terrain-mix.mjs BUILD forest NEW_DIR --channel chrome --mode timed --at 60
// One disposable pose, no game shader edits. Do not combine with GPU queries.
import {mkdirSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {parseArgs} from 'node:util'
import {pathToFileURL} from 'node:url'
import {source,estimate} from './hidden-cost.mjs'
import {recordAlpine} from './terrain-alpine.mjs'
import {packetRange,decodeMix,mixCoverage,terrainMix,contactQuads} from './terrain-mix-page.mjs'
import {installVariant,selectVariant,variantSource} from './terrain-variant.mjs'
import {pruneTerrain} from './terrain-prune.mjs'
import {terrainReuse,reuseCounts} from './terrain-reuse.mjs'

// ContactDepth.seed leaves the depth image populated and the four colour
// attachments selected. Normalize only the latter to the replay's expected
// initial state. Compare against the production-seeded original on this pose
// even when subsequent proofs start with cleared or perfect depth instead.
export function acceptContactDepth(at){
  const after=window.__afterFlightFrame
  let installed=false
  window.__afterFlightFrame=f=>{
    after(f)
    const {scene,lumen,camera}=f
    if(installed||!lumen?.contactDepth?.seed)return
    installed=true
    const engine=scene.getEngine(),gl=engine._gl,seed=lumen.contactDepth.seed
    lumen.contactDepth.seed=function(...args){
      const prior=this.draws,result=seed.apply(this,args)
      if(window.__routeLog?.frames.length===at&&lumen.drawing&&scene.activeCamera===camera&&
          engine._currentRenderTarget===lumen.targets?.main&&this.draws>prior&&lumen.wide&&
          engine.getColorWrite()&&[0,1,2,3].every(i=>gl.getParameter(gl.DRAW_BUFFER0+i)===gl.COLOR_ATTACHMENT0+i)){
        gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.NONE,gl.NONE,gl.NONE])
        lumen.wide=false
        window.__hidden.seeded=this.draws-prior
      }
      return result
    }
  }
}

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
        ${packetRange},${decodeMix},${mixCoverage},(m,c)=>trace.packets[inspect(m,c)],${JSON.stringify(omit)},${iterations},${contactQuads})
    }`)+`;\n(${acceptContactDepth})(${at})`
}

async function main(){
  const arg={type:'string'},flag={type:'boolean'}
  const {values:v,positionals:[build,site,out]}=parseArgs({allowPositionals:true,options:{
    mode:arg,at:arg,steps:arg,warm:arg,width:arg,channel:arg,software:flag,lowStreet:flag,omit:arg,rounds:arg,timeout:arg,
    shader:arg,target:arg,
  }})
  const query={forest:'forest&day=7',dune:'dune',city:'spaceport'}
  const mode=v.mode??'timed',steps=Number(v.steps??120),warm=Number(v.warm??45),width=Number(v.width??1280)
  const at=Number(v.at??steps/(mode==='zoom'?4:2)),rounds=Number(v.rounds??2),timeout=Number(v.timeout??420000)
  const omit=v.omit?.split(',')??[]
  const variants=v.shader?.split(',')??[]
  const target=v.target??(variants.includes('census')?'ALPINE_CONTACT':'ALPINE_TILE')
  if(variants.includes('census')&&target!=='ALPINE_CONTACT')throw Error('Census requires ALPINE_CONTACT')
  if(variants.length&&(variants.length>8||variants.length!==new Set(variants).size||
     !['all','ALPINE_TILE','ALPINE_CONTACT','DUNE_TILE','NO_DESERT_TILE','WARM_TILE','general'].includes(target)||
     variants.some(k=>!['census','frost-census','dry','near','far','mild','moss-sun','frost-bounds','clump-bounds','noise-packed','control',
       'footing-3cm','no-meet','no-mounds','no-heath','no-silt','prune','reuse','reuse-swell','reuse-census',
       'no-material','no-clumps','no-frost','no-chart','no-noise','no-hash','no-rock','no-roof'].includes(k))))
    throw Error('Unsupported --shader or --target')
  const valid=(n,lo,hi)=>Number.isInteger(n)&&n>=lo&&n<=hi
  if(!out||!Object.hasOwn(query,site)||!['timed','zoom'].includes(mode)||v.lowStreet&&site!=='city'||
    !valid(steps,4,656)||steps%4||!valid(at,1,steps)||!valid(width,320,4096)||!valid(warm,1,1200)||
    !valid(rounds,1,8)||!valid(timeout,1000,3600000)||
    omit.some(k=>!['terrain','tiles','contact','near','crossing','far','general','ALPINE_TILE',
      'DUNE_TILE','WARM_TILE','NO_DESERT_TILE','mild','dry'].includes(k)))
    throw Error('Expected BUILD forest|city|dune NEW_DIR [--mode timed|zoom --at INDEX --omit contact,near,crossing,far]')
  const options={site,mode,query:query[site],steps,warm,rate:30,speed:160,lowStreet:!!v.lowStreet,settle:true}
  const prune=variants.includes('prune')?pruneTerrain:undefined
  const reuse=variants.some(k=>k.startsWith('reuse'))?terrainReuse:undefined
  const content=(v.shader?`(${installVariant})('${v.shader}','${target}',${selectVariant},${variantSource},${prune},${reuse});\n`:'')+mixSource(options,at,omit,rounds)
  const {preview}=await import('vite'),{chromium}=await import('playwright')
  mkdirSync(out)
  const server=await preview({configFile:false,logLevel:'error',build:{outDir:resolve(build)},preview:{host:'127.0.0.1',port:0}})
  const args=['--enable-gpu','--mute-audio']
  if(v.software)args.push('--use-angle=swiftshader','--enable-unsafe-swiftshader')
  else if(process.platform==='darwin')args.push('--use-angle=metal')
  const viewport={width,height:Math.round(width*9/16)}
  const log={options,at,omit,shader:v.shader,target,rounds,build,viewport,args,platform:process.platform,errors:[],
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
    variants.forEach((mode,i)=>{
      const trial=variants.length===1?r.mix?.shader:r.mix?.shaders?.[i]
      if(trial?.reuse)trial.reuse.accesses=reuseCounts(trial)
      if(trial?.error)fail(mode+': '+trial.error)
      else if(trial?.mode!==mode||!trial.winners||!trial.restored||trial.samples.length!==(mode.endsWith('census')?2:1+rounds))
        fail('Missing shader comparison '+mode)
      else if(mode.startsWith('reuse')&&(!trial.reuse?.verifiedBinding||!trial.reuse.bound||
        trial.reuse.bound!==trial.programs.length||mode==='reuse-census'&&!trial.reuse.accesses?.active))
        fail('Missing active terrain lattice '+mode)
    })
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
    const result=t=>({mode:t.mode,target:t.target,winners:t.winners,exact:t.exact,restored:t.restored,
      deltas:t.samples[0]?.[1]?.delta,counts:t.counts,prune:t.prune,reuse:t.reuse,savings:t.counts||t.error?undefined:t.savings,error:t.error})
    console.log(JSON.stringify({site,mode,at,gpu:log.gpu,size:log.report?.size,covered:log.report?.covered,
      shader:m?.shader&&result(m.shader),shaders:m?.shaders?.map(result),
      ambiguous:m?.ambiguous,helpers:m?.packets.filter(p=>p.helpers).map(p=>p.helpers),
      winners:Object.fromEntries(Object.entries(m?.groups??{}).map(([k,t])=>[k,t.winners])),
      omissions:m?.ablations.map(({key,wins,savings})=>({key,wins,savings})),errors:log.errors}))
    if(log.errors.length)process.exitCode=1
  }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main()
