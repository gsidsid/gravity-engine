// Negative controls for browser scheduling, compositing and measurement overhead.
// These are callback intervals, never game FPS or proof of display throughput.
import {mkdirSync,writeFileSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {runRoute} from './route.mjs'

export function summarize(rows){
  const sorted=k=>rows.map(r=>r[k]).sort((a,b)=>a-b)
  if(!rows.length||rows.some(r=>!Number.isFinite(r.dt+r.vsync+r.work+r.late)||r.dt<0||r.vsync<0))
    throw Error('Missing callback interval')
  const stat=k=>{
    const a=sorted(k),q=p=>a[Math.ceil(p*a.length)-1]
    return {mean:a.reduce((s,x)=>s+x,0)/a.length,p50:q(.5),p95:q(.95),max:a.at(-1)}
  }
  const dt=stat('dt')
  if(!(dt.mean>0))throw Error('Invalid clock')
  return {dt,work:stat('work'),vsync:stat('vsync'),late:stat('late'),n:rows.length,
    over34:rows.filter(r=>r.dt>34).length,over50:rows.filter(r=>r.dt>50).length}
}

async function measure({game,n,show}){
  if(game&&(!window.__holdFlight||!window.__routeLog?.done))throw Error('Game still running')
  if(document.hidden)throw Error('Hidden document')
  const c=game?window.__calibrationCanvas:document.createElement('canvas')
  if(!c)throw Error('Missing canvas')
  if(!game){c.width=1280;c.height=720;document.body.style.margin='0';document.body.appendChild(c)}
  const gl=c.getContext('webgl2',{antialias:false,stencil:false,powerPreference:'high-performance'})
  if(!gl||gl.isContextLost())throw Error('No WebGL2')
  const ext=gl.getExtension('WEBGL_debug_renderer_info')
  const gpu=gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER)
  if(c.width!==1280||c.height!==720)throw Error('Mismatched canvas')
  gl.bindFramebuffer(gl.FRAMEBUFFER,null)
  gl.disable(gl.SCISSOR_TEST)
  gl.colorMask(true,true,true,true)
  const style=document.createElement('style')
  style.textContent='body *{visibility:hidden!important}canvas[data-calibrate]{visibility:visible!important}'
  c.dataset.calibrate='1'
  const result=[]
  for(const [key,paint,cpu,solo] of show){
    if(solo)document.head.appendChild(style)
    else style.remove()
    const rows=[]
    let previous,stamp
    await new Promise((resolve,reject)=>{
      let i=-12
      const step=t=>{
        try{
          const now=performance.now()
          if(paint){
            gl.clearColor(.2,.3,.5+.25*(i&1),1)
            gl.clear(gl.COLOR_BUFFER_BIT)
          }
          // Deliberate bounded main-thread work. Keep it separate from
          // actual game and presentation measurements.
          while(cpu&&performance.now()-now<cpu){}
          const end=performance.now()
          if(i>=0)rows.push({dt:now-previous,vsync:t-stamp,late:now-t,work:end-now})
          previous=now
          stamp=t
          if(++i<n)requestAnimationFrame(step)
          else resolve()
        }catch(e){reject(e)}
      }
      requestAnimationFrame(step)
    })
    if(document.hidden||gl.isContextLost()||gl.getError()!==gl.NO_ERROR||
       (game&&(!window.__holdFlight||!window.__routeLog.done)))throw Error('Clock control failed in '+key)
    result.push({key,paint,cpu,solo,rows})
  }
  style.remove()
  return {gpu,setup:gl.getContextAttributes(),screen:[screen.width,screen.height],result}
}

async function main(){
  const {positionals:[build,site,out],values:v}=parseArgs({allowPositionals:true,options:{
    channel:{type:'string'},headed:{type:'boolean'},n:{type:'string'},lowStreet:{type:'boolean'},
    software:{type:'boolean'},unpaced:{type:'boolean'},bare:{type:'boolean'}}})
  const n=Number(v.n??90)
  if(!out||!['city','forest','dune'].includes(site)||!Number.isSafeInteger(n)||n<10||n>600)
    throw Error('Use BUILD dune|forest|city OUT [--headed] [--bare]')
  const {chromium}=await import('playwright'),{preview}=await import('vite')
  const args=['--enable-gpu','--mute-audio']
  if(v.software)args.push('--use-angle=swiftshader','--enable-unsafe-swiftshader')
  else if(process.platform==='darwin')args.push('--use-angle=metal')
  if(v.unpaced)args.push('--disable-frame-rate-limit','--disable-gpu-vsync')
  mkdirSync(out)
  const server=await preview({configFile:false,logLevel:'error',build:{outDir:resolve(build)},preview:{host:'127.0.0.1',port:0}})
  const url='http://127.0.0.1:'+server.httpServer.address().port
  const report={site,args,options:v,n,errors:[],tests:[]}
  const save=()=>writeFileSync(join(out,'pace.json'),JSON.stringify(report))
  let browser
  try{
    browser=await chromium.launch({headless:!v.headed,channel:v.channel||'chromium',args})
    report.browser=browser.version()
    for(const game of v.bare?[false]:[false,true]){
      const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1})
      if(game){
        await page.addInitScript(()=>{
          let after
          const use=f=>{window.__calibrationCanvas=f.canvas;return after?.(f)}
          Object.defineProperty(window,'__afterFlightFrame',{get:()=>use,set:fn=>{after=fn}})
        })
        const log=await runRoute({site,url,page,steps:60,warm:30,rate:30,settle:true,timeout:510000,lowStreet:!!v.lowStreet})
        writeFileSync(join(out,'flight.json'),JSON.stringify(log))
        if(log.errors.length||!log.timing)throw Error('No valid game reference '+log.errors)
        console.log('fixed',JSON.stringify(log.timing))
        report.flight=log.timing
      }
      const show=[['idle',false,0,false],['clear',true,0,false],['cpu5',true,5,false],['cpu12',true,12,false],
        ...(game?[['canvas',true,0,true],['canvas12',true,12,true]]:[]),['clear2',true,0,false],['idle2',false,0,false]]
      const group=await page.evaluate(measure,{game,n,show})
      if(!v.software&&/swiftshader|llvmpipe|software/i.test(group.gpu))throw Error('Not a hardware device')
      for(const r of group.result){
        r.summary=summarize(r.rows)
        console.log('pace',JSON.stringify({game,key:r.key,...r.summary}))
      }
      report.tests.push({game,...group})
      save()
      await page.close()
    }
  }catch(e){report.errors.push(String(e));throw e}
  finally{save();await browser?.close();await server.close()}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main()
