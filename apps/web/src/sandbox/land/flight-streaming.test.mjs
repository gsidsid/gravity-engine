// Deterministic stream replays. NullEngine retains the actual geometry and
// material bindings. Simulated completion quotas isolate queue behaviour
// from the speed of the test host. No GPU or frame-rate claims.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import test from "node:test";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine.js";
import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera.js";
import { Scene } from "@babylonjs/core/scene.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { equipment } from "../avionics/vehicle.ts";
import { approachFor, worldFor } from "../simulation/worlds.ts";
import { soilBytes } from "../simulation/survey.ts";
import { chartVelocity } from "./prediction.ts";
import {
  cell,
  corners,
  decode,
  detail,
  quads,
  spacing,
  surveyLevel,
  tileIndices,
} from "./tile.ts";
import { fall } from "./curve.ts";
import { grid as surveyed } from "./field.ts";
import { across, below, chart, insetColumn, insetWidth, width } from "./footing.ts";
import { grain } from "../view/detail.ts";

const loader = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes("/src/sandbox/")) {
      if (name.startsWith("@babylonjs/core/") && !name.endsWith(".js"))
        name += ".js";
      if (/^\.\.?\//.test(name) && !/\.(ts|js|json)$/.test(name)) name += ".ts";
    }
    return next(name, context);
  },
});
const { createTiles } = await import("./tiles.ts");
const { footings } = await import("./footings.ts");
loader.deregister();

const side = quads + 1,
  size = cell * quads,
  count = side * side;
const allowance = 160 * 1024 * 1024;
const rating = equipment("kestrel").airControl.disengageAboveMps;
const key = (t) => [t.level, t.x, t.z].join(":");
const vertexBytes = corners * (2 * 4 + 12 * 4);
const gridBytes = corners * 3 * 4;
const indexBytes = tileIndices().byteLength;

// Shared dyadic points have identical elevations. The three frequencies
// leave non-zero relief at every level and catch insufficient tessellation.
function ridge() {
  const bytes = new Uint8Array(12 + (24 + soilBytes) * count);
  const view = new DataView(bytes.buffer);
  view.setUint32(0, count, true);
  view.setFloat32(4, 80, true);
  view.setFloat32(8, 280, true);
  return (t) => {
    const step = spacing(t.level);
    for (let j = 0, k = 12; j < side; j++)
      for (let i = 0; i < side; i++, k += 4) {
        const x = (t.x * quads + i) * step,
          z = (t.z * quads + j) * step;
        const h =
          180 +
          53 * Math.sin(x * 0.0021 + z * 0.0012) +
          27 * Math.sin(z * 0.0073 + x * 0.003) +
          17 * Math.sin(x * 0.064 + z * 0.035);
        view.setFloat32(k, h, true);
      }
    return decode(bytes, t, () => 0);
  };
}

// Sample a world-fixed point of the *drawn* triangle, including the
// quadratic sag baked into its vertex positions, without camera motion.
function visible(t, x, z) {
  const step = spacing(t.level),
    h = t.heights;
  const u = x / step - t.x * quads,
    v = z / step - t.z * quads;
  const i = Math.min(quads - 1, Math.max(0, Math.floor(u))),
    j = Math.min(quads - 1, Math.max(0, Math.floor(v)));
  const a = u - i,
    b = v - j,
    k = i + j * side;
  const height =
    a + b < 1
      ? h[k] * (1 - a - b) + h[k + 1] * a + h[k + side] * b
      : h[k + 1 + side] * (a + b - 1) +
        h[k + 1] * (1 - b) +
        h[k + side] * (1 - a);
  return height - fall(step) * (a * (1 - a) + b * (1 - b));
}

