import { useId } from 'react'
import { drives } from '../vessel/drives'
import { fin, wing } from '../vessel/outfit'
import { clamp, defaultHull, pressureBody, type HullShape, type HullSection } from '../vessel/shape'
import type { Skin } from '../vessel/skin'
import { format, label, scaleOf, type Field, type View } from './model'
import type { Editor } from './useLoft'

type Point = [number, number]
const cx = 155,
  cy = 107
const signs = [-1, 1]
const path = (pts: Point[], closed = true) =>
  'M' + pts.map(([x, y]) => x.toFixed(3) + ' ' + y.toFixed(3)).join('L') + (closed ? 'Z' : '')
const trace = (n: number, at: (t: number) => Point) =>
  Array.from({ length: n + 1 }, (_, i) => at(i / n))

// Work in metres, projecting +X towards the bow. Sample the same finished
// loft, wing skin and rudder as the flight mesh. The nozzle housings behind
// the controls are simplified to keep the station drawing readable.
function hull(shape: HullShape, side: boolean) {
  const body = pressureBody(shape)
  const samples = [
    ...new Set([
      ...shape.sections.map((s) => s.x),
      ...Array.from({ length: 135 }, (_, i) => -9.32 + (21.203 * i) / 134),
    ]),
  ]
    .sort((a, b) => a - b)
    .map(body)
  const edge = (s: number) =>
    samples.map((q): Point => [q.x, side ? q.center + (s * q.height) / 2 : (s * q.width) / 2])
  return path([...edge(1), ...edge(-1).reverse()])
}
function cross(q: HullSection) {
  const power = (a: number) => Math.sign(a) * Math.abs(a) ** (2 / q.curvature)
  return path(
    trace(120, (t) => [
      (q.width / 2) * power(Math.cos(2 * Math.PI * t)),
      q.center + (q.height / 2) * power(Math.sin(2 * Math.PI * t)),
    ]),
  )
}
function foil(fn: Skin, side: boolean) {
  const at = (u: number, v: number): Point => {
    const [x, y, z] = fn(u, v)
    return [x, side ? y : z]
  }
  const chord = (u: number) => trace(26, (v) => at(u, v))
  return path([...chord(0), ...chord(1).reverse()])
}
function Fittings({ shape, side }: { shape: HullShape; side: boolean }) {
  return (
    <>
      {!side &&
        signs.map((s) => {
          const top = wing(s, 1, shape)
          return (
            <g key={s}>
              <path className="loft-foil" d={foil(top, false)} />
              <path
                className="loft-detail"
                d={path(
                  trace(22, (v) => {
                    const [x, , z] = top(0.17, v)
                    return [x, z]
                  }),
                  false,
                )}
              />
            </g>
          )
        })}
      {drives.slice(0, side ? 1 : 3).map(([[x, y, z], r], i) => {
        const datum = side ? y : z
        return (
          <g key={i} transform={'translate(' + x + ' ' + datum + ') scale(' + r + ')'}>
            <path
              className="loft-foil"
              d="M0 -1.1L.3 -1.2L1.2 -1.2L2.2 -1L2.2 1L1.2 1.2L.3 1.2L0 1.1Z"
            />
            <path className="loft-detail" d="M.3 -1.2V1.2M1 -1.2V1.2" />
          </g>
        )
      })}
      {(side ? [1] : signs).map((s) => (
        <g key={s}>
          <path
            className="loft-foil"
            transform={'scale(1 ' + s + ')'}
            d={
              side
                ? 'M-10.45 -1.37C-7.3 -2.35 -2 -1.2 1 0C-2 1.5 -7.3 2.22 -10.45 1.36Z'
                : 'M-10.45 3.01L-10.45 6.04C-2.1 7.64 2.6 2.72 4.57 2.11L-4.23 2.47Z'
            }
          />
          <path className="loft-foil" d={foil(fin(s, 1), side)} />
        </g>
      ))}
    </>
  )
}

