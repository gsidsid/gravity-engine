// Collects triangles and writes the scene file that trace reads.
import { writeFileSync } from 'node:fs'
export class Scene {
  v = []; count = 0; tris = 0; chunksV = []; chunksI = []
  add(mesh, tone) {
    // mesh: positions, normals, indices; tone(i) -> [r,g,b linear, kind, rough, bump]
    const n = mesh.positions.length / 3
    const buf = new ArrayBuffer(n * 32), f = new Float32Array(buf), b = new Uint8Array(buf)
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 3; k++) { f[i * 8 + k] = mesh.positions[i * 3 + k]; f[i * 8 + 3 + k] = mesh.normals[i * 3 + k] }
      const t = tone(i)
      for (let k = 0; k < 3; k++) b[i * 32 + 24 + k] = Math.max(0, Math.min(255, Math.round(Math.sqrt(Math.max(0, t[k])) * 255)))
      b[i * 32 + 28] = t[3] ?? 0; b[i * 32 + 29] = (t[4] ?? 1) * 255; b[i * 32 + 30] = Math.min(255, (t[5] ?? 0) * 255)
      if (t[6] !== undefined) { b[i * 32 + 27] = t[6] * 255; b[i * 32 + 31] = 1 + (t[7] * 0.5 + 0.5) * 254 }
    }
    const ix = Uint32Array.from(mesh.indices, (k) => k + this.count)
    this.chunksV.push(new Uint8Array(buf)); this.chunksI.push(new Uint8Array(ix.buffer))
    this.count += n; this.tris += ix.length / 3
  }
  write(file, o) {
    const h = new ArrayBuffer(4 * 41), u = new Uint32Array(h), f = new Float32Array(h)
    u.set([0x47454e31, this.count, this.tris, o.width ?? 1280, o.height ?? 720, o.spp ?? 400])
    const list = [...o.eye, ...o.look, o.fov ?? 0.8, ...o.sun, ...o.beam, ...o.zenith, ...o.horizon, ...(o.hazeTone ?? o.horizon), o.haze ?? 0, o.hazeTop ?? 3000, o.exposure ?? 1, o.aperture ?? 0, o.focus ?? 10, o.sunSize ?? 0.01]
    f.set(list, 6)
    writeFileSync(file, Buffer.concat([new Uint8Array(h, 0, 4 * (6 + list.length)), ...this.chunksV, ...this.chunksI].map((x) => Buffer.from(x.buffer, x.byteOffset, x.byteLength))))
  }
}