test("terrain atlas updates only changed rows and rebuilds all rows after context loss", (t) => {
  const engine = new NullEngine(), scene = new Scene(engine);
  const level = surveyLevel(true), span = 2 << level;
  const map = new Float32Array(span * span), writes = [];
  engine.updateTextureData = (_, data, x, y, w, h) => {
    if (y < below) return;
    assert.equal(x, 0);
    assert.equal(w, span);
    assert.equal(data.length, w * h);
    map.set(data, (y - below) * span);
    writes.push(h);
  };
  const atlas = footings(scene, true);
  t.after(() => { atlas.texture.dispose(); scene.dispose(); engine.dispose() });
  const heights = new Float32Array(count);
  const roots = Array.from({ length: 4 }, (_, i) => ({
    level, x: (i & 1) - 1, z: (i >> 1) - 1, heights,
  }));
  const show = (tiles, rows) => {
    writes.length = 0;
    atlas.show(tiles);
    assert.deepEqual(writes, rows);
    const full = chart(tiles.map(({level, x, z, source: [u, v]}) => ({
      level, x, z, slot: (u + v * across) / side,
    })), new Float32Array(map.length));
    assert.deepEqual(map, full);
  };
  let tiles = roots.slice();
  show(tiles, [span]);
  show(tiles, []);
  for (let i = level; i > 0; i--) {
    const parent = tiles[0], children = Array.from({ length: 4 }, (_, k) => ({
      level: i - 1, x: 2 * parent.x + (k & 1), z: 2 * parent.z + (k >> 1), heights,
    }));
    tiles = [...children, ...tiles.slice(1)];
    show(tiles, [1 << i]);
    atlas.release(parent);
    show(tiles, []);
  }
  for (const t of tiles) atlas.release(t);
  map.fill(-1);
  show(tiles, [span]);
  show([], [span]);
  show(roots.slice(1), [span]);
  show(roots, [span]);
});

