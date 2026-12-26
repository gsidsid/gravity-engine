// How stones and their patches are laid out, for whoever draws them.
//
// Vertex, 16 bytes: place in the box (3 x i16 normalized), stone (u16), normal
// (3 x i8 normalized), side (u8: +x -x +y -y +z -z), colour for stones without
// a patch (4 x u8). All corners of a triangle share the side it faces most.
//
// Table, RGBA32F, one row for each stone:
//   0 centre, longest half side
//   1 rotation from the rock's frame to the world, as a quaternion
//   2 key (low 16 bits, high 16 bits), rock, width
//   3 ground normal x and z, ground height, step to the broad ground
//   4 snow, moisture, two for the renderer
//   5 half sides of the box, free
//
// Patches, RGBA32F, one texel for each stone: x, y, cell size, bits of the
// sides that are drawn. Everything is in texels.

/** Draws one side of a stone flat into its cell, the outermost layer in front. */
export const patch_place_glsl = /* glsl */ `
precision highp float;
precision highp int;
layout(location = 0) in vec3 place;
layout(location = 1) in uint stone;
layout(location = 2) in vec3 normal;
layout(location = 3) in uint chart;
uniform highp sampler2D table;
uniform int side;
uniform float cell;
out vec3 v_at;
out vec3 v_normal;
flat out vec4 v_turn, v_name, v_ground, v_box;
flat out float v_half, v_height;
invariant gl_Position;
void main() {
  int row = int(stone), a = side >> 1;
  vec4 centre = texelFetch(table, ivec2(0, row), 0);
  v_turn = texelFetch(table, ivec2(1, row), 0);
  v_name = texelFetch(table, ivec2(2, row), 0);
  v_ground = texelFetch(table, ivec2(3, row), 0);
  v_box = texelFetch(table, ivec2(5, row), 0);
  v_half = centre.w;
  v_height = centre.y - v_ground.z;
  v_at = place;
  v_normal = normal;
  vec2 uv = vec2(place[(a + 1) % 3], place[(a + 2) % 3]) * ((cell - 2.) / cell);
  float out_ = (side & 1) == 0 ? place[a] : -place[a];
  gl_Position = int(chart) == side ? vec4(uv, -0.9 * out_, 1) : vec4(2, 2, 2, 1);
}`

/** Reads a patch. `v` is the place in the box (-1 to 1), `n` the unit normal in
 * the rock's frame, `box` its half sides, `patch_` the stone's texel. Use it only
 * where `rock_has` says so, and the colour of the vertices elsewhere: until the
 * side is drawn, and for slivers at the outline of sides that face away. */
export const rock_patch_glsl = /* glsl */ `
struct RockPatch { vec3 tone; float rough; vec3 normal; float height, pit; };
bool rock_has(vec4 patch_, int side) { return patch_.z > 0. && ((int(patch_.w) >> side) & 1) == 1; }
RockPatch rock_patch(sampler2D rock_tone, sampler2D rock_form, vec3 v, vec3 n, int side, vec3 box, vec4 patch_) {
  int a = side >> 1, b = (a + 1) % 3, c = (a + 2) % 3;
  float s = patch_.z;
  vec2 uv = vec2(v[b], v[c]) * 0.5 + 0.5, size = vec2(textureSize(rock_tone, 0));
  vec2 cell = patch_.xy + vec2(a, side & 1) * s + 1., at = uv * (s - 2.);
  // Seen edge on or from afar a pixel covers many texels: average some along
  // the longer way and flatten what is still missed, or it would sparkle.
  vec2 wide = dFdx(at), high = dFdy(at), far = dot(wide, wide) > dot(high, high) ? wide : high;
  float texels = length(far);
  vec4 t = vec4(0), f = vec4(0);
  vec2 g = vec2(0);
  int taps = texels > 1.4 ? 4 : 1;
  for (int i = 0; i < taps; i++) {
    vec2 p = (cell + clamp(at + far * ((float(i) + 0.5) / float(taps) - 0.5), vec2(0), vec2(s - 2.))) / size;
    vec4 q = textureLod(rock_form, p, 0.);
    vec2 e = q.xy * 2. - 1.;
    t += textureLod(rock_tone, p, 0.); f += q; g += 2. * e * abs(e);
  }
  t /= float(taps); f /= float(taps);
  g *= min(1., 5. / max(texels, 1e-3)) / float(taps);
  // Slope along the box, turned into slope along the face.
  vec3 d = vec3(0);
  d[b] = g.x; d[c] = g.y;
  d -= n * dot(n, d);
  return RockPatch(t.rgb, t.a, normalize(n - d), (f.b - 0.5) * 0.064, f.a);
}`