type DragAxis = (base: number, dx: number, dy: number) => number
export function Drawing({ editor, view }: { editor: Editor; view: View }) {
  const { shape, index, list, active } = editor
  const side = view === 'side',
    cut = view === 'section'
  const scale = cut ? 23 : side ? 11.6 : 8.65
  const body = pressureBody(shape)
  const section = body(shape.sections[index].x)
  const { x, width, height, center, curvature } = section
  const original = pressureBody(defaultHull)
  const grid = useId()
  const pitch = scale * (cut ? 1 : 2)
  const nose = wing(1, 1, shape)(1, 1)
  const tip = wing(-1, 1, shape)(0.5, 1)
  const box = (q: HullShape) => (cut ? cross(pressureBody(q)(x)) : hull(q, side))
  const ratio = Math.pow(0.5, 1 / curvature)
  const sweepTravel =
    wing(1, 1, { ...shape, wingSweep: 1 })(1, 1)[0] - wing(1, 1, { ...shape, wingSweep: 0 })(1, 1)[0]
  function handle(field: Field, i: number, at: Point, drag: DragAxis, axis: 'x' | 'y' | 'xy') {
    const { value, min, max } = scaleOf(shape, i, field)
    const sectionField = field !== 'span' && field !== 'wingSweep'
    const title =
      (sectionField ? 'Station ' + (list.indexOf(i) + 1) + ' ' : 'Wing ') + label[field].toLowerCase()
    const selected = sectionField && i === index
    const off =
      axis === 'x'
        ? 'M-10 0l3 -2v4zM10 0l-3 -2v4z'
        : axis === 'y'
          ? 'M0 -10l-2 3h4zM0 10l-2 -3h4z'
          : 'M-7 7l.7 -4 3 3zM7 -7l-.7 4 -3 -3z'
    return (
      <g
        key={field + '-' + (sectionField ? i : 'wing')}
        className="loft-handle"
        role="slider"
        tabIndex={0}
        data-pick={selected}
        data-drag={i === index && active === field}
        data-axis={axis}
        data-field={field}
        aria-label={title}
        aria-valuetext={format(shape, field, value)}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-orientation={axis === 'x' ? 'horizontal' : 'vertical'}
        transform={'translate(' + (cx + at[0] * scale) + ' ' + (cy - at[1] * scale) + ')'}
        {...editor.bind(field, i, (el, x, y, base) => {
          const ctm = (el as SVGGraphicsElement).getScreenCTM()
          const k = scale * (ctm ? Math.hypot(ctm.a, ctm.b) : 1)
          return (u, v) => drag(base, (u - x) / k, (y - v) / k)
        })}
      >
        <title>{title + ' · ' + format(shape, field, value)}</title>
        <circle r={10} fill="transparent" />
        <path className="loft-arrows" d={off} fill="currentColor" />
        <circle r={selected ? 4.1 : 3.5} fill="#0b1a20" stroke="currentColor" strokeWidth={1.5} />
        {selected && <circle r="1.6" fill="currentColor" />}
      </g>
    )
  }
  // All stations remain reachable with the stepper. Avoid overlapping drag
  // targets on imported profiles denser than the screen can display.
  let previous = -Infinity
  const visible = list.filter((i) => {
    const xi = shape.sections[i].x
    if (i !== index && scale * Math.min(Math.abs(xi - x), xi - previous) < 17) return false
    previous = xi
    return true
  })
  const field = side ? 'height' : 'width'
  const raise: DragAxis = (v, _, dy) => v + 2 * dy
  const lift: DragAxis = (v, _, dy) => v + dy
  const ruler = cut ? 2 : 4
  return (
    <svg className="loft-plot" viewBox="0 0 310 214" aria-label={view + ' drawing'} role="group">
      <defs>
        <pattern id={grid} width={pitch} height={pitch} x={cx} y={cy} patternUnits="userSpaceOnUse">
          <circle cx={pitch / 2} cy={pitch / 2} r=".84" fill="#365059" />
        </pattern>
      </defs>
      <rect width={310} height={214} fill={'url(#' + grid + ')'} />
      <g
        className="loft-lines"
        transform={'translate(' + cx + ' ' + cy + ') scale(' + scale + ' ' + -scale + ')'}
      >
        {!cut && <Fittings shape={shape} side={side} />}
        <path className="loft-shell" d={box(shape)} />
        {!editor.isStock && (
          <path className="loft-stock" d={cut ? cross(original(x)) : hull(defaultHull, side)} />
        )}
        <path
          className="loft-datum"
          d={
            path(
              [
                [-146 / scale, 0],
                [146 / scale, 0],
              ],
              false,
            ) +
            path(
              [
                [0, -98 / scale],
                [0, 98 / scale],
              ],
              false,
            )
          }
        />
        {cut ? (
          <path
            className="loft-slice"
            d={
              path(
                [
                  [-width / 2, center],
                  [width / 2, center],
                ],
                false,
              ) +
              path(
                [
                  [0, center - height / 2],
                  [0, center + height / 2],
                ],
                false,
              )
            }
          />
        ) : (
          visible.map((i) => {
            const q = body(shape.sections[i].x),
              d = side ? q.center : 0
            return (
              <path
                key={q.x}
                className={i === index ? 'loft-slice' : 'loft-detail'}
                d={path(
                  [
                    [q.x, d - q[field] / 2],
                    [q.x, d + q[field] / 2],
                  ],
                  false,
                )}
              />
            )
          })
        )}
      </g>
      <g className="loft-ruler" transform="translate(11 200)">
        <path
          d={'M0 -4V0H' + ruler * scale + 'v-4'}
          fill="none"
          stroke="currentColor"
          strokeWidth="1"
        />
        <text x={ruler * scale + 6} y={2}>
          {ruler} m
        </text>
      </g>
      {!cut &&
        visible.map((i) => {
          const q = body(shape.sections[i].x)
          return handle(field, i, [q.x, (side ? q.center : 0) + q[field] / 2], raise, 'y')
        })}
      {side && handle('center', index, [x, center], lift, 'y')}
      {view === 'plan' && (
        <>
          {handle('wingSweep', index, [nose[0], nose[2]], (v, dx) => v + dx / sweepTravel, 'x')}
          {handle('span', index, [tip[0], tip[2]], (v, _, dy) => v - 2 * dy, 'y')}
        </>
      )}
      {cut && (
        <>
          {handle('center', index, [0, center], lift, 'y')}
          {handle('width', index, [width / 2, center], (v, dx) => v + 2 * dx, 'x')}
          {handle('height', index, [0, center + height / 2], raise, 'y')}
          {handle(
            'curvature',
            index,
            [(width * ratio) / 2, center + (height * ratio) / 2],
            (_, dx, dy) => Math.log(0.5) / Math.log(clamp(ratio + dx / width + dy / height, 0.4, 0.97)),
            'xy',
          )}
        </>
      )}
    </svg>
  )
}
