import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { basename, dirname, join } from 'node:path'
import type { Plugin } from 'vite'
import { unpack } from 'raysynapse/dist/shaders.js'

// Gravity's browser port of RaySynapse v0.1.0-alpha.14 (db56dccc).
// Keep a small reviewable fork against the released Emscripten build. No
// postinstall, edits to node_modules, globals or GPU prototype interception.
// The three entry points below belong to a *single* module instance. Fail
// closed if upgrading the SDK changes the generated WebGPU ABI.
const files: Record<string, string> = {
  'renderer.js': 'd3a5846f5f1400b381dffdafeed88b6cc5275f32a76d14a08e95cdcf06589c30',
  'native.js': 'ecf15cbbbfb0f276def87a6e05f9dc642dcd2691b432f3996835daa52c2e860f',
  'raysynapse.js': 'ae982f73f09d90be3acf4ffea42049704a771cfa73662a754667011f9153887d',
}

export function flightSource(file: string, source: string) {
  if (createHash('sha256').update(source).digest('hex') !== files[file])
    throw Error('Review the RaySynapse port before changing ' + file)
  const edit = (old: string, replacement: string) => {
    if (!source.includes(old) || source.indexOf(old) !== source.lastIndexOf(old))
      throw Error('Missing or ambiguous RaySynapse hook in ' + file + ' at ' + old)
    source = source.replace(old, () => replacement)
  }
  if (file === 'renderer.js') {
    // The caller owns device recovery and destruction. Stage, the native
    // pipeline, its uploads, surface and all views are still owned by RS.
    edit('const known = { canvas: true,', 'const known = { gravity: true, canvas: true,')
    edit('started = await takeDevice();', 'started = options.gravity ?? await takeDevice();')
    edit("Native.create(started.device, canvas, options.animation !== 'cpu', assetBase)",
      "Native.create(started.device, canvas, options.animation !== 'cpu', assetBase, options.gravity)")
    edit('started?.device.destroy();', 'if (!options.gravity) started?.device.destroy();')
    edit('this.device = started.device;', 'this.device = started.device; this.gravity = options.gravity;')
    edit('this.device.destroy();', 'if (!this.gravity) this.device.destroy();')
    // A shared device can survive many flight mounts. Its lost promise
    // cannot unsubscribe a callback, so install one per device, outside
    // the constructor's closure. Each renderer can detach synchronously,
    // even while its final GPU submission is still draining.
    edit('const owners = new WeakMap();', `const owners = new WeakMap();
const losses = new WeakMap();
function lossEvents(device) {
    let events = losses.get(device);
    if (!events) {
        events = new EventTarget();
        losses.set(device, events);
        void device.lost.then(info => {
            losses.delete(device);
            events.dispatchEvent(new CustomEvent('lost', { detail: info }));
        });
    }
    return events;
}`)
    edit('    #disposed = false;', '    #disposed = false;\n    #detachDevice;\n    #detachSignal;')
    edit('void started.device.lost.then((info) => {', `const losses = lossEvents(started.device);
        const watch = this.gravity ? { errors: [], lost: null } : null;
        if (watch) native.memory.gravityWatch = watch;
        const unavailable = ({ detail: info }) => {
            if (watch) watch.lost = [info.reason || 'unknown', info.message || ''];`)
    edit("        });\n        started.device.addEventListener('uncapturederror', (event) => this.#report(",
      `        };
        const invalid = (event) => {
            if (watch && watch.errors.length < 32) watch.errors.push(event.error.message);
            this.#report(`)
    edit('${event.error.message}`)));', '${event.error.message}`));' + `
        };
        losses.addEventListener('lost', unavailable);
        started.device.addEventListener('uncapturederror', invalid);
        this.#detachDevice = () => {
            losses.removeEventListener('lost', unavailable);
            started.device.removeEventListener('uncapturederror', invalid);
        };`)
    edit("signal?.addEventListener('abort', () => void renderer.dispose(), { once: true });",
      `if (signal) {
                const dispose = () => void renderer.dispose();
                signal.addEventListener('abort', dispose, { once: true });
                renderer.#detachSignal = () => signal.removeEventListener('abort', dispose);
            }`)
    edit('            ending.ending = true;\n            if (renderer)',
      "            signal?.removeEventListener('abort', abort);\n            ending.ending = true;\n            if (renderer)")
    edit('this.#disposed = true;', `this.#disposed = true;
        this.#detachDevice();
        this.#detachSignal?.();
        this.#detachDevice = this.#detachSignal = null;`)
    // An authoritative flight shot still honours explicit camera cuts.
    edit("native.run('draw', this.#width, this.#height, cut, this.camera._shot)",
      "native.run('draw', this.#width, this.#height, cut, this.gravity?.shot ?? this.camera._shot)")
    // Select the view independently of shadow quality. The host provides
    // visibility from its planetary survey and moving contact maps.
    edit("index('TemporalScale', preset.scale), index('TemporalHistory', preset.history)",
      "index('TemporalScale', this.gravity?.reconstruction ?? preset.scale), index('TemporalHistory', this.gravity ? 'output' : preset.history)")
    edit('    #select() {', '    selectFlightView() { this.#select(); }\n    #select() {')
  } else if (file === 'native.js') {
    edit('static async create(device, canvas, gpuAnimation, base)', 'static async create(device, canvas, gpuAnimation, base, gravity)')
    edit("                    this.call('writeShader', name, text);",
      "                    this.call('writeShader', name, this.#module.gravity?.shader(name, text) ?? text);")
    edit('{ preinitializedWebGPUDevice: device }', '{ preinitializedWebGPUDevice: device, gravity }')
  } else {
    // The Wasm helper normally installs another permanent device listener
    // and replaces three GPUDevice methods to shorten diagnostics. Borrowed
    // devices keep the host methods. Read the same bounded native error
    // queue and loss tuple from this renderer's own module instead.
    for (const hook of ['engine_gpu_watch', 'engine_gpu_brief'])
      edit(hook + ':function(){', hook + ':function(){if(Module.gravity)return;')
    for (const key of ['errors', 'lost'])
      edit('Module.preinitializedWebGPUDevice?.engineWatch?.' + key,
        '(Module.gravity?Module.gravityWatch:Module.preinitializedWebGPUDevice?.engineWatch)?.' + key)
    // Retain the SDK's own layout for each physical resolve. Only this
    // Wasm instance sees the optional specialized WebGPU pipelines.
    edit('a=Y(a).createShaderModule(b);',
      'a=Y(a).createShaderModule(b);Module.gravity?.resolves?.module(a,b.code);')
    edit('Y(a).createRenderPipelineAsync(c).then(e=>{',
      'Y(a).createRenderPipelineAsync(c).then(e=>{Module.gravity?.resolves?.track(c,e);')
    edit('b=c.createRenderPipeline(b);',
      'const program=c.createRenderPipeline(b);b=Module.gravity?.resolves?.track(b,program)??program;')
    edit('wgpuRenderPassEncoderSetPipeline:(a,b)=>{Y(a).setPipeline(Y(b))}',
      'wgpuRenderPassEncoderSetPipeline:(a,b)=>{const p=Y(b);Y(a).setPipeline(Module.gravity?.resolves?.select(Module.preinitializedWebGPUDevice,p)??p)}')
    // Emdawn: ScenePass::writeFrame and the camera pass in webgpu/transport.cpp.
    // Observe *only* the CPU upload of Constants. No mapped buffers or readback.
    edit('Y(a).writeBuffer(Y(b),c,q.subarray(d,d+e),0,e)',
      'const dest=Y(b);Y(a).writeBuffer(dest,c,q.subarray(d,d+e),0,e);' +
      'if(Module.gravity && dest.label==="Frame constants")Module.gravity.constants(q,d,e)')
    // Pair the native camera with the planet that it reads. Other
    // command buffers (initialisation, clears, queries) are independent.
    // Flight replay tools read the finished picture before presentation.
    edit('a.configure(c)},wgpuSurfaceGetCurrentTexture',
      'if(Module.gravity)c.usage|=GPUTextureUsage.COPY_SRC;a.configure(c)},wgpuSurfaceGetCurrentTexture')
    edit('b=b.finish();', 'const encoder=b;b=b.finish();Module.gravity?.finished(encoder,b);')
    edit('a.submit(b)}', 'Module.gravity?Module.gravity.submit(a,b):a.submit(b)}')
    edit('b=d.beginRenderPass(b);',
      'b=Module.gravity && (b.label==="Opaque and transparent"||b.label==="Opaque")' +
      '?Module.gravity.camera(d,b):d.beginRenderPass(b);')
  }
  return source
}

