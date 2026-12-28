import {chromium} from 'playwright'
import {cpus, totalmem} from 'node:os'
import {writeFileSync} from 'node:fs'
const browser = await chromium.launch({channel:'chromium',args:['--enable-gpu','--use-angle=metal','--mute-audio']})
try {
  const page = await browser.newPage({viewport:{width:1280,height:720}})
  const gl = await page.evaluate(() => {
    const c = document.createElement('canvas')
    const gl = c.getContext('webgl2')
    if (!gl) return {}
    const ext = gl.getExtension('WEBGL_debug_renderer_info')
    const renderer = ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)
    gl.clearColor(1,0,0,1)
    gl.clear(gl.COLOR_BUFFER_BIT)
    const pixel = new Uint8Array(4)
    gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
    return {renderer,pixel:[...pixel],timer:!!gl.getExtension('EXT_disjoint_timer_query_webgl2'),
      parallel:!!gl.getExtension('KHR_parallel_shader_compile'),glError:gl.getError(),lost:gl.isContextLost()}
  })
  const system = await (await browser.newBrowserCDPSession()).send('SystemInfo.getInfo')
  const info = {version:browser.version(),cpu:cpus()[0].model,threads:cpus().length,ram:totalmem(),gl,
    devices:system.gpu.devices,features:system.gpu.featureStatus}
  console.log(JSON.stringify(info))
  writeFileSync(process.argv[2],JSON.stringify(info))
  if(!/metal/i.test(gl.renderer)||/software|swiftshader|llvmpipe/i.test(gl.renderer)||
     gl.pixel?.join()!=='255,0,0,255'||gl.lost||gl.glError)throw Error('No working Metal WebGL2 device')
} finally {
  await browser.close()
}
