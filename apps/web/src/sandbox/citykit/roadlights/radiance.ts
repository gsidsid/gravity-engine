// Shared by the traced quarter-frame and the full-size shading pass.
// Direct moonlight goes through the same occlusion tests as the sun.
// The atmosphere sees a wider, softer emitter over the occupied districts.
export const terms = String.raw`
uniform vec4 lunar;       // topocentric direction and phase-corrected flux
uniform vec4 urbanNight;  // exposed city, extinction per metre, cloud, rain
`

export const skyglow = String.raw`
uniform vec4 wardSky[4]; // world centre, inverse radius
uniform vec4 wardPower;
uniform vec4 afterglow;   // district spectrum and scattering strength

// Integrate (1+r²)^(-3/2) analytically along the visible ray through a
// compressed sphere. A short sightline in front of a wall captures only
// the intervening air. Flying through the layer never crosses a plane.
vec3 cityVeil(vec3 P,vec3 eye,bool open){
  if(urbanNight.x<=0.)return vec3(0.);
  vec3 v=P-eye;
  float run=max(.01,length(v));
  v/=run;
  run=open?26000.:min(26000.,run);
  // Equivalent path of an attenuated source in a homogeneous
  // atmosphere. Limit the lit district to the air we can actually see.
  // Preserve metre-scale paths when 1-exp(-x) would lose precision.
  float tauView=run*urbanNight.y;
  run*=tauView<.006?1.-.5*tauView:(1.-exp(-tauView))/tauView;
  float bank=1.+.43*urbanNight.z;
  vec3 shape=vec3(1.,6.13/bank,1.);
  vec3 ray=v*shape;
  float speed=max(1.e-6,length(ray));
  ray/=speed;
  float f=0.;
  for(int i=0;i<4;i++){
    vec4 a=wardSky[i];
    if(wardPower[i]<=0.)continue;
    vec3 path=(a.xyz-eye)*shape*a.w;
    float t=dot(path,ray);
    vec3 w=path-ray*t;
    float k=dot(w,w)+1.,endPoint=run*speed*a.w-t;
    float tau=t*inversesqrt(k+t*t)+endPoint*inversesqrt(k+endPoint*endPoint);
    f+=wardPower[i]*max(0.,tau)/k;
  }
  // Lit low cloud over the centre, a clean zenith out on the approach.
  float p=f*urbanNight.x/speed;
  float glow=min(1.5,p)*afterglow.w;
  vec3 tone=mix(afterglow.rgb,vec3(.86,.92,1.04),.24*urbanNight.w);
  return tone*glow;
}
`

export const moonPath = String.raw`
  if(lunar.w>.00003&&dot(N,lunar.xyz)>.0){
    float cosL=dot(N,lunar.xyz);
    // Small geometry does not live in the tracing tree. Consult the
    // visible depth first. A roof, hull or overpass can still cut off
    // the beam when its caster stands behind the observer.
    bool cover=depth<360.&&!aboard(code)&&nearby(P+N*lift,lunar.xyz,
      clamp(.18*depth,4.,54.),clamp(.023*depth,.24,3.5),9,stratum(gl_FragCoord.xy,5.).y);
    float visibility=cover?smoothstep(255.,360.,depth):1.;
    if(visibility>0.&&depth<1450.&&blocked(from,lunar.xyz*turn_(),1600.))
      visibility*=smoothstep(1100.,1450.,depth);
    if(visibility>0.){
      vec3 iceLight=mix(vec3(1.04,.925,.808),vec3(.727,.871,1.09),smoothstep(.03,.42,lunar.y));
      light+=iceLight*(lunar.w*.31831*cosL*visibility);
    }
  }
`

export const reflectionPath = String.raw`
    // City instances stream independently of the site acceleration
    // structure. Use a single contact ray only on close glossy pixels
    // and retain the existing traced result for missing/off-screen hits.
    if(urbanNight.x>.01&&kind!=5&&depth<165.&&rough<.365&&!aboard(code)){
      float weight=urbanNight.x*(1.-smoothstep(.18,.365,rough))*(1.-smoothstep(82.,165.,depth));
      if(weight>.002){
        vec4 facade=mirrored_(P+N*lift,r,min(93.,13.+depth*1.96),
          stratum(gl_FragCoord.xy,7.).x,sparing>.5?12:16,1.);
        float useful=smoothstep(.003,.088,luminance(facade.rgb));
        seen=mix(seen,facade.rgb,facade.a*weight*(.42+.56*useful));
      }
    }
`
