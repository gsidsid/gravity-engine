import { navigationFor } from '../../raysynapse/navigation.ts'
import { overlay } from '../renderer/overlay'
import { registerReveal } from './reveal'
import { fin, wing } from './foils'
import type { HullShape } from './shape'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { V } from './geometry'

/** Paired anti-collision flashes, independent of framerate. */
export function signal(seconds: number) {
  const t = Number.isFinite(seconds) ? ((seconds % 2.4) + 2.4) % 2.4 : 0
  const pulse = (at: number) => Math.exp(-(((t - at) / 0.06) ** 4))
  return pulse(0.08) + pulse(0.342)
}

// Metre positions at the centres of the physical lenses. Small additive
// carriers respond to depth like the attached lamp and never show through
// a foreground panel. Opaque glass and indirect light live in the hull pass.
export type Lens = [at: V, tint: number, radius: number, flash?: boolean]
const lights = {
  vertexSource: /* wgsl */ `
attribute position: vec3f;
attribute color: vec3f;
attribute uv: vec4f;
uniform worldView: mat4x4f;
uniform projection: mat4x4f;
uniform flash: f32;
uniform hullReveal: f32;
varying offset: vec2f;
varying tint: vec3f;
@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  let p = uniforms.worldView*vec4f(input.position,1.);
  let radius = input.uv.z;
  let ratio = max(1.,abs(p.z)*.009/max(.001,radius));
  let lamp = vec3f(input.uv.xy*min(3.,ratio),.18)*radius;
  let energy = mix(1.,.57+1.53*uniforms.flash,input.uv.w);
  vertexOutputs.position = uniforms.projection*(p+vec4f(lamp,0.));
  vertexOutputs.offset = input.uv.xy;
  vertexOutputs.tint = input.color*(energy*uniforms.hullReveal/ratio);
}
`,
  fragmentSource: /* wgsl */ `
varying offset: vec2f;
varying tint: vec3f;
@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let d = dot(input.offset,input.offset);
  let halo = .216*exp(-5.7*d)+.41*exp(-33.*d)+1.18*exp(-206.*d);
  fragmentOutputs.color = vec4f(input.tint*halo,1.);
}
`,
}

export function navigation(parent: TransformNode, lenses: Lens[], movable = false) {
  const scene = parent.getScene()
  const flight = navigationFor(scene)
  if (flight) {
    const lights = flight.add(parent, lenses)
    return { ...lights, update: (seconds: number) => lights.update(signal(seconds)) }
  }
  // Standalone asset previews have no flight camera or native Stage.
  const mesh = new Mesh(parent.name + '.navigation', scene)
  const positions: number[] = [],
    params: number[] = [],
    colors: number[] = [],
    indices: number[] = []
  for (const [at, color, radius, flash] of lenses) {
    const start = positions.length / 3
    for (let j = 0; j < 4; j++) {
      positions.push(...at)
      params.push(j === 0 || j === 3 ? -1 : 1, j < 2 ? -1 : 1, radius, flash ? 1 : 0)
      colors.push((color >> 16) / 255, ((color >> 8) & 255) / 255, (color & 255) / 255)
    }
    indices.push(start, start + 1, start + 2, start + 2, start + 3, start)
  }
  const points = new Float32Array(positions)
  const settings = new Float32Array(params)
  mesh.setVerticesData('position', points, movable)
  mesh.setVerticesData('uv', settings, movable, 4)
  mesh.setVerticesData('color', new Float32Array(colors), false, 3)
  mesh.setIndices(indices)
  mesh.isPickable = false
  mesh.parent = parent
  const m = overlay('Navigation lamps', scene, lights, {
    attributes: ['position', 'uv', 'color'],
    uniforms: ['worldView', 'projection', 'flash', 'hullReveal'],
  })
  mesh.material = m
  registerReveal(parent, m)
  return {
    mesh,
    update: (seconds: number) => m.setFloat('flash', signal(seconds)),
    /** Flex moves the lens. Severing a wing collapses the quad instead
     * of uploading non-finite positions to the driver. */
    place(locate: (at: V) => V | undefined) {
      let changed = false
      lenses.forEach(([at, , radius], i) => {
        const now = locate(at)
        const r = now ? Math.fround(radius) : 0
        if (settings[16*i + 2] !== r) {
          changed = true
          for (let j = 0; j < 4; j++) settings[16*i + 4*j + 2] = r
        }
        if (now) for (let j = 0; j < 4; j++) points.set(now, 12*i + j*3)
      })
      mesh.updateVerticesData('position', points)
      if (changed) mesh.updateVerticesData('uv', settings)
    },
    dispose() {
      mesh.dispose()
      m.dispose()
    },
  }
}

export function runningLights(shape: HullShape) {
  const lights: Lens[] = []
  for (const s of [-1, 1]) {
    const tint = s > 0 ? 0x41deb8 : 0xf24320
    lights.push(
      [wing(s, 1, shape)(0.142, 1, 0.034), tint, 0.934, true],
      [fin(s, 1)(0.077, 1, 0.061), tint, 0.711, true],
      [fin(s, 1)(0.454, 0.481, 0.158), 0xffb46a, 0.549],
    )
  }
  return lights
}
