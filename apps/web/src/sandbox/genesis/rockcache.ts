import { patch_place_glsl, rock_patch_glsl } from './rockcache.glsl.ts'
import { type Air, type Make, sub, weather } from './skin.ts'
import { skin_glsl, skinUniforms, skinValues } from './skin.glsl.ts'
import { type Cell, KEPT, LARGEST, plan, type Seen, type Tiles } from './patches.ts'

// The surface of rock is too slow to work out for every pixel of every frame.
// This draws it once for each side of each stone into a shared texture, a few
// thousand texels a frame, and keeps it. patches.ts decides what comes next.
//
// A side is drawn in two steps: the skin into a small scratch picture, from
// the stone's own triangles, in strips over several frames; then the slope of
// its relief from neighbouring texels, together with a rim around every edge.
//
// `frame` changes bindings, viewport, depth, blend and cull state. Tell the
// engine to forget what it knows afterwards (Babylon: `wipeCaches(true)`).

export { rock_patch_glsl }
export type Stone = {
  /** Range in the index buffer. */
  first: number
  count: number
  /** Which of the `rocks` it is made of. */
  rock: number
  /** Half sides of its box in metres. */
  box: readonly [number, number, number]
}
/** Stones that share buffers. Layouts are in rockcache.glsl.ts. */
export type Tile = {
  vertices: WebGLBuffer
  /** 32-bit indices. */
  indices: WebGLBuffer
  /** RGBA32F, six texels wide, one row for each stone. */
  table: WebGLTexture
  stones: readonly Stone[]
}
export type RockCache = ReturnType<typeof rockCache>

const screen = `#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0, 1); }`

