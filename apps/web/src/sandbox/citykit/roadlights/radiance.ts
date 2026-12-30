// Shared by the traced quarter-frame and the full-size shading pass.
// Direct moonlight goes through the same occlusion tests as the sun.
// The atmosphere sees a wider, softer emitter over the occupied districts.
export const terms = String.raw`
uniform vec2 streetLens;  // active capital, water retained after rainfall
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
  // Vapour between buildings catches light well before the path
  // reaches the full thickness of the cloud deck. Scale by the
  // integrated district power so an open or rural sky stays dark.
  float humid=.41*urbanNight.z+.59*urbanNight.w;
  float layer=p*(1.-smoothstep(.06,.46,p))*(1.-smoothstep(.18,.93,abs(v.y)));
  // Near-horizontal sightlines through the first blocks collect
  // return from the wet streets as well as the distant cloud bank.
  // Tie the local term to occupied air and roll it off through
  // the district, well before the long-range flight contribution.
  float canyon=layer*(1.-smoothstep(.042,.19,p));
  float glow=(min(1.5,p)+layer*(.47+.81*humid)+canyon*(.69+2.04*humid))*afterglow.w;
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
    // The contact ray brings streams of new buildings, signs and vehicles
    // into the mirror even though the static acceleration structure has no
    // matching triangles. Daytime clear coat sees its surroundings too.
    bool vehicle=code>=249&&code<=255&&depth<38.;
    bool wetRoad=code<8&&(kind==1||kind==7)&&N.y>.84&&streetLens.y>.095;
    float amount=max(urbanNight.x,streetLens.x*(vehicle?1.:(wetRoad?.93:0.)));
    if(amount>.01&&kind!=5&&depth<165.&&rough<.393&&!aboard(code)){
      float weight=amount*(1.-smoothstep(.186,.393,rough))*(1.-smoothstep(82.,165.,depth));
      if(weight>.002){
        vec4 facade=vec4(0.);
        // A stationary car under a display gantry is the only combination
        // of restless (31) and heated (7). Resolve only its non-metallic
        // windscreens in the reserved .069 safety-glass roughness channel.
        // An ordinary car, a platform, a sign or paint still takes the
        // standard city ray below.
        if(code==255&&meta.r<.002&&abs(rough-.069)<.004&&N.y>.09&&depth<19.){
          // A random stride across the ceiling can overshoot a narrow
          // light by a metre. Find the first crossing with the mean glass
          // normal, then intersect its tangent plane before reading light.
          mat3 back=transpose(mat3(observer));
          vec3 a=back*((P-eye)+N*lift),axis=back*reflect(-V,N);
          float previous=.08;
          for(int j=1;j<=9;j++){
            float u=float(j),travel=.14+.24*u+.056*u*u;
            vec3 v=a+axis*travel;
            if(v.z> -clip.x*1.5)break;
            vec2 st=(v.xy/(-v.z)/lens.xy-lens.zw)*.5+.5;
            if(any(lessThan(st,vec2(0.)))||any(greaterThanEqual(st,vec2(1.))))break;
            ivec2 tap=ivec2(st*full);
            float surface=metres(texelFetch(depthMap,tap,0).r);
            if(-v.z-surface<.009+.001*surface){previous=travel;continue;}
            vec3 n=back*normalOf(texelFetch(surfaceNormal,tap,0));
            float incidence=dot(axis,n);
            if(incidence>=-.09)break;
            float hit=dot(viewRay((vec2(tap)+.5)/full)*surface-a,n)/incidence;
            if(hit<previous-.085||hit>travel+.039)break;
            v=a+axis*hit;
            if(v.z> -clip.x*1.5)break;
            st=(v.xy/(-v.z)/lens.xy-lens.zw)*.5+.5;
            vec2 rim=min(st,1.-st);
            if(any(lessThan(rim*full,vec2(2.))))break;
            tap=ivec2(st*full);
            float error=abs(metres(texelFetch(depthMap,tap,0).r)+v.z);
            if(error>.093+.004*surface)break;
            vec4 emitted=texelFetch(emission,tap,0);
            vec4 material=texelFetch(surfaceMeta,tap,0);
            int type=int(material.a*255.+.5)&7;
            if(type==0||type==5||emitted.a>.5)break;
            vec3 face=normalOf(texelFetch(surfaceNormal,tap,0));
            vec3 rgb=texelFetch(surfaceBase,tap,0).rgb;
            vec3 bounceSky=skyGain*skyward(normalize(face+vec3(0.,.35,0.)),skyMips-1.)*(.42+.3*max(0.,face.y))*material.b;
            vec3 reflected=rgb*rgb*(bounceSky+sunLight*max(0.,dot(face,sunward))*material.g*.3183);
            // A small footprint on the source, in linear units. Leave
            // ambient reflection on the laminate and soften the secondary
            // reflection of bright tubes most at normal incidence.
            vec3 lamp=.5*unpack(emitted.rgb);
            for(int k=0;k<4;k++){
              ivec2 off=ivec2(k==0?1:k==1?-1:0,k==2?1:k==3?-1:0);
              vec4 sampleLight=texelFetch(emission,tap+off,0);
              if(sampleLight.a<.5)lamp+=.125*unpack(sampleLight.rgb);
            }
            float coating=1.-.47*smoothstep(.19,.93,dot(V,N));
            reflected+=lamp*coating*(type==4?.04:kindled);
            facade=vec4(reflected,smoothstep(0.,.075,min(rim.x,rim.y))*(1.-smoothstep(5.,7.,hit)));
            break;
          }
        }else if(vehicle||wetRoad){
          vec3 specular=reflect(-V,N);
          // Rough film broadens a reflection. Its stability comes from
          // the measured slope and the scene depth, not a different
          // reflected pixel every frame on parked bodywork.
          vec3 lobe=normalize(mix(specular,r,vehicle?.146:.31));
          facade=localReturn(P+N*lift,lobe,depth,rough,wetRoad);
          // The primary screen hit has first refusal. Elsewhere keep the
          // survey wall if it is closer than the static ray, or if that
          // ray ended in the sky. Gallery glass already has a room pass.
          if(vehicle&&code<=250&&streetLens.x>.01&&facade.a<.996){
            vec4 opposite=streetElevation(P+N*lift,lobe,rough,far);
            float scope=streetLens.x*(1.-smoothstep(23.,38.,depth));
            seen=mix(seen,opposite.rgb,opposite.a*scope*weight*.953);
          }
        }else{
          facade=mirrored_(P+N*lift,r,min(93.,13.+depth*1.96),
            stratum(gl_FragCoord.xy,7.).x,sparing>.5?12:16,1.);
        }
        float useful=smoothstep(.003,.088,luminance(facade.rgb));
        seen=mix(seen,facade.rgb,facade.a*weight*((vehicle||wetRoad)?.94:(.42+.56*useful)));
      }
    }
`
