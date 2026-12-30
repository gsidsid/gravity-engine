import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks, stripTypeScriptTypes } from 'node:module'
import { Vector3 as V, Quaternion as Q } from '@babylonjs/core/Maths/math.vector.js'
import { pilotDepth } from '../src/sandbox/view/pilotDepth.ts'
import { leaveSeat, rehearsalCoverage, hideRehearsal } from '../src/sandbox/cockpit/travel.ts'
import { coverageGLSL } from '../src/sandbox/vessel/reveal.ts'

// The production cabin uses TypeScript parameter properties. Load its
// geometry in Node without a browser, including the actual pane slopes.
const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.(ts|js|json)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
  load(url, context, next) {
    if (!url.includes('/src/sandbox/') || !/\.(ts|json)$/.test(url)) return next(url, context)
    const code = readFileSync(new URL(url), 'utf8')
    const source = url.endsWith('.json') ? 'export default ' + code : stripTypeScriptTypes(code, { mode: 'transform' })
    return { format: 'module', shortCircuit: true, source }
  },
})
const { dolly, mapLens } = await import('../src/sandbox/view/dolly.ts')
const { Shell } = await import('../src/sandbox/vessel/geometry.ts')
const { chassis } = await import('../src/sandbox/vessel/hull.ts')
const { Bed, add, mul } = await import('../src/sandbox/cockpit/fabrication.ts')
const { consoleDeck } = await import('../src/sandbox/cockpit/deck.ts')
const { pressureFrame } = await import('../src/sandbox/cockpit/frame.ts')
const { centerFace, secondaryFace } = await import('../src/sandbox/cockpit/face.ts')
hooks.deregister()

const horizon = { up: [0,1,0], east: [1,0,0], north: [0,0,-1] }
const track = { alpha: 2.28, beta: 1.08, radius: 60, roll: -.88, fov: .72 }
function at(level, ship = Q.Identity(), camera = track, up = 1800, slope = 0) {
  return dolly(level, camera, mapLens(), horizon, ship, up, up, V.Zero(), 16 / 9, true, x => x*slope - up)
}

// A triangle can cross the lens with all its vertices outside. Only
// reject triangles with a common separating plane, with 4 mm to spare.
function visible({ pos, idx }, { eye, nose, roof }, fov, near) {
  const right = V.Cross(nose, roof), p = new V()
  const h = Math.tan(fov / 2), w = h * (16 / 9), pad = .004
  const mask = new Uint8Array(pos.length / 3)
  for (let i = 0; i < mask.length; i++) {
    V.FromArrayToRef(pos, 3 * i, p)
    p.subtractInPlace(eye)
    const d = V.Dot(p, nose), x = V.Dot(p, right), y = V.Dot(p, roof)
    mask[i] = (d < near - pad ? 1 : 0) |
      (x > d*w + pad ? 2 : 0) | (x < -d*w - pad ? 4 : 0) |
      (y > d*h + pad ? 8 : 0) | (y < -d*h - pad ? 16 : 0)
  }
  let count = 0
  for (let k = 0; k < idx.length; k += 3)
    if (!(mask[idx[k]] & mask[idx[k+1]] & mask[idx[k+2]])) count++
  return count
}

test('The entire pressure frame and three instrument faces clear the view before the last seated draw', () => {
  const bed = new Bed()
  pressureFrame(bed)
  consoleDeck(bed)
  const { pos, idx } = bed.g
  function face(vertices) {
    const start = pos.length / 3
    for (const v of vertices) pos.push(...v)
    for (let k = 2; k < vertices.length; k++) idx.push(start, start + k - 1, start + k)
  }
  face([centerFace.TL, centerFace.TR, centerFace.BR, centerFace.BL].map(v => v.asArray()))
  for (const side of [-1, 1]) {
    const f = secondaryFace(side)
    face(f.silhouette.map(f.toPanel).map(([x,y]) => add(f.center, add(mul(f.across,x), mul(f.vertical,y)))))
  }
  const nose = new V(0,0,-1), roof = V.Up()
  for (const seat of [1, .02, rehearsalCoverage, 0]) {
    const offset = V.Zero()
    leaveSeat(offset, seat)
    const count = visible(bed.g, { eye: offset.negate(), nose, roof }, 1.10, pilotDepth(seat, 0))
    if (seat === 1) {
      assert.deepEqual(offset.asArray(), [0,0,0])
      assert.ok(count > 20000)
    } else assert.equal(count, 0)
  }
  // Even the most tilted ray through the windscreen stays beyond
  // the near clip while solid trim moves out through the side planes.
  const [top,,bottom] = bed.panes[0]
  const slope = (top[2] - bottom[2]) / (top[1] - bottom[1])
  for (let n = 0; n <= 100; n++) {
    const seat = n / 100, offset = V.Zero()
    leaveSeat(offset, seat)
    const depth = (slope * (top[1] + offset.y) - top[2] - offset.z) / (1 + slope * Math.tan(.55))
    assert.ok(depth > pilotDepth(seat, 0) + .004)
  }
})

