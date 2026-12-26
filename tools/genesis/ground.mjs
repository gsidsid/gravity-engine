// node ground.mjs VIEW [WIDTH HEIGHT] : ground cover from a camera close to it.
//   VIEW: meadow, bare, woods, moss, soil, mud, regolith, above, wind, snow, dust, air ...
// Then: target/genesis/trace target/genesis/ground-VIEW.bin OUT.png [seconds]
import { fileURLToPath } from "node:url";
import { Scene } from "./scene.mjs";
const G = new URL("../../apps/web/src/sandbox/genesis/", import.meta.url).href;
const { root, child, clamp, mix, rise, fractal, noise } = await import(
  G + "exact.ts"
);
const S = await import(G + "sward.ts"),
  L = await import(G + "litter.ts");
const { natives } = await import(G + "natives.ts");
const { founders } = await import(G + "founders.ts");
const { flora } = await import(G + "genome.ts");

const key = root(4101);
const brown = [0.215, 0.15, 0.1],
  grey = [0.115, 0.112, 0.105];
const plain = {
  height: 0,
  slope: 0,
  sx: 0,
  sz: 0,
  kelvin: 286,
  moist: 0.42,
  soil: 0.8,
  light: 0.85,
  frozen: 0,
  pool: 0,
  sand: 0,
  fresh: 0,
  stone: 0.03,
  clay: 0.4,
  shed: 0,
  worn: 0,
  tone: brown,
};
const all = flora(child(key, 1), founders, Object.keys(founders));
const oak = all.find((s) => s.id === "broadleaf 1.1"),
  beech = all.find((s) => s.id === "broadleaf 2.2"),
  spruce = natives[0];
const wood = [
  { genome: oak.genome, key: oak.key, share: 0.6 },
  { genome: beech.genome, key: beech.key, share: 0.25 },
  { genome: spruce.genome, key: spruce.key, share: 0.15 },
];
// A view is a camera and causes, never a picture of what should be there.
const low = { eye: [0, 0.3, 0.55], look: [0, 0.02, -0.6], fov: 0.85, far: 24 },
  down = { eye: [0, 1.55, 0.75], look: [0, 0, -0.05], fov: 0.62, far: 4 };
const views = {
  meadow: { ...low, at: { moist: 0.55 } },
  bare: { ...down, at: { moist: 0.3, worn: 0.3, clay: 0.25 } },
  woods: { ...low, at: { moist: 0.38, light: 0.3, shed: 1 }, from: wood },
  woodsdown: { ...down, at: { moist: 0.3, light: 0.3, shed: 0.7 }, from: wood },
  moss: {
    ...low,
    eye: [0, 0.2, 0.3],
    look: [0, 0, -0.15],
    at: {
      moist: 0.8,
      light: 0.3,
      soil: 0.03,
      stone: 0.35,
      shed: 0.04,
      tone: grey,
    },
    from: wood,
  },
  soil: {
    ...low,
    at: { moist: 0.3, light: 0.8, soil: 1, clay: 0.3, fresh: 1 },
    no: true,
  },
  mud: { ...low, at: { moist: 0.05, clay: 1, worn: 0.5 }, no: true },
  regolith: {
    ...low,
    at: {
      moist: 0,
      clay: 0,
      stone: 0.1,
      fresh: 0.4,
      tone: [0.12, 0.115, 0.105],
    },
    no: true,
    space: true,
  },
  wind: {
    ...low,
    at: { moist: 0.55 },
    strain: { push: [0.62, -0.05, 0.12], load: 0 },
  },
  snow: {
    ...low,
    at: { moist: 0.55 },
    strain: { push: [0, 0, 0], load: 0.45 },
    cap: 0.004,
  },
  glade: {
    ...low,
    eye: [0, 0.35, 0.55],
    look: [0, 0.1, -1.6],
    fov: 0.95,
    far: 220,
    roll: true,
    from: wood,
  },
  stand: {
    ...low,
    eye: [6, 1.65, 4],
    look: [2, 0.4, -8],
    fov: 0.95,
    far: 700,
    roll: true,
    from: wood,
  },
  air: {
    ...low,
    eye: [0, 38, 60],
    look: [0, 0, -30],
    fov: 0.8,
    far: 1500,
    roll: true,
    from: wood,
  },
  dust: {
    ...low,
    at: { moist: 0.3 },
    strain: { push: [0, 0, 0], load: 0.08 },
    cap: 0.0004,
    capTone: [0.42, 0.3, 0.2],
  },
};
const farOnly = process.env.FAR === "1";
const name = process.argv[2] in views ? process.argv[2] : "meadow",
  view = { ...views[name], ...JSON.parse(process.env.VIEW ?? "{}") },
  width = Number(process.argv[3] ?? 960),
  height = Number(process.argv[4] ?? 640);
