// One real browser Worker per saved revision. Import exactly the bytes that
// were hashed here, with a fresh wasm-bindgen instance and Bevy world.
const digest = async (bytes) =>
  Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), (v) =>
    v.toString(16).padStart(2, '0'),
  ).join('')

async function get(filename) {
  const reply = await fetch(new URL(filename, import.meta.url), { cache: 'no-store' })
  if (!reply.ok) throw Error('Missing ' + filename)
  return reply.arrayBuffer()
}

self.onmessage = async ({ data: request }) => {
  try {
    const start = performance.now()
    const [wasm, js] = await Promise.all([get('gravity_bg.wasm'), get('gravity.js')])
    const [binary, binding, input] = await Promise.all([
      digest(wasm),
      digest(js),
      digest(new TextEncoder().encode(request.raw)),
    ])
    const url = URL.createObjectURL(new Blob([js], { type: 'text/javascript' }))
    let api
    try {
      api = await import(url)
    } finally {
      URL.revokeObjectURL(url)
    }
    const linked = performance.now()
    const world = await api.default({ module_or_path: wasm })
    const initialized = performance.now()
    let actual
    try {
      actual = { rows: JSON.parse(api.timer(request.raw)) }
    } catch (error) {
      actual = { error: String(error) }
    }
    const reply = {
      tag: {
        generation: self.name,
        revision: request.revision,
        ticket: request.ticket,
        binary,
        binding,
        input,
      },
      actual,
      load_ms: linked - start,
      init_ms: initialized - linked,
      run_ms: performance.now() - initialized,
      heap_bytes: world.memory.buffer.byteLength,
    }
    if (request.hold) {
      // Deliberately withhold a real computed response until a later build has
      // answered. The caller cancels by invalidating its original generation.
      self.onmessage = () => postMessage(reply)
      postMessage({ ready: reply.tag })
    } else postMessage(reply)
  } catch (error) {
    postMessage({ fatal: String(error) })
  }
}
