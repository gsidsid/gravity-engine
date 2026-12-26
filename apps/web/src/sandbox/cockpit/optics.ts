// Environment lighting is evaluated in the real pressure frame. The
// outside cube is shared with the hull. It never contains the flight deck.
export const directionalLight = `
uniform mat4 world;
uniform vec3 solar;
#ifdef CABIN_CAPTURE
uniform samplerCube outside;
uniform float maxMip;
#endif
vec3 lookOutside(vec3 r,float rough){
  #ifdef CABIN_CAPTURE
    vec3 d=normalize(world[0].xyz)*r.x+normalize(world[1].xyz)*r.y+normalize(world[2].xyz)*r.z;
    float level=clamp(rough*rough*1.37+.08,.08,.93)*maxMip;
    vec3 sampleRGB=textureLod(outside,d*vec3(1.,-1.,-1.),level).rgb;
    return pow(max(sampleRGB,vec3(0.)),vec3(2.2));
  #else
    return day*mix(vec3(.05),vec3(.29,.35,.42),sat(.52+.47*dot(r,sky)));
  #endif
}
float aperture(vec3 d){
  return smoothstep(-.53,.41,.21*d.y-d.z)*smoothstep(-.61,.04,d.y);
}
vec3 radiance(vec3 r,float rough,vec3 point){
  float outer=smoothstep(-.34,-.17,point.y);
  float admit=mix(aperture(r),.32+.68*aperture(r),outer);
  vec3 window=lookOutside(r,rough);
  return (.026+.84*admit)*window;
}
`
// Anti-reflection coating over a fine matte diffusion layer. Incoming light
// adds in intensity, so a reflection lifts blacks much more than bright type.
export const displayGlass = `
uniform vec3 light,sky;
uniform float ambientLight;
float sat(float x){return clamp(x,0.,1.);}
float ridge(float d,float w){return 1./(1.+d*d/(w*w));}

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
  // As the pilot moves, unresolved grain used to change the brightness
  // of individual pixels across the entire instrument. Attenuate each
  // frequency with its screen-space footprint before applying it to
  // both the normal and the transmitted light.
  vec2 cells=uv*vec2(523.,301.),scratches=uv*vec2(118.,653.);
  vec2 dg=fwidth(cells),df=fwidth(scratches);
  float grit=grain(floor(cells))*(1.-smoothstep(.33,.91,max(dg.x,dg.y)));
  float fine=frost(scratches)*(1.-smoothstep(.33,.91,max(df.x,df.y)));
  float haze=frost(uv*vec2(11.,24.));
  vec3 N=normalize(normal+.027*vec3(.24*haze+.35*grit,fine,-.46*grit));
  vec3 R=reflect(-V,N);
  float facing=sat(dot(N,V));
  float rim=pow(1.-facing,4.);
  float rough=.24+.11*fine+.096*haze;
  vec3 env=ambientLight*vec3(.5,.63,.79)*(.12+.72*sat(dot(R,sky)));
  float sun=sat(dot(N,light));
  float slope=dot(R,normalize(vec3(-.21,.95,.27)));
  float roof=ridge(slope-.81,.035+rough*.17)*smoothstep(.44,.85,R.y);
  // A filter over a near-black substrate. Use the same radiance units
  // and the same compressive shoulder as the surrounding powder coat.
  float ambient=ambientLight*(.8+.2*sun);
  vec3 bounced=vec3(.0019,.0021,.0022)*(.44+.60*sun+.25*haze+.16*fine);
  bounced+=vec3(.0051,.0054,.0056)*roof*(.51+.49*sun);
  bounced+=min(vec3(.032),env*(.009+.044*rim)*(.89+.25*haze+.17*grit));
  bounced*=.025+.31*ambient;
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
