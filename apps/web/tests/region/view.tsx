// A small view of a ship and the others around it, over the real browser kit. It shows what a
// player sees while the ship enters and leaves a region with a slower clock.
import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import '@fontsource/ibm-plex-mono/latin-400.css'
import '../../src/sandbox.css'
import { Pace } from '../../src/sandbox/view/pace'
import { Channel, localGrant, type Cut } from '../../../host/sdk/channel.js'
import { current, forecast, project, type Axis } from '../../../host/sdk/flight.js'
import { Feed } from './feed'

/** Where a real server is. Without one, the values are made up. */
export interface Info {
  port: number
  world: string
  rules: string
  content: string
}
type Seen = Map<string, { place: Axis; velocity: Axis }>
interface Picture {
  cut: Cut
  arrived: number
  seen: Seen
}
const dot = (a: Axis, b: Axis) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const less = (a: Axis, b: Axis): Axis => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const cross = (a: Axis, b: Axis): Axis => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
const unit = (a: Axis): Axis => a.map((x) => x / Math.sqrt(dot(a, a))) as Axis
const axis = (v?: { x?: number; y?: number; z?: number }): Axis => [v!.x!, v!.y!, v!.z!]

/** The others beside the ship, along its path, up and across. A ship that changes clocks is
 * carried along its orbit, so only this frame stays the same. */
function around(cut: Cut): Seen {
  const { ship, sensors } = project(cut)
  const [r, v] = [axis(ship.positionM), axis(ship.velocityMS)]
  const up = unit(r)
  const side = unit(cross(r, v))
  const along = cross(side, up)
  const local = (a: Axis): Axis => [dot(a, along), dot(a, up), dot(a, side)]
  const seen: Seen = new Map()
  for (const [handle, m] of sensors)
    seen.set(String(handle), {
      place: local(less(axis(m.positionM), r)),
      velocity: local(less(axis(m.velocityMS), v)),
    })
  return seen
}

const state = {
  link: undefined as Channel | undefined,
  now: undefined as Picture | undefined,
  /** The largest step that a ship's own speed does not explain, in metres, in and between regions. */
  steps: { within: 0, between: 0 },
  frames: 0,
  closed: '',
}
function observe(cut: Cut) {
  const seen = around(cut)
  const last = state.now
  state.frames++
  if (last) {
    const moved = last.cut.moves !== cut.moves
    // Between regions only the wall clock tells how much time the ship can have lived.
    const lived = (performance.now() - last.arrived) / 1000
    const dt = moved ? lived / 2 : Number(cut.frame.atUs - last.cut.frame.atUs) / 1e6
    for (const [handle, { place, velocity }] of seen) {
      const before = last.seen.get(handle)
      if (!before) continue
      const off = place.map((x, i) => x - before.place[i] - before.velocity[i] * dt)
      const spare = moved ? (Math.sqrt(dot(velocity, velocity)) * lived) / 2 : 0
      const key = moved ? 'between' : 'within'
      state.steps[key] = Math.max(state.steps[key], Math.hypot(...off) - spare)
    }
  }
  state.now = { cut, arrived: performance.now(), seen }
}
async function follow(info?: Info, pilot = 1) {
  const native = WebSocket
  const { port, world, rules, content } = info ?? { port: 0, world: 'made-up', rules: 'r', content: 'c' }
  const grant = info ? await localGrant(port, pilot) : 'none'
  if (!info) globalThis.WebSocket = Feed as unknown as typeof WebSocket
  try {
    const url = `ws://127.0.0.1:${port}/ws`
    const features = ['flight.v1', 'engineering.v1']
    state.link = await Channel.open({ url, universe: world, domain: 'main', features, rules, content }, grant, observe)
  } finally {
    globalThis.WebSocket = native
  }
  state.link.onClose((error) => (state.closed = error.message))
  state.link.measureTime()
}

function draw(canvas: HTMLCanvasElement, trails: Map<string, [number, number][]>) {
  const { width, height } = canvas.getBoundingClientRect()
  const scale = devicePixelRatio
  if (canvas.width !== width * scale) [canvas.width, canvas.height] = [width * scale, height * scale]
  const g = canvas.getContext('2d')!
  g.setTransform(scale, 0, 0, scale, 0, 0)
  g.clearRect(0, 0, width, height)
  g.translate(width / 2, height / 2)
  const metre = Math.min(width, height) / 440
  g.strokeStyle = '#98d6da2e'
  for (const ring of [50, 100, 150, 200]) {
    g.beginPath()
    g.arc(0, 0, ring * metre, 0, 7)
    g.stroke()
  }
  if (!state.now) return
  const { cut, arrived, seen } = state.now
  // Between frames everything moves on at the speed of the region.
  const ahead = (Math.min(performance.now() - arrived, 500) / 1000) * ((cut.frame.speed || 100) / 100)
  const mark = (x: number, y: number, size: number, color: string) => {
    g.fillStyle = color
    g.beginPath()
    g.arc(x, y, size, 0, 7)
    g.fill()
  }
  for (const [handle, { place, velocity }] of seen) {
    const x = (place[0] + velocity[0] * ahead) * metre
    const y = -(place[2] + velocity[2] * ahead) * metre
    const trail = trails.get(handle) ?? []
    trails.set(handle, trail)
    trail.push([x, y])
    if (trail.length > 150) trail.shift()
    trail.forEach((p, i) => i % 6 || mark(...p, 1, `rgb(161 245 244 / ${i / 260})`))
    mark(x, y, 4, '#a1f5f4')
  }
  mark(0, 0, 5, '#ffffff')
}
function App() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [shown, show] = useState({ speed: 0, seconds: 0 })
  useEffect(() => {
    const trails = new Map<string, [number, number][]>()
    let first: bigint | undefined
    let timer = 0
    const paint = () => {
      timer = requestAnimationFrame(paint)
      draw(canvas.current!, trails)
      const frame = state.now?.cut.frame
      if (!frame) return
      first ??= frame.atUs
      const seconds = Math.max(0, Math.floor(Number(frame.atUs - first) / 1e6))
      show((s) => (s.speed === frame.speed && s.seconds === seconds ? s : { speed: frame.speed, seconds }))
    }
    paint()
    return () => cancelAnimationFrame(timer)
  }, [])
  const two = (n: number) => String(n).padStart(2, '0')
  return (
    <main className="sandbox flight" style={{ background: '#01070d' }}>
      <canvas ref={canvas} style={{ position: 'absolute', width: '100%', height: '100%' }} />
      <div className="hud">
        <div className="dock">
          <div className="time">
            <time>{`T+${two(Math.floor(shown.seconds / 60))}:${two(shown.seconds % 60)}`}</time>
          </div>
          <Pace speed={shown.speed} />
        </div>
      </div>
    </main>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
const kit = { state, follow, feed: () => Feed.last, project, forecast, current }
declare global {
  interface Window {
    kit: typeof kit
  }
}
window.kit = kit
