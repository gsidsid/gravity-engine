import { surfaceOutputs } from './glsl.ts'

// Hands the ground and its plants to the light stage. Their own shaders keep
// deciding shape, placement and colour. Just before each one starts to light
// itself, the values are written out as a surface instead. What follows no
// longer reaches the picture, so the compiler drops it.

export type Source = { vertexSource: string; fragmentSource: string }

export function splice(source: string, edits: readonly (readonly [find: string, put: string])[]) {
  for (const [find, put] of edits) {
    const at = source.indexOf(find)
    if (at < 0) throw Error('Shader changed near: ' + find.slice(0, 60))
    source = source.slice(0, at) + put + source.slice(at + find.length)
  }
  return source
}
/** A surface writer must never compile an unedited, colour-only fragment. */
export function surfaceShader(label: string, edit: (source: Source) => Source) {
  return (source: Source): Source => {
    try {
      return edit(source)
    } catch (cause) {
      throw Error(`Cannot compose ${label} surface shader: ${String(cause)}`, { cause })
    }
  }
}

/** Optional edits preserve the input shader's outputs on failure. */
export const spliced =
  (edit: (source: Source) => Source) =>
  (source: Source): Source => {
    try {
      return edit(source)
    } catch (fault) {
      console.error(fault)
      // A copy, because a caller may pass a whole module, which Babylon can't take.
      return { ...source }
    }
  }
export const before = (find: string, put: string) => [find, put + find] as const
export const position = 'gl_Position=worldViewProjection*vec4(p,1.);'
export const finish = 'gl_FragColor=vec4(haze(color),1.);'

export const surface =
  surfaceOutputs +
  String.raw`
uniform mat4 world;
// Share in the liquid phase, onset of storage, dampness, free water.
uniform highp vec4 moisture;
float exposedSoil=0.,exposedLeaf=1.;
#define PLANT_SURFACE
vec3 gN=vec3(0.,1.,0.),gTone=vec3(.1);
// gAo is how much of the sky the land around leaves open, gCrease what the
// joints and hollows of the surface itself take away.
float gRough=.9,gSun=1.,gAo=1.,gCrease=1.,gKind=1.;
// These sources mix display colours. Measured leaves and soils reflect a
// little more than such a colour does once it is linear.
vec3 natural(vec3 c){
  c=pow(max(c*1.36,vec3(0.)),vec3(2.2));
  // Living greens are duller than paint: chlorophyll still returns some red
  // and blue, and dry stalks grey the yellow.
  float g=dot(c,vec3(.25,.6,.15));
  c=mix(vec3(g)*vec3(1.06,1.,.82),c,.76);
  // Nothing returns more light than it gets. Pale tones level off together, or
  // red is cut short and shaded sand turns the colour of the sky. Snow is the
  // whitest; what has a hue has it because it keeps light back.
  float m=max(c.r,max(c.g,c.b)),low=min(c.r,min(c.g,c.b));
  float most=mix(.95,.56,smoothstep(.12,.55,1.-low/max(m,1e-3))),knee=.5*most;
  return m>knee?c*(most-(most-knee)*exp((knee-m)/(most-knee)))/m:c;
}
// The palette of the rocks was mixed for a sky that lit them by itself, and in
// linear light its greys are as dark as coal. Bare rock returns a tenth to a
// third of the light; pale sandstone stays as it is.
vec3 weathered(vec3 c){
  float g=max(dot(c,vec3(.25,.6,.15)),1e-3);
  return c*max(1.,(2.*g+.025)/((1.+1.6*g)*g));
}
void grow(){
  // Stop the precipitation stain on absorbent surfaces from the first
  // drops. The new response depends on storage and starts from dry.
  float leaf=gKind==3.?moisture.x*exposedLeaf:0.;
  float wet=climateAir.y*(1.-max(leaf,exposedSoil));
  gTone*=1.-.3*wet;
  gRough=mix(gRough,gRough*.62,wet);
  // What hides the sky is land and leaves, and they send some light back.
  lumenSurface(normalize(mat3(world)*gN),gTone,gRough,0.,clamp(gSun,0.,1.),(.25+.75*clamp(gAo,0.,1.))*clamp(gCrease,0.,1.),gKind,0.);
  lumenMeta.r=floor(127.*leaf*moisture.y+.5)/255.;
}
`
