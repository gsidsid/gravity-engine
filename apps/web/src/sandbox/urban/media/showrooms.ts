import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Constants } from '@babylonjs/core/Engines/constants'
import type { Addressed } from '../../citykit/showrooms/survey'
import { windows } from '../../citykit/showrooms/glass'
import { Batch, optics } from './optics'

const vertex=String.raw`
attribute vec3 position,axis,uv;
attribute vec4 spec;
varying vec3 normal,look,pane;
varying vec4 paneSize;
varying float attenuation;
void main(){
  gl_Position=projection*inView(position);
  normal=axis;
  look=eye-position;
  pane=uv;
  paneSize=spec;
  attenuation=visibilityAt(position)*(1.-smoothstep(3600.,6100.,length(look)));
}
`

const fragment=String.raw`
precision highp float;
uniform vec4 air;
varying vec3 normal,look,pane;
varying vec4 paneSize;
varying float attenuation;
void main(){
  vec3 v=normalize(look);
  float cosine=dot(v,normal);
  vec3 ray=reflect(-v,normal);
  vec2 inset=min(pane.xy,paneSize.xy-pane.xy);
  vec2 footprint=clamp(fwidth(pane.xy),.004,3.);
  float night=air.y;
  float incidence=abs(cosine);
  float fresnel=.041+.892*pow(clamp(1.-incidence,0.,1.),5.);
  float horizon=smoothstep(-.11,.33,ray.y);
  vec3 airLight=mix(vec3(.25,.218,.191),vec3(.53,.676,.72),horizon);
  airLight*=mix(1.,.112,night);
  vec3 tint=paneSize.z<4.?vec3(.54,.81,.77):(paneSize.z<6.?vec3(.72,.72,.91):vec3(.87,.75,.53));
  // Paired reflections of the overhead linear fixtures on the inside
  // face of each insulated light. Their angle follows the observer.
  float reflection=pane.y+ray.y*7./max(.10,incidence);
  float lights=abs(reflection-paneSize.y+2.12);
  float spread=clamp(fwidth(reflection),.03,3.);
  float streak=(1.-smoothstep(.21,.36+spread,lights))*min(1.,.36/spread);
  float sight=smoothstep(-.04,.03,cosine);
  float joint=1.-smoothstep(.09,.15+footprint.x,inset.x);
  joint*=min(1.,.2/footprint.x);
  float cuff=1.-smoothstep(.74,1.54,inset.y);
  float temper=.87+.14*pane.z;
  vec3 colour=airLight*(.8+.2*tint)+tint*.031;
  colour+=streak*mix(vec3(.59,.51,.43),tint,.32)*(.74-.57*sight);
  colour=mix(colour,vec3(.057,.062,.061),.71*max(joint,cuff));
  float opacity=(.074+.48*fresnel+joint*.25+cuff*.16)*temper;
  gl_FragColor=vec4(colour,clamp(opacity*attenuation,0.,.76));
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
