// node scripts/flight-study/terrain-seabed.mjs BUILD forest OUTPUT.json [steps] [width]
// Diagnostic only. Compare the sheet's visibility with real RGBA32F
// submissions and the independent identities of named Babylon textures.
import {writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {chromium} from 'playwright'
import {preview} from 'vite'
import {runRoute} from './route.mjs'

function observe() {
  const rows = window.__seabed = []
  let count = 0, callback = window.__afterFlightFrame, previous, last
  const proto = WebGL2RenderingContext.prototype
  for (const [name,i] of [['texImage2D',3],['texSubImage2D',4]]) {
    const original = proto[name]
    proto[name] = function(...args) {
      if (args[i] === 257 && args[i+1] === 273 && args[6] === this.RGBA &&
          args[7] === this.FLOAT && args[8] instanceof Float32Array) count++
      return original.apply(this, args)
    }
  }
  function frame(f) {
    const log = window.__routeLog, n = log.frames.length
    callback(f)
    const {scene} = f
    const sea = scene.getMeshByName('Open water')
    const bed = scene.textures.find(t => t.name === 'Submerged terrain' &&
      t.getSize().width === 257 && t.getSize().height === 273)
    const patch = scene.getMeshByName('Contact surface')
    const p = patch?.isEnabled() && patch.getVertexBuffer('position')?.getData()
    const at = p ? [p[0],p[2]] : null
    if (log.frames.length === n+1) rows.push({
      n, enabled:sea?.isEnabled() ?? null, uploads:count, newTexture:!!bed && bed !== previous,
      shallows:!!bed, contact:at, moved:!!at && (!last || last[0] !== at[0] || last[1] !== at[1]),
    })
    previous = bed
    last = at
    count = 0
  }
  Object.defineProperty(window,'__afterFlightFrame',{
    configurable:true, get:()=>callback && frame, set:fn=>{callback=fn},
  })
}

const [build,site,output,steps='24',width='320'] = process.argv.slice(2)
if (!output) throw Error('Expected BUILD SITE OUTPUT.json [steps] [width]')
const server = await preview({configFile:false,logLevel:'error',build:{outDir:resolve(build)},
  preview:{host:'127.0.0.1',port:0}})
let browser
try {
  const backend = process.platform === 'darwin' ? ['--use-angle=metal'] :
    ['--use-angle=swiftshader','--enable-unsafe-swiftshader']
  browser = await chromium.launch({channel:'chromium',args:['--enable-gpu','--mute-audio',...backend]})
  const page = await browser.newPage({viewport:{width:+width,height:Math.round(width*9/16)}})
  await page.addInitScript(observe)
  const log = await runRoute({page,site,steps:+steps,warm:12,timeout:900000,
    url:'http://127.0.0.1:'+server.httpServer.address().port})
  const rows = await page.evaluate(()=>window.__seabed)
  const stats = group => ({frames:group.length,moved:group.filter(r=>r.moved).length,
    newTextures:group.filter(r=>r.newTexture).length,uploads:group.reduce((s,r)=>s+r.uploads,0)})
  const result = {site,errors:log.errors,issues:log.issues,gpu:log.gpu,
    disabled:stats(rows.filter(r=>r.enabled === false)),enabled:stats(rows.filter(r=>r.enabled)),
    absent:stats(rows.filter(r=>r.enabled === null)),bytesPerUpload:257*273*16}
  console.log(JSON.stringify(result))
  writeFileSync(output,JSON.stringify({...result,rows}),{flag:'wx'})
  if (log.errors.length || rows.length !== +steps+1 || rows.some((r,i)=>r.n !== i)) process.exitCode=1
} finally {
  await browser?.close()
  await server.close()
}
