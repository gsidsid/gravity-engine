// RaySynapse v0.1.0-alpha.14, engine/device/shaders/occluded.slang.
// Copyright (c) 2026 georgevibing and contributors (MIT).
// District boxes already include viewport clipping, curvature, position
// uncertainty and the render-target Y flip. The pyramid stores -D32, so
// its minimum is the most distant sample. Never reject an equal depth.
export const depthTest = /* wgsl */ `
struct Pyramid { screen: vec4f, mips: array<vec4u,16> }
@group(0) @binding(9) var<uniform> hierarchy: Pyramid;
@group(0) @binding(10) var<storage, read> farthest: array<f32>;

fn hidden(first: vec2i, last: vec2i, nearest: f32) -> bool {
  var a = vec2u(first) >> vec2u(1u);
  var b = vec2u(last) >> vec2u(1u);
  var level = 0u;
  while (max(b.x - a.x, b.y - a.y) > 2u && level < 15u) {
    a >>= vec2u(1u);
    b >>= vec2u(1u);
    level++;
  }
  let mip = hierarchy.mips[level];
  // Permit rounding at a plane in contact with the occluder.
  let safe = nearest - (1e-5 * abs(nearest) + 1e-7);
  for (var y = a.y; y <= b.y; y++) {
    for (var x = a.x; x <= b.x; x++) {
      if (-farthest[mip.x + y * mip.y + x] >= safe) { return false; }
    }
  }
  return true;
}
`
