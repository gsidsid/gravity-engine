import type { Scene } from '@babylonjs/core/scene'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import type { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { glass } from './regions'

// Feed the very same textures to the housing shader. No canvas readback,
// screen capture, extra render pass or CPU-side exposure estimate.
type Source = 'instrumentsLight' | 'maneuverLight'
type Circuit = {
  materials: ShaderMaterial[]
  dark: RawTexture
  connected: Partial<Record<Source, DynamicTexture>>
}
const active = new WeakMap<TransformNode, Circuit>()
export function connectDeck(root: TransformNode, scene: Scene, materials: ShaderMaterial[]) {
  const dark = RawTexture.CreateRGBATexture(new Uint8Array(4), 1, 1, scene, false, false)
  for (const m of materials) {
    m.setTexture('instrumentsLight', dark)
    m.setTexture('maneuverLight', dark)
  }
  active.set(root, { materials, dark, connected: {} })
  return () => {
    active.delete(root)
    dark.dispose()
  }
}
export function wire(root: TransformNode, name: Source, source: DynamicTexture) {
  const circuit = active.get(root)
  if (!circuit) return
  circuit.connected[name] = source
  for (const m of circuit.materials) m.setTexture(name, source)
}
export function unplug(root: TransformNode, name: Source, source?: DynamicTexture) {
  const circuit = active.get(root)
  if (!circuit || source !== circuit.connected[name]) return
  delete circuit.connected[name]
  for (const m of circuit.materials) m.setTexture(name, circuit.dark)
}

// The low pass radiance within a narrow strip of the glass is sampled as
// an area emitter. Metal sees the nearest strip as a soft specular image,
// while the inner lip and seal receive a wider diffuse wash. The physical
// setback along the machined rim controls its falloff in metres.
export const panelLight = `
uniform sampler2D instrumentsLight,maneuverLight;
// Fix the angular footprint on the glass. A derivative-based mip bias
// alone produces spurious streaks where the ray grazes a bevel.
vec3 panelAverage(sampler2D displaySource,vec2 tc,float aperture){
  #ifdef WEBGL2
  return textureLod(displaySource,tc,aperture).rgb;
  #else
  return texture2D(displaySource,tc,aperture).rgb;
  #endif
}
vec3 emitted(vec2 uv,float side){
  vec2 tc=mix(clamp(uv,0.,1.),vec2(.5),.30);
  vec2 broad=mix(tc,vec2(.5),.44);
  vec3 sheet;
  if(side==0.){
    sheet=.56*panelAverage(maneuverLight,tc,5.55)+.44*panelAverage(maneuverLight,broad,6.65);
  }else{
    tc.x=.5*tc.x+(side<0.?0.:.5);
    broad.x=.5*broad.x+(side<0.?0.:.5);
    sheet=.56*panelAverage(instrumentsLight,tc,4.37)+.44*panelAverage(instrumentsLight,broad,5.36);
  }
  float grey=dot(sheet,vec3(.21,.72,.07));
  sheet=mix(sheet,vec3(grey),.24);
  return sheet*sheet;
}
`
export const reflectedInstruments = `
${panelLight}
varying vec2 bezel;
vec3 spill(vec3 n,vec3 reflection,float metallic,float rough){
  if(stock.y>-.177||abs(stock.x)>.71||stock.z< -1.36)return vec3(0.);
  bool trim=bezel.x< -8.;
  float side=trim?(bezel.x> -10.5?0.:(bezel.x> -11.5?-1.:1.)):(abs(stock.x)<.253?0.:sign(stock.x));
  vec3 origin=side==0.?vec3(0.,-.3832,-.82982):.85*vec3(.445*side,-.355,-.845);
  vec3 front=normalize(side==0.?vec3(0.,1.,.147):vec3(-.48*side,.73,.68));
  float h=dot(stock-origin,front);
  vec3 projected=stock-front*h;
  vec2 uv;
  if(side==0.){
    uv=vec2(.5+projected.x/.442,(.354-dot(projected-origin,normalize(vec3(0.,.147,-1.))))/.626);
  }else{
    vec2 xy=.5+projected.xy*vec2(.468987,-.834066)/max(-projected.z,.12);
    uv=vec2(.5+(xy.x-.5-side*.25)/${glass.width},(xy.y-${glass.top})/${glass.height});
  }
  float edge=length(max(abs(uv-.5)-vec2(.442,.46),0.));
  float separation=trim?bezel.y:length(vec2(.32*edge,h));
  if(separation>.124||(!trim&&h<-.022))return vec3(0.);
  vec3 toward=normalize((origin-stock+front*.004)*stretch);
  float face=sat(dot(n,toward));
  float spec=pow(sat(dot(reflection,toward)),3.+6.*(1.-rough));
  float reaching=trim?ridge(separation,.021):ridge(separation,.049)*.31;
  float reflectance=.047+.16*face+(.074+.43*metallic)*spec;
  return emitted(uv,side)*reaching*reflectance;
}`
