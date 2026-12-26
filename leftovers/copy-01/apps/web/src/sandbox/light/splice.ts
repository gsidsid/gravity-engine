import { surfaceOutputs } from './glsl'

// Hands the ground and its plants to the light stage. Their own shaders keep
// deciding shape, placement and colour. Just before each one starts to light
// itself, the values are written out as a surface instead. What follows no
// longer reaches the picture, so the compiler drops it.

export type Source = { vertexSource: string; fragmentSource: string }

export function splice(source: string, edits: readonly (readonly [find: string, put: string])[]) {
  for (const [find, put] of edits) {
    const at = source.indexOf(find)
    if (at < 0) throw Error('Plant shader changed near: ' + find.slice(0, 60))
    source = source.slice(0, at) + put + source.slice(at + find.length)
  }
  return source
}
export const before = (find: string, put: string) => [find, put + find] as const
export const position = 'gl_Position=worldViewProjection*vec4(p,1.);'
export const finish = 'gl_FragColor=vec4(haze(color),1.);'

export const surface =
  surfaceOutputs +
  String.raw`
uniform mat4 world;
vec3 gN=vec3(0.,1.,0.),gTone=vec3(.1);
float gRough=.9,gSun=1.,gAo=1.,gKind=1.;
// These sources mix display colours. Measured leaves and soils reflect a
// little more than such a colour does once it is linear.
vec3 natural(vec3 c){
  c=pow(max(c*1.36,vec3(0.)),vec3(2.2));
  // Living greens are duller than paint: chlorophyll still returns some red
  // and blue, and dry stalks grey the yellow.
  float g=dot(c,vec3(.25,.6,.15));
  return mix(vec3(g)*vec3(1.06,1.,.82),c,.76);
}
void grow(){
  gTone*=1.-.3*climateAir.y;
  gRough=mix(gRough,gRough*.62,climateAir.y);
  lumenSurface(normalize(mat3(world)*gN),gTone,gRough,0.,clamp(gSun,0.,1.),clamp(gAo,0.,1.),gKind,0.);
}
`
