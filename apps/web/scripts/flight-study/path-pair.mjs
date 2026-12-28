// node scripts/flight-study/path-pair.mjs BUILD forest OUT --channel chrome --grid 3
// One flight, including one actual realization of streamed assets. Untimed.
import {mkdirSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {parseArgs} from 'node:util'
import {pathToFileURL} from 'node:url'
import {runRoutes} from './route.mjs'
import {comparePictures} from './route-compare.mjs'
import {depthReader} from './hidden-page.mjs'
import {pathGridSource} from './path-grid-source.mjs'
import {installPair,identical,stageDifference} from './path-pair-page.mjs'

export function pairScript(options,extension){
  return '('+installPair+')('+JSON.stringify(options)+','+(extension?.transform??pathGridSource)+','+depthReader+','+
    identical+','+stageDifference+','+(extension?.script(options)??'undefined')+')'
}

export function checkPairs(log,rows,options,extension){
  const {width,height,steps,grid}=options
  if(!log.done||log.timed||!log.syncPhase||log.errors.length||log.frames.length!==steps+1||rows.length!==steps+1)
    throw Error('Incomplete paired flight')
  const calls={trace:1,gather:1,smooth:4,shade:1,resolve:1,shrink:6,grow:5,meter:1,film:1}
  for(const [index,r] of rows.entries()){
    const f=log.frames[index]
    if(r.index!==index||f.index!==index||r.count!==f.count||r.count!==rows[0].count+index||
       !(rows[0].warm>=24)||r.warm!==rows[0].warm+index||r.depthChecks!==2||
       !f.active||!f.whole||!f.tiles?.covered||String(f.render)!==[width,height].join()||
       String(f.output)!==String(f.render)||Object.entries(calls).some(([k,n])=>r.calls[k]!==n))
      throw Error('Unverified shared frame '+index)
    extension?.check(r,options,rows[index-1])
    for(const k of ['shade','resolve','film']){
      const s=r[k]
      if(!s||!Number.isFinite(s.mae+s.peak+s.hot?.mae)||s.mae<0||s.changed<0||
         k!=='shade'&&s.alpha!==0||
         Object.values(s.classes).reduce((n,c)=>n+c.pixels,0)!==width*height)
        throw Error('Unverified pass '+k+' at '+index)
    }
  }
  const stages={}
  for(const name of ['shade','resolve','film']){
    if(grid!==2||extension){
      if(!rows.some(r=>r[name].changed>0))throw Error('Inactive '+name+' treatment')
    }else if(rows.some(r=>r[name].changed||r[name].alpha))throw Error('No-op failed for '+name)
    const worst=rows.reduce((a,b)=>a[name].hot.mae>b[name].hot.mae?a:b)
    stages[name]={mae:rows.reduce((n,r)=>n+r[name].mae,0)/rows.length,peak:Math.max(...rows.map(r=>r[name].peak)),
      worst:{index:worst.index,...worst[name].hot}}
  }
  return stages
}

export async function runPair(extension){
  const flag={type:'boolean'},arg={type:'string'}
  const {positionals:[build,site,out],values:v}=parseArgs({allowPositionals:true,options:{
    lowStreet:flag,zoom:flag,software:flag,width:arg,steps:arg,warm:arg,rate:arg,grid:arg,channel:arg,
    ...extension?.args,
  }})
  const width=Number(v.width??1280),height=width*9/16,steps=Number(v.steps??16)
  const grid=Number(v.grid??3),warm=Number(v.warm??32),rate=Number(v.rate??steps/4)
  const mode=v.zoom?'zoomPictures':'pictures',lowStreet=!!v.lowStreet
  if(!out||!['city','forest','dune'].includes(site)||lowStreet&&site!=='city'||!Number.isInteger(width)||
    width%32||width<320||width>1280||![2,3,4].includes(grid)||!Number.isInteger(steps)||steps<4||steps>240||steps%4)
    throw Error('Use BUILD forest|city|dune OUT [--grid 3 --steps 16 --zoom --lowStreet]')
  const options={grid,width,height,steps,warm,rate,site,mode,lowStreet,software:!!v.software,...extension?.config(v)}
  const report={options,rows:[],errors:[],
    scope:(extension?.scope??'Single live renderer. Same transformed shaders on 2x2 reference, required exact 2x2 control and trial.')+' Histories separate from one common reset before warm-up. Raw float RGB at shade and TAA resolve; film normalized by 255 before any final particles or HUD. Class labels use the primary material at each screen pixel, not reprojected ownership. Untimed.'}
  const {preview}=await import('vite'),{chromium}=await import('playwright')
  const args=['--enable-gpu','--mute-audio']
  if(v.software)args.push('--use-angle=swiftshader','--enable-unsafe-swiftshader')
  else if(process.platform==='darwin')args.push('--use-angle=metal')
  mkdirSync(out)
  const save=(n,x)=>writeFileSync(join(out,n+'.json'),JSON.stringify(x,null,2))
  const server=await preview({configFile:false,logLevel:'error',build:{outDir:resolve(build)},preview:{host:'127.0.0.1',port:0}})
  let browser
  try{
    browser=await chromium.launch({channel:v.channel||'chromium',args})
    report.browser=browser.version()
    const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1})
    await page.addInitScript({content:pairScript(options,extension)})
    const file=(name,index)=>name+'-'+String(index).padStart(3,'0')+'.png'
    const [log]=await runRoutes({page,site,modes:[mode],steps,rate,warm,lowStreet,every:1,syncPhase:true,
      url:'http://127.0.0.1:'+server.httpServer.address().port,timeout:600000,
      async saveShot({index,png}){
        const {row,images}=await page.evaluate(i=>window.__takePair(i),index)
        report.rows.push(row)
        for(const name of ['base','trial'])writeFileSync(join(out,file(name,index)),Buffer.from(images[name],'base64'))
        row.finalMatchesFilm=png===images.base
        if(!row.finalMatchesFilm)writeFileSync(join(out,file('after',index)),Buffer.from(png,'base64'))
        return file(row.finalMatchesFilm?'base':'after',index)
      }})
    save('route',log)
    report.gpu=log.gpu
    report.errors.push(...log.errors)
    if(!log.gpu||!v.software&&/swiftshader|llvmpipe|software/i.test(log.gpu))throw Error('Wrong GPU')
    report.stages=checkPairs(log,report.rows,options,extension)
    const movie=name=>({...log,shots:log.shots.map(({index})=>({index,file:join(out,file(name,index))}))})
    const comparison=await comparePictures(movie('base'),movie('trial'))
    save('comparison',comparison)
    const s=report.picture=comparison.summary
    report.errors.push(...comparison.errors)
    if(!s||s.n!==steps+1||s.adjacent!==steps||s.phaseMismatch||s.historyAgeMismatch||s.grainPhaseMismatch||
       s.renderMismatch||comparison.frames.some((f,i)=>Math.abs(f.mae-report.rows[i].film.mae)>1e-8))
      throw Error('Missing or changed film bytes')
  }catch(e){report.errors.push(String(e.stack??e).slice(0,1600))}
  finally{
    await browser?.close()
    await server.close()
    save('pair',report)
    console.log('path pair',JSON.stringify({options,frames:report.rows.length,stages:report.stages,
      temporal:report.picture?.worstTemporalTile,errors:report.errors.slice(0,3)}))
    if(report.errors.length)process.exitCode=1
  }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await runPair()
