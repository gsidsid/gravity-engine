// node rockcache.mjs [OUT.png] [SIZE]: a few stones with the shared rock texture beside
// the full skin on every pixel. Prints the difference, how many frames the texture
// takes to fill and what a texel costs. CHROME=/path/to/browser picks a browser.
import { createRequire, stripTypeScriptTypes } from 'node:module'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const S = new URL('../../apps/web/src/sandbox/genesis/', import.meta.url)
const load = () => { for (const at of [import.meta.url, new URL('../../apps/web/package.json', import.meta.url)]) try { return createRequire(at)('playwright') } catch {} ; return createRequire(import.meta.url)(process.env.NODE_PATH + '/playwright') }
const { chromium } = load()
const out = process.argv[2], size = Number(process.argv[3] ?? 480)
const browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), args: ['--use-angle=' + (process.platform === 'darwin' ? 'metal' : 'default'), '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const page = await browser.newPage()
page.on('pageerror', (e) => console.error('page:', e.message))
await page.route('http://rock.test/**', (r) => {
  const name = new URL(r.request().url()).pathname.slice(1)
  if (!name) return r.fulfill({ contentType: 'text/html', body: '<canvas></canvas>' })
  return r.fulfill({ contentType: 'text/javascript', body: stripTypeScriptTypes(readFileSync(fileURLToPath(new URL(name, S)), 'utf8')) })
})
await page.goto('http://rock.test/')
const got = await page.evaluate(async ({ size }) => {
  const [{ rockCache, rock_patch_glsl }, s, { skin_glsl, constants }] = await Promise.all([import('/rockcache.ts'), import('/skin.ts'), import('/skin.glsl.ts')])
  const canvas = document.querySelector('canvas'); canvas.width = size * 3; canvas.height = size
  const gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false })
  const earth = { pressure_pa: 101325, oxygen: 1, liquid_m_y: 0.6, dust: 0.1, dust_tone: [0.36, 0.28, 0.19], life: 1, bare_ky: 12, flakes: 0.5 }
  const rocks = ['granite', 'limestone', 'sandstone'].map((n) => ({ make: s.known[n], air: earth }))
  // Boulders split along random planes, for want of the real ones here.
  const spots = [[-0.75, 0.1, 0.62, 0], [0.8, 0.35, 0.5, 1], [0.1, -0.85, 0.36, 2]], n = 40
  const v = [], idx = [], stones = [], table = new Float32Array(spots.length * 24)
  spots.forEach(([x, z, half, rock], k) => {
    const box = [half, half * 0.72, half * 0.85], first = idx.length, pts = []
    const planes = Array.from({ length: 22 }, (_, i) => { const r = (j) => { const q = Math.sin((i + 1) * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return q - Math.floor(q) }, y = r(1) * 2 - 1, w = r(2) * 6.2832, e = Math.sqrt(1 - y * y); return [e * Math.cos(w), y, e * Math.sin(w), 0.72 + 0.28 * r(3)] })
    const shape = (d) => { const l = Math.hypot(...d), u = d.map((c) => c / l); let r = 0; for (const p of planes) r += Math.exp(-28 * Math.min(1.3, p[3] / Math.max(0.05, u[0] * p[0] + u[1] * p[1] + u[2] * p[2]))); r = -Math.log(r) / 28; return u.map((c) => Math.max(-1, Math.min(1, c * r))) }
    const point = new Map(), at = (p) => { const id = p.join(); if (!point.has(id)) { point.set(id, pts.length); pts.push({ p: shape(p), n: [0, 0, 0] }) } return point.get(id) }
    const tris = []
    for (let a = 0; a < 3; a++) for (const g of [1, -1]) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const q = (u, w) => { const p = [0, 0, 0]; p[a] = g; p[(a + 1) % 3] = (u / n) * 2 - 1; p[(a + 2) % 3] = (w / n) * 2 - 1; return at(p) }
      const c = [q(i, j), q(i + 1, j), q(i + 1, j + 1), q(i, j + 1)]
      tris.push(g > 0 ? [c[0], c[1], c[2]] : [c[0], c[2], c[1]], g > 0 ? [c[0], c[2], c[3]] : [c[0], c[3], c[2]])
    }
    const made = new Map()
    const flat = tris.map((t) => { const [A, B, C] = t.map((i) => pts[i].p.map((c, a) => c * box[a])), u = B.map((c, a) => c - A[a]), w = C.map((c, a) => c - A[a]); const m = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; for (const i of t) m.forEach((c, a) => (pts[i].n[a] += c)); return m })
    tris.forEach((t, f) => { const m = flat[f], a = [0, 1, 2].reduce((b, c) => (Math.abs(m[c]) > Math.abs(m[b]) ? c : b), 0), side = 2 * a + (m[a] < 0 ? 1 : 0); for (const i of t) { const id = i * 6 + side; if (!made.has(id)) { made.set(id, v.length); v.push([pts[i], k, side]) } idx.push(made.get(id)) } })
    const turn = [0, Math.sin(0.4 + k), 0, Math.cos(0.4 + k)]
    table.set([x, box[1] * 0.8, z, half, ...turn, 1234 + 77 * k, 99 + k, rock, half * 2, 0, 0, 0, 0, 0, 0, 0, 0, ...box, 0, 0, 0, 0, 0].slice(0, 24), k * 24)
    stones.push({ first, count: idx.length - first, rock, box, turn, centre: [x, box[1] * 0.8, z] })
  })
  const data = new DataView(new ArrayBuffer(v.length * 16))
  v.forEach(([q, k, side], i) => { const l = Math.hypot(...q.n); q.p.forEach((c, a) => data.setInt16(i * 16 + a * 2, Math.round(c * 32767), true)); data.setUint16(i * 16 + 6, k, true); q.n.forEach((c, a) => data.setInt8(i * 16 + 8 + a, Math.round((c / l) * 127))); data.setUint8(i * 16 + 11, side) })
  const vertices = gl.createBuffer(), indices = gl.createBuffer(), t = gl.createTexture()
  gl.bindBuffer(gl.ARRAY_BUFFER, vertices); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(idx), gl.STATIC_DRAW)
  gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 6, spots.length, 0, gl.RGBA, gl.FLOAT, table); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
  const cache = rockCache(gl, { rocks, seed: 5 })
  const patches = cache.add(1, { vertices, indices, table: t, stones })
  const from = performance.now()
  while (!cache.ready()) await new Promise((r) => setTimeout(r, 20))
  const compiled = performance.now() - from
  // Camera
  const sub = (a, b) => a.map((c, i) => c - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => a.map((c) => c / Math.hypot(...a))
  const eye = [0.2, 1.7, -3.1], fw = unit(sub([0, 0.2, -0.15], eye)), rt = unit(cross(fw, [0, 1, 0])), up = cross(rt, fw), f = 1 / Math.tan(0.36)
  const unspin = (q, w) => { const u = [-q[0], -q[1], -q[2]], c = cross(u, w), d = cross(u, c.map((x, i) => x + q[3] * w[i])); return w.map((x, i) => x + 2 * d[i]) }
  const seen = stones.map((o, k) => { const d = sub(o.centre, eye); return { tile: 1, stone: k, pixels: (2 * Math.max(...o.box) * f * size) / 2 / dot(d, fw), eye: unspin(o.turn, sub(eye, o.centre)) } })
  // Fill
  let frames = 0, texels = 0, first = 0; const px = new Uint8Array(4), sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px), t0 = performance.now()
  for (;;) { const n = cache.frame(seen); if (!n) break; frames++; texels += n; if (!first && [...cache.plan.held.values()].every((h) => h.shown && !(h.faces & ~h.shown.ready))) first = frames; if (frames > 2000) throw new Error('never full') }
  sync(); const fill = performance.now() - t0
  // Pictures
  const view = [...rt.map((c) => c * f), 0, 0], basis = `const vec3 eye = vec3(${eye.map((c) => c.toFixed(4))}), fw = vec3(${fw.map((c) => c.toFixed(6))}), rt = vec3(${rt.map((c) => c.toFixed(6))}), up = vec3(${up.map((c) => c.toFixed(6))});`
  const vs = `#version 300 es
precision highp float; precision highp int;
layout(location=0) in vec3 place; layout(location=1) in uint stone; layout(location=2) in vec3 normal; layout(location=3) in uint chart;
uniform highp sampler2D table, patches; ${basis}
out vec3 v_at, v_n, v_w; flat out int v_side; flat out vec4 v_patch, v_box, v_turn, v_name, v_c;
vec3 spin(vec4 q, vec3 v) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
void main() { int r = int(stone); v_c = texelFetch(table, ivec2(0, r), 0); v_turn = texelFetch(table, ivec2(1, r), 0); v_name = texelFetch(table, ivec2(2, r), 0); v_box = texelFetch(table, ivec2(5, r), 0); v_patch = texelFetch(patches, ivec2(0, r), 0);
 v_at = place; v_n = normal; v_side = int(chart); v_w = v_c.xyz + spin(v_turn, place * v_box.xyz); vec3 d = v_w - eye; float z = dot(d, fw); gl_Position = vec4(dot(d, rt) * ${f.toFixed(5)}, dot(d, up) * ${f.toFixed(5)}, z * 1.002 - 0.2, z); }`
  const light = `vec3 light(vec3 t, float rough, vec3 n) { vec3 s = normalize(vec3(-0.5, 0.6, -0.55)); vec3 c = t * (max(dot(n, s), 0.) * vec3(3.1, 2.8, 2.35) + (0.6 + 0.4 * n.y) * vec3(0.4, 0.5, 0.68)) * 0.5; return pow(clamp(c * (2.51 * c + 0.03) / (c * (2.43 * c + 0.59) + 0.14), 0., 1.), vec3(1. / 2.2)); }
vec3 spin(vec4 q, vec3 v) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }`
  const io = `in vec3 v_at, v_n, v_w; flat in int v_side; flat in vec4 v_patch, v_box, v_turn, v_name, v_c; out vec4 o;`
  const program = (fs) => { const p = gl.createProgram(); for (const [y, x] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, '#version 300 es\n' + fs]]) { const h = gl.createShader(y); gl.shaderSource(h, x); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h) } gl.linkProgram(p); return p }
  const cached = program(`precision highp float; precision highp int; uniform sampler2D tone, form; ${io} ${light} ${rock_patch_glsl}
void main() { vec3 n = normalize(v_n); if (!rock_has(v_patch, v_side)) { o = vec4(1, 0, 1, 1); return; } RockPatch r = rock_patch(tone, form, v_at, n, v_side, v_box.xyz, v_patch); o = vec4(light(r.tone, r.rough, spin(v_turn, r.normal)), 1); }`)
  // The full skin, with the inputs that rockcache.ts uses.
  const full = rocks.map(({ make, air }, i) => program(skin_glsl + constants(make, s.weather(air, make)) + io + light + `
void main() { vec3 n = normalize(v_n), w = spin(v_turn, n), p = v_at * v_box.xyz; uint name = uint(v_name.x) | uint(v_name.y) << 16; ivec3 org = piece(name); float upw = v_w.y;
 vec3 u = normalize(cross(n, abs(n.y) > 0.9 ? vec3(1, 0, 0) : vec3(0, 1, 0))), v = cross(n, u); float fine = max(length(dFdx(p)), length(dFdy(p)));
 float open = (0.35 + 0.65 * rise(w.y, -0.7, 0.6)) * (0.4 + 0.6 * rise(upw, 0., 0.25)), dust = 0.002 * (1. - rise(upw, 0., 0.4));
 Place at = Place(org, p, p.y + float(org.y), w, open, 25., 0.2, bare(name, n), 0., dust, clamp(0.16 * v_c.w, 0.01, 1.1), fine); const uint k = ${s.sub(5, i)}u;
 Form f = form(k, rock, weather, at); Place e = at; e.p += u * fine; e.bed += u.y * fine; float a = form(k, rock, weather, e).h; e = at; e.p += v * fine; e.bed += v.y * fine; float b = form(k, rock, weather, e).h;
 vec4 c = paint(k, rock, weather, at, f); o = vec4(light(c.rgb, c.a, spin(v_turn, normalize(n - u * (a - f.h) / fine - v * (b - f.h) / fine))), 1); }`))
  const smooth = program(`precision highp float; ${io} ${light} void main() { o = vec4(light(vec3(0.3), 1., spin(v_turn, normalize(v_n))), 1); }`)
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vertices); gl.vertexAttribPointer(0, 3, gl.SHORT, true, 16, 0); gl.vertexAttribIPointer(1, 1, gl.UNSIGNED_SHORT, 16, 6); gl.vertexAttribPointer(2, 3, gl.BYTE, true, 16, 8); gl.vertexAttribIPointer(3, 1, gl.UNSIGNED_BYTE, 16, 11); for (let i = 0; i < 4; i++) gl.enableVertexAttribArray(i); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices)
  gl.enable(gl.DEPTH_TEST); gl.disable(gl.SCISSOR_TEST); gl.clearColor(0.62, 0.72, 0.84, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
  ;[t, patches, cache.tone, cache.form].forEach((x, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x) })
  const times = [smooth, cached, full].map((p, i) => { gl.viewport(i * size, 0, size, size); const a = performance.now(); stones.forEach((o) => { const q = Array.isArray(p) ? p[o.rock] : p; gl.useProgram(q); ['table', 'patches', 'tone', 'form'].forEach((x, j) => gl.uniform1i(gl.getUniformLocation(q, x), j)); gl.drawElements(gl.TRIANGLES, o.count, gl.UNSIGNED_INT, o.first * 4) }); sync(); return performance.now() - a })
  const read = (i) => { const b = new Uint8Array(size * size * 4); gl.readPixels(i * size, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, b); return b }
  const [A, B] = [read(1), read(2)]; let sum = 0, bias = 0, count = 0, holes = 0
  for (let i = 0; i < A.length; i += 4) { if (A[i] === 255 && !A[i + 1]) holes++; if (B[i] === 158 && B[i + 2] === 214) continue; for (let c = 0; c < 3; c++) { sum += Math.abs(A[i + c] - B[i + c]); bias += A[i + c] - B[i + c]; count++ } }
  const e = gl.getExtension('WEBGL_debug_renderer_info')
  return { card: e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : '', error: gl.getError(), compiled, cells: [...cache.plan.held.values()].map((h) => h.shown?.s), pixels: seen.map((x) => Math.round(x.pixels)), first, frames, texels, fill, times, off: sum / count, bias: bias / count, empty: holes / (count / 3), png: canvas.toDataURL('image/png') }
}, { size })
await browser.close()
if (out) writeFileSync(out, Buffer.from(got.png.split(',')[1], 'base64'))
delete got.png
console.log(got)
if (got.error || got.empty > 0.001) { console.error('the texture has holes or WebGL complained'); process.exit(1) }