const ground = { ...plain, ...view.at };
// Rolling ground whose causes follow from each other: hollows hold water,
// trees stand in some places, shade the ground and shed on it.
const hill = (x, z) =>
  0.9 * fractal(child(key, 90), x / 23, 0, z / 23, 3) +
  14 * fractal(child(key, 92), x / 260, 0, z / 260, 3);
const roll = (x, z) => {
  const h = hill(x, z),
    sx = (hill(x + 0.3, z) - h) / 0.3,
    sz = (hill(x, z + 0.3) - h) / 0.3,
    slope = Math.hypot(sx, sz);
  const wood = rise(
      fractal(child(key, 91), x / 31, 0, z / 31, 3) + (view.wood ?? 0),
      0.02,
      0.2,
    ),
    hollow = fractal(child(key, 90), x / 23, 0, z / 23, 3);
  const l = Math.sqrt(1 + slope * slope),
    rocky = rise(
      fractal(child(key, 93), x / 9, 0, z / 9, 4) + 0.4 * slope,
      0.22,
      0.45,
    );
  return {
    ...ground,
    height: h,
    sx,
    sz,
    slope,
    light:
      clamp((0.35 + (0.65 * (0.55 * sx + 0.62 - 0.3 * sz)) / l) * 1.25) *
      (1 - 0.68 * wood),
    shed: 0.95 * wood,
    moist: clamp(ground.moist - 0.55 * hollow + 0.2 * wood),
    stone: clamp(0.03 + 0.8 * rocky),
    soil: 0.9 * (1 - 0.9 * rocky),
  };
};
const met = new Map();
const near = (x, z) => {
  const i = Math.floor(x * 20),
    j = Math.floor(z * 20),
    k = i * 1048576 + j;
  let v = met.get(k);
  if (!v) met.set(k, (v = roll((i + 0.5) / 20, (j + 0.5) / 20)));
  return v;
};
const land = view.roll
  ? (x, z) =>
      Math.hypot(x - view.eye[0], z - view.eye[2]) < 40
        ? { ...near(x, z), height: hill(x, z) }
        : roll(x, z)
  : () => ground;
const lie = view.roll ? hill : () => 0;
const t0 = performance.now(),
  lap = (what) =>
    console.log(
      what.padEnd(9),
      ((performance.now() - t0) / 1000).toFixed(1) + "s",
      scene.tris,
      "tris",
    );
const turf = S.turf(key, view.no ? [] : ["grass", "herb", "moss"]);
const scene = new Scene();
view.eye = view.eye.slice();
view.look = view.look.slice();
{
  const h = lie(view.eye[0], view.eye[2]);
  view.eye[1] += h;
  view.look[1] += h;
}
const [ex, ey, ez] = view.eye,
  tall = Math.tan(view.fov / 2),
  pixel = (2 * tall) / height;
const unit = (v) => {
  const l = Math.hypot(...v);
  return v.map((c) => c / l);
};
const fw = unit(view.look.map((v, i) => v - view.eye[i])),
  rt = unit([-fw[2], 0, fw[0]]),
  up = [
    rt[1] * fw[2] - rt[2] * fw[1],
    rt[2] * fw[0] - rt[0] * fw[2],
    rt[0] * fw[1] - rt[1] * fw[0],
  ];
const away = (x, z) => Math.hypot(x - ex, lie(x, z) - ey, z - ez);
const fine = (x, z) => away(x, z) * pixel;
// Moss shares change slowly, so they are read off a grid of 2 cm.
const memo = new Map();
const mossy = (x, z) => {
  const i = Math.floor(x / 0.02),
    j = Math.floor(z / 0.02),
    k = i * 65536 + j;
  let v = memo.get(k);
  if (v === undefined) {
    const p = (i + 0.5) * 0.02,
      q = (j + 0.5) * 0.02;
    v = turf.mosses.length ? S.stand(turf, land(p, q), p, q).mossy : 0;
    memo.set(k, v);
  }
  return v;
};
const humusAt = (s) => clamp(s.shed * 0.8 + 0.35 * (view.no ? 0 : s.moist));
const surface = (x, z, f) => {
  const s = land(x, z),
    e = L.footing(
      key,
      s,
      (stony) =>
        f > 0.03 ? 0 : S.cushion(turf, mossy(x, z) * (1 - 0.6 * stony), x, z),
      x,
      z,
      f,
      humusAt(s),
    );
  e.height += s.height;
  return e;
};
// Heights for things to rest on, worked out once per 5 mm where asked.
const heights = new Map(),
  N = 128;
