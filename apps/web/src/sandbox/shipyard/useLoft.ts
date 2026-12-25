import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from 'react'
import { resolveHull, type HullShape } from '../vessel/shape'
import {
  adjust,
  editable,
  fingerprint,
  isLocal,
  nearest,
  scaleOf,
  smoothSection,
  stations,
  type Field,
} from './model'

type Read = (x: number, y: number) => number
type Start = (target: Element, x: number, y: number, value: number) => Read
type Drag = { field: Field; i: number; id: number; read: Read }
type Keys = { field: Field; i: number; key: string }
const same = (a: HullShape, b: HullShape) => fingerprint(a) === fingerprint(b)
const stock = resolveHull()
// Imported profiles occasionally lack an editable body station. Preview
// samples stay virtual until a local adjustment, so stock reset, history and
// global edits continue to round-trip the exact canonical section list.
function update(raw: HullShape, i: number, field: Field, target: number) {
  const base = isLocal(field) ? editable(raw) : raw
  const changed = adjust(base, i, field, target)
  return changed === base ? raw : changed
}

/** The preview is local to the drawing. Only a completed gesture notifies
 * the host. Keep that boundary synchronous, including down/up in one frame.
 */
export function useLoft(value: HullShape | undefined, change: (s: HullShape) => void) {
  const incoming = useMemo(() => resolveHull(value), [value])
  const saved = useRef(incoming),
    preview = useRef(incoming)
  const [draft, render] = useState(incoming)
  const shape = useMemo(() => editable(draft), [draft])
  const [pick, choose] = useState(0)
  const index = nearest(shape, pick)
  const list = stations(shape),
    ordinal = list.indexOf(index)
  const [active, mark] = useState<Field>()
  const before = useRef<HullShape[]>([]),
    after = useRef<HullShape[]>([])
  const gesture = useRef<Drag | Keys | undefined>(undefined)

  function show(next: HullShape) {
    preview.current = next
    render(next)
  }
  function discard() {
    gesture.current = undefined
    mark(undefined)
    show(saved.current)
  }
  function send(next: HullShape) {
    saved.current = next
    show(next)
    // The caller receives an independent copy, never an undo snapshot.
    change(resolveHull(next))
  }
  function commit(next: HullShape) {
    gesture.current = undefined
    mark(undefined)
    if (same(next, saved.current)) {
      show(saved.current)
      return
    }
    before.current.push(saved.current)
    if (before.current.length > 40) before.current.shift()
    after.current = []
    send(next)
  }
  function travel(forward: boolean) {
    if (gesture.current) return
    const next = (forward ? after : before).current.pop()
    if (!next) return
    ;(forward ? before : after).current.push(saved.current)
    send(next)
  }
  const incomingID = fingerprint(incoming)
  useLayoutEffect(() => {
    if (same(saved.current, incoming)) return
    saved.current = incoming
    before.current = []
    after.current = []
    discard()
  }, [incomingID])
  useLayoutEffect(() => {
    const abort = () => {
      if (gesture.current) discard()
    }
    const hidden = () => {
      if (document.hidden) abort()
    }
    window.addEventListener('blur', abort)
    document.addEventListener('visibilitychange', hidden)
    return () => {
      window.removeEventListener('blur', abort)
      document.removeEventListener('visibilitychange', hidden)
    }
  }, [])

  function select(i: number) {
    const q = shape.sections[i]
    if (q) choose(q.x)
  }
  function scroll(direction: number) {
    select(list[(ordinal + direction + list.length) % list.length])
  }
  function move(e: PointerEvent<Element>) {
    const a = gesture.current
    if (!a || !('id' in a) || a.id !== e.pointerId) return
    const next = update(saved.current, a.i, a.field, a.read(e.clientX, e.clientY))
    show(next)
  }
  function finish(e: PointerEvent<Element>) {
    const a = gesture.current
    if (!a || !('id' in a) || a.id !== e.pointerId) return
    move(e)
    commit(preview.current)
  }
  function cancel(e: PointerEvent<Element>) {
    const a = gesture.current
    if (a && 'id' in a && a.id === e.pointerId) discard()
  }
  function bind(field: Field, i: number, start: Start) {
    return {
      onFocus: () => select(i),
      onPointerDown: (e: PointerEvent<Element>) => {
        if (!e.isPrimary || e.button !== 0 || gesture.current) return
        e.preventDefault()
        e.stopPropagation()
        const el = e.currentTarget as HTMLElement | SVGElement
        el.focus({ preventScroll: true })
        el.setPointerCapture(e.pointerId)
        select(i)
        const current = scaleOf(shape, i, field).value
        gesture.current = { field, i, id: e.pointerId, read: start(el, e.clientX, e.clientY, current) }
        mark(field)
        move(e)
      },
      onPointerMove: move,
      onPointerUp: finish,
      onLostPointerCapture: cancel,
      onPointerCancel: cancel,
      onKeyDown: (e: KeyboardEvent<Element>) => {
        if (e.ctrlKey || e.metaKey || e.altKey) return
        const { min, max, value: v, step } = scaleOf(editable(preview.current), i, field)
        const delta = e.shiftKey ? 10 : 1
        const changes: Record<string, number> = {
          ArrowUp: v + step * delta,
          ArrowRight: v + step * delta,
          ArrowDown: v - step * delta,
          ArrowLeft: v - step * delta,
          Home: min,
          End: max,
          PageUp: v + 10 * step,
          PageDown: v - 10 * step,
        }
        if (!Object.hasOwn(changes, e.key)) return
        e.preventDefault()
        e.stopPropagation()
        const a = gesture.current
        if (a && (!('key' in a) || a.i !== i || a.field !== field || e.key !== a.key)) return
        gesture.current = { field, i, key: e.key }
        mark(field)
        show(update(preview.current, i, field, changes[e.key]))
      },
      onKeyUp: (e: KeyboardEvent<Element>) => {
        const a = gesture.current
        if (!a || !('key' in a) || a.key !== e.key) return
        e.stopPropagation()
        commit(preview.current)
      },
      onBlur: () => {
        const a = gesture.current
        if (a && 'key' in a) commit(preview.current)
      },
    }
  }
  function shortcuts(e: KeyboardEvent<HTMLElement>) {
    const key = e.key.toLowerCase()
    if (key === 'escape' && gesture.current) {
      e.preventDefault()
      e.stopPropagation()
      discard()
    } else if ((e.metaKey || e.ctrlKey) && (key === 'z' || key === 'y')) {
      e.preventDefault()
      e.stopPropagation()
      if (!e.repeat) travel(key === 'y' || e.shiftKey)
    }
  }
  return {
    shape,
    index,
    list,
    ordinal,
    active,
    bind,
    shortcuts,
    scroll,
    canUndo: before.current.length > 0,
    canRedo: after.current.length > 0,
    isStock: same(stock, shape),
    undo: () => travel(false),
    redo: () => travel(true),
    reset: () => commit(resolveHull()),
    smooth: () => commit(smoothSection(shape, index)),
  }
}
export type Editor = ReturnType<typeof useLoft>
