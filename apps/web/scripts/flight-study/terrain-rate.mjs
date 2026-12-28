// node scripts/flight-study/terrain-rate.mjs BUILD dune OUT --channel chrome --mode timed --at 60
// The image is intentionally broken. Measure one held opaque group, never
// a game frame or the cost of reconstructing the bypassed material.
import {mkdirSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {parseArgs} from 'node:util'
import {pathToFileURL} from 'node:url'
import {source} from './hidden-cost.mjs'
import {installRate,rateShader,ratesHeld,rateProof,saveSeed,splitMasks} from './terrain-rate-page.mjs'
import {cubeSource} from './terrain-rate-cube.mjs'

export function ratePlan(phase=0,split=true) {
  if (!Number.isInteger(phase)||phase<0||phase>3) throw Error('Invalid tile phase')
  const plan=[{key:'noop',close:4,remote:4,phase}]
  for (const q of [3,2,1,0]) plan.push({key:'keep'+25*q,close:q,remote:q,phase})
  if (split) for (const q of [2,0]) {
    plan.push({key:'close'+25*q,close:q,remote:4,phase})
    plan.push({key:'remote'+25*q,close:4,remote:q,phase})
  }
  return plan
}

export function heldSource(options,at,plan,rounds) {
  let text=source(options,at,1)
  function insert(before,code) {
    if (text.split(before).length!==2) throw Error('Hidden replay hook changed at '+before)
    text=text.replace(before,()=>code+'\n'+before)
  }
  // The production camera may have primed its depth with the four MRTs
  // selected. Normalize only the draw buffers, never the seed itself.
  insert('const target=gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING)',`
    if(lumen.wide&&engine.getColorWrite()&&all.every((a,i)=>gl.getParameter(gl.DRAW_BUFFER0+i)===a)){
      gl.drawBuffers(one)
      lumen.wide=false
    }`)
  insert('const pack=depthReader(gl,w,h)',`
    const restore=(${saveSeed})(gl,w,h,target,report)
    healthy()`)
  insert('const walls=liveWalls?signature.filter',`
    return (${ratesHeld})({gl,w,h,ids,report,healthy,check,clear,read,original,next,restore,signature,
      draw(){
        count=0
        tracking=true
        try{draw()}finally{tracking=false}
        check(count===signature.length&&mismatch<0,'Changed draw stream '+count+' '+mismatch)
      }
    },${JSON.stringify(plan)},${rounds},${rateProof},${splitMasks})`)
  return '('+installRate+')('+rateShader+');\n'+text
}

export function rateResult(log,partial=false) {
  const {report:r,frame:f,options:o,plan,rounds,at,viewport,gpu} = log
  const d=r?.rate,c=d?.coverage
  const cube=!!o.cube,view=[viewport.width,viewport.height].join()
  if (!r?.done || r.errors.length || log.routeErrors.length || !gpu ||
      !log.software&&/swiftshader|llvmpipe|software/i.test(gpu) ||
      !f?.active||!f.low||!f.whole||!f.tiles?.covered||f.index!==(cube?r.at:at)||
      f.mission!==o.query.split('&')[0]||f.theme!==(o.site==='dune'?'dune':'alpine')||
      Math.abs(f.level-f.requested)>.001 || !Number.isFinite(f.level+f.requested) ||
      !f.projection?.every(Number.isFinite)||!f.view?.every(Number.isFinite)||
      o.lowStreet&&!(f.clearance>5&&f.cameraHeight>5)||
      !!r.cube!==cube||!cube&&r.size.join()!==view||
      f.render.join()!==view||f.output.join()!==view)
    throw Error('Unverified camera, device or scene')
  if (cube && (!(at<=r.at&&r.at<=o.steps)||r.face!==o.face||r.requested!==at||
      !r.seen.some(([n,face])=>n===r.at&&face===o.face)||
      r.origin?.length!==3||!r.origin.every(Number.isFinite)||r.size[0]!==r.size[1]||
      ![64,128].includes(r.size[0])||!(r.depthBits>0)))throw Error('Unverified cube face')
  if (!d?.restored||!d.linked||!d.programs.length||d.pending!==0||d.disjoint||
      d.arms.length!==plan.length||!c||!(c.tile+c.contact>0)||
      ![8,16,32].includes(d.split?.span)||['close','remote'].some(k=>
        !Number.isInteger(d.split.eligible?.[k])||d.split.eligible[k]<0||d.split.eligible[k]>c[k])||
      c.tile+c.contact!==c.close+c.remote||
      c.close+c.remote+(cube?0:c.sky+c.ship)+c.other!==r.size[0]*r.size[1]||
      d.programs.reduce((sum,v)=>sum+v.calls,0)!==(r.families.TILED??0)+(r.families.CONTACT_GROUND??0))
    throw Error('Missing timing, coverage or control')
  const result={}
  for (const [i,a] of d.arms.entries()) {
    const p=plan[i]
    if (a.key!==p.key||a.close!==p.close||a.remote!==p.remote||a.phase!==p.phase)
      throw Error('Wrong treatment identity '+p.key)
    if(a.rejected){
      if(!partial||a.key==='noop'||!a.rejected.error||a.rounds.length)throw Error('Rejected '+p.key)
      continue
    }
    const domain=p.close===p.remote?c:d.split.eligible
    if (a.rounds.length!==rounds||['close','remote'].some(k=>
          !Number.isInteger(a.cut?.[k])||a.cut[k]<0||a.cut[k]>domain[k]||
          a[k]===4&&a.cut[k]!==0||a[k]===0&&a.cut[k]!==domain[k]))
      throw Error('Bad rate domain '+p.key)
    const pairs=[]
    for (const [j,samples] of a.rounds.entries()) {
      const reverse=(i+j)&1, sign=reverse?-1:1
      if (samples.length!==4||samples.some((s,t)=>s.trial!==!!(reverse^Number(t===1||t===2))||
          !Number.isFinite(s.wallMs)||!(s.wallMs>0&&s.submitMs>=0&&s.submitMs<=s.wallMs)||
          d.timer&&(!Number.isFinite(s.gpuMs)||s.gpuMs<0)))
        throw Error('Incomplete bracket '+a.key)
      const saved=key=>sign*(samples[0][key]+samples[3][key]-samples[1][key]-samples[2][key])/2
      const baseline=key=>samples.filter(s=>!s.trial).reduce((n,s)=>n+s[key]*.5,0)
      pairs.push({wall:baseline('wallMs'),wallSaved:saved('wallMs'),submitSaved:saved('submitMs'),
        gpu:d.timer?baseline('gpuMs'):null,gpuSaved:d.timer?saved('gpuMs'):null})
    }
    result[a.key]={cut:a.cut,active:!a.inactive,pairs}
  }
  return result
}

async function main() {
  const arg={type:'string'},flag={type:'boolean'}
  const {values:v,positionals:[build,site,out]}=parseArgs({allowPositionals:true,options:{
    mode:arg,steps:arg,at:arg,width:arg,warm:arg,rounds:arg,phase:arg,lowStreet:flag,software:flag,
    channel:arg,timeout:arg,brief:flag,cube:flag,face:arg,
  }})
  const query={forest:'forest&day=7',dune:'dune',city:'spaceport'}
  const mode=v.mode??'timed',steps=Number(v.steps??120),warm=Number(v.warm??45),width=Number(v.width??1280)
  const at=Number(v.at??steps/(mode==='zoom'?4:2)),rounds=Number(v.rounds??3),timeout=Number(v.timeout??480000)
  const valid=(n,a,b)=>Number.isInteger(n)&&n>=a&&n<=b
  if (!out||!Object.hasOwn(query,site)||!['timed','zoom'].includes(mode)||v.lowStreet&&site!=='city'||
      v.face!==undefined&&(!v.cube||!valid(Number(v.face),0,5))||
      !valid(steps,4,656)||steps%4||!valid(warm,1,1200)||!valid(at,1,steps)||!valid(width,320,4096)||
      !valid(rounds,1,12)||!valid(timeout,1000,3600000))
    throw Error('Expected BUILD forest|dune|city NEW_DIR [--mode timed|zoom --at 60 --rounds 3 --phase 0 --brief --cube --face 2]')
  const options={query:query[site],site,mode,steps,warm,rate:30,speed:160,lowStreet:!!v.lowStreet,settle:true}
  if(v.cube)Object.assign(options,{cube:true,face:Number(v.face??2)})
  const plan=ratePlan(Number(v.phase??0),!v.brief)
  const content=(v.cube?cubeSource:heldSource)(options,at,plan,rounds)
  const viewport={width,height:Math.round(width*9/16)},args=['--enable-gpu','--mute-audio']
  if (v.software) args.push('--use-angle=swiftshader','--enable-unsafe-swiftshader')
  else if (process.platform==='darwin') args.push('--use-angle=metal')
  const log={build,options,plan,at,rounds,viewport,args,software:!!v.software,errors:[],
    scope:'Held opaque group. Same instrumented shaders including full and no-op. Primary terrain only, 8x8 lower-left tiles. Percent kept. Close below 400 m by interpolated eye vector. Original seed restored before the clocks. Times in ms. Wall includes blocking one-pixel read. No lighting, reconstruction, cube, warm-up or full readback in timings. Destructive estimates only, never FPS.'}
  if(v.cube)log.scope='One real observation face on the first scheduled capture at or after the selected frame. Single RGBA8, depth state and draw sequence verified, no sampled depth proof. Percent terrain kept on 8x8 lower-left tiles. Same linked shaders, close below 400 m by shader eye. Wall includes blocking one-pixel read. Times in ms per opaque face, no mips, publication, reconstruction or full readback timed. Destructive estimates only.'
  log.scope+=' Split rates cover only screen cells whose visible terrain belongs to one distance class. Mixed cells remain full. Mask construction and uploads are untimed. All timed images are audited outside the clocks.'
  const fail=e=>{if(log.errors.length<10)log.errors.push(String(e.stack??e).slice(0,1500))}
  const {preview}=await import('vite'),{chromium}=await import('playwright')
  mkdirSync(out)
  const server=await preview({configFile:false,logLevel:'error',build:{outDir:resolve(build)},preview:{host:'127.0.0.1',port:0}})
  let browser
  try {
    browser=await chromium.launch({channel:v.channel??'chromium',args})
    log.browser=browser.version()
    const page=await browser.newPage({viewport,deviceScaleFactor:1})
    page.on('pageerror',fail)
    page.on('console',m=>{if(m.type()==='error'||/CONTEXT_LOST_WEBGL|INVALID_|feedback loop|incomplete framebuffer/i.test(m.text()))fail(m.text())})
    await page.addInitScript({content})
    await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/sandbox.html?flight='+options.query,{waitUntil:'domcontentloaded',timeout})
    await page.waitForFunction(()=>window.__hidden?.done||window.__routeLog?.done,null,{polling:200,timeout})
    Object.assign(log,await page.evaluate(async()=>{
      await window.__rateDrain?.()
      const {gpu,frames,launch,startup,errors,route}=window.__routeLog
      return {report:window.__hidden,gpu,launch,startup,routeErrors:errors,frame:frames.at(-1),evidence:route?.evidence}
    }))
    log.routeErrors.forEach(fail)
    log.report.errors.forEach(fail)
    if(v.cube&&!log.report.done)fail('No eligible observation. Scheduled faces '+JSON.stringify(log.report.seen))
    if (!log.errors.length) {
      const rejected=log.report.rate?.arms.filter(a=>a.rejected)
      if(rejected?.length){
        log.partial=rateResult(log,true)
        for(const a of rejected)fail('Rejected '+a.key+' '+a.rejected.stage+' '+a.rejected.error)
      }else log.results=rateResult(log)
    }
  } catch(e) {fail(e)}
  finally {
    await browser?.close()
    await server.close()
    writeFileSync(join(out,'terrain-rate.json'),JSON.stringify(log,null,2))
    console.log(JSON.stringify({site,mode,at,actual:log.report?.at,face:log.report?.face,gpu:log.gpu,timer:log.report?.rate?.timer,
      seed:log.report?.productionSeeds,coverage:log.report?.rate?.coverage,split:log.report?.rate?.split,errors:log.errors}))
    for (const [key,a] of Object.entries(log.results??log.partial??{})) {
      const saved=k=>a.pairs.map(s=>s[k]===null?null:Math.round(100*s[k])/100)
      console.log(key,a.cut,a.active?'':'inactive','wall saved',saved('wallSaved'),'gpu saved',saved('gpuSaved'))
    }
    if (log.errors.length)process.exitCode=1
  }
}
if (process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main()
