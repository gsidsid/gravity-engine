// Times pieces of the ground shader alone, each as a full picture.
import fs from 'node:fs'
import { chromium } from 'playwright'
const list = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'))
const soft = process.argv[3] === 'soft'
const browser = await chromium.launch(soft ? { executablePath: '/opt/pw-browsers/chromium', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } : { channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
const page = await browser.newPage()
const views = [['low', 1, [0, 1.7, 0], [9, 0, 6]], ['60m', 1, [0, 60, 0], [90, 0, 60]], ['stones', 0, [0, 1.7, 0], [9, 0, 6]], ['empty', 9, [0, 1.7, 0], [9, 0, 6]]]
const out = await page.evaluate(({ list, views, W, H, rounds }) => {
  const c = document.createElement('canvas'); c.width = W; c.height = H
  const l = c.getContext('webgl2', { antialias: false })
  const info = l.getExtension('WEBGL_debug_renderer_info')
  const sh = (t, s) => { const x = l.createShader(t); l.shaderSource(x, s); l.compileShader(x); if (!l.getShaderParameter(x, l.COMPILE_STATUS)) throw Error(l.getShaderInfoLog(x)); return x }
  l.bindBuffer(l.ARRAY_BUFFER, l.createBuffer()); l.bufferData(l.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), l.STATIC_DRAW)
  l.enableVertexAttribArray(0); l.vertexAttribPointer(0, 2, l.FLOAT, false, 0, 0); l.viewport(0, 0, W, H)
  const vs = sh(l.VERTEX_SHADER, '#version 300 es\nlayout(location=0) in vec2 a;void main(){gl_Position=vec4(a,0,1);}')
  const programs = list.map(([name, s]) => { const p = l.createProgram(); l.attachShader(p, vs); l.attachShader(p, sh(l.FRAGMENT_SHADER, s)); l.linkProgram(p); return { name, p, best: views.map(() => 1e9) } })
  const px = new Uint8Array(4)
  for (let r = 0; r < rounds; r++) for (const q of programs) {
    l.useProgram(q.p); const u = n => l.getUniformLocation(q.p, n)
    l.uniform2f(u('res'), W, H); l.uniform3f(u('sun0'), 0.68, 0.36, 0.63); l.uniform1f(u('fov'), 0.95)
    views.forEach(([, m, e, a], i) => {
      l.uniform3fv(u('eye0'), e); l.uniform3fv(u('at0'), a); l.uniform1f(u('mode'), m)
      const t = performance.now(); l.drawArrays(l.TRIANGLES, 0, 3); l.readPixels(0, 0, 1, 1, l.RGBA, l.UNSIGNED_BYTE, px)
      if (r) q.best[i] = Math.min(q.best[i], performance.now() - t)
    })
  }
  return [info ? l.getParameter(info.UNMASKED_RENDERER_WEBGL) : '?', ...programs.map(q => q.name + ' ' + views.map((v, i) => v[0] + ' ' + q.best[i].toFixed(1)).join(' '))]
}, { list, views, W: soft ? 320 : 1920, H: soft ? 180 : 1080, rounds: soft ? 2 : 16 })
console.log(out.join('\n'))
await browser.close()
