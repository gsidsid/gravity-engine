import { maxExhaust } from './propulsion'

// One analytic ray/finite plume intersection per active exit. Reuse the
// wind field's tileable volume. Only rays through hot gas read that volume.
// A foreground depth check on both rays keeps the hull edge stationary.
export const refraction = `
uniform vec4 jetStart[${maxExhaust}],jetSpan[${maxExhaust}],jetInfo;
uniform vec3 jetWind;

vec2 exhaustBend(vec3 ray,float range){
  if(jetInfo.x<.5||jetInfo.z<.006)return vec2(0.);
  vec3 eyeWorld=cameraWorld[3].xyz;
  vec3 closest=eyeWorld+ray*clamp(-dot(eyeWorld,ray),0.,range);
  if(dot(closest,closest)>42.*42.)return vec2(0.);
  vec2 offset=vec2(0.);
  float front=range,t=jetInfo.y;
  for(int i=0;i<${maxExhaust};i++){
    if(float(i)>=jetInfo.x)break;
    vec4 nozzle=jetStart[i],column=jetSpan[i];
    vec3 exitDelta=nozzle.xyz-eyeWorld;
    float radius=nozzle.w;
    vec3 gas=column.xyz;
    float span=length(gas);
    if(span<.015)continue;
    vec3 wind=vec3(jetWind.x,0.,jetWind.y);
    gas+=wind*min(.067,span*.005);
    vec3 perp=exitDelta-ray*dot(ray,exitDelta);
    vec3 slope=gas-ray*dot(ray,gas);
    float q=dot(slope,slope);
    float f=clamp((.34*radius*radius-dot(perp,slope))/(q+radius*radius),0.,1.);
    vec3 delta=perp+slope*f;
    float depth=dot(exitDelta+f*gas,ray);
    float width=1.09*radius+span*.118*f;
    if(depth<.07 || depth>=range || dot(delta,delta)>width*width)continue;
    float envelope=1.-dot(delta,delta)/(width*width);
    float strength=envelope*envelope*column.w*(1.-smoothstep(.62,1.,f));
    strength*=smoothstep(0.,width*.86,range-depth)*min(1.,width*55./depth);
    vec3 p=(delta+f*gas)*(.21/(.46+width))+.061*nozzle.xyz;
    // Independent phase speeds along the jet and across the shear layer.
    p-=gas*(.54*t/span)+wind*(.012*t);
    float x=textureLod(bank,p,0.).r;
    float y=textureLod(bank,p.zxy*1.57+vec3(.32,.22,t*.21),0.).r;
    offset+=strength*vec2(x-.5,y-.5);
    front=min(front,depth-.16*width);
  }
  if(dot(offset,offset)<1.e-9)return vec2(0.);
  vec2 bend=clamp(offset*jetInfo.z*(.011+.004*jetWind.z),vec2(-.004),vec2(.004));
  bend.x*=projection.x/projection.y;
  vec2 sampleAt=clamp(vUV+bend,vec2(.001),vec2(.999));
  vec3 sight=vec3((sampleAt-projection.zw)/projection.xy,-1.);
  if(linearDepth(sampleAt)*length(sight)<front)return vec2(0.);
  return sampleAt-vUV;
}
`
