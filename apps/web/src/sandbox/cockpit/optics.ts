// Keep the sky, limb and pressure frame reflections of metal and glass in phase.
export const directionalLight = `
// Direction of the limb and solar reflection vary with attitude. Incoming
// light below the cowl is dominated by the dark flight deck.
vec3 radiance(vec3 r,float spread,vec3 sky,vec3 sun,vec3 p){
  float t=dot(r,sky),toward=sat(dot(r,sun));
  float day=.8+.2*dot(sun,sky);
  float limb=ridge(t+.31,.025+.24*spread);
  float earth=1.-smoothstep(-.36-.28*spread,-.24+.28*spread,t);
  float cone=smoothstep(-.48-.24*spread,.26+.24*spread,.21*r.y-r.z);
  float opening=smoothstep(-.59-.22*spread,-.18+.22*spread,r.y);
  vec3 horizon=vec3(.089,.158,.254)*earth*day+vec3(1.025,1.73,2.6)*limb*day;
  vec3 sunward=vec3(2.75,2.1,1.55)*pow(toward,36./(.12+spread));
  vec3 glazing=vec3(.019,.038,.073)+horizon+sunward;
  float arch=ridge(r.y+.62*r.z-.69,.029+.059*spread)*smoothstep(-.6,.1,r.z);
  vec3 cabin=vec3(.018,.022,.029)+vec3(.48,.51,.53)*arch;
  cabin+=vec3(.07,.205,.24)*ridge(r.y+.68,.07+.18*spread);
  cabin+=vec3(.24,.126,.058)*ridge(r.z-.58,.036+.1*spread)*sat(r.x);
  // The polished returns also see the broad, pale inner face of a
  // lateral window, opposite the active beam. A long diffuse highlight
  // narrows as the finish becomes smoother.
  float sideLight=smoothstep(.2,.8,abs(r.x))*ridge(r.y+.14,.071+.47*spread);
  float alternate=ridge(.94*r.y-.47*r.z-.02,.072+.19*spread)*sat(-sign(p.x)*r.x);
  float sideSun=sat(dot(sun,normalize(vec3(sign(p.x),.36,-.18))));
  vec3 sill=vec3(1.46,1.69,1.84)*(sideLight+.55*alternate)*(.19+.32*day+.69*sideSun);
  return mix(cabin,glazing,.20+.8*cone*opening)+sill;
}
`

// Anti-reflection coating over a fine matte diffusion layer. Incoming light
// adds in intensity, so a reflection lifts blacks much more than bright type.
export const displayGlass = `
uniform vec3 light,sky;
// Daylight in the cabin, 0 to 1. What the cover glass mirrors dims with it.
uniform float daylight;
float sat(float x){return clamp(x,0.,1.);}
float ridge(float d,float w){return 1./(1.+d*d/(w*w));}
${directionalLight}
float grain(vec2 q){
  vec3 h=fract(q.xyx*vec3(.1031,.1030,.0973));
  h+=dot(h,h.yzx+33.33);
  return fract((h.x+h.y)*h.z)-.5;
}
float frost(vec2 p){
  vec2 q=floor(p),t=fract(p);
  t=t*t*(3.-2.*t);
  return mix(mix(grain(q),grain(q+vec2(1.,0.)),t.x),mix(grain(q+vec2(0.,1.)),grain(q+1.),t.x),t.y);
}
vec3 laminate(vec2 uv,vec3 beam,vec3 halo,vec3 point,vec3 normal,float amount){
  if(amount<.001)return beam;
  vec3 V=normalize(-point);
  float grit=grain(floor(uv*vec2(523.,301.)));
  float fine=frost(uv*vec2(118.,653.));
  float haze=frost(uv*vec2(11.,24.));
  vec3 N=normalize(normal+.027*vec3(.24*haze+.35*grit,fine,-.46*grit));
  vec3 R=reflect(-V,N);
  float facing=sat(dot(N,V));
  float rim=pow(1.-facing,4.);
  float rough=.24+.11*fine+.096*haze;
  vec3 env=radiance(R,rough,sky,light,point);
  float sun=sat(dot(N,light));
  float slope=dot(R,normalize(vec3(-.21,.95,.27)));
  float roof=ridge(slope-.81,.035+rough*.17)*smoothstep(.44,.85,R.y);
  // A filter over a near-black substrate. Use the same radiance units
  // and the same compressive shoulder as the surrounding powder coat.
  float ambient=.45+.35*sat(.5+.5*dot(light,sky))+.2*sun;
  vec3 bounced=vec3(.0019,.0021,.0022)*(.44+.60*sun+.25*haze+.16*fine);
  bounced+=vec3(.0051,.0054,.0056)*roof*(.51+.49*sun);
  bounced+=min(vec3(.032),env*(.009+.044*rim)*(.89+.25*haze+.17*grit));
  bounced*=daylight;
  float edge=min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y));
  float falloff=(.69+.31*smoothstep(.016,.195,edge))*(1.-.46*dot(uv-.5,uv-.5));
  vec3 linear=beam*beam;
  float grey=dot(linear,vec3(.2126,.7152,.0722));
  vec3 emission=mix(linear,vec3(grey),.17);
  float transmission=(.66+.11*ambient-.14*rim)*falloff;
  // Scatter a small fraction into the neighbouring pixel gaps and
  // the surrounding resin. Keep the central image unfiltered on zoom.
  vec3 lightAtEye=emission*transmission+halo*halo*.133*falloff+bounced;
  vec3 mapped=lightAtEye*(1.+lightAtEye*.12)/(1.+lightAtEye);
  vec3 glass=sqrt(max(vec3(0.),mapped));
  return mix(beam,glass+(.016*grit+.009*fine),amount);
}`