function replay(t, packets, samples, survey, cold = false, lens = grain, viewport) {
  const half = 1 << surveyLevel(survey?.port), span = half * 2;
  const engine = new NullEngine(),
    scene = new Scene(engine),
    root = new TransformNode("ground", scene);
  const material = new StandardMaterial("terrain", scene);
  const camera = viewport && new FreeCamera("lens", Vector3.Zero(), scene);
  if (camera) {
    camera.fov = viewport.fov;
    t.mock.method(engine, "getRenderingCanvas", () => viewport);
  }
  let now = 1000;
  const clock=t.mock.method(performance, "now", () => now);
  const out = {
    frames: 0,
    firstCover: null,
    firstContact: null,
    firstFocus: null,
    widest: 0,
    requests: 0,
    evictions: 0,
    peakBytes: 0,
    peakMeshes: 0,
    peakDrawn: 0,
    peakMoving: 0,
    waiting: 0,
    near: 0,
    four: 0,
    two: 0,
    peakDetail: 0,
    missedFine: 0,
    afterFocus: 0,
    focusDelay: 0,
    holes: 0,
    overlap: 0,
    loss: 0,
    frameStep: 0,
    underEyeStep: 0,
    firstClearance: null,
    firstError: null,
    eyeOffset: 0,
    nearPenetrations: 0,
    packetJump: 0,
    seam: 0,
    tileBytes: 0,
  };
  const queue = [],
    flight = new Set(),
    slots = new Map();
  let grid, insets,
    drawn = [],
    frame = 0;
  // Observe the real height atlas writes and per-draw shader address,
  // instead of accepting a "covered" flag or a quadtree key as a draw.
  engine.updateTextureData = (_, data, x, y, w, h) => {
    if (y >= below) {
      if (x === insetColumn) {
        assert.equal(w, insetWidth);
        assert.equal(data.length, w * h);
        assert.equal(y, below);
        insets = data.slice();
        return;
      }
      grid ??= new Float32Array(span * span);
      assert.equal(x, 0);
      assert.equal(w, span);
      assert.equal(data.length, w * h);
      grid.set(data, (y - below) * span);
    }
    else {
      const i = x % side, j = y % side;
      assert.equal(data.length, w * h);
      const slot = (y - j) * width + x - i;
      if (w > side) {
        assert.equal(i + j + w % side, 0);
        assert.equal(h, side);
        assert.ok(x >= 0 && x + w <= width && y >= 0 && y + h <= below);
        for (let dx = 0; dx < w; dx += side) {
          const heights = new Float32Array(count);
          for (let row = 0; row < side; row++)
            heights.set(data.subarray(row * w + dx, row * w + dx + side), row * side);
          slots.set(slot + dx, heights);
        }
      }
      else if (w === side && h === side && !i && !j) slots.set(slot, data.slice());
      else {
        assert.ok((w === side || w === 1) && h > 0);
        assert.ok(i + w <= side && j + h <= side);
        const heights = slots.get(slot);
        assert.ok(heights, "partial upload to an uninitialized height slot");
        for (let row = 0; row < h; row++)
          heights.set(data.subarray(row * w, row * w + w), (j + row) * side + i);
      }
      out.tileBytes += data.byteLength;
    }
  };
  const ledger = footings(scene, survey?.port);
  const show = ledger.show.bind(ledger);
  ledger.show = (tiles) => {
    drawn = tiles;
    show(tiles);
  };
  let source;
  const effect = {
    setFloat2(name, x, y) {
      if (name === "surfaceAt") source = x < 0 ? undefined : y * width + x;
    },
    setFloat3() {},
    setFloat4() {},
  };
  t.mock.method(material, "getEffect", () => effect);
  const tiles = createTiles(
    scene,
    root,
    material,
    (p) => new Float32Array((p.length / 3) * 2),
    (n) => {
      const id = key(n);
      assert.ok(!flight.has(id), "duplicate " + id);
      queue.push(n);
      flight.add(id);
      out.requests++;
      out.waiting = Math.max(out.waiting, queue.length);
    },
    [],
    ledger,
    survey,
    survey?.geometry,
    lens,
  );
  const disposed = scene.onMeshRemovedObservable.add((mesh) => {
    if (mesh.isEnabled()) out.loss++;
    out.evictions++;
  });
  const cover = new Array(span * span);
  const resident = () => {
    const bytes = tiles.stats.gpuBytes;
    assert.equal(bytes, indexBytes + gridBytes + scene.meshes.length * vertexBytes);
    out.peakBytes = Math.max(out.peakBytes, bytes);
    out.peakMeshes = Math.max(out.peakMeshes, scene.meshes.length);
  };
  function inspect() {
    resident();
    assert.equal(queue.length, tiles.stats.waiting);
    out.peakMoving = Math.max(out.peakMoving, tiles.stats.moving);
    out.peakDrawn = Math.max(out.peakDrawn, tiles.stats.shown);
    if (!tiles.stats.covered) {
      assert.equal(
        scene.meshes.some((m) => m.isEnabled()),
        false,
      );
      if (out.firstCover !== null) out.holes++;
      return;
    }
    out.firstCover ??= frame;
    const byName = new Map(drawn.map((n) => ["Ground " + key(n), n]));
    cover.fill(undefined);
    for (const mesh of scene.meshes) {
      if (!mesh.isEnabled()) continue;
      const n = byName.get(mesh.name);
      assert.ok(
        n?.source && mesh.geometry && !mesh.isDisposed(),
        "enabled ground has no live height slot",
      );
      const s = 2 ** n.level,
        x = half + n.x * s,
        z = half + n.z * s;
      const slot = n.source[1] * width + n.source[0];
      const index = Math.floor(z) * span + Math.floor(x);
      const label = grid[index];
      const subcell = (u, v) => ((v * 4) & 3) * 4 + ((u * 4) & 3);
      const code = (label < 0
        ? insets[16 * (-1 - label) + subcell(x,z)]
        : label) - 1;
      assert.equal((code >> 10) - (label < 0 ? 2 : 0), n.level);
      assert.equal(((code & 1023) * side) % width, n.source[0]);
      assert.equal(
        Math.floor(((code & 1023) * side) / width) * side,
        n.source[1],
      );
      material.onBindObservable.notifyObservers(mesh);
      assert.equal(source, slot);
      assert.deepEqual(slots.get(slot), n.heights, "height slot differs from the drawn grid");
      if (n.level < 0) {
        const patch = cover[index] ??= new Array(16).fill(undefined);
        assert.ok(Array.isArray(patch));
        for (let j = z; j < z + s; j += 0.25)
          for (let i = x; i < x + s; i += 0.25) {
            const k = subcell(i,j);
            if (patch[k]) out.overlap++;
            patch[k] = n;
            assert.equal(insets[16 * (-1 - label) + k], code + 1);
          }
      } else {
        for (let j = z; j < z + s; j++)
          for (let i = x; i < x + s; i++) {
            const k = j * span + i;
            if (cover[k]) out.overlap++;
            cover[k] = n;
          }
      }
    }
    if (cover.some((n) => !n || (Array.isArray(n) && n.includes(undefined)))) out.holes++;
  }
  const at = (x, z) => {
    const n = cover[(half + Math.floor(z / size)) * span + half + Math.floor(x / size)];
    return Array.isArray(n) ?
      n[(Math.floor(z / 128) & 3) * 4 + (Math.floor(x / 128) & 3)] : n;
  };
  function seams() {
    // Check both new and retained topology. Only the finer side can
    // contribute extra vertices, so inspect the border from there.
    for (const n of drawn) {
      const l = size * 2 ** n.level,
        x = n.x * l,
        z = n.z * l;
      for (let edge = 0; edge < 4; edge++) {
        const a = edge === 0 ? x : edge === 1 ? x + l : x + l * 0.5;
        const b = edge === 2 ? z : edge === 3 ? z + l : z + l * 0.5;
        if (
          a <= -half * size ||
          a >= half * size ||
          b <= -half * size ||
          b >= half * size
        )
          continue;
        const q = at(a - (edge === 0 ? 0.5 : 0), b - (edge === 2 ? 0.5 : 0));
        if (!q || q.level < n.level || (q.level === n.level && edge & 1))
          continue;
        const step = spacing(n.level);
        for (let i = 0; i <= quads; i++) {
          const u = edge < 2 ? a : x + i * step,
            v = edge < 2 ? z + i * step : b;
          out.seam = Math.max(
            out.seam,
            Math.abs(visible(n, u, v) - visible(q, u, v)),
          );
        }
      }
    }
  }
  function probes(eye) {
    return [
      [0, 0],
      [33, -56],
      [-262, 209],
      [1024.5, 798],
      [-1557, -1221],
      [4755, 1719],
    ].map(([a, b]) => {
      const x = eye.x + a,
        z = eye.z + b,
        n = at(x, z);
      return n && visible(n, x, z);
    });
  }
  const delta = (before, after) =>
    Math.max(
      ...before.map((v, i) =>
        v === undefined || after[i] === undefined ? 0 : Math.abs(v - after[i]),
      ),
    );
  let missed = 0;
  try {
    for (const { p, v, dt, limit, measure = true, base = 180, expected, look } of samples) {
      now += dt * 1000;
      const eye = new Vector3(...p),
        velocity = new Vector3(...v);
      root.position.copyFrom(eye).scaleInPlace(-1);
      const gaze = new Vector3(...(look ?? [v[0] || 1, -0.25, v[2]])).normalize();
      const before = probes(eye);
      tiles.update(eye, velocity, gaze);
      inspect();
      const eased = probes(eye);
      if (measure) {
        out.frameStep = Math.max(out.frameStep, delta(before, eased));
        out.underEyeStep = Math.max(
          out.underEyeStep,
          delta(before.slice(0, 1), eased.slice(0, 1)),
        );
      }
      // Deterministic worker jitter. A later sibling may beat an earlier
      // one, while the camera and clock do not advance during handoff.
      const ready = Math.min(limit, queue.length);
      for (let i = 0; i < ready; i++) {
        const k = queue.splice((frame * 7 + i * 3) % (ready - i), 1)[0];
        flight.delete(key(k));
        tiles.receive(k, packets(k));
        resident();
      }
      if (ready) {
        tiles.update(eye, velocity, gaze);
        inspect();
        out.packetJump = Math.max(out.packetJump, delta(eased, probes(eye)));
      }
      if (tiles.height(eye.x, eye.z) !== undefined) out.firstContact ??= frame;
      if (expected) {
        assert.equal(tiles.stats.metres, expected);
        assert.equal(spacing(at(eye.x, eye.z).level), expected);
        assert.ok(tiles.fine(eye.x, eye.z));
      }
      if (tiles.stats.focused) out.firstFocus ??= frame;
      if (tiles.stats.covered) out.widest = Math.max(out.widest, spacing(at(eye.x, eye.z).level));
      if (tiles.stats.covered && (survey?.geometry || frame % 7 === 0)) seams();
      if (measure) {
        out.frames++;
        const n = at(eye.x, eye.z);
        if (n?.level === -1) out.four++;
        if (n?.level === -2) out.two++;
        out.peakDetail = Math.max(out.peakDetail, tiles.stats.four + tiles.stats.two);
        if (eye.y < base + 2 * detail * size) {
          const y = tiles.displayedHeight(eye.x, eye.z);
          if (y !== undefined) {
            out.firstClearance ??= eye.y - y;
            out.firstError ??= Math.abs(y - base);
            if (y > eye.y) out.nearPenetrations++;
            out.eyeOffset = Math.max(
              out.eyeOffset,
              Math.abs(y - (tiles.height(eye.x, eye.z) ?? base)),
            );
          }
          out.near++;
          if (!tiles.fine(eye.x, eye.z)) {
            out.missedFine++;
            missed++;
            if (out.firstFocus !== null) out.afterFocus++;
          } else missed = 0;
          out.focusDelay = Math.max(out.focusDelay, missed);
        }
      }
      frame++;
    }
  } finally {
    clock.mock.restore();
    disposed.remove();
    tiles.dispose();
    assert.equal(scene.meshes.length, 0);
    ledger.texture.dispose();
    scene.dispose();
    engine.dispose();
  }
  if(!cold) t.diagnostic(JSON.stringify(out));
  assert.equal(out.holes, 0);
  assert.equal(out.overlap, 0);
  assert.equal(out.loss, 0, "a still-visible mesh was evicted");
  assert.ok(out.waiting <= 8);
  if(cold) assert.equal(out.firstCover,0);
  else assert.ok(out.firstFocus !== null);
  assert.ok(out.peakBytes <= allowance, "GPU budget exceeded " + out.peakBytes);
  assert.ok(out.packetJump < 0.003, "unblended handoff " + out.packetJump);
  assert.ok(out.seam < 0.003, "visible boundary " + out.seam);
  return out;
}

