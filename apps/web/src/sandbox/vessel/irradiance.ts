import type { Vector3 } from '@babylonjs/core/Maths/math.vector'

// Uniform solid-angle Fibonacci quadrature, projected into the nine real SH
// basis functions through degree two. Convolution is for diffuse irradiance
// divided by π. The probe models the sky and planet, excluding the solar
// disk because the directional pass already handles it and its shadows.
const directions = Array.from({ length: 64 }, (_, i) => {
  const y = (2 * i + 1) / 64 - 1
  const r = Math.sqrt(1 - y * y),
    a = i * 2.399963229728653
  const x = Math.cos(a) * r,
    z = Math.sin(a) * r
  const basis = [
    0.28209479,
    0.48860251 * y,
    0.48860251 * z,
    0.48860251 * x,
    1.09254843 * x * y,
    1.09254843 * y * z,
    0.31539156 * (3 * z * z - 1),
    1.09254843 * x * z,
    0.54627422 * (x * x - y * y),
  ]
  // Apply the basis factors at the receiving direction here too, keeping
  // the final evaluation to nine polynomial terms in a vertex shader.
  const factors = [
    0.28209479, 0.48860251, 0.48860251, 0.48860251, 1.09254843, 1.09254843, 0.31539156, 1.09254843,
    0.54627422,
  ]
  return {
    x,
    y,
    z,
    weights: basis.map(
      (v, k) => (v * factors[k] * (k === 0 ? 1 : k <= 3 ? 2 / 3 : 0.25) * 4 * Math.PI) / 64,
    ),
  }
})

function ramp(v: number) {
  const t = Math.max(0, Math.min(1, v))
  return t * t * (3 - 2 * t)
}

export function skyProbe(out: number[], center: Vector3, sun: Vector3, studio: boolean) {
  out.fill(0)
  const range = Math.max(1, center.length())
  const edge = Math.sqrt(range * range - 1)
  const air = 1 - ramp((range - 1) / 0.015)
  const orbit = ramp((range - 1.018835) / 0.03139) * (1 - ramp((range - 1.12556) / 0.15696))
  const solar = center.x * sun.x + center.y * sun.y + center.z * sun.z
  for (const { x, y, z, weights } of directions) {
    const q = x * center.x + y * center.y + z * center.z
    const ds = x * sun.x + y * sun.y + z * sun.z
    let red = 0.018,
      green = 0.031,
      blue = 0.062
    if (studio) {
      const softbox = ramp((y + 0.32) * 1.24) + 0.39 * ramp(1 - 3 * Math.abs(Math.abs(x) - 0.42))
      red = 0.12 + 0.39 * softbox
      green = 0.16 + 0.47 * softbox
      blue = 0.21 + 0.54 * softbox
    } else if (q >= edge) {
      const t = q - Math.sqrt(q * q - edge * edge)
      const mu = t * ds - solar
      const day = ramp((mu + 0.23) * 2.17)
      const rim = Math.exp(-(q - edge) * 7)
      red += 0.04 + day * (0.128 + 0.114 * orbit) + rim * (0.146 + 0.34 * orbit)
      green += 0.079 + day * (0.214 + 0.02 * orbit) + rim * 0.318
      blue += 0.127 + day * (0.452 - 0.278 * orbit) + rim * (0.596 - 0.289 * orbit)
      red += air * 0.137
      green += air * 0.058
      blue *= 1 - 0.523 * air
    } else {
      const rim = Math.exp((q - edge) * 12) * (1 - air)
      const glow = Math.pow(Math.max(0, ds), 44) * 0.83
      red += 0.18 * air + 0.28 * rim + glow
      green += 0.39 * air + 0.47 * rim + glow * 0.84
      blue += 0.71 * air + 0.69 * rim + glow * 0.56
    }
    for (let i = 0; i < 9; i++) {
      const k = weights[i]
      out[3 * i] += red * k
      out[3 * i + 1] += green * k
      out[3 * i + 2] += blue * k
    }
  }
  return out
}
