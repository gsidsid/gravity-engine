// Compare the production window vertex paths on a real alpine building.
// From apps/web, run node scripts/terminal-bench.mjs. This measures vertex
// work with a 4x4 scissor, not the frame rate of the full flight renderer.
import assert from 'node:assert/strict'
import { parseArgs } from 'node:util'
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { facesOf } from '../src/sandbox/light/rooms.ts'
import { surfaceOutputs } from '../src/sandbox/light/glsl.ts'
import { paneFragment, paneInputs, paneVertex, verticalPanes } from '../src/sandbox/renderer/profile.ts'

// --wall 32/0/1 --theme alpine --check-only compares both layouts without
// timer queries. Supply family, variant and tier of a real street wall.
const { values } = parseArgs({ options: {
  samples: { type: 'string' }, copies: { type: 'string' }, wall: { type: 'string' },
  theme: { type: 'string' }, 'check-only': { type: 'boolean' },
} })
const wall = !!values.wall, theme = values.theme ?? 'alpine'
const ids = wall ? values.wall.split('/').map(Number) : [39, 0, 0]
assert(['alpine', 'ice', 'badlands'].includes(theme))
assert(ids.length === 3 && ids.every(Number.isInteger) && (!wall || [1, 2].includes(ids[2])))
const samples = Number(values.samples ?? 24)
const copies = Number(values.copies ?? 543)
assert(Number.isInteger(samples) && samples > 0 && samples <= 256)
assert(Number.isInteger(copies) && copies > 0 && copies <= 4096)

