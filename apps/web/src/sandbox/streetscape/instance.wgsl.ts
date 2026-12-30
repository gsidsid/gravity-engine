// These batches contain thin instances only. Subtract the camera from the
// instance translation before adding centimetre-scale manufactured detail.
export const streetInstance = /* wgsl */ `
attribute position: vec3f;
attribute duty: vec4f;
attribute world0: vec4f;
attribute world1: vec4f;
attribute world2: vec4f;
attribute world3: vec4f;
uniform world: mat4x4f;
uniform viewProjection: mat4x4f;
uniform projection: mat4x4f;
uniform cameraPosition: vec3f;

fn streetWorld(input: VertexInputs) -> mat4x4f {
  return uniforms.world * mat4x4f(input.world0,input.world1,input.world2,input.world3);
}
fn streetAxes(m: mat4x4f) -> mat3x3f {
  return mat3x3f(m[0].xyz,m[1].xyz,m[2].xyz);
}
fn streetClip(eye: vec3f) -> vec4f {
  return uniforms.viewProjection*vec4f(-eye,0.)+uniforms.projection[3];
}
`

export const yaw = /* wgsl */ `
fn yaw(angle: f32) -> mat3x3f {
  let c = cos(angle);
  let s = sin(angle);
  return mat3x3f(vec3f(c,0.,-s),vec3f(0.,1.,0.),vec3f(s,0.,c));
}
`