const page = (i, j) => {
  const k = (i >> 7) * 65536 + (j >> 7);
  let p = heights.get(k);
  if (!p) heights.set(k, (p = new Float32Array(N * N * 2).fill(NaN)));
  return p;
};
const spot = (i, j, n) => {
  const p = page(i, j),
    k = ((j & 127) * N + (i & 127)) * 2;
  if (p[k] !== p[k]) {
    const e = surface(
      i * 0.005,
      j * 0.005,
      Math.max(0.002, fine(i * 0.005, j * 0.005) * 0.7),
    );
    p[k] = e.height;
    p[k + 1] = e.moss;
  }
  return p[k + n];
};
const read = (n) => (x, z) => {
  if (away(x, z) > 4) return n ? 0 : lie(x, z) + 0.004;
  const u = x / 0.005,
    v = z / 0.005,
    i = Math.floor(u),
    j = Math.floor(v);
  return mix(
    mix(spot(i, j, n), spot(i + 1, j, n), u - i),
    mix(spot(i, j + 1, n), spot(i + 1, j + 1, n), u - i),
    v - j,
  );
};
const floor = read(0),
  high = read(1);
// The ground itself: one grid as the camera sees it.
{
  const step = 1.25,
    cols = Math.ceil((width * 1.16) / step),
    rows = Math.ceil((height * 1.16) / step),
    p = new Float32Array(cols * rows * 3),
    n = new Float32Array(cols * rows * 3),
    tones = [],
    ix = [];
  const reached = new Float64Array(cols);
  // From the bottom up, so that each ray starts where the one below it ended.
  for (let r = rows - 1; r >= 0; r--)
    for (let c = 0; c < cols; c++) {
      const a = ((c / (cols - 1)) * 2 - 1) * 1.16 * tall * (width / height),
        b = (1 - (r / (rows - 1)) * 2) * 1.16 * tall;
      const d = [0, 1, 2].map((k) => fw[k] + rt[k] * a + up[k] * b);
      const flat = Math.hypot(d[0], d[2]),
        end = view.far / flat;
      let t = d[1] < -1e-6 ? Math.min(end, -ey / d[1]) : end;
      if (view.roll) {
        const over = (m) => ey + d[1] * m - lie(ex + d[0] * m, ez + d[2] * m);
        let a = reached[c] * 0.97,
          b = Math.max(0.05, a),
          u = over(a),
          v = over(b);
        if (v <= 0) {
          a = 0;
          u = ey - lie(ex, ez);
        }
        while (v > 0 && b < end) {
          a = b;
          u = v;
          b *= v / b > 0.05 ? 1.25 : 1.03;
          v = over(b);
        }
        if (b >= end) t = end;
        else {
          for (let q = 0; q < 4; q++) {
            const m = a + ((b - a) * u) / (u - v),
              w = over(m);
            if (w > 0) {
              a = m;
              u = w;
            } else {
              b = m;
              v = w;
            }
          }
          t = b;
        }
        reached[c] = t;
      }
      const x = ex + d[0] * t,
        z = ez + d[2] * t,
        f = fine(x, z);
      const e = surface(x, z, Math.max(f, 0.0003)),
        k = (r * cols + c) * 3;
      p.set([x, e.height, z], k);
      // Where single blades are too small to see, the ground takes their colour.
      const far = farOnly ? 1 : rise(f, 0.0008, 0.006),
        s = far > 0 && land(x, z);
      if (far > 0) {
        // Several looks across what the pixel covers, longer along the view.
        const looks = f > 0.02 ? 5 : 1,
          long =
            Math.min(12, (-t / Math.min(-1e-3, ey - e.height)) * flat) || 1,
          sum = [0, 0, 0];
        for (let q = 0; q < looks; q++) {
          const a = looks > 1 ? ((q + 0.5) / looks - 0.5) * f * step * long : 0,
            w = looks > 1 ? (((q * 0.618 + 0.3) % 1) - 0.5) * f * step : 0;
          const px = x + (d[0] * a + rt[0] * w),
            pz = z + (d[2] * a + rt[2] * w),
            g = q || looks > 1 ? land(px, pz) : s;
          const m = S.canopy(
            turf,
            g,
            L.carpet(
              key,
              g,
              view.from ?? [],
              farOnly || f > 0.004
                ? L.earth(key, g, px, pz, Math.max(f, 0.02), humusAt(g)).tone
                : e.tone,
              px,
              pz,
            ),
            px,
            pz,
          );
          for (let v = 0; v < 3; v++)
            sum[v] += (m.tone[v] * m.shade[v] * 0.93) / looks;
          if (m.hides) e.rough = 1;
        }
        e.tone = e.tone.map((v, q) => mix(v, sum[q], far));
      }
      tones[r * cols + c] = [...e.tone, 0, e.rough, 0];
      if (r && c) {
        const q = r * cols + c;
        ix.push(q, q - cols, q - 1, q - 1, q - cols, q - cols - 1);
      }
    }
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const g = (rr, cc) => {
        const k =
          (Math.min(rows - 1, Math.max(0, rr)) * cols +
            Math.min(cols - 1, Math.max(0, cc))) *
          3;
        return [p[k], p[k + 1], p[k + 2]];
      };
      const a = g(r, c - 1),
        b = g(r, c + 1),
        u = g(r - 1, c),
        v = g(r + 1, c),
        s = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
        w = [u[0] - v[0], u[1] - v[1], u[2] - v[2]];
      let m = unit([
        s[1] * w[2] - s[2] * w[1],
        s[2] * w[0] - s[0] * w[2],
        s[0] * w[1] - s[1] * w[0],
      ]);
      if (m[1] < 0) m = m.map((q) => -q);
      n.set(m.every(Number.isFinite) ? m : [0, 1, 0], (r * cols + c) * 3);
    }
  scene.add({ positions: p, normals: n, indices: ix }, (i) => tones[i]);
  lap("soil");
}
// Squares the camera can see, in steps of `size`, out to `far`.
function* seen(size, far) {
  const wide = tall * (width / height) * 1.1;
  for (
    let j = Math.floor((ez - far) / size);
    j <= Math.ceil((ez + far) / size);
    j++
  )
    for (
      let i = Math.floor((ex - far) / size);
      i <= Math.ceil((ex + far) / size);
      i++
    ) {
      const x = (i + 0.5) * size,
        z = (j + 0.5) * size;
      if (away(x, z) > far + size) continue;
      const d = [x - ex, lie(x, z) - ey, z - ez],
        f = d[0] * fw[0] + d[1] * fw[1] + d[2] * fw[2] + size,
        s = Math.abs(d[0] * rt[0] + d[2] * rt[2]),
        v = Math.abs(d[0] * up[0] + d[1] * up[1] + d[2] * up[2]);
      if (f < 0 || s > f * wide + size || v > f * tall * 1.1 + size * 1.5)
        continue;
      yield [i, j];
    }
}
const strain = view.strain ?? S.calm;
const add = (blades, below, what) => {
  let count = 0,
    m = S.mesh(),
    kinds = [],
    rough = [];
  const flush = () => {
    const t = m.tones,
      k = kinds;
    scene.add(m, (i) => [t[i * 3], t[i * 3 + 1], t[i * 3 + 2], k[i], 0.6, 0]);
    m = S.mesh();
    kinds = [];
  };
  for (const b of blades) {
    const f = Math.max(0.05, away(b.x, b.z)) * pixel;
    const from = m.positions.length / 3;
    S.strip(
      m,
      b,
      S.rowsFor(b, f),
      b.width > f * 2.2 || view.cap ? 1 : 0,
      strain,
      below,
      view.cap ?? 0,
      view.capTone,
    );
    for (let q = from; q < m.positions.length / 3; q++) kinds.push(1);
    count++;
    if (m.positions.length > 3e5) flush();
  }
  flush();
  lap(what);
  console.log("   ", count, "blades");
};
const solid = (p) =>
  scene.add(p, (i) => [
    p.tones[i * 3],
    p.tones[i * 3 + 1],
    p.tones[i * 3 + 2],
    p.kinds[i],
    0.75,
    0,
    ...(p.kinds[i] && p.ts ? [p.ts[i], p.part[i * 4 + 3]] : []),
  ]);
