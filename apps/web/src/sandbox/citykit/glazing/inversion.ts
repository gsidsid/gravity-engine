// Optical thickness in metres of polluted air above the Alpine valley.
// For a horizontal line through one overlapping layer this is density at
// the midpoint. For a crossing use the integral of the same cubic, which
// stays continuous at grazing angles without marching through empty sky.
export const inversion = /* glsl */ `
uniform vec4 cityLayer;  // valley, snow, airfield elevation, clock
float capIntegral(float h){
  float u=clamp(h,0.,1.);
  return min(h,0.)+u*(1.-u*u*(1.-.5*u));
}
float capWeight(float a,float b){
  if(abs(b-a)<.015)return 1.-smoothstep(0.,1.,.5*(a+b));
  return clamp((capIntegral(b)-capIntegral(a))/(b-a),0.,1.);
}
// Snowfields return diffuse skylight across the settlement. The near
// surface term is applied to incident light, before albedo, guide lamps
// and emissive windows. The horizon term fades out toward the high sky.
vec3 snowReturn(vec3 incoming,float amount) {
  float l=luminance(incoming);
  float red=smoothstep(.02,.61,(incoming.r-incoming.b)/max(.02,l));
  return mix(incoming,l*vec3(.815,1.018,1.238),cityLayer.y*amount*(.27+.63*red));
}
vec3 throughCity(vec3 light,vec3 P,vec3 eye,bool open){
  vec3 ray=P-eye;
  float dist=max(.001,length(ray));
  ray/=dist;
  vec3 start=(toSite*vec4(eye,1.)).xyz;
  start.y-=cityLayer.z;
  vec3 dir=mat3(toSite)*ray;
  float run=open?9000.:min(9000.,dist);
  vec3 endPoint=start+dir*run;
  if(min(start.y,endPoint.y)>690.)return light;
  // Sample at the centre of the intercepted column. The wind carries
  // fine threads down-valley inside a much slower bank between the ridges.
  float pivot=clamp((260.-start.y)*dir.y/(dir.y*dir.y+.0025),0.,run);
  vec2 here=start.xz+dir.xz*mix(min(.54*run,1000.),pivot,smoothstep(.025,.19,abs(dir.y)));
  float district=1.-smoothstep(15700.,22400.,length(here));
  vec2 wind=dust.zw*.39+vec2(.56,-.32)*cityLayer.w;
  float bank=smoothed((here-.22*wind)*vec2(.00066,.00113)+41.);
  float wisp=smoothed((here-wind)*vec2(.00375,.00196)+21.);
  float eddy=smoothed((here-1.3*wind)*vec2(.0081,.0056));
  float boundary=165.+215.*bank+87.*(wisp-.5)+28.*(eddy-.5);
  float a=start.y-boundary,b=endPoint.y-boundary;
  float body=capWeight((a+110.)/247.,(b+110.)/247.);
  if(body<=.0001)return light;
  float nearGround=capWeight((a+315.)/237.,(b+315.)/237.);
  float km=run*.001*max(0.,body-.65*nearGround);
  float tau=km*cityLayer.x*district*(.34+.94*bank+.37*wisp+.14*eddy);
  // The clean upper atmosphere still supplies the far horizon. Retain
  // bright point sources and light the stratum by the actual sky and sun.
  tau=1.85*(1.-exp(-tau/1.85));
  float forward=max(0.,dot(ray,sunward));
  vec3 ambient=fogLight(ray);
  vec3 fill=mix(ambient,vec3(luminance(ambient)),.56)*vec3(.95,.978,1.01);
  vec3 warmth=sunLight*(.008+.044*pow(forward,5.)+.077*pow(forward,23.));
  return mix(light,fill+warmth,1.-exp(-tau*vec3(.95,1.,1.036)));
}
`
