export type Binding<A> = {
  control: string
  action: A
  mode: 'press' | 'hold' | 'analog'
  priority?: number
  deadZone?: number
}
type Listener<A> = Binding<A> & { emit: (action: A, value: number) => void }

// One router per input surface. Views register scoped bindings. Scene camera
// plugins and normal form events keep their ordinary Babylon and DOM owners.
export function inputContexts<A = string>(target: Window) {
  const life = new AbortController()
  const bindings = new Set<Listener<A>>()
  const held = new Map<string, { owner: Listener<A>; value: number }>()
  const blocked = new Set<string>()
  const { document } = target
  function release(control: string, lost = false) {
    const key = held.get(control)
    if (!key) return
    held.delete(control)
    if (lost && key.owner.mode === 'analog') blocked.add(control)
    if (key.owner.mode !== 'press') key.owner.emit(key.owner.action, 0)
  }
  function neutral() {
    for (const control of [...held.keys()]) release(control, true)
  }
  function consumed(element: EventTarget | null) {
    return (
      document.hidden ||
      document.querySelector('dialog[open],[aria-modal="true"]:not([hidden])') ||
      (element instanceof Element &&
        element.closest(
          'input,textarea,select,button,[contenteditable]:not([contenteditable=false]),[draggable=true],[data-input-capture]',
        ))
    )
  }
  function owner(control: string, analog: boolean) {
    let result: Listener<A> | undefined
    for (const b of bindings)
      if (
        control === b.control &&
        analog === (b.mode === 'analog') &&
        (!result || (result.priority ?? 0) <= (b.priority ?? 0))
      )
        result = b
    return result
  }
  const options = { signal: life.signal }
  target.addEventListener(
    'keydown',
    (event) => {
      if (
        event.defaultPrevented ||
        event.isComposing ||
        event.altKey ||
        event.metaKey ||
        event.ctrlKey ||
        consumed(event.target)
      )
        return
      const binding = owner(event.code, false)
      if (!binding) return
      event.preventDefault()
      if (event.repeat || held.has(event.code)) return
      held.set(event.code, { owner: binding, value: 1 })
      binding.emit(binding.action, 1)
    },
    options,
  )
  target.addEventListener('keyup', (event) => release(event.code), options)
  for (const event of ['blur', 'pagehide', 'gamepaddisconnected', 'pointercancel'])
    target.addEventListener(event, neutral, options)
  document.addEventListener('visibilitychange', neutral, options)
  document.addEventListener('freeze', neutral, options)
  document.addEventListener(
    'focusin',
    (e) => {
      if (consumed(e.target)) neutral()
    },
    options,
  )
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (consumed(e.target)) neutral()
    },
    options,
  )
  return {
    bind(map: readonly Binding<A>[], emit: Listener<A>['emit'], signal?: AbortSignal) {
      const active = signal ? AbortSignal.any([signal, life.signal]) : life.signal
      active.throwIfAborted()
      const installed = map.map((b) => {
        const z = b.deadZone ?? 0.12
        if (!b.control || !Number.isFinite(z) || z < 0 || z >= 1 || !Number.isFinite(b.priority ?? 0))
          throw Error('Invalid input binding')
        return { ...b, emit }
      })
      for (const b of installed) bindings.add(b)
      for (const [control, { owner: b }] of held)
        if (owner(control, b.mode === 'analog') !== b) release(control, true)
      function dispose() {
        active.removeEventListener('abort', dispose)
        for (const b of installed) {
          bindings.delete(b)
          if (held.get(b.control)?.owner === b) release(b.control, true)
          if (!owner(b.control, true)) blocked.delete(b.control)
        }
      }
      active.addEventListener('abort', dispose, { once: true })
      return dispose
    },
    axis(control: string, value: number) {
      const b = owner(control, true)
      if (!b) return false
      if (!Number.isFinite(value) || consumed(document.activeElement)) {
        release(control, true)
        blocked.add(control)
        return false
      }
      const z = b.deadZone ?? 0.12
      if (Math.abs(value) <= z) {
        blocked.delete(control)
        release(control)
        return true
      }
      if (blocked.has(control)) return false
      const amount = (Math.sign(value) * (Math.min(Math.abs(value), 1) - z)) / (1 - z)
      if (held.get(control)?.value !== amount) {
        held.set(control, { owner: b, value: amount })
        b.emit(b.action, amount)
      }
      return true
    },
    neutral,
    get held() {
      return held.size
    },
    get count() {
      return bindings.size
    },
    dispose() {
      life.abort()
      blocked.clear()
    },
  }
}