let below = floor;
if (!farOnly) {
  {
    for (const [i, j] of seen(L.clump * 4, Math.min(view.far, 12))) {
      const p = L.clods(
        key,
        land,
        floor,
        i * 4,
        j * 4,
        i * 4 + 4,
        j * 4 + 4,
        fine,
        view.no ? 0 : 0.35,
      );
      if (p.kinds.length) solid(p);
    }
    lap("clods");
  }
  if (view.from) {
    const beds = new Map(),
      size = 1.2;
    let count = 0;
    for (const [i, j] of seen(size, Math.min(view.far, 7))) {
      const r = L.leaves(
        key,
        land,
        view.from,
        floor,
        i * size,
        j * size,
        size,
        fine,
        away((i + 0.5) * size, (j + 0.5) * size) > 3.2 ? 0.016 : 0.004,
      );
      r.sheet.ts = new Float32Array(r.sheet.positions.length / 3);
      for (let q = 0; q < r.sheet.along.length; q += 2)
        r.sheet.ts[r.sheet.along[q]] = r.sheet.along[q + 1];
      solid(r.sheet);
      beds.set(i + "," + j, r.bed);
      count += r.count;
    }
    below = (x, z) => {
      const b = beds.get(Math.floor(x / size) + "," + Math.floor(z / size));
      return b ? L.rests(b, x, z) : floor(x, z);
    };
    lap("leaves");
    console.log("   ", count, "leaves");
    for (const [i, j] of seen(L.snag * 2, Math.min(view.far, 7))) {
      const p = L.twigs(
        key,
        land,
        view.from,
        below,
        i * 2,
        j * 2,
        i * 2 + 2,
        j * 2 + 2,
        fine,
      );
      p.ts = new Float32Array(p.kinds.length);
      solid(p);
    }
    lap("twigs");
    add(
      (function* () {
        for (const [i, j] of seen(L.crumb * 6, Math.min(view.far, 5)))
          yield* L.scraps(
            key,
            land,
            view.from,
            below,
            i * 6,
            j * 6,
            i * 6 + 6,
            j * 6 + 6,
            fine,
          );
      })(),
      below,
      "scraps",
    );
  }
  if (turf.grasses.length)
    add(
      (function* () {
        for (const [i, j] of seen(
          S.tuft * 4,
          Math.min(view.far, 0.045 / pixel),
        ))
          yield* S.grass(
            turf,
            land,
            below,
            i * 4,
            j * 4,
            i * 4 + 4,
            j * 4 + 4,
            fine,
          );
      })(),
      below,
      "grass",
    );
  if (turf.herbs.length) {
    for (const [i, j] of seen(S.plot * 4, Math.min(view.far, 20))) {
      const p = S.herbs(
        turf,
        land,
        below,
        i * 4,
        j * 4,
        i * 4 + 4,
        j * 4 + 4,
        fine,
      );
      if (!p.kinds.length) continue;
      if (p.along.length) {
        p.ts = new Float32Array(p.kinds.length);
        for (let q = 0; q < p.along.length; q += 2)
          p.ts[p.along[q]] = p.along[q + 1];
      }
      solid(p);
    }
    lap("herbs");
  }
  if (turf.mosses.length)
    add(
      (function* () {
        for (const [i, j] of seen(S.shoot * 12, Math.min(view.far, 4)))
          yield* S.mosses(
            turf,
            land,
            high,
            floor,
            i * 12,
            j * 12,
            i * 12 + 12,
            j * 12 + 12,
            fine,
          );
      })(),
      () => -1e9,
      "moss",
    );
}
const space = view.space;
scene.write(
  fileURLToPath(
    new URL(
      `../../target/genesis/ground-${process.env.OUT ?? process.argv[2]}.bin`,
      import.meta.url,
    ),
  ),
  {
    width,
    height,
    eye: view.eye,
    look: view.look,
    fov: view.fov,
    sun: view.sun ?? [-0.55, 0.62, 0.3],
    beam: space ? [4.4, 4.2, 4] : [3.5, 3.2, 2.75],
    zenith: space ? [0, 0, 0] : [0.28, 0.42, 0.68],
    horizon: space ? [0, 0, 0] : [0.55, 0.62, 0.7],
    exposure: view.exposure ?? 0.95,
    sunSize: 0.02,
    aperture: view.aperture ?? 0,
    focus: view.focus ?? 0.8,
  },
);