test('The complete exterior is outside the pilot lens as it starts drawing, even in a bank or a low inverted pass', () => {
  const hull = new Shell(true)
  chassis(hull)
  assert.ok(hull.idx.length > 0)
  const start = 1.225
  assert.equal(at(start).reveal, 0)
  for (const bank of [0, .79, -.87, 1.57, Math.PI]) {
    const ship = Q.RotationAxis(V.Right(), bank), inverse = ship.conjugate()
    for (const up of [4, 1800]) for (const camera of [
      track, { ...track, alpha: 0, beta: 1.5, roll: Math.PI },
      { ...track, alpha: .63, beta: .04 }, { ...track, alpha: 5.78, beta: .067 },
    ]) {
      const { view, fov, seat, reveal } = at(start + .000001, ship, camera, up)
      assert.ok(reveal > 0)
      const local = {}
      for (const key of ['eye','nose','roof']) local[key] = view[key].applyRotationQuaternion(inverse)
      assert.equal(visible(hull, local, fov, pilotDepth(seat, 0)), 0, JSON.stringify({ bank, up, camera }))
    }
  }
})

test('Exit and return are a single continuous path, including the floor clamp and the full chase endpoint', () => {
  const inside = at(1), outside = at(2)
  assert.deepEqual(inside.view.eye.asArray(), [8.92,1.66,-.12])
  assert.equal(inside.seat, 1)
  assert.equal(outside.seat, 0)
  assert.equal(outside.reveal, 1)
  assert.ok(V.Distance(outside.view.eye, outside.view.nose.scale(-track.radius)) < .0001)
  for (const [bank, up, slope] of [[0, 4, 0], [Math.PI, 4, 0], [Math.PI, 5, .2]]) {
    const ship = Q.RotationAxis(V.Right(), bank)
    let prior
    const forward = []
    for (let i = 0; i <= 480; i++) {
      const { view: { eye } } = at(1 + i/1000, ship, track, up, slope)
      assert.ok(eye.y >= eye.x*slope - up + .999)
      if (prior) assert.ok(V.Distance(eye, prior) < .19)
      forward.push(eye)
      prior = eye
    }
    for (let i = 480; i >= 0; i--)
      assert.deepEqual(at(1 + i/1000, ship, track, up, slope).view.eye, forward[i])
  }
})

// node tests/cockpit-exit.test.mjs --gpu
if (process.argv.includes('--gpu')) test('Opaque deck and hull never write a screen-space stipple', async () => {
  const { chromium } = await import('playwright')
  const browser = await chromium.launch({ channel: process.env.GRAVITY_BROWSER })
  try {
    const page = await browser.newPage()
    const counts = await page.evaluate(({ deck, hull, warm }) => {
      const gl = new OffscreenCanvas(64, 64).getContext('webgl2', { antialias: false })
      const program = gl.createProgram()
      function stage(type, src) {
        const shader = gl.createShader(type)
        gl.shaderSource(shader, '#version 300 es\n' + src)
        gl.compileShader(shader)
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
        gl.attachShader(program, shader)
      }
      stage(gl.VERTEX_SHADER, 'void main(){gl_Position=vec4(2.*vec2((gl_VertexID<<1)&2,gl_VertexID&2)-1.,0.,1.);}')
      stage(gl.FRAGMENT_SHADER, `precision highp float;
        uniform float reveal;
        out vec4 color;
        ${hull}
        void main(){
          if(gl_FragCoord.x<32.){${deck}}else{testHullCoverage();}
          color=vec4(1.);
        }`)
      gl.linkProgram(program)
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
      gl.useProgram(program)
      const data = new Uint8Array(64*64*4)
      return [[warm,0], [1,0], [.92,.01], [.34,.3], [.08,.53], [0,1]].map(([seat, body]) => {
        gl.uniform1f(gl.getUniformLocation(program,'reveal'), seat)
        gl.uniform1f(gl.getUniformLocation(program,'hullReveal'), body)
        gl.clear(gl.COLOR_BUFFER_BIT)
        gl.drawArrays(gl.TRIANGLES, 0, 3)
        gl.readPixels(0,0,64,64,gl.RGBA,gl.UNSIGNED_BYTE,data)
        const n = [0,0]
        for (let i=0; i<64*64; i++) if (data[4*i]) n[(i>>5)&1]++
        return n
      })
    }, { deck: hideRehearsal, hull: coverageGLSL, warm: rehearsalCoverage })
    const full = 32*64
    assert.deepEqual(counts, [[0,0], [full,0], [full,full], [full,full], [full,full], [0,full]])
  } finally {
    await browser.close()
  }
})