test("the same stationary eye can refine and retire both close meshes without a seam", (t) => {
  let pixel;
  function* zoom() {
    for (const [height, expected] of [[180,8], [360,4], [1080,2], [360,4], [180,8]]) {
      pixel = 6 * Math.tan(.4) / height;
      for (let i = 0; i < 84; i++) yield {
        p: [-250,390,-245], v: [0,0,0], dt: .05, limit: 8,
        measure: i > 70, expected: i > 70 ? expected : undefined,
      };
    }
  }
  const run = replay(t, ridge(), zoom(), undefined, false, () => pixel);
  assert.ok(run.two && run.four);
  assert.equal(run.missedFine, 0);
});

test("a rear survey can retire without withdrawing the close landing family during a camera reversal", t => {
  const viewport = { width: 1280, height: 720, fov: .8, dataset: {} }
  function* pan() {
    const p = [13, 285, -21], v = [0, 0, 0];
    for (const look of [[1, -.15, 0], [-1, -.15, .1], [0, -1, 0]]) {
      for (let i = 0; i < 98; i++) yield {
        p, v, look, dt: .05, limit: 8, expected: i >= 82 ? 2 : undefined,
      };
    }
  }
  const run = replay(t, ridge(), pan(), undefined, false, () => .00176, viewport);
  assert.ok(run.two > 170);
});