const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null },
  appType: 'custom',
})
const load = name => server.ssrLoadModule('/src/sandbox/' + name + '.ts')
const [{ Works }, { prepareWorks }, { addressModel }, { finish }] = await Promise.all([
  load('port/kit'), load('port/prepared'), load('urban/models'), load('view/slices'),
]).finally(() => server.close())
const works = new Works()
addressModel(works, theme, ...ids)
const { data } = finish(prepareWorks(works))
const { position, uv, indices } = data
const { faces, edges, rises } = facesOf(position, uv)
assert(faces.length && edges && rises, 'No glazing on ' + ids.join('/'))
const packed = edges.slice()
assert(verticalPanes(uv, faces, packed, rises))
const browser = await chromium.launch({
  channel: process.env.GRAVITY_BROWSER,
  args: process.platform === 'darwin' ? ['--enable-gpu', '--use-angle=metal']
    : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage()
  const result = await page.evaluate(async ({ position, edges, rises, packed, indices,
    paneInputs, paneVertex, paneFragment, surfaceOutputs, copies, samples, wall, checkOnly }) => {
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 640
    const gl = canvas.getContext('webgl2', { antialias: false })
    const timer = !checkOnly && gl.getExtension('EXT_disjoint_timer_query_webgl2')
    const turns = Math.max(copies, 8)
    const world = new Float32Array(turns * 16)
    for (let i = 0; i < turns; i++) {
      const a = i * 0.461, c = Math.cos(a), s = Math.sin(a)
      world.set([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0,
        (i * 1531) % 1023 - 344, i * 77, (i * 761) % 571, 1], 16 * i)
    }
    if (wall) {
      // Include a quarter-turn, a reversed facade and two transforms
      // outside the ordinary unit-yaw contract, with pitch and scale.
      world.set([0, 0, -1, 0, 0, 1, 0, 0, 1, 0, 0, 0], 16)
      world.set([-1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, 0], 32)
      world.set([1.021, 0, 0, 0, 0, .985, 0, 0, 0, 0, .94, 0], 96)
      world.set([1, 0, 0, 0, 0, .9982, .05996, 0, 0, -.05996, .9982, 0], 112)
    }
    const ymin = position.reduce((q, v, i) => i % 3 === 1 ? Math.min(v, q) : q, Infinity)
    const ymax = position.reduce((q, v, i) => i % 3 === 1 ? Math.max(v, q) : q, -Infinity)
    const xz = position.reduce((q, v, i) => i % 3 !== 1 ? Math.max(Math.abs(v), q) : q, 0)
    function setup(compact, deferred = false) {
      const program = gl.createProgram()
      const shader = (stage, body) => {
        const s = gl.createShader(stage)
        const text = '#version 300 es\nprecision highp float;\n#define PANES\n#define THIN_INSTANCES\n'
          + (compact ? (wall ? '#define WALL_PANES\n' : '#define PROFILE_PANES\n') : '') + body
        gl.shaderSource(s, text.replaceAll('attribute ', 'in ')
          .replaceAll('varying ', stage === gl.VERTEX_SHADER ? 'out ' : 'in '))
        gl.compileShader(s)
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s))
        gl.attachShader(program, s)
      }
      shader(gl.VERTEX_SHADER, paneInputs + `
        in vec3 position;
        in vec4 world0,world1,world2,world3;
        uniform vec3 framing;
        void main(){
          mat4 finalWorld=mat4(world0,world1,world2,world3);
          vec3 p=mat3(finalWorld)*position;
          gl_Position=vec4(p.x*framing.x,(p.y-framing.y)*framing.z,p.z*framing.x,1.);
          ${paneVertex}
        }`)
      // Check the actual deferred packing separately from the timed shader.
      // Exercise the axes on the solids too. A derivative helper can land on
      // the window atlas even when the triangle is a piece of metal cladding.
      shader(gl.FRAGMENT_SHADER, paneFragment + (deferred ? surfaceOutputs + `
        layout(location=0) out vec4 glow;
        void main(){
          vec3 n=normalize(vec3(.17,.26,.84)+.4*paneAcross+.2*paneUp);
          vec3 dx=dFdx(n),dy=dFdy(n);
          float rough=sqrt(sqrt(.02+min(.18,.25*(dot(dx,dx)+dot(dy,dy)))));
          if(any(isnan(n))||any(isinf(n)))rough=0.;
          bool window=paneFace.y>0.;
          glow=vec4(window?fract(paneFace.x*.03125):0.,.125,.25,1.);
          lumenSurface(n,vec3(.18,fract(paneFace.y*.07),fract(paneFace.z*.019)),
            rough,.3,.8,.9,window?2.:1.,0.);
        }` : `
        out vec4 result;
        void main(){
          if(paneFace.y==0.)discard;
          result=vec4(fract(paneFace.x*.03125),fract(paneFace.y*.07),fract(paneFace.z*.019),
                      .5+.25*dot(paneAcross+paneUp,vec3(.6,.2,.7)));
        }`))
      if (wall) gl.transformFeedbackVaryings(program, ['paneFace', 'paneAcross', 'paneUp'], gl.INTERLEAVED_ATTRIBS)
      gl.linkProgram(program)
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
      gl.useProgram(program)
      gl.uniform3f(gl.getUniformLocation(program, 'framing'), .68 / xz, (ymin + ymax) / 2, 1.94 / (ymax - ymin))
      const vao = gl.createVertexArray()
      gl.bindVertexArray(vao)
      const matrix = []
      function column(name, rows, size, instanced = false) {
        const where = gl.getAttribLocation(program, name)
        if (where < 0) throw Error('Missing ' + name)
        const buffer = gl.createBuffer()
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
        gl.bufferData(gl.ARRAY_BUFFER, rows, gl.STATIC_DRAW)
        gl.enableVertexAttribArray(where)
        gl.vertexAttribPointer(where, size, gl.FLOAT, false, 0, 0)
        if (instanced) {
          gl.vertexAttribDivisor(where, 1)
          matrix.push({ where, buffer })
        }
      }
      column('position', new Float32Array(position), 3)
      if (compact) column(wall ? 'wallPane' : 'profilePane', new Float32Array(packed), 4)
      else {
        column('pane', new Float32Array(edges), 4)
        column('paneRise', new Float32Array(rises), 3)
      }
      for (let k = 0; k < 4; k++) {
        const data = new Float32Array(turns * 4)
        for (let i = 0; i < turns; i++)
          data.set(world.subarray(i * 16 + k * 4, i * 16 + k * 4 + 4), i * 4)
        column('world' + k, data, 4, true)
      }
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer())
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(indices), gl.STATIC_DRAW)
      return (n, first = 0, feedback = false) => {
        gl.useProgram(program)
        gl.bindVertexArray(vao)
        if (wall && checkOnly) for (const { where, buffer } of matrix) {
          gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
          gl.vertexAttribPointer(where, 4, gl.FLOAT, false, 0, first * 16)
        }
        if (feedback) {
          gl.beginTransformFeedback(gl.POINTS)
          gl.drawArraysInstanced(gl.POINTS, 0, position.length / 3, n)
          gl.endTransformFeedback()
          return
        }
        gl.drawElementsInstanced(gl.TRIANGLES, indices.length, gl.UNSIGNED_INT, 0, n)
      }
    }
    const draws = [setup(false), setup(true)]
    let compared = 0
    if (wall) {
      gl.enable(gl.RASTERIZER_DISCARD)
      const vectors = draws.map(draw => {
        const data = new Float32Array(position.length * 3 * 8)
        const b = gl.createBuffer()
        gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER, b)
        gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER, data.byteLength, gl.STREAM_READ)
        gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, b)
        draw(8, 0, true)
        gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER, 0, data)
        gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null)
        gl.deleteBuffer(b)
        return data
      })
      gl.disable(gl.RASTERIZER_DISCARD)
      if (!vectors[0].some((x, i) => i % 9 === 1 && x > 0)) throw Error('No window axes captured')
      for (let i = 0; i < vectors[0].length; i++) {
        const a = vectors[0][i], b = vectors[1][i]
        if (!Number.isFinite(a) || a !== b) throw Error('Transformed attribute changed at ' + i + ' (' + a + ', ' + b + ')')
        compared++
      }
    }
    const read = (n, paths = draws, outputs = [gl.BACK], first = 0) => {
      const images = paths.map(draw => {
        gl.clear(gl.COLOR_BUFFER_BIT)
        draw(n, first)
        return outputs.map(target => {
          gl.readBuffer(target)
          const bytes = new Uint8Array(canvas.width * canvas.height * 4)
          gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, bytes)
          return bytes
        })
      })
      return outputs.map((_, target) => {
        const a = images[0][target], b = images[1][target]
        let lit = 0, delta = 0, changed = 0
        for (let i = 0; i < a.length; i++) {
          if (i % 4 === 3 && a[i]) lit++
          const d = Math.abs(a[i] - b[i])
          if (d) changed++
          delta = Math.max(d, delta)
          if (target === 2 && i % 4 === 3 && images[0][3][i] && (!a[i] || !b[i]))
            throw Error('A surface lost its roughness')
        }
        return { lit, delta, changed }
      })
    }
    const checks = [...read(1), ...read(4), ...read(8)]
    gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer())
    const targets = Array.from({ length: 4 }, (_, i) => {
      const tex = gl.createTexture(), id = gl.COLOR_ATTACHMENT0 + i
      gl.bindTexture(gl.TEXTURE_2D, tex)
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, canvas.width, canvas.height)
      gl.framebufferTexture2D(gl.FRAMEBUFFER, id, gl.TEXTURE_2D, tex, 0)
      return id
    })
    gl.drawBuffers(targets)
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
      throw Error('Cannot check all four deferred targets')
    const paths = [setup(false, true), setup(true, true)]
    const deferred = wall && checkOnly
      ? Array.from({ length: 8 }, (_, i) => read(1, paths, targets, i)).flat()
      : read(8, paths, targets)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    if (gl.getError() !== gl.NO_ERROR) throw Error('Failed glazing readback')
    const ms = [[], []]
    if (timer) {
      gl.enable(gl.SCISSOR_TEST)
      gl.scissor(0, 0, 4, 4)
      for (const draw of draws) draw(copies)
      for (let i = 0; i < samples; i++) {
        const pair = []
        for (const j of [i % 2, 1 - i % 2]) {
          const q = pair[j] = gl.createQuery()
          gl.beginQuery(timer.TIME_ELAPSED_EXT, q)
          draws[j](copies)
          gl.endQuery(timer.TIME_ELAPSED_EXT)
        }
        gl.flush()
        const deadline = performance.now() + 10000
        while (!pair.every(q => gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE))) {
          if (performance.now() > deadline) throw Error('GPU timer did not complete')
          await new Promise(r => setTimeout(r, 4))
        }
        const valid = !gl.getParameter(timer.GPU_DISJOINT_EXT)
        for (let j = 0; j < 2; j++) {
          if (valid) ms[j].push(gl.getQueryParameter(pair[j], gl.QUERY_RESULT) / 1e6)
          gl.deleteQuery(pair[j])
        }
      }
    }
    const median = data => data.sort((a, b) => a - b)[Math.floor(data.length / 2)] ?? null
    return { triangles: copies * indices.length / 3, checks, deferred, compared, timings: ms[0].length,
      baselineMs: median(ms[0]), packedMs: median(ms[1]) }
  }, { position: [...position], edges: [...edges], rises: [...rises], packed: [...packed],
    indices: [...indices], paneInputs, paneVertex, paneFragment, surfaceOutputs, copies, samples,
    wall, checkOnly: !!values['check-only'] })
  console.log(JSON.stringify({ theme, ids, savedBytes: rises.byteLength, ...result }))
  for (const check of [...result.checks, ...result.deferred]) assert(check.lit > 512 && check.delta <= (wall ? 0 : 1))
} finally {
  await browser.close()
}
