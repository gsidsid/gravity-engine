import { RADIUS } from '../simulation/schema.ts'

/** How far the ground falls below the horizontal plane of the ship, `far`
 * metres away from it. Heights, contact and everything placed on the ground
 * stay in the flat chart of the site. Only the picture bends, and by less than
 * a pixel wherever plants and buildings stand close enough to compare. */
export const fall = (far: number, radius = RADIUS) => (far * far) / (2 * radius)

// A scene can load around one planet and later land on another in the
// same tab. The chart owns curvature, not the lifetime of a shader module.
export const curveWGSL = /* wgsl */ `
uniform curvature: f32;
fn fall(world: vec2f) -> f32 { return dot(world,world)*uniforms.curvature; }
`

/** Define for every material whose shader has `curve`, on the planet of now. */
export const bend = () => `#define BEND ${(0.5 / RADIUS).toExponential(6)}`

/** The same for a vertex shader. The ship is the origin of the world. */
export const curve = `
float fall(vec3 at){return dot(at.xz,at.xz)*BEND;}
`
