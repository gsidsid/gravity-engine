import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Constants } from '@babylonjs/core/Engines/constants'
import type { Addressed } from '../../citykit/showrooms/survey'
import { windows } from '../../citykit/showrooms/glass'
import { Batch, optics } from './optics'

const panes = /* wgsl */ `
varying normal: vec3f;
varying look: vec3f;
varying pane: vec3f;
varying paneSize: vec4f;
varying attenuation: f32;
`

const vertex = panes + /* wgsl */ `
@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  let look = uniforms.eye-input.position;
  vertexOutputs.position = uniforms.projection*inView(input.position);
  vertexOutputs.normal = input.axis;
  vertexOutputs.look = look;
  vertexOutputs.pane = input.uv;
  vertexOutputs.paneSize = input.spec;
  vertexOutputs.attenuation = visibilityAt(input.position)*(1.-smoothstep(3600.,6100.,length(look)));
}
`

const fragment = panes + /* wgsl */ `
@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let pane = input.pane;
  let size = input.paneSize;
  let v = normalize(input.look);
  let cosine = dot(v,input.normal);
  let ray = reflect(-v,input.normal);
  let inset = min(pane.xy,size.xy-pane.xy);
  let footprint = clamp(fwidth(pane.xy),vec2f(.004),vec2f(3.));
  let night = uniforms.air.y;
  let incidence = abs(cosine);
  let fresnel = .041+.892*pow(saturate(1.-incidence),5.);
  let horizon = smoothstep(-.11,.33,ray.y);
  let airLight = mix(vec3f(.25,.218,.191),vec3f(.53,.676,.72),horizon)*mix(1.,.112,night);
  let tint = select(select(vec3f(.87,.75,.53),vec3f(.72,.72,.91),size.z<6.),vec3f(.54,.81,.77),size.z<4.);
  // Overhead line fixtures reflect on the inner face of the glazing.
  let reflection = pane.y+ray.y*7./max(.10,incidence);
  let lights = abs(reflection-size.y+2.12);
  let spread = clamp(fwidth(reflection),.03,3.);
  let streak = (1.-smoothstep(.21,.36+spread,lights))*min(1.,.36/spread);
  let sight = smoothstep(-.04,.03,cosine);
  let joint = (1.-smoothstep(.09,.15+footprint.x,inset.x))*min(1.,.2/footprint.x);
  let cuff = 1.-smoothstep(.74,1.54,inset.y);
  let temper = .87+.14*pane.z;
  var colour = airLight*(.8+.2*tint)+tint*.031;
  colour += streak*mix(vec3f(.59,.51,.43),tint,.32)*(.74-.57*sight);
  colour = mix(colour,vec3f(.057,.062,.061),.71*max(joint,cuff));
  let opacity = (.074+.48*fresnel+joint*.25+cuff*.16)*temper;
  fragmentOutputs.color = vec4f(colour,clamp(opacity*input.attenuation,0.,.76));
}
`

export function galleryWindows(root:TransformNode,sites:readonly Addressed[]){
  if(!sites.length)return
  const glass=optics(root.getScene(),'City • exhibition glazing',vertex,fragment)
  glass.alphaMode=Constants.ALPHA_COMBINE
  const batch=new Batch()
  for(const site of sites)windows(batch,site)
  batch.mount(root,glass,'City • showroom curtain walls')
  return glass
}