test("pitching over a cliff at flight speed retains the resident 2 m family", t => {
  // The adjoining valley is over 512 m below the lens. Its first 8 m
  // family is correct there and must not force the rim back to 4 m.
  const make = ridge()
  const cliff = tile => {
    const data = make(tile)
    const h = x => Math.min(280, Math.max(0, -2*x))
    const size = quads * spacing(tile.level)
    data.high = h(tile.x * size)
    data.low = h((tile.x + 1) * size)
    for (let k = 0; k < data.position.length; k += 3)
      data.position[k+1] = h(data.position[k])
    return data
  }
  const pass = Array.from({length:82}, (_,i)=>({
    p:[-192,520,-344], v:[-480,240,0], dt:1/30, limit:8,
    expected:i>75?2:undefined,
  }))
  replay(t,cliff,pass)
})

test("a fixed survey grid survives a turn and retires without a visible seam", (t) => {
  // An uneven survey and a different packet surface ensure a true
  // same-level edge never happens to agree with its temporary neighbour.
  const axis = Float64Array.from({ length: 225 }, (_, i) =>
    (i - 112) * (16 + Math.abs(i - 112) * 0.024) - 1024);
  const south = Float64Array.from(axis, (x) => x + 1152);
  const vertices = Float32Array.from({ length: 4 * axis.length ** 2 }, (_, k) => {
    if (k % 4) return k % 4 === 3 ? 288 : 0.4;
    const x = axis[(k / 4) % axis.length], z = south[Math.floor(k / 4 / axis.length)];
    return 180 + 53 * Math.sin(x * 0.0021 + z * 0.0012) + 27 * Math.sin(z * 0.0073 + x * 0.003);
  });
  const survey = { axis, south, vertices, theme: "badlands", seed: 2026 };
  const samples = Array.from({ length: 126 }, (_, k) => ({
    p: [-1800, 690, 160 + Math.max(-10, Math.min(k, 26 - k)) * 20],
    v: [0, 0, k < 13 ? 800 : k < 36 ? -800 : 0],
    dt: 1 / 40,
    limit: k < 2 ? 4 : k < 36 ? 1 : 6,
  }));
  const run = replay(t, ridge(), samples, { ...survey, geometry: surveyed(survey) });
  assert.equal(run.firstCover, 0);
  assert.ok(run.firstFocus > run.firstCover);
  assert.ok(run.evictions >= 10, "the initial survey meshes should all retire");
});