export function raySynapse(): Plugin {
  const require = createRequire(import.meta.url)
  const pkg = dirname(require.resolve('raysynapse/package.json'))
  const dist = join(pkg, 'dist')
  const pyramid = 'virtual:raysynapse-depth'
  return {
    name: 'flight:raysynapse',
    enforce: 'pre',
    resolveId(id) {
      if (id === pyramid) return '\0' + pyramid
    },
    load(id) {
      if (id === '\0' + pyramid) {
        // Use the installed Slang output verbatim. Do not ship a second
        // copy of the base pack just to unpack these two compute stages.
        const pack = (file: string) => JSON.parse(readFileSync(join(dist, 'shaders', file + '.json'), 'utf8'))
        const programs = new Map(unpack(pack('hidden'), pack('base')))
        const first = programs.get('depth-pyramid.wgsl'), reduce = programs.get('depth-pyramid-reduce.wgsl')
        if (!first || !reduce) throw Error('Review the RaySynapse visibility shader pack')
        return 'export const first = ' + JSON.stringify(first) + ', reduce = ' + JSON.stringify(reduce)
      }
      const path = id.split('?', 1)[0]
      if (dirname(path) === dist && Object.hasOwn(files, basename(path)))
        return flightSource(basename(path), readFileSync(path, 'utf8'))
    },
    generateBundle() {
      const notices = ['LICENSE', 'NOTICES.md', ...readdirSync(join(pkg, 'licenses')).sort().map(name => 'licenses/' + name)]
      this.emitFile({
        type: 'asset', fileName: 'raysynapse-notices.txt',
        source: notices.map(name => name + '\n\n' + readFileSync(join(pkg, name), 'utf8')).join('\n\n') +
          '\n\nmeshoptimizer\n\n' + readFileSync(join(dirname(require.resolve('meshoptimizer')), 'LICENSE.md'), 'utf8'),
      })
    },
  }
}
