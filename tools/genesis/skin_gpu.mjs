// node skin_gpu.mjs [WIDTH HEIGHT [ROCK]]: the rock skin on this machine's graphics
// card. Compares it with skin.ts and prints the time a full screen of it takes.
// CHROME=/path/to/browser picks a browser. Needs playwright.
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
const S = new URL('../../apps/web/src/sandbox/genesis/', import.meta.url).href
const s = await import(S + 'skin.ts'), { skin_glsl, constants } = await import(S + 'skin.glsl.ts')
const load = () => { for (const at of [import.meta.url, new URL('../../apps/web/package.json', import.meta.url), undefined]) try { return createRequire(at ?? 'file:///')('playwright') } catch {} ; try { return createRequire(import.meta.url)(process.env.NODE_PATH + '/playwright') } catch { throw new Error('playwright is not installed') } }
const { chromium } = load()
const [W, H] = [Number(process.argv[2] ?? 1920), Number(process.argv[3] ?? 1080)]
const earth = { pressure_pa: 101325, oxygen: 1, liquid_m_y: 0.9, dust: 0.05, dust_tone: [0.36, 0.28, 0.19], life: 1, bare_ky: 8, flakes: 0.5 }
const desert = { ...earth, liquid_m_y: 0.12, dust: 0.4, dust_tone: [0.46, 0.3, 0.18], life: 0.35, bare_ky: 20 }
const moon = { pressure_pa: 0, oxygen: 0, liquid_m_y: 0, dust: 0, dust_tone: [0.11, 0.105, 0.095], life: 0, bare_ky: 4000, flakes: 0.2 }
const cases = [['granite', earth], ['gneiss', earth], ['limestone', earth], ['basalt', earth], ['sandstone', desert], ['anorthosite', moon]]
const only = process.argv[4]
const N = 64, fines = [0.0003, 0.002, 0.01, 0.1]
// A sloping plane, so that the whole range of p, n and bed is covered.
const point = (i, j, fine, o) => { const x = i * 0.0137, y = j * 0.0119; return { p: [x + o[0], y + o[1], 0.31 * x - 0.2 * y + 1.7 + o[2]], bed: y + 0.1 * x, n: [0.48, 0.36, 0.8], open: 0.8, drop: 0.5 + y, edge: 0.2, age: 1 - 0.5 * ((i >> 1) & 1), wet: (i & 1) * 0.7, dust_m: (j & 1) * 0.004, coarse: 0.3, fine } }
const head = '#version 300 es\n' + skin_glsl
const check = (m, w) => head + constants(m, w) + `
uniform float fine; uniform ivec3 o; layout(location=0) out vec4 a; layout(location=1) out vec4 b;
void main() { ivec2 c = ivec2(gl_FragCoord.xy); float x = float(c.x) * 0.0137, y = float(c.y) * 0.0119;
 Place at = Place(o, vec3(x, y, 0.31 * x - 0.2 * y + 1.7), y + 0.1 * x, vec3(0.48, 0.36, 0.8), 0.8, 0.5 + y, 0.2, 1. - 0.5 * float((c.x >> 1) & 1), float(c.x & 1) * 0.7, float(c.y & 1) * 0.004, 0.3, fine);
 Form f = form(5u, rock, weather, at); a = paint(5u, rock, weather, at, f); b = vec4(f.h, bare(uint(c.x), vec3(0.48, 0.36, 0.8)), vec2(piece(uint(c.y)).xz)); }`
// As a game would: relief three times for the normal, colour once.
const timed = (m, w) => head + constants(m, w) + `
uniform float fine; uniform float seed; out vec4 a;
void main() { vec2 c = gl_FragCoord.xy * fine; vec3 n = vec3(0.48, 0.36, 0.8), u = normalize(cross(vec3(0, 1, 0), n)), v = cross(n, u);
 Place at = Place(ivec3(0), u * c.x + v * c.y + seed, c.y, n, 0.8, 0.5 + c.y, 0.2, 1., 0., 0., 0.08, fine);
 Form f = form(5u, rock, weather, at); Place e = at; e.p += u * fine; e.bed += u.y * fine; float hx = form(5u, rock, weather, e).h; e = at; e.p += v * fine; e.bed += v.y * fine; float hy = form(5u, rock, weather, e).h;
 vec3 m = normalize(n - u * (hx - f.h) / fine - v * (hy - f.h) / fine); a = vec4(paint(5u, rock, weather, at, f).rgb * (0.2 + max(dot(m, vec3(-0.4, 0.7, 0.6)), 0.)), 1); }`
const browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), args: ['--use-angle=' + (process.platform === 'darwin' ? 'metal' : 'default'), '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const page = await browser.newPage()
await page.evaluate(() => {
  const gl = document.createElement('canvas').getContext('webgl2'); gl.getExtension('EXT_color_buffer_float'); window.gl = gl
  window.build = (source) => { const p = gl.createProgram(); for (const [t, x] of [[gl.VERTEX_SHADER, '#version 300 es\nvoid main(){gl_Position=vec4(vec2[3](vec2(-1,-1),vec2(3,-1),vec2(-1,3))[gl_VertexID],0,1);}'], [gl.FRAGMENT_SHADER, source]]) { const s = gl.createShader(t); gl.shaderSource(s, x); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s) } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); gl.useProgram(p); return p }
  window.target = (w, h, n, f) => { const b = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, b); for (let i = 0; i < n; i++) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, f, w, h); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0) } gl.drawBuffers([...Array(n).keys()].map((i) => gl.COLOR_ATTACHMENT0 + i)); gl.viewport(0, 0, w, h) }
})
const card = await page.evaluate(() => { const e = gl.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'unknown' })
console.log('card:', card, /swiftshader|llvmpipe/i.test(card) ? '(software: the times say nothing about a real card)' : '')
let bad = 0
for (const [name, air] of cases.filter((c) => !only || c[0] === only)) {
  const m = s.known[name], w = s.weather(air, m), line = [name.padEnd(12)]
  const got = await page.evaluate(({ source, N, fines }) => {
    target(N, N, 2, gl.RGBA32F); const t0 = performance.now(), p = build(source), out = []
    for (const [fine, o] of [...fines.map((f) => [f, [0, 0, 0]]), [0.0003, [120, -40, 260]]]) { gl.uniform1f(gl.getUniformLocation(p, 'fine'), fine); gl.uniform3i(gl.getUniformLocation(p, 'o'), ...o); gl.drawArrays(gl.TRIANGLES, 0, 3); const r = []; for (const i of [0, 1]) { const a = new Float32Array(N * N * 4); gl.readBuffer(gl.COLOR_ATTACHMENT0 + i); gl.readPixels(0, 0, N, N, gl.RGBA, gl.FLOAT, a); r.push(Array.from(a.filter((_, q) => (q >> 2) % 3 === 0))) } out.push(r) }
    out.push(performance.now() - t0); return out
  }, { source: check(m, w), N, fines })
  const runs = [...fines.map((f) => [f, [0, 0, 0]]), [0.0003, [120, -40, 260]]]
  let off = 0, stray = 0, count = 0, height = []
  runs.forEach(([fine, o], r) => { let q = 0; for (let t = 0; t < N * N; t += 3, q++) { const at = point(t % N, (t / N) | 0, Math.fround(fine), o), f = s.form(5, m, w, at), c = s.paint(5, m, w, at, f); const d = Math.max(...[0, 1, 2].map((k) => Math.abs(c.tone[k] - got[r][0][q * 4 + k]))); height.push(Math.abs(f.h - got[r][1][q * 4])); count++; const [i, j] = [t % N, (t / N) | 0], o2 = s.piece(j); if (!(Math.abs(s.bare(i, [0.48, 0.36, 0.8]) - got[r][1][q * 4 + 1]) < 1e-4 && o2[0] === got[r][1][q * 4 + 2] && o2[2] === got[r][1][q * 4 + 3])) stray++; if (!(d < 0.01)) off++ } })
  height.sort((a, b) => a - b)
  if (off / count > 0.01 || stray) bad++
  line.push(`colour off by over 0.01: ${((off / count) * 100).toFixed(2)}%`, `height error ${(height[count >> 1] * 1e6).toFixed(2)} um median, ${(height[(count * 0.99) | 0] * 1e6).toFixed(1)} um at 99%`)
  const ms = await page.evaluate(({ source, W, H, fines }) => {
    target(W, H, 1, gl.RGBA8); const p = build(source), px = new Uint8Array(4)
    return fines.map((fine) => { gl.uniform1f(gl.getUniformLocation(p, 'fine'), fine); const t = []; for (let i = 0; i < 6; i++) { gl.uniform1f(gl.getUniformLocation(p, 'seed'), i * 0.37); const a = performance.now(); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); if (i) t.push(performance.now() - a) } return t.sort((a, b) => a - b)[2] })
  }, { source: timed(m, w), W, H, fines })
  line.push(`first use ${(got.at(-1) / 1000).toFixed(1)} s`)
  console.log(line.join('  '), `  ${W}x${H} ms:`, ms.map((t, i) => `${fines[i] * 1000} mm ${t.toFixed(1)}`).join(', '))
}
await browser.close()
if (bad) { console.error(`${bad} rocks differ from skin.ts`); process.exit(1) }
