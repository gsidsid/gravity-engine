// Untimed. node scripts/flight-study/terrain-reconstruct.mjs BUILD dune NEW_DIR --steps 16 --width 480 --software
import {mkdirSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {parseArgs} from 'node:util'
import {pathToFileURL} from 'node:url'
import {compareRoutes,runRoutes} from './route.mjs'
import {depthReader,compareSurfaces} from './hidden-page.mjs'
import {installReconstruction} from './terrain-reconstruct-page.mjs'
import {markTerrain,reconstruct} from './terrain-reconstruct-filter.mjs'

export function totals(data,options,sequence){
  const frames=data.frames.filter(f=>f.sequence===sequence)
  const step=options.arms[sequence],counts={},error={}
  if(data.errors.length||!data.programs||frames.length!==options.steps+1)throw Error('Missing terrain program or frames')
  for(const [i,f] of frames.entries()){
    const c=f.counts
    if(f.index!==i||f.step!==step||c.pixels!==options.width*options.height||
      c.near+c.far+c.protected!==c.tagged||c.tagged>c.pixels||
      c.nearReplaced+c.farReplaced!==c.replaced||c.replaced>c.near+c.far||
      c.groups!==c.accepted+c.mixed+c.depth+c.boundary+c.contrast||
      c.replaced!==c.accepted*(step*step-1)||f.mismatch?.length!==5||f.mismatch.some(Boolean)||
      f.delta?.length!==5||f.delta[0]!==c.tagged||f.delta[4]||f.delta.slice(1,4).some(n=>n>c.replaced))
      throw Error('Invalid sampling accounting at '+i)
    for(const [k,n] of Object.entries(c)){
      if(!Number.isSafeInteger(n)||n<0)throw Error('Invalid count '+k)
      counts[k]=(counts[k]??0)+n
    }
    for(const [k,n] of Object.entries(f.error??{})){
      if(!(Number.isFinite(n)&&n>=0))throw Error('Invalid error '+k)
      error[k]=k.startsWith('max')?Math.max(error[k]??0,n):(error[k]??0)+n
    }
  }
  if(step?!counts.tagged:counts.tagged)throw Error('Unexpected terrain ownership in pass '+sequence)
  const n=counts.replaced
  return {step,counts,shareScreen:n/counts.pixels,shareTagged:step?n/counts.tagged:null,
    activeFrames:frames.filter(f=>f.counts.replaced>0).length,
    material:n?{maeBaseBytes:error.baseSum/(3*n),meanNormalDeg:error.normalSum/n,
      maxBaseBytes:error.maxBase,maxNormalDeg:error.maxNormalDeg,over5Deg:error.over5Deg,over15Deg:error.over15Deg,
      maeRoughBytes:error.roughSum/n,maeSunBytes:error.sunSum/n,maeAOBytes:error.aoSum/n,
      linearBias:(error.linearRebuilt-error.linearReference)/(3*n*255**2),exact:error.exact}:null}
}

async function run(){
  const arg={type:'string'},flag={type:'boolean'}
  const {values:v,positionals:[build,site,out]}=parseArgs({allowPositionals:true,options:{
    steps:arg,rate:arg,width:arg,warm:arg,channel:arg,timeout:arg,blocks:arg,zoom:flag,lowStreet:flag,software:flag,
  }})
  const width=Number(v.width??1280),height=Math.round(width*9/16),steps=Number(v.steps??16)
  const mode=v.zoom?'zoomPictures':'pictures',blocks=(v.blocks??'2,4').split(',').map(Number)
  const arms=[0,1,...blocks],labels=['base','repeat',...blocks.map(k=>'block'+k)]
  const warm=Number(v.warm??24),rate=Number(v.rate??steps/4)
  if(!build||!out||!['city','forest','dune'].includes(site)||v.lowStreet&&site!=='city'||
    !Number.isInteger(width)||width<320||width>4096||!blocks.length||new Set(blocks).size!==blocks.length||
    blocks.some(k=>![2,4].includes(k)))throw Error('Use BUILD dune|forest|city NEW_DIR [--blocks 2,4 --zoom --lowStreet]')
  const options={site,mode,width,height,steps,warm,rate,arms,labels,lowStreet:!!v.lowStreet,software:!!v.software}
  const report={options,errors:[],groups:[],pairs:[],scope:'Full material readback and replacement before live lighting and resolve. No performance evidence. Native and repeat share the marked shader, enabled only in repeat and reconstruction. Depth, silhouettes, identities, emissions and all untagged winners are retained. Eligibility knows the full-resolution road, wetness, material class and gloss from native shading. A sparse implementation must pay for an equivalent mask. Replaced fractions refer only to winning pixels, not overdraw, derivative quads or shader work. Independent photo passes include asynchronous streaming, grain and temporal history variation. Read the control pair and all frame issues.'}
  const {preview}=await import('vite'),{chromium}=await import('playwright')
  mkdirSync(out)
  for(const label of labels)mkdirSync(join(out,label))
  const server=await preview({configFile:false,logLevel:'error',build:{outDir:resolve(build)},preview:{host:'127.0.0.1',port:0}})
  const save=(file,value)=>writeFileSync(join(out,file+'.json'),JSON.stringify(value,null,2))
  const args=['--enable-gpu','--mute-audio']
  if(v.software)args.push('--use-angle=swiftshader','--enable-unsafe-swiftshader')
  else if(process.platform==='darwin')args.push('--use-angle=metal')
  let browser
  try{
    browser=await chromium.launch({channel:v.channel||'chromium',args})
    const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1})
    report.browser=browser.version()
    await page.addInitScript({content:'('+installReconstruction+')('+JSON.stringify(options)+','+
      [markTerrain,reconstruct,depthReader,compareSurfaces].map(String).join(',')+')'})
    let sequence=0
    const logs=await runRoutes({page,site,url:'http://127.0.0.1:'+server.httpServer.address().port,
      modes:arms.map(()=>mode),steps,rate,warm,every:1,syncPhase:true,lowStreet:!!v.lowStreet,
      timeout:Number(v.timeout??600)*1000,
      saveShot({index,png}){
        const file=join(labels[sequence],mode+'-'+index+'.png')
        writeFileSync(join(out,file),Buffer.from(png,'base64'))
        return file
      },
      onLog(log){
        save(join(labels[sequence],mode),log)
        console.log(labels[sequence++],log.frames.length,log.errors)
      }})
    const data=await page.evaluate(()=>window.__reconstruction)
    save('materials',data)
    report.errors.push(...data.errors)
    report.gpu=logs[0].gpu
    if(!report.gpu||!v.software&&/swiftshader|llvmpipe|software/i.test(report.gpu))report.errors.push('Missing hardware GPU')
    for(const [i,log] of logs.entries()){
      report.errors.push(...log.errors)
      if(log.frames.some(f=>!f.active||!f.whole||!f.tiles?.covered||f.render.join()!==[width,height].join()))
        report.errors.push('Missing scene, coverage or native resolution for '+labels[i])
      try{report.groups.push({label:labels[i],issues:log.issues,...totals(data,options,i)})}
      catch(e){report.errors.push(String(e))}
      for(const k of (i>1?[0,1]:i?[0]:[])){
        const pair=await compareRoutes(logs[k],log,{readShot:s=>join(out,s.file)})
        const names=[labels[k],labels[i]]
        save(names.join('-'),pair)
        report.pairs.push({names,summary:pair.summary})
        report.errors.push(...pair.errors)
        if(!pair.summary||pair.summary.renderMismatch||pair.summary.phaseMismatch)report.errors.push('Unmatched pair '+names)
      }
    }
  }catch(e){report.errors.push(String(e.stack??e).slice(0,1200))}
  finally{
    await browser?.close()
    await server.close()
    save('summary',report)
    console.log(JSON.stringify({groups:report.groups,pairs:report.pairs.map(({names,summary:s})=>
      [names,s?.mae,s?.worstTile,s?.worstTemporalTile]),errors:report.errors}))
    if(report.errors.length)process.exitCode=1
  }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await run()
