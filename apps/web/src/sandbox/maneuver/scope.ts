import { chartPalette, type TerrainPalette } from '../avionics/terrainPalette'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { pretty, type Forecast, type Knot, type Tick, type Triple } from '../simulation/schema'
import type { Sounding } from '../simulation/relief'
import { add, clamp, local, mag, scale, sub, zero } from '../simulation/frames'
import { relativeFrame } from '../simulation/neighborhood'
import { sameChart } from '../simulation/stations'
import { legible } from '../view/reader'
import { contours } from '../view/contours'
import type { scanner } from '../view/scan'
import type { Point } from '../view/gizmo'
import type { Chart, Plot } from './chart'
import { height, onChart } from './chart'
import { available, lens, maxRange } from './lens'
import { contact } from './sighting'
import { dimensionGrid, scaleAndAxes, surveyGrid } from './grid'
import { worldFor } from '../simulation/worlds'
import { activeStands, apronDatum, deckOffset, selectedStand } from '../berths/operations'
import { compile, destination } from './path'
import { shipAxes } from './attitude'
import { trajectory } from './spline'
import { strokeRoute, trace, windows } from './trace'

type Pointer = { id: number; x: number; y: number; pan: boolean }

export function survey(scan: ReturnType<typeof scanner>, palette: TerrainPalette = chartPalette) {
  const view = lens(),
    relief = contours(palette)
  let drag: Pointer | undefined
  let prior = ''
  function down(e: PointerEvent) {
    const pan = e.button === 2 || e.button === 1 || e.shiftKey || view.status().pan
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, pan }
  }
  function move(e: PointerEvent) {
    if (!drag || e.pointerId !== drag.id) return
    const m = view.metric(),
      dx = e.clientX - drag.x,
      dy = e.clientY - drag.y
    drag.x = e.clientX
    drag.y = e.clientY
    if (drag.pan) {
      // Pan in the view plane. It stays well-conditioned even when the
      // chart is edge-on or seen precisely along the vertical axis.
      const x = -dx / m.factor,
        y = -dy / m.factor,
        c = Math.cos(m.az),
        s = Math.sin(m.az)
      view.move([c * x + s * Math.sin(m.el) * y, -Math.cos(m.el) * y, -s * x + c * Math.sin(m.el) * y])
    } else view.angle(m.az + dx * 0.006, m.el + dy * 0.006)
  }
  function up() {
    drag = undefined
    view.release()
  }
  function zoom(delta: number) {
    view.command('zoom', Math.exp(clamp(delta, -240, 240) * 0.0026))
  }
  function draw(
    c: CanvasRenderingContext2D,
    w: number,
    h: number,
    t: Tick,
    forecast: Forecast | undefined,
    shipRoot: TransformNode,
    stationRoot: TransformNode,
    map: Sounding | undefined,
    plot: Plot | undefined,
    coast: Knot[],
    left: number,
    top: number,
  ) {
    const frame = relativeFrame(t, plot?.path.anchor)
    // Heights on another chart would lie in the wrong place.
    if (map && !sameChart(map.place, frame.place)) map = undefined
    const kind = frame.kind
    const key = [t.setup.mission, t.setup.seed, kind, !!plot, !plot && !!forecast?.track].join('-')
    if (prior !== key) {
      prior = key
      view.recenter()
    }
    const course = plot && (plot.active ?? compile(t, plot.path))
    const active =
      !!forecast &&
      (!plot || plot.current) &&
      forecast.track?.kind === kind &&
      !!plot === !!forecast.maneuver?.course
    const track = active ? forecast?.track : undefined
    const risky = active && !!forecast?.maneuver && !forecast.maneuver.enough
    const report = active ? forecast?.maneuver?.evaluation : undefined
    const ship = frame.position(t),
      now = t.craft.state.time_s
    const floor = t.air?.ground_m ?? 0
    const target =
      track?.target ?? (kind === 'station' ? zero : kind === 'surface' ? destination(t) : undefined)
    const bounds = [ship, ...(course ? trajectory(course.nodes) : coast).map((k) => k.p)]
    if (!course && track?.node) bounds.push(track.node)
    if (!course && track?.planned.length) bounds.push(track.planned.at(-1)!.p)
    if (
      target &&
      mag(sub(ship, target)) <
        Math.max(
          !course && kind === 'station' ? maxRange : 360,
          ...bounds.map((q) => mag(sub(ship, q)) * 1.4),
        )
    )
      bounds.push(target)
    const activePoint = plot && course?.points[plot.focus]?.p
    const inspector=document.querySelector('.path-sequence[data-detailed="true"]')?.getBoundingClientRect()
    const rect = available(w, h,inspector)
    const manipulating = !!drag || !!document.getElementById('maneuver-path')?.dataset.drag
    const surface = { chart: map, stand: selectedStand(t.setup), ground: floor }
    const { az, el, span, factor, plane, origin, project, level, grid } = view.frame(
      rect,
      kind,
      ship,
      floor,
      !!map,
      bounds,
      activePoint,manipulating,p => height(surface, p),
    )
    const geometry: Chart = {
      az,
      el,
      span,
      factor,
      plane,
      ...surface,
      support: kind === 'surface' ? t.air?.support_m ?? 0 : undefined,
      visible: rect,
      scope: view,
      screen:p=>{const q=project(p);return {...q,x:q.x+left,y:q.y+top}},
    }
    const compact = rect.w < 560 || rect.h < 285
    const fs = legible(compact ? 10 : 12)
    const size = Math.min(rect.w, rect.h)
    surveyGrid(c, w, h, project, factor, origin, level, grid)
    const terrain = map && Math.abs(ship[1] - floor) <= maxRange ?
      relief.draw(c, map, project, origin, { az, el, factor }, maxRange, true, .87, ship, !!drag) : undefined
    if (terrain) {
      geometry.pick = (x, y) => terrain.pick(x-left, y-top)
      c.canvas.dataset.interval = String(terrain.interval)
    } else delete c.canvas.dataset.interval
    c.canvas.dataset.elevation = el.toFixed(4)

    const line = (a: Point, b: Point, color: string, thickness = 1) => {
      c.lineWidth = thickness
      c.strokeStyle = color
      c.beginPath()
      c.moveTo(a.x, a.y)
      c.lineTo(b.x, b.y)
      c.stroke()
    }
    const ring = (p: Point, r: number, color: string) => {
      c.strokeStyle = color
      c.beginPath()
      c.arc(p.x, p.y, r, 0, 2 * Math.PI)
      c.stroke()
    }
    const route = (points: Point[], ink: string, width: number, dash: number[] = []) =>
      strokeRoute(c, points, span, terrain, ink, width, dash)

    // These are clearance limits from the live berth directory. The upper
    // aperture of a deep drop shaft is offset from the receiving deck.
    const world = worldFor(t.setup)
    if (world?.port && map && Math.abs(ship[1] - floor) <= maxRange) {
      c.save()
      c.font = fs + 'px "IBM Plex Mono",monospace'
      c.textAlign = 'center'
      for (const stand of activeStands(world)) {
        const { x, z, deck, capital, id, radius } = stand
        const u = capital?.u ?? radius,
          v = capital?.v ?? radius
        if (Math.hypot(ship[0] - x, ship[2] - z) + Math.hypot(u, v) > maxRange) continue
        const y = apronDatum + deck
        const center = project([x, y, z])
        if (
          center.x < -factor * u * 2 ||
          center.x > w + factor * u * 2 ||
          center.y < -factor * v * 2 ||
          center.y > h + factor * v * 2
        )
          continue
        const active = t.setup.stand?.split('-')[0] === id
        if (!active && !capital && terrain?.hidden(center)) continue
        const ink = active ? '#ffda93' : '#94d7da'
        const cut = Math.min(u, v) * 0.27
        const upper = stand.type === 'upper'
        const outline = upper ? Array.from({length:32},(_,i)=>[
          Math.cos(i*Math.PI/16)*radius, Math.sin(i*Math.PI/16)*radius,
        ]) : [
          [-u + cut, -v],
          [u - cut, -v],
          [u, -v + cut],
          [u, v - cut],
          [u - cut, v],
          [-u + cut, v],
          [-u, v - cut],
          [-u, -v + cut],
        ]
        const corners = (level: number) => outline.map(([a, b]) => project([x + a, level, z + b]))
        const floor = corners(y)
        c.beginPath()
        c.moveTo(floor[0].x, floor[0].y)
        for (const p of floor) c.lineTo(p.x, p.y)
        c.closePath()
        c.fillStyle = active ? '#ffcc7618' : '#5ab9a619'
        c.fill()
        c.lineWidth = 1
        c.strokeStyle = ink + 'bc'
        c.stroke()
        if (capital) {
          const opening = corners(apronDatum + capital.roof)
          for (let i = 0; i < floor.length; i++) line(floor[i], opening[i], ink + '64', 0.9)
          route([...opening, opening[0]], ink + 'ae', 1.1)
        }
        if (upper && factor * radius > 39) {
          const mark = (u: number, v: number) => {
            const [dx, dz] = deckOffset(world.theme, u, v)
            return project([x + dx, y, z + dz])
          }
          for (let i = 0; i < stand.ordinal; i++) {
            const v = 28.82 + 6.52 * i
            line(mark(-9.68,v),mark(9.68,v),ink,1.5)
          }
          for (const hand of [-1,1]) {
            line(mark(0,-34.45),mark(hand*18.9,-24.25),ink,1.5)
            line(mark(hand*33.74,-15.8),mark(hand*33.74,15.8),ink)
            if (active) {
              for (let i = 0; i < 5; i++) {
                const v = 174.5 - 11.74*i
                line(mark(hand*(24.2-i*1.721),v+4),mark(hand*2,v-4.36),ink+'c4',1.2)
              }
            }
          }
        }
        if (!active || (!upper && !plot)) {
          if (factor * u > 12) {
            c.fillStyle = ink
            c.fillText(id, center.x, center.y + fs * 0.34)
          } else {
            line({ ...center, x: center.x - 2 }, { ...center, x: center.x + 2 }, ink)
            line({ ...center, y: center.y - 2 }, { ...center, y: center.y + 2 }, ink)
          }
        }
      }
      c.restore()
    }
    const points = coast.map((k) => project(k.p))
    const coastVisible = coast.filter((k) => mag(sub(k.p, ship)) < maxRange)
    route(
      trace(coastVisible, project, now),
      course ? palette.drift : palette.coast,
      course ? 1 : 1.5,
      course ? [2, 6] : [],
    )
    if (course && plot) {
      const branch = Math.min(course.points.length - 1, Math.max(0, plot.focus))
      const a = course.nodes[branch].p,
        b = course.nodes[branch + 1].p
      if (manipulating && !compact) dimensionGrid(c, project, a, b, grid, factor, fs)
      if (plot.path.points[branch].velocity) {
        // A fixed tangent is independent of waypoint position. Render its
        // signed direction so it remains intelligible after orbiting.
        const offset = project(add(b, course.nodes[branch + 1].v))
        const center = project(b)
        const dx = offset.x - center.x,
          dy = offset.y - center.y
        const size = Math.hypot(dx, dy)
        if (size > 0.001) {
          c.save()
          c.translate(center.x, center.y)
          c.rotate(Math.atan2(dy, dx))
          c.strokeStyle = '#ffcc87'
          c.lineWidth = 1.45
          const end = clamp(size * 2, 33, 63)
          c.beginPath()
          c.moveTo(12, 0)
          c.lineTo(end, 0)
          c.moveTo(end - 6, -3)
          c.lineTo(end, 0)
          c.lineTo(end - 6, 3)
          c.stroke()
          c.restore()
        }
      }
      const planned = trace(trajectory(course.nodes), project, now)
      route(planned, palette.pathHalo, 4)
      route(planned, risky ? palette.request : palette.path, 1.65, risky ? [6, 5] : [])
    }
    if (track?.planned?.length) {
      const computed = trace(track.planned, project, now, windows(forecast?.maneuver, track))
      // A successful solution often lies within a stroke of the request.
      // Showing both curves in that case creates a flickering dashed line.
      if (risky || !course || (report?.worstError ?? 0) * factor > 2.4) {
        route(computed, risky ? palette.hazard : palette.trial, 1.33, risky ? [] : [6, 5])
        if (risky && computed.length > 1) {
          const tail = computed.at(-1)!
          ring(tail, 5, palette.hazard)
          if (Math.hypot(tail.x - project(ship).x, tail.y - project(ship).y) > 72) {
            c.save()
            c.fillStyle = '#ffac8d'
            c.font = fs + 'px "IBM Plex Mono",monospace'
            c.fillText('TRIAL', tail.x + 10, tail.y + fs * 0.4)
            c.restore()
          }
        }
      }
      c.save()
      if (risky) c.globalAlpha *= .53
      strokeRoute(c, computed, span, terrain, risky ? palette.hazard : palette.thrust, 5.6, [], 1)
      c.restore()
      strokeRoute(c, computed, span, terrain, palette.retro, 5.6, [], -1)
    }
    const sky = local(t.craft.state.position_m)
    const chart = frame.basis(t)
    const rotation = [
      chart.project(sky.east),
      chart.project(sky.up),
      scale(chart.project(sky.north), -1),
    ]
    const p = project(ship)
    const base = project([ship[0], map ? floor : level, ship[2]])
    c.save()
    route([p,base], '#9ed7e7b0', 1, [2, 4])
    if (!terrain?.hidden(base)) ring(base, 4, '#8ce1dd')
    c.restore()
    const hull = clamp(scan.markerM * factor, clamp(size*.045,21,48), Math.max(size*.086,24))
    // A zoomed-in pilot still needs a bearing to the target and the next
    // gate. Clip their pennants to the clear area around the live ship.
    const direction=(at:Point, label:string, color:string)=>{
      const x=at.x-w/2,y=at.y-h/2
      const reach=Math.max(Math.abs(x)/Math.max(w/2-94,w*.32), Math.abs(y)/Math.max(h/2-152,h*.21))
      if(reach<=1.04)return
      c.save()
      c.translate(w/2+x/reach,h/2+y/reach)
      c.fillStyle=c.strokeStyle=color
      c.font='500 '+fs+'px "IBM Plex Mono",monospace'
      c.textAlign=x>=0?'right':'left'
      c.fillText(label,x>=0?-14:14,4)
      c.rotate(Math.atan2(y,x))
      c.beginPath();c.moveTo(-4,-5);c.lineTo(5,0);c.lineTo(-4,5);c.lineWidth=2;c.stroke()
      c.restore()
    }
    const objective=contact(t)
    if(activePoint)direction(project(activePoint),'WP '+((plot?.focus??0)+1),'#ffdb9b')
    if(kind==='inertial'&&objective?.kind==='station'){
      const z=project(add(ship,chart.project(sub(t.station.state.position_m,t.craft.state.position_m))))
      ring(z,7,'#9dfaff')
      c.fillStyle='#9dfaff';c.font=fs+'px "IBM Plex Mono",monospace';c.fillText('MERIDIAN',z.x+12,z.y+4)
      direction(z,'MERIDIAN','#9dfaff')
    }
    if (target && mag(sub(ship, target)) <= maxRange) {
      const m = project(target)
      if (kind === 'station') {
        const r = clamp(108 * factor, 12, size * 0.09)
        scan.draw(c, stationRoot, target, project, r, now, true, rotation)
        if (rect.w > 500) {
          c.save()
          c.textAlign = 'center'
          c.font = fs + 'px "IBM Plex Mono",monospace'
          c.fillStyle = '#85e5f1'
          const goal = activePoint && project(activePoint)
          const offset = goal && Math.abs(goal.x - m.x)<64 && Math.abs(goal.y - m.y)<85
          c.fillText('MERIDIAN', m.x+(offset?r+45:0), m.y - r - 16)
          c.restore()
        }
      } else {
        c.save()
        if (terrain?.hidden(m)) c.globalAlpha *= .48
        c.translate(m.x, m.y)
        c.strokeStyle = '#ffdc9a'
        c.lineWidth = 1.3
        for (let k = 0; k < 4; k++) {
          c.beginPath()
          c.moveTo(-12, -5)
          c.lineTo(-12, -12)
          c.lineTo(-5, -12)
          c.stroke()
          c.rotate(Math.PI / 2)
        }
        c.restore()
        const stand = surface.stand
        if (stand?.type === 'upper') {
          const label = stand.id+' · '+(apronDatum+stand.deck)+' m ASL'
          if (!activePoint && Math.hypot(m.x-p.x,m.y-p.y)>hull+47 &&
              m.x>0 && m.x<w && m.y>24 && m.y<h) {
            c.save()
            c.font = fs+'px "IBM Plex Mono",monospace'
            c.fillStyle = '#ffdc9a'
            const right = m.x<w/2
            c.textAlign = right?'left':'right'
            c.fillText(label,m.x+(right?17:-17),m.y-16)
            c.restore()
          }
          if (!activePoint) direction(m,label,'#ffdc9a')
        }
      }
      if (track?.closest) {
        const q = project(track.closest.p)
        line(q, m, '#ffcd83ab')
        ring(q, 3, '#ffcd83')
      }
    }
    // Ghost the current drift separately from the nose. The tail uses
    // logarithmic visual length so both a slow close and a high-speed
    // crossing retain a usable direction cue at any zoom.
    const raw=frame.velocity(t), speed=mag(raw)
    const drift=project(add(ship,raw))
    const ux=drift.x-p.x,uy=drift.y-p.y
    const distance=Math.hypot(ux,uy)
    if(speed>.35&&distance>factor*speed*.08){
      const extent=hull+clamp(24*Math.log1p(speed),27,102)
      c.save()
      c.translate(p.x,p.y);c.rotate(Math.atan2(uy,ux))
      c.lineWidth=1.3;c.strokeStyle='#82d4ffca'
      c.setLineDash([3,4]);c.beginPath();c.moveTo(hull*.6,0);c.lineTo(extent-6,0);c.stroke()
      c.setLineDash([]);c.beginPath();c.arc(extent,0,5.4,0,2*Math.PI)
      c.moveTo(extent+5.4,0);c.lineTo(extent+11,0)
      for(const side of [-1,1]){c.moveTo(extent,side*5.4);c.lineTo(extent,side*11)}
      c.stroke();c.restore()
    }
    const axes = shipAxes(t, frame.basis(t))
    const endpoint = (v: Triple, metres: number) => project(add(ship, scale(v, metres / factor)))
    scan.draw(c, shipRoot, ship, project, hull, now, false, rotation)
    const tip = endpoint(axes.nose, hull + 18)
    const pitch = Math.atan2(tip.y - p.y, tip.x - p.x)
    const r = endpoint(axes.right, hull * 0.86),
      l = endpoint(axes.right, -hull * 0.86)
    line(r, l, '#d9faff91', 1.15)
    line(p, endpoint(axes.roof, hull * 0.86), '#ffc783bd', 1.55)
    line(p, tip, '#d4ffffd6', 1.22)
    c.save()
    c.translate(tip.x, tip.y)
    c.rotate(pitch)
    c.fillStyle = '#d4fffe'
    c.beginPath()
    c.moveTo(8, 0)
    c.lineTo(-4, -4)
    c.lineTo(-1.5, 0)
    c.lineTo(-4, 4)
    c.closePath()
    c.fill()
    c.restore()
    if (course) onChart(c, project, course, now, level, true, plot, left, top, rect.w-(rect.right??0),
      {ground:geometry,relief:terrain,palette})
    if (rect.h > 360 && w>620) scaleAndAxes(c,{...rect,x:14,w:w-30},az,el,grid,factor,level,fs,w<960?136:80)
    if (terrain && w > 620 && h > 420) {
      const y = h - (w < 960 ? 155 : 98)
      c.save()
      c.font = fs + 'px "IBM Plex Mono",monospace'
      c.shadowColor = '#021319'
      c.shadowBlur = 4
      c.textAlign = 'left'
      c.fillStyle = palette.legend
      const spacing = pretty(terrain.interval, terrain.interval < 1 ? 1 : 0) + ' m'
      const label = map?.sea !== undefined && !map.base.east.length ? 'Mean sea level' :
        el < .001 ? 'Section · '+spacing : spacing + ' contours'
      c.fillText(label, 126, y)
      if (el > .001 && map?.sea === undefined && span < 18_000) {
        const x = 150 + c.measureText(label).width
        c.fillStyle = palette.gentleChip
        c.fillRect(x, y - fs*.67, fs*.65, fs*.65)
        c.fillStyle = palette.gentleText
        c.fillText('Gentle slope', x + fs + 2, y)
      }
      c.restore()
    }
    c.canvas.dataset.origin = [p.x,p.y].map(n=>n.toFixed(3)).join(',')
    c.canvas.dataset.ownship = ship.join(',')
    c.canvas.dataset.mpp = String(1/factor)
    const aim = track?.node ?? ship
    const tips = track?.axes.map((u) => project(add(aim, scale(u, span * 0.14))))
    return { chart: geometry, points, aim: project(aim), tips }
  }
  return { draw, down, move, up, zoom, recenter: view.recenter, dispose: relief.dispose }
}