for (const speed of [rating,4*rating]) test(
  `a cold ${speed} m/s pass never drops to a raw root when crossing the launch axis`,
  t=>{
    const axis = Float64Array.from({length:257}, (_,i)=>(i-128)*(16+Math.abs(i-128)*.16))
    const vertices = Float32Array.from({length:4*axis.length**2},(_,k)=>{
      if (k%4) return k%4===3?288:.4
      const x=axis[k/4%axis.length],z=axis[Math.floor(k/(4*axis.length))]
      return 180 + 55*Math.cos(x*.0021 + z*.0012)
    })
    const survey={axis,vertices,theme:'badlands',seed:2026}
    const frames=Array.from({length:115},(_,i)=>({
      p:[-1800-.14*speed*i/30,690,100-.99*speed*i/30],
      // Actual speed arrives one sample after the initial approach.
      v:i?[-.14*speed,0,-.99*speed]:[94,-6,-8],
      dt:1/30, limit:i===0?4:i<45?2:5,
    }))
    const run=replay(t,ridge(),frames,{...survey,geometry:surveyed(survey)})
    assert.equal(run.firstCover,0)
    assert.ok(run.widest<=32,`saw ${run.widest} m instead of the temporary survey`)
    assert.ok(run.firstFocus<45,`first focus at frame ${run.firstFocus}`)
  })

function* track(speed, limit) {
  const dt = 0.05,
    start = -4500;
  const close = (x, vx, quota, measure = true) => ({
    p: [x, 420, 160],
    v: [vx, 0, 0],
    dt,
    limit: quota,
    measure,
  });
  // A stationary first survey followed by a low sprint, a hard reversal
  // and a worker interruption around the turn.
  for (let i = 0; i < 74; i++) yield close(start, 0, 8, false);
  for (let i = 0; i <= 200; i++) {
    const t = i * dt;
    yield close(
      start + speed * Math.min(t, 10 - t),
      t < 5 ? speed : -speed,
      i >= 95 && i < 100 ? 0 : limit,
    );
  }
}

for (const [name, speed, limit] of [
  ["approach", approachFor("badlands").velocity[0], 3],
  ["regulation", rating, 4],
  ["3x stress", 3 * rating, 4],
  ["4x stress", 4 * rating, 2],
]) {
  test(
    name +
      " at " +
      speed +
      " m/s stays resident through reversal and delayed packets",
    (t) => {
      const result = replay(t, ridge(), track(speed, limit));
      assert.ok(result.near > 170);
      assert.equal(result.missedFine, 0, "missed contact frames");
      if (speed <= rating) assert.equal(result.two, result.near, "missing 2 m detail");
      else assert.ok(result.two + result.four >= result.near * .9, "late close families");
    },
  );
}

test("a port refines and reverses beyond the wilderness chart without losing its ground", (t) => {
  const survey = {
    port: true,
    axis: new Float64Array([-64, 64]),
    vertices: new Float32Array(16),
  };
  function* outbound() {
    for (const frame of track(rating, 4)) {
      frame.p[0] += 85_000;
      frame.p[2] -= 106_000;
      yield frame;
    }
  }
  const result = replay(t, ridge(), outbound(), survey);
  assert.equal(result.missedFine, 0);
  assert.equal(result.afterFocus, 0);
});