export function rockCache(
  gl: WebGL2RenderingContext,
  o: {
    rocks: readonly { make: Make; air: Air }[]
    seed: number
    /** Pages of 1536 x 1024 texels, across and down, two or more. 8 bytes a texel. */
    pages?: readonly [number, number]
    /** Texels to draw each frame. */
    texels?: number
  },
) {
  const [across, down] = o.pages ?? [2, 3]
  const wide = across * 3 * LARGEST,
    high = down * 2 * LARGEST
  let texels = o.texels ?? 39000

  const texture = (format: number, w: number, h: number, filter: number) => {
    const t = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, t)
    gl.texStorage2D(gl.TEXTURE_2D, 1, format, w, h)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    return t
  }
  // Every WebGL2 device can draw on these formats. Asking would wait for all the
  // work that the graphics card has queued, over a second while a place loads.
  const target = (colours: WebGLTexture[], depth?: WebGLRenderbuffer) => {
    const f = gl.createFramebuffer()!
    gl.bindFramebuffer(gl.FRAMEBUFFER, f)
    colours.forEach((t, i) =>
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0),
    )
    if (depth) gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth)
    gl.drawBuffers(colours.map((_, i) => gl.COLOR_ATTACHMENT0 + i))
    return f
  }
  const before = gl.getParameter(gl.FRAMEBUFFER_BINDING) as WebGLFramebuffer | null
  gl.activeTexture(gl.TEXTURE0)
  const tone = texture(gl.SRGB8_ALPHA8, wide, high, gl.LINEAR),
    form = texture(gl.RGBA8, wide, high, gl.LINEAR),
    atlas = target([tone, form])
  const depth = gl.createRenderbuffer()!
  gl.bindRenderbuffer(gl.RENDERBUFFER, depth)
  gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, LARGEST, LARGEST)
  const raw_tone = texture(gl.SRGB8_ALPHA8, LARGEST, LARGEST, gl.NEAREST),
    raw_form = texture(gl.RGBA8, LARGEST, LARGEST, gl.NEAREST),
    scratch = target([raw_tone, raw_form], depth)
  gl.bindFramebuffer(gl.FRAMEBUFFER, before)
  gl.bindTexture(gl.TEXTURE_2D, null)

  // Compile side by side and ask only once they are done, so nothing stalls.
  const side_by_side = gl.getExtension('KHR_parallel_shader_compile')
  const build = (vertex: string, fragment: string) => {
    const p = gl.createProgram()!
    const parts = [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const
    const shaders = parts.map(([type, source]) => {
      const s = gl.createShader(type)!
      gl.shaderSource(s, source)
      gl.compileShader(s)
      gl.attachShader(p, s)
      return s
    })
    gl.linkProgram(p)
    let places: Record<string, WebGLUniformLocation | null> | null = null
    const ready = () => {
      if (places) return true
      if (side_by_side && !gl.getProgramParameter(p, side_by_side.COMPLETION_STATUS_KHR)) return false
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
        const why = shaders.map((s) => gl.getShaderInfoLog(s)).join('\n') + gl.getProgramInfoLog(p)
        if (gl.isContextLost()) return false
        throw new Error('rock shader: ' + why)
      }
      places = {}
      const count = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) as number
      for (let i = 0; i < count; i++) {
        const name = gl.getActiveUniform(p, i)!.name
        places[name] = gl.getUniformLocation(p, name)
      }
      shaders.forEach((s) => gl.deleteShader(s))
      return true
    }
    return { p, ready, at: (name: string) => places?.[name] ?? null }
  }
  const head = '#version 300 es\n'
  const place = head + patch_place_glsl
  const materials = o.rocks.map(({ make, air }, i) => ({
    key: sub(o.seed, i),
    values: skinValues(make, weather(air, make)),
  }))
  const skin = build(place, head + skin_glsl + skinUniforms + skin_side)
  let current = -1
  const shape = build(place, head + 'precision mediump float;\nvoid main() {}')
  const finish = build(screen, head + finish_side)
  const empty = gl.createVertexArray()!

  type Kept = Tile & { patches: WebGLTexture; vao: WebGLVertexArrayObject }
  const tiles = new Map<number, Kept>()
  const boxes: Tiles = new Map()
  const row = new Float32Array(4)
  const work = plan(across, down, boxes, (h) => {
    const t = tiles.get(h.tile)
    if (!t) return
    const p = h.shown
    row.set(p ? [p.x, p.y, p.s, p.ready] : [0, 0, 0, 0])
    gl.bindTexture(gl.TEXTURE_2D, t.patches)
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, h.stone, 1, 1, gl.RGBA, gl.FLOAT, row)
  })

  const layout = (vertices: WebGLBuffer, indices: WebGLBuffer) => {
    const vao = gl.createVertexArray()!
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, vertices)
    gl.vertexAttribPointer(0, 3, gl.SHORT, true, 16, 0)
    gl.vertexAttribIPointer(1, 1, gl.UNSIGNED_SHORT, 16, 6)
    gl.vertexAttribPointer(2, 3, gl.BYTE, true, 16, 8)
    gl.vertexAttribIPointer(3, 1, gl.UNSIGNED_BYTE, 16, 11)
    for (let i = 0; i < 4; i++) gl.enableVertexAttribArray(i)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices)
    gl.bindVertexArray(null)
    return vao
  }
  const bake = (program: ReturnType<typeof build>, t: Pick<Kept, 'stones' | 'vao' | 'table'>,
    c: { stone: { stone: number }; patch: { s: number }; side: number }) => {
    const s = t.stones[c.stone.stone]!
    gl.useProgram(program.p)
    // The private program holds its uniforms even while the depth and
    // slope programs run. A launch trial may interrupt a partially drawn side.
    if (program === skin && current !== s.rock) {
      const material = materials[s.rock]!
      gl.uniform4fv(program.at('strata[0]'), material.values)
      gl.uniform1ui(program.at('stoneKey'), material.key)
      current = s.rock
    }
    gl.uniform1i(program.at('table'), 0)
    gl.uniform1i(program.at('side'), c.side)
    gl.uniform1f(program.at('cell'), c.patch.s)
    gl.bindVertexArray(t.vao)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, t.table)
    gl.drawElements(gl.TRIANGLES, s.count, gl.UNSIGNED_INT, s.first * 4)
  }
  const slope = (x: number, y: number, s: number, width: number, height: number) => {
    gl.disable(gl.DEPTH_TEST)
    gl.bindFramebuffer(gl.FRAMEBUFFER, atlas)
    gl.viewport(x, y, s, s)
    gl.useProgram(finish.p)
    gl.bindVertexArray(empty)
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D, raw_form)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, raw_tone)
    gl.uniform1i(finish.at('tone'), 0)
    gl.uniform1i(finish.at('form'), 1)
    gl.uniform2i(finish.at('from'), x, y)
    gl.uniform1i(finish.at('cell'), s)
    gl.uniform2f(finish.at('step_m'), (2 * width) / (s - 2), (2 * height) / (s - 2))
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
  let going: { cell: Cell; line: number } | null = null
  let rehearsed = false

  return {
    /** Colour and roughness, slope and height: for `rock_patch`. */
    tone,
    form,
    size: [wide, high] as const,
    plan: work,
    set texels(n: number) {
      texels = n
    },
    /** True once every shader is compiled. */
    ready: () => shape.ready() && skin.ready() && finish.ready(),
    /** Exercise native pipelines once on their actual attachments. No
     * allocation in the patch plan, clear, publication or advance of a
     * partially drawn side. As for frame(), the caller resets engine state. */
    rehearse(rock: number) {
      if (rehearsed || !materials[rock] || gl.isContextLost()) return true
      if (!shape.ready() || !skin.ready() || !finish.ready()) return false
      const back = gl.getParameter(gl.FRAMEBUFFER_BINDING) as WebGLFramebuffer | null
      const read = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING) as WebGLFramebuffer | null
      const view = gl.getParameter(gl.VIEWPORT) as Int32Array
      const scissor = gl.getParameter(gl.SCISSOR_BOX) as Int32Array
      const modes = [gl.SCISSOR_TEST, gl.DEPTH_TEST, gl.BLEND, gl.CULL_FACE, gl.STENCIL_TEST]
      const enabled = modes.map(mode => gl.isEnabled(mode))
      const mask = gl.getParameter(gl.COLOR_WRITEMASK) as boolean[]
      const write = gl.getParameter(gl.DEPTH_WRITEMASK) as boolean
      const compare = gl.getParameter(gl.DEPTH_FUNC) as number
      const program = gl.getParameter(gl.CURRENT_PROGRAM) as WebGLProgram | null
      const active = gl.getParameter(gl.ACTIVE_TEXTURE) as number
      const before = gl.getParameter(gl.VERTEX_ARRAY_BINDING) as WebGLVertexArrayObject | null
      const buffer = gl.getParameter(gl.ARRAY_BUFFER_BINDING) as WebGLBuffer | null
      const vertices = gl.createBuffer()!, indices = gl.createBuffer()!
      gl.activeTexture(gl.TEXTURE1)
      const unit1 = gl.getParameter(gl.TEXTURE_BINDING_2D) as WebGLTexture | null
      gl.activeTexture(gl.TEXTURE0)
      const unit0 = gl.getParameter(gl.TEXTURE_BINDING_2D) as WebGLTexture | null
      const table = texture(gl.RGBA32F, 6, 1, gl.NEAREST)
      const vao = layout(vertices, indices)
      try {
        const vertex = new Uint8Array(16)
        vertex[8] = 127
        gl.bindVertexArray(vao)
        gl.bufferData(gl.ARRAY_BUFFER, vertex, gl.STATIC_DRAW)
        // All 28 triangles refer to the same vertex. Neither depth nor
        // colour can be written, even if a real bake is between strips.
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(84), gl.STATIC_DRAW)
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 6, 1, gl.RGBA, gl.FLOAT,
          Float32Array.of(0, 0, 0, 1, 0, 0, 0, 1, 0, 0, rock, 2, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 0))
        const tile = { vao, table, stones: [{ first: 0, count: 84, box: [1, 1, 1] as const, rock }] }
        const cell = { stone: { stone: 0 }, patch: { s: KEPT }, side: 0 }
        gl.disable(gl.BLEND)
        gl.disable(gl.CULL_FACE)
        gl.disable(gl.STENCIL_TEST)
        gl.bindFramebuffer(gl.FRAMEBUFFER, scratch)
        gl.viewport(0, 0, KEPT, KEPT)
        gl.disable(gl.SCISSOR_TEST)
        gl.colorMask(false, false, false, false)
        gl.depthMask(true)
        gl.enable(gl.DEPTH_TEST)
        gl.depthFunc(gl.LESS)
        bake(shape, tile, cell)
        gl.colorMask(true, true, true, true)
        gl.depthMask(false)
        gl.depthFunc(gl.EQUAL)
        gl.enable(gl.SCISSOR_TEST)
        gl.scissor(0, 0, KEPT, KEPT)
        bake(skin, tile, cell)
        // The finishing triangle has no vertex buffer. A zero-area
        // scissor keeps the shader and write mask identical to a real draw.
        gl.scissor(0, 0, 0, 0)
        slope(0, 0, KEPT, 1, 1)
        rehearsed = true
        return true
      } finally {
        gl.bindVertexArray(before)
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
        gl.deleteVertexArray(vao)
        gl.deleteBuffer(vertices)
        gl.deleteBuffer(indices)
        gl.deleteTexture(table)
        gl.activeTexture(gl.TEXTURE1)
        gl.bindTexture(gl.TEXTURE_2D, unit1)
        gl.activeTexture(gl.TEXTURE0)
        gl.bindTexture(gl.TEXTURE_2D, unit0)
        gl.activeTexture(active)
        gl.useProgram(program)
        gl.colorMask(mask[0], mask[1], mask[2], mask[3])
        gl.depthMask(write)
        gl.depthFunc(compare)
        modes.forEach((mode, i) => enabled[i] ? gl.enable(mode) : gl.disable(mode))
        gl.scissor(scissor[0], scissor[1], scissor[2], scissor[3])
        gl.bindFramebuffer(gl.FRAMEBUFFER, back)
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, read)
        gl.viewport(view[0], view[1], view[2], view[3])
      }
    },
    /** Returns the table of patches of this tile: RGBA32F, one row for each stone. */
    add(id: number, tile: Tile) {
      if (tiles.has(id)) this.drop(id)
      const patches = texture(gl.RGBA32F, 1, Math.max(1, tile.stones.length), gl.NEAREST)
      const vao = layout(tile.vertices, tile.indices)
      tiles.set(id, { ...tile, patches, vao })
      boxes.set(id, tile.stones)
      return patches
    },
    /** The buffers and the table of the tile stay the caller's. */
    drop(id: number) {
      const t = tiles.get(id)
      if (!t) return
      work.drop(id)
      tiles.delete(id)
      boxes.delete(id)
      gl.deleteTexture(t.patches)
      gl.deleteVertexArray(t.vao)
    },
    /** Draws a share of what is missing. Returns how many texels it drew. */
    frame(seen: readonly Seen[]) {
      work.look(seen)
      if (!shape.ready() || !finish.ready() || !skin.ready()) return 0
      const back = gl.getParameter(gl.FRAMEBUFFER_BINDING) as WebGLFramebuffer | null
      const view = gl.getParameter(gl.VIEWPORT) as Int32Array
      let spent = 0
      gl.disable(gl.BLEND)
      gl.disable(gl.CULL_FACE)
      gl.disable(gl.STENCIL_TEST)
      // Small sides cost more than their texels say.
      for (let sides = 0; spent < texels && sides < 32; sides++) {
        if (going && !work.alive(going.cell)) going = null
        if (!going) {
          const cell = work.next()
          if (!cell) break
          going = { cell, line: 0 }
          // First the outermost layer, so that the skin runs once a texel.
          gl.bindFramebuffer(gl.FRAMEBUFFER, scratch)
          gl.viewport(0, 0, cell.patch.s, cell.patch.s)
          gl.disable(gl.SCISSOR_TEST)
          gl.colorMask(true, true, true, true)
          gl.depthMask(true)
          gl.enable(gl.DEPTH_TEST)
          gl.depthFunc(gl.LESS)
          gl.clearColor(0, 0, 0, 0)
          gl.clearDepth(1)
          gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
          gl.colorMask(false, false, false, false)
          bake(shape, tiles.get(cell.stone.tile)!, cell)
        }
        const { cell } = going,
          { s } = cell.patch
        const t = tiles.get(cell.stone.tile)!
        const lines = Math.min(s - going.line, Math.max(1, Math.ceil((texels - spent) / s)))
        gl.bindFramebuffer(gl.FRAMEBUFFER, scratch)
        gl.viewport(0, 0, s, s)
        gl.enable(gl.SCISSOR_TEST)
        gl.scissor(0, going.line, s, lines)
        gl.colorMask(true, true, true, true)
        gl.depthMask(false)
        gl.enable(gl.DEPTH_TEST)
        gl.depthFunc(gl.EQUAL)
        bake(skin, t, cell)
        gl.disable(gl.SCISSOR_TEST)
        spent += lines * s
        going.line += lines
        if (going.line < s) break
        // Slopes and the rim, into the shared texture.
        const { box } = t.stones[cell.stone.stone]!,
          a = cell.side >> 1
        const x = cell.patch.x + a * s,
          y = cell.patch.y + (cell.side & 1) * s
        slope(x, y, s, box[(a + 1) % 3]!, box[(a + 2) % 3]!)
        work.drawn(cell)
        going = null
      }
      gl.bindVertexArray(null)
      gl.colorMask(true, true, true, true)
      gl.depthMask(true)
      gl.depthFunc(gl.LEQUAL)
      gl.bindFramebuffer(gl.FRAMEBUFFER, back)
      gl.viewport(view[0]!, view[1]!, view[2]!, view[3]!)
      return spent
    },
    dispose() {
      for (const id of [...tiles.keys()]) this.drop(id)
      for (const t of [tone, form, raw_tone, raw_form]) gl.deleteTexture(t)
      for (const f of [atlas, scratch]) gl.deleteFramebuffer(f)
      for (const p of [shape, finish, skin]) gl.deleteProgram(p.p)
      gl.deleteRenderbuffer(depth)
      gl.deleteVertexArray(empty)
    },
  }
}

