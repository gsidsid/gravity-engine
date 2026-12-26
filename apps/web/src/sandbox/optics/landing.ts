import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'

/** The gear supplies a projector only over a surveyed receiving surface. */
export type LandingProjector = (receiver: ShaderMaterial) => void

export const landingUniforms = [
  'vehicle',
  'power',
  'vanes',
  'lights',
  'feet',
  'hullReveal',
  'searchOrigin',
  'searchAxis',
  'workOrigin',
  'workAxis',
  'motor',
  'bogie',
  'fore',
  'aft',
]

// On a deck, sample a horizontal plane. On a hillside, evaluate the same
// cones and wheel footprints on the rock itself. Both position and normal
// are in ship coordinates. Offsets for the outer fade are in site metres.
export const landingGLSL = `
  uniform mat4 vehicle;
  uniform vec3 searchOrigin,searchAxis,workOrigin,workAxis,motor,fore,aft;
  uniform float power,lights,feet,hullReveal;
  uniform vec2 vanes;
  uniform vec4 bogie;
  float flood(vec3 at,vec3 origin,vec3 axis,vec3 up,float spread,float reach){
    vec3 ray=at-origin;
    float d2=max(.001,dot(ray,ray));
    float d=dot(ray,axis);
    float radius=.22+max(d,0.)*spread;
    float radial=max(0.,d2-d*d)/(radius*radius);
    float edge=1.-smoothstep(.49,1.33,radial);
    float pool=.45*edge+.33*exp(-1.42*radial)+.22*exp(-.32*radial);
    float diffuse=clamp(-dot(up,ray)*inversesqrt(d2),0.,1.);
    return pool*diffuse*smoothstep(0.,.4,d)/(1.+d2/reach);
  }
  float wheelShade(vec3 at,vec3 foot){
    vec3 delta=vec3(at.xy,abs(at.z))-foot;
    float h=max(0.,-delta.y);
    // Resolve the wheel contact patches as the gear settles. The soft
    // occlusion from the bogie remains visible between the tires.
    vec2 d=abs(delta.xz);
    float outer=abs(d.x-bogie.x);
    vec2 wheel=vec2(mix(outer,min(d.x,outer),bogie.w),abs(d.y-bogie.y));
    vec2 edge=max(wheel-vec2(.044,.067)*bogie.z,vec2(0.));
    float w=.074*bogie.z+.61*h;
    vec2 body=max(d-vec2(bogie.x,.142),vec2(0.));
    float shadow=.67*exp(-dot(edge,edge)/(w*w))+.33*exp(-dot(body,body)/(.065+.58*h));
    return shadow*(1.-smoothstep(.015,1.32,h));
  }
  vec4 landingWash(vec3 at,vec3 up,vec2 offset){
    vec3 color=vec3(0.);
    if(lights>.0){
      vec3 mirror=vec3(1.,1.,-1.);
      float beam=flood(at,searchOrigin,searchAxis,up,.318,218.)
                +flood(at,mirror*searchOrigin,mirror*searchAxis,up,.318,218.);
      float work=flood(at,workOrigin,workAxis,up,.592,23.)
                +flood(at,mirror*workOrigin,mirror*workAxis,up,.592,23.);
      color+=vec3(.667,.698,.729)*beam+vec3(.328,.284,.219)*work;
    }
    if(power>.0){
      vec2 spot=abs(at.xz-(at.y-motor.y)*vanes);
      vec3 jet=vec3(spot.x,at.y,spot.y)-motor;
      float w=.623+.38*max(-jet.y,0.);
      float r=dot(jet.xz,jet.xz)/(w*w);
      float falloff=1.-smoothstep(1.,4.2+3.7*power,-jet.y);
      float hot=exp(-1.9*r)+.211*exp(-.41*r);
      color+=vec3(.216,.398,.558)*hot*falloff*power*smoothstep(-.19,.6,-jet.y);
    }
    float shadow=feet>0.?.49*feet*(wheelShade(at,fore)+wheelShade(at,aft)):0.;
    float fade=(1.-smoothstep(36.,49.,length(offset)))*hullReveal;
    return vec4(color/(1.+.65*color),shadow)*fade;
  }
`