test("time compression never leaves more retreating geometry than fits in the chart", (t) => {
  // Four times as much flight as elapsed wall time. The old policy kept
  // over 680 meshes alive at once, exceeding both the budget and the atlas.
  function* accelerated() {
    for (const frame of track(4 * rating, 8))
      yield { ...frame, dt: frame.measure ? frame.dt / 4 : frame.dt };
  }
  const result = replay(t, ridge(), accelerated());
  assert.ok(result.evictions > 0);
  assert.equal(result.missedFine, 0);
  assert.ok(result.two + result.four >= result.near * .9);
});

function* reentry() {
  const dt = 0.05,
    down = Math.sqrt((4 * rating) ** 2 - rating ** 2);
  for (let i = 0; i <= 520; i++) {
    const t = i * dt,
      sign = t < 13 ? -1 : 1;
    yield {
      dt,
      limit: 5,
      p: [rating * (t - 13), 365 + Math.abs(t - 13) * down, 160],
      v: [rating, sign * down, 0],
    };
  }
}
test("high altitude inbound, pull-up and outbound maintain a complete chart", (t) => {
  const result = replay(t, ridge(), reentry());
  assert.ok(result.near > 24);
  assert.equal(result.missedFine, 0, "missed contact frames on the pass");
});

test("a steep arrival keeps stitched mountains through a late pull-up", (t) => {
  function* stressed() {
    const horizontal = 230, down = Math.sqrt((4 * rating) ** 2 - horizontal ** 2);
    // The eye starts almost 20 km from the previous view. One sibling
    // every second tick leaves wide rings unfinished at pull-up.
    for (let i = 0; i < 45; i++)
      yield { p: [-2500, 16000, -3420], v: [0, 0, 0], dt: .05, limit: 8, measure: false };
    for (let i = -215; i <= 24; i++) {
      const dt = i <= 0 ? 0.1 : 0.04, time = dt * i;
      yield {
        dt, limit: i % 2 === 0 ? 1 : 0,
        p: [-18500, 590 + Math.max(0, -time) * down,
          -800 + time * (i <= 0 ? horizontal : 4 * rating)],
        v: [0, i < 0 ? -down : 0, i <= 0 ? horizontal : 4 * rating],
      };
    }
    for (let i = 0; i < 80; i++)
      yield { p: [-18500, 590, 1254], v: [0, 0, 0], dt: .05, limit: 8 };
  }
  const result = replay(t, ridge(), stressed());
  assert.equal(result.missedFine, 0);
});

// Shuffled starts and empty packet intervals cover motion while the four
// roots are all we have. Compare to independently generated contact triangles.
function shuffledStarts(t, packets, [east, , south], survey) {
  const memo=new Map();
  const packet=(k)=>{
    const id=key(k)
    if(!memo.has(id)) memo.set(id,packets(k))
    return memo.get(id)
  }
  let raw=0,fit=0,peak=0,seam=0,improved=0;
  const starts=12
  for(let j=0;j<starts;j++){
    const angle=2*Math.PI*((j*7)%starts)/starts
    const h=30+((j*719)%1700)
    const x=east+(17+j*14)*Math.cos(angle),z=south+(17+j*14)*Math.sin(angle)
    function known(level) {
      const k={level,x:Math.floor(x/(size<<level)),z:Math.floor(z/(size<<level))}
      const {position}=packet(k)
      return visible({...k,heights:Float32Array.from({length:count},(_,i)=>position[3*i+1])},x,z)
    }
    const base=known(0),control=Math.abs(known(surveyLevel(survey.port))-base)
    const path=Array.from({length:5},(_,i)=>{
      const dx=5*Math.sin(angle),dz=5*Math.cos(angle)
      return {dt:.05,p:[x+i*dx,h+base,z+i*dz],v:[20*dx,0,20*dz],base,limit:i===0?4:0}
    })
    const observed=replay(t,packet,path,survey,true)
    assert.equal(observed.firstContact,null)
    assert.ok(Number.isFinite(observed.firstError))
    assert.equal(observed.nearPenetrations,0)
    raw+=control**2
    fit+=observed.firstError**2
    if(observed.firstError<control) improved++
    peak=Math.max(peak,observed.firstError)
    seam=Math.max(seam,observed.seam)
  }
  t.diagnostic(JSON.stringify({starts,improved,rawRMS:Math.sqrt(raw/starts),fitRMS:Math.sqrt(fit/starts),peak,seam}))
  assert.ok(fit<raw,'shuffled start RMS must improve')
}