/** The skin of one side of a stone, dry. Wet, snow and new dust come later. */
const skin_side = `
uniform highp uint stoneKey;
in vec3 v_at;
in vec3 v_normal;
flat in vec4 v_turn, v_name, v_ground, v_box;
flat in float v_half, v_height;
uniform float cell;
uniform int side;
layout(location = 0) out vec4 tone;
layout(location = 1) out vec4 form_;
vec3 spin(vec4 q, vec3 v) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
void main() {
  uint name = uint(v_name.x) | uint(v_name.y) << 16;
  vec3 n = normalize(v_normal), world = spin(v_turn, n), p = v_at * v_box.xyz;
  int a = side >> 1;
  float fine = 2. * max(v_box[(a + 1) % 3], v_box[(a + 2) % 3]) / (cell - 2.);
  ivec3 o = piece(name);
  // Above the ground, in metres. The sky is hidden close to it and below.
  float up = v_height + spin(v_turn, p).y;
  float open = (0.35 + 0.65 * rise(world.y, -0.7, 0.6)) * (0.4 + 0.6 * rise(up, 0., 0.25));
  float dust = 0.002 * (1. - rise(up, 0., 0.4));
  float coarse = clamp(0.16 * v_half, 0.01, 1.1);
  Place at = Place(o, p, p.y + float(o.y), world, open, 25., 0.2, bare(name, n), 0., dust, coarse, fine);
  Make rock = stoneType();
  Weather weather = stoneWeather();
  Form f = form(stoneKey, rock, weather, at);
  tone = paint(stoneKey, rock, weather, at, f);
  float h = clamp((f.h + 0.064) / 0.128, 0., 1.) * 65535.;
  form_ = vec4(floor(h / 256.), floor(mod(h, 256.)), f.pit * 255., 255.) / 255.;
}`

