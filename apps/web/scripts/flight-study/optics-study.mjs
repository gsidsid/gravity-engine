// Same real temporal reconstruction, independently warmed at each inner
// size. Never time a pass with a PNG transfer, or compare rescaled pictures.
import {mkdirSync,writeFileSync,rmSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {parseArgs} from 'node:util'
import {pathToFileURL} from 'node:url'
import {compareRoutes,runRoutes,matchRoutes} from './route.mjs'
import {reviewDetail} from './visible-detail.mjs'

export function opticsPlan(width,sizes,reverse=false){
  if(!Number.isInteger(width)||width%32||width<320||width>2048||!Array.isArray(sizes)||
     sizes.length<2||new Set(sizes).size!==sizes.length||
     sizes.some((w,i)=>!Number.isInteger(w)||w%32||w<width*.4||w>width||i&&w>=sizes[0]))
    throw Error('Require 16:9 output and distinct even 16:9 inner surfaces. Put the largest first')
  const [base,...others]=sizes
  const plan=(w,label)=>({label,inner:[w,w*9/16]})
  return [plan(base,'base'),...(reverse?others.reverse():others).map(w=>plan(w,'w'+w)),plan(base,'repeat')]
}

// Only the final film grain's clock is matched. This pass cannot enter
// history. Every measured picture uses a distinct successive frame just
// as in the game. The engine counter and all temporal feedback are live.
export function installOptics(arms,photos,extension){
  let after=window.__afterFlightFrame,installed=false,film,actual
  const log=()=>window.__routeLog
  function leave(f){
    if(!installed&&f.canvas.dataset.state==='ready'&&f.lumen){
      const {budget,stages}=f.lumen
      const update=budget.update
      budget.update=function(w,h,ms){
        const size=arms[log().sequence].inner
        if(size[0]>w||size[1]>h)throw Error('Requested surface exceeds output')
        return update.call(this,...size,ms,false,false)
      }
      if(photos){
        const fx=stages.film.effect,set=fx.setFloat
        fx.setFloat=function(name,value){
          if(name==='frame'&&log()&&!log().done){
            actual=value
            // Waiting for the next aligned frame may take a variable
            // number of live frames. Grain is stateless in this stage.
            value=film=log().frames.length+1
          }
          return set.call(this,name,value)
        }
      }
      extension?.install(f)
      installed=true
    }
    const n=log()?.frames.length,result=after?.(f)
    if(photos&&log()?.frames.length>n){
      const row=log().frames.at(-1)
      if(row.count!==actual||film!==n+1)throw Error('Missing or stale grain phase')
      row.filmFrame=film
    }
    if(extension&&log()?.frames.length>n)extension.observe(f,log().frames.at(-1))
    film=actual=undefined
    return result
  }
  Object.defineProperty(window,'__afterFlightFrame',{configurable:true,get:()=>leave,set:fn=>{after=fn}})
}

export function checkOptics(log,arm,options){
  const issues=[...log.errors],same=(a,b)=>String(a)===String(b)
  if(!log.done||log.frames.length!==options.steps+1)issues.push('Incomplete pass')
  const bad=log.frames.find(f=>!f.active||!f.whole||!f.tiles?.covered||
    !same(f.render,arm.inner)||!same(f.output,options.output)||
    options.photos&&f.filmFrame!==f.index+1)
  if(bad)issues.push('Incomplete scene, film or surface mismatch at '+bad.index)
  if(options.photos&&log.shots.length!==options.steps+1)issues.push('Missing recorded image')
  if(!options.photos&&!Number.isFinite(log.timing?.fps))issues.push('Missing timing')
  return issues
}

export async function runOptics(extension){
  const {positionals:[build,site,out],values:v}=parseArgs({allowPositionals:true,options:{
    sizes:{type:'string'},width:{type:'string'},zoom:{type:'boolean'},timed:{type:'boolean'},
    reverse:{type:'boolean'},channel:{type:'string'},software:{type:'boolean'},steps:{type:'string'},
    warm:{type:'string'},rate:{type:'string'},lowStreet:{type:'boolean'},all:{type:'boolean'},
    ...extension?.args
  }})
  if(!build||!out||!['dune','city','forest'].includes(site)||v.lowStreet&&site!=='city')
    throw Error('Use BUILD dune|forest|city OUT [--sizes 1280,960,640 --lowStreet --zoom --timed]')
  const photos=!v.timed,mode=(photos?(v.zoom?'zoomPictures':'pictures'):(v.zoom?'zoom':'timed'))
  const width=Number(v.width??1280),height=width*9/16,output=[width,height]
  const sizes=(v.sizes??'1280,960,640').split(',').map(Number)
  const arms=extension?extension.plan(width,v):opticsPlan(width,sizes,v.reverse)
  const steps=Number(v.steps??(photos?16:120)),rate=Number(v.rate??(photos?steps/4:30)),warm=Number(v.warm??32)
  const options={site,mode,steps,rate,warm,arms,output,photos,lowStreet:!!v.lowStreet,software:!!v.software}
  const report={options,errors:[],groups:[],pairs:[],inspections:[]}
  const {preview}=await import('vite'),{chromium}=await import('playwright')
  mkdirSync(out)
  for(const a of arms)mkdirSync(join(out,a.label))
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
    const study=extension?extension.script(options,v):'undefined'
    await page.addInitScript({content:'('+installOptics+')('+JSON.stringify(arms)+','+photos+','+study+')'})
    let i=0
    const logs=await runRoutes({page,site,url:'http://127.0.0.1:'+server.httpServer.address().port,
      modes:arms.map(()=>mode),steps,rate,warm,every:1,syncPhase:photos,lowStreet:!!v.lowStreet,timeout:600000,
      saveShot({index,png}){
        const file=join(arms[i].label,mode+'-'+index+'.png')
        writeFileSync(join(out,file),Buffer.from(png,'base64'))
        return file
      },
      async onLog(log){
        const a=arms[i++]
        const study=await extension?.collect(page,log,a,options,v)
        save(join(a.label,mode),log)
        const errors=checkOptics(log,a,options)
        const group={...a,n:log.frames.length,issues:log.issues,errors,timing:log.timing,study}
        report.groups.push(group)
        console.log('optics',JSON.stringify(group))
        report.errors.push(...errors)
      }})
    report.gpu=logs[0].gpu
    if(!report.gpu||!v.software&&/swiftshader|llvmpipe|software/i.test(report.gpu))report.errors.push('Missing hardware GPU')
    const first=logs[0],last=logs.at(-1)
    for(const log of logs.slice(1))report.errors.push(...matchRoutes(first,log))
    if(report.errors.length||!photos)return
    const {default:sharp}=await import('sharp')
    const readShot=s=>join(out,s.file)
    const rgb=s=>sharp(readShot(s)).toColourspace('srgb').removeAlpha().raw().toBuffer()
    for(const [j,log] of logs.entries())if(j){
      for(const k of log===last?[0]:[0,logs.length-1]){
        const pair=await compareRoutes(logs[k],log,{readShot})
        const names=[arms[k].label,arms[j].label]
        save(names.join('-'),pair)
        const s=pair.summary
        report.pairs.push({names,summary:s})
        console.log('picture',JSON.stringify({names,mae:s?.mae?.mean,peak:s?.worstTile?.max,
          temporal:s?.worstTemporalTile?.max,meanTemporal:s?.temporal?.mean}))
        report.errors.push(...pair.errors)
        if(!s||s.phaseMismatch||s.grainPhaseMismatch||s.n!==steps+1||s.adjacent!==steps||
            s.renderMismatch!==(String(arms[k].inner)===String(arms[j].inner)?0:steps+1))report.errors.push('Mismatched comparison '+names)
      }
      if(log===last)continue
      const detail=await reviewDetail(first,last,log,rgb)
      const label=arms[j].label
      save(label+'-inspection',detail)
      if(!detail.complete)report.errors.push(...detail.errors,'Incomplete '+label)
      report.inspections.push({label,peak:detail.peak,issues:detail.mismatched})
      // Keep the complete reference images and the largest two- vs
      // three-way discrepancies. Every metric above uses all captures.
      if(!v.all&&detail.complete&&!report.errors.length){
        const keep=new Set([0,steps/2,steps,...Object.values(detail.peak)])
        for(const {names,summary:s} of report.pairs)if(names[1]===label){
          keep.add(s.worstTile.at)
          keep.add(s.worstTemporalTile.at)
          keep.add(s.worstTemporalTile.at-1)
        }
        report.inspections.at(-1).retained=[...keep]
        for(const shot of log.shots)if(!keep.has(shot.index))rmSync(readShot(shot))
      }
    }
  }catch(e){report.errors.push(String(e.stack??e).slice(0,1000))}
  finally{
    await browser?.close()
    await server.close()
    save('summary',report)
    console.log('optics errors',report.errors)
    if(report.errors.length)process.exitCode=1
  }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await runOptics()