// Run against the real flight worker and terrain generator when installed.
// The synthetic pressure tests above are independent of the WASM build.
const binary = new URL("../../pkg/gravity_bg.wasm", import.meta.url);
test(
  "Kestrel missions follow the live flight worker over its own WASM terrain",
  {
    skip: !existsSync(binary) && "build gravity.wasm to replay flight missions",
  },
  async (t) => {
    const { unpack } = await import('../simulation/survey.ts');
    const { initSync, ground_tile, landscape } = await import("../../pkg/gravity.js");
    const { preset } = await import("../simulation/schema.ts");
    initSync({ module: readFileSync(binary) });
    const previous = globalThis.self;
    let response;
    const port = (globalThis.self = {
      postMessage(reply) {
        response = reply;
      },
    });
    t.after(() => {
      if (previous === undefined) delete globalThis.self;
      else globalThis.self = previous;
    });
    await import("../simulation/flight.worker.ts");
    async function request(data) {
      response = undefined;
      await port.onmessage({ data });
      assert.ok(response?.tick, response?.message ?? "missing flight reply");
      return response.tick;
    }
    const idle = {
      kind: "pilot",
      dt: 0.1,
      throttle: 0,
      axes: [0, 0, 0],
      assist: true,
      samples: false,
    };
    for (const mission of ["badlands", "ice", "forest", "snowport"]) {
      await t.test(mission, async (t) => {
        let tick = await request({
          kind: "reset",
          setup: { ...preset(mission), vehicle: "kestrel" },
        });
        const site = worldFor(tick.setup),
          world = JSON.stringify(site),
          path = [];
        // At four packets per tick, each additional outer level can need
        // the centre family and its eight neighbours before a balanced split.
        const rings = 9 * (surveyLevel(site.port) - surveyLevel());
        for (let frame = 0; frame < 48 + rings; frame++) {
          assert.equal(tick.setup.vehicle, "kestrel");
          const [x, z] = tick.air.environment.offset_m;
          path.push({
            dt: idle.dt,
            limit: 4,
            base: tick.air.ground_m,
            p: [x, tick.craft.altitude_m, z],
            v: chartVelocity(tick.setup.place, tick.craft.state),
          });
          tick = await request(idle);
        }
        assert.ok(tick.craft.state.time_s > 4.7);
        const {east:axis,south,vertices} = unpack(landscape(world,false,0,0));
        const survey={axis,south,vertices,port:site.port};
        const packet=(k) => decode(ground_tile(world, k.level, k.x, k.z), k, () => 0);
        if (site.port) {
          // The flight worker reports physical support, including roofs.
          // Compare terrain to the actual contact lattice below the town.
          const local = new Map();
          for (const frame of path) {
            const [x, , z] = frame.p;
            const t = { level: 0, x: Math.floor(x / size), z: Math.floor(z / size) };
            if (!local.has(key(t))) {
              const { position } = packet(t);
              local.set(key(t), { ...t, heights: Float32Array.from({ length: count }, (_, j) => position[3 * j + 1]) });
            }
            frame.base = visible(local.get(key(t)), x, z);
          }
        }
        shuffledStarts(t, packet,path[0].p,survey);
        const result = replay(t,packet,path,survey);
        assert.ok(result.firstError < 5, 'initial height error ' + result.firstError);
        assert.ok(result.firstCover < 5);
        // The physical lattice reaches the craft first. A seamless visible
        // ring also needs all supporting families in the surrounding levels.
        assert.ok(result.firstContact !== null && result.firstContact <= 8);
        assert.ok(result.firstFocus < 40 + rings);
        assert.equal(result.afterFocus, 0);
        assert.equal(result.nearPenetrations, 0);
        assert.ok(result.near > 20);
      });
    }
  },
);