const finish_side = `
precision highp float;
precision highp int;
uniform sampler2D tone, form;
uniform ivec2 from;
uniform int cell;
uniform vec2 step_m;
layout(location = 0) out vec4 to_tone;
layout(location = 1) out vec4 to_form;
vec4 read(ivec2 p) { return texelFetch(form, clamp(p, ivec2(0), ivec2(cell - 1)), 0); }
float height(vec4 f) { return (floor(f.r * 255. + 0.5) * 256. + floor(f.g * 255. + 0.5)) / 65535. * 0.128 - 0.064; }
float slope(ivec2 p, ivec2 d, float mid, float metres) {
  vec4 a = read(p - d), b = read(p + d);
  float l = a.a > 0.5 ? height(a) : mid, r = b.a > 0.5 ? height(b) : mid;
  return (r - l) / (metres * max(1., float(a.a > 0.5) + float(b.a > 0.5)));
}
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy) - from;
  // Texels that no triangle covers repeat their nearest neighbour.
  if (read(p).a < 0.5) {
    ivec2 best = p; int least = 99;
    for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) {
      int d = i * i + j * j;
      if (d < least && read(p + ivec2(i, j)).a > 0.5) { least = d; best = p + ivec2(i, j); }
    }
    p = clamp(best, ivec2(0), ivec2(cell - 1));
  }
  vec4 f = read(p);
  float h = height(f);
  vec2 g = vec2(slope(p, ivec2(1, 0), h, step_m.x), slope(p, ivec2(0, 1), h, step_m.y));
  to_tone = texelFetch(tone, p, 0);
  to_form = vec4(0.5 + 0.5 * sign(g) * sqrt(min(abs(g) * 0.5, 1.)), clamp(0.5 + h / 0.064, 0., 1.), f.b);
}`
