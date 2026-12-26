// Sandbox albedos and the existing material shaders use display-referred
// values, including super-white emission. Operate on squared intensity for
// scattering and exposure, then roll the highlights off once at the end.
const common=`
precision highp float;
varying vec2 vUV;
uniform highp sampler2D textureSampler;
uniform vec2 pitch;
float luma(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
float peak(vec3 c){return max(c.r,max(c.g,c.b));}
`

export const highlight=common+`
vec3 light(vec2 p){
  vec3 c=clamp(texture2D(textureSampler,p).rgb,0.,5.);
  float energy=mix(luma(c),peak(c),.57);
  float knee=smoothstep(.68,1.33,energy);
  return c*c*knee*min(1.,3.26/max(.004,energy));
}
void main(){
  vec2 d=pitch*.5;
  vec3 a=light(vUV+d)+light(vUV-d);
  d.x=-d.x;
  vec3 b=light(vUV+d)+light(vUV-d);
  gl_FragColor=vec4(.25*(a+b),1.);
}
`

export const spread=common+`
vec3 pairTap(vec2 t){
  return texture2D(textureSampler,vUV+t*pitch).rgb+texture2D(textureSampler,vUV-t*pitch).rgb;
}
void main(){
  vec3 core=texture2D(textureSampler,vUV).rgb;
  vec3 disk=pairTap(vec2(1.33,.4))+pairTap(vec2(-.4,1.33));
  vec3 skirt=pairTap(vec2(2.58,-1.62))+pairTap(vec2(1.62,2.58));
  gl_FragColor=vec4(.20*core+.1375*disk+.0625*skirt,1.);
}
`

const displayCurve=`
uniform float surface;
vec3 develop(vec3 c){
  // Keep the neutral axis and preserve the hue of over-range light.
  // A soft toe lifts true black slightly; daylight has more midtone
  // separation without crushing the unlit side of a night approach.
  c=max(vec3(0.),c);
  float y=luma(c);
  float day=max(0.,surface);
  float local=abs(surface);
  vec3 tint=mix(vec3(.967,1.,1.071),vec3(1.053,1.009,.953),smoothstep(.14,.71,y));
  vec3 grade=mix(vec3(y),c,1.+.134*local);
  grade*=mix(vec3(1.),tint,local);
  float contrast=smoothstep(.042,.634,y);
  grade*=1.+day*(.368*contrast-.245)+.068*local;
  grade+=vec3(.005,.009,.014)*local*(1.-contrast);
  float m=peak(grade);
  float knee=.722;
  float top=max(m-knee,0.);
  float compressed=knee+(1.-knee)*top/(top+1.-knee);
  if(m>knee){
    float white=1.-1./(1.+.35*top);
    grade=mix(grade*(compressed/m),vec3(compressed),white);
  }
  return clamp(grade,0.,1.);
}
`

const optics=`
uniform highp sampler2D plate,nearGlow,farGlow;
uniform float strength;
vec3 glow(vec2 uv){
  vec3 halo=texture2D(nearGlow,uv).rgb*.244+texture2D(farGlow,uv).rgb*.386;
  // The broad lobe was integrated at 1/8 resolution by spread().
  return (halo+.37*texture2D(textureSampler,uv).rgb)*strength;
}
`

// Dedicated fallback and orbital path. No screen-space rays or history
// textures needed when looking at the chart, hangar or distant planet.
export const direct=common+displayCurve+optics+`
void main(){
  vec3 c=max(vec3(0.),texture2D(plate,vUV).rgb);
  vec2 d=.71*pitch;
  float a=luma(texture2D(plate,vUV-d).rgb);
  float b=luma(texture2D(plate,vUV+d).rgb);
  d.x=-d.x;
  float h=luma(texture2D(plate,vUV+d).rgb);
  float k=luma(texture2D(plate,vUV-d).rgb);
  vec2 slope=vec2(b+h-a-k,a+h-b-k);
  vec2 edge=.54*pitch*slope/(length(slope)+.015);
  vec3 along=.5*(texture2D(plate,vUV-edge).rgb+texture2D(plate,vUV+edge).rgb);
  c=mix(c,along,.67*smoothstep(.045,.21,length(slope)));
  gl_FragColor=vec4(develop(sqrt(max(vec3(0.),c*c+glow(vUV)))),1.);
}
`

export const temporal=common+optics+`
uniform highp sampler2D memory;
uniform mat4 cameraWorld,previousWorld,previousShip,shipLocal;
uniform vec4 projection,resolve;
uniform vec2 liftMotion;
uniform float stillFrames;

void main(){
  vec2 uv=vUV+resolve.xy;
  vec2 center=(floor(uv/pitch)+.5)*pitch;
  vec4 src=textureLod(plate,center,0.);
  vec2 dx=vec2(pitch.x,0.),dy=vec2(0.,pitch.y);
  vec4 a=textureLod(plate,center+dx,0.);
  vec4 b=textureLod(plate,center-dx,0.);
  vec4 c=textureLod(plate,center+dy,0.);
  vec4 d=textureLod(plate,center-dy,0.);
  vec4 minimum=min(src,min(min(a,b),min(c,d)));
  vec4 maximum=max(src,max(max(a,b),max(c,d)));
  vec3 lower=minimum.rgb;
  vec3 upper=maximum.rgb;
  vec3 filtered=textureLod(plate,uv,0.).rgb;
  vec2 dist=(uv-center)/pitch;
  // A nearest-sample bias repeats at the difference between the input
  // and output grids. Recover curvature from the four taps already in
  // hand. This preserves a linear ramp at every subpixel phase. Clamp
  // the quadratic estimate at silhouettes and bright, thin lines.
  vec2 f=abs(dist),k=.5*f*(1.-f);
  vec3 curvature=k.x*(2.*src.rgb-a.rgb-b.rgb)+k.y*(2.*src.rgb-c.rgb-d.rgb);
  vec3 present=clamp(filtered+curvature,lower,upper);
  vec3 scatter=max(glow(uv),vec3(0.));
  vec3 now=sqrt(max(present*present+scatter,vec3(0.)));
  gl_FragColor=vec4(now,src.a);
  // Never read uninitialised history on resize, seek or camera cut.
  // Zero times a non-finite texel still poisons its neighbours.
  if(resolve.z<.5)return;

  float z=exp2(16.*src.a)-1.;
  if(stillFrames>0. && z>=2.1){
    // A silhouette can alternate between sky and ground at the exact
    // same pixel. With both rigid frames and the clock stationary, use
    // coverage across phases instead of rejecting each depth alternation.
    vec4 priorPixel=textureLod(memory,vUV,0.);
    if(any(isnan(priorPixel))||any(isinf(priorPixel)))return;
    // Even a paused camera sees new surfaces as detail arrives. Keep
    // both sides of a jittering edge, but never average a vanished
    // hillside into pixels whose entire neighbourhood is at another depth.
    float separation=abs(priorPixel.a-clamp(priorPixel.a,minimum.a,maximum.a));
    if(separation>.0068)return;
    vec3 lo=sqrt(lower*lower+scatter), hi=sqrt(upper*upper+scatter);
    vec3 outside=priorPixel.rgb-clamp(priorPixel.rgb,lo,hi);
    float refresh=smoothstep(.062,.32,peak(abs(outside)));
    // On a still edge, accumulate the sharp subpixel samples. Give
    // smooth fog and sky equal weight across the jitter cycle.
    float edge=smoothstep(.012,.065,peak(upper-lower));
    float coverage=mix(1.,.06+3.92*exp(-13.2*dot(dist,dist)),edge);
    float take=coverage/(stillFrames+coverage);
    vec3 sampleLight=mix(now,sqrt(src.rgb*src.rgb+scatter),edge);
    gl_FragColor.rgb=mix(priorPixel.rgb,mix(sampleLight,now,refresh),mix(take,.75,refresh));
    return;
  }
  vec3 p=vec3((uv-projection.zw)/projection.xy,-1.)*z;
  vec4 world=cameraWorld*vec4(p,1.);
  vec4 site=world;
  if(abs(world.y-liftMotion.x)<.45)site.y+=liftMotion.y;
  vec4 prior=previousWorld*site;
  vec4 ground=prior;
  if(resolve.w>.5 && dot(world.xyz,world.xyz)<445.){
    vec4 hull=shipLocal*world;
    if(all(lessThan(abs(hull.xyz),vec3(14.,5.,11.))))prior=previousShip*hull;
  }
  vec2 old=.5+.5*prior.xy/max(prior.w,.001);
  // Instruments within arm's reach move with the observer. Keep glass
  // responsive and do not sample the moving terrain behind that panel.
  bool panel=z<2.1;
  if(panel)old=vUV;
  if((!panel && prior.w<.01)||any(greaterThan(abs(old-.5),vec2(.4999))))return;
  vec4 last=textureLod(memory,old,0.);
  if(any(isnan(last))||any(isinf(last)))return;
  // A pixel on a subpixel silhouette alternates between both depths.
  // Allow its previous coverage if the surface is still here. Close the
  // tolerance quickly during movement so a newly uncovered pixel wins.
  float velocity=length((old-vUV)/pitch);
  float depth=log2(1.+max(.0,prior.w))*.0625;
  float delta=last.a-depth;
  // Pure camera rotation can move by many pixels without disocclusion.
  // Measure relative motion between the closest and furthest depths
  // instead. Account for a vessel crossing the moving background too.
  vec4 eye=previousWorld*cameraWorld[3];
  vec2 lateral=eye.xy-(2.*old-1.)*eye.w;
  vec2 span=abs(exp2(16.*(src.a-vec2(minimum.a,maximum.a)))-1.);
  float shift=.5*length(lateral/pitch)*max(span.x,span.y)/max(.01,prior.w);
  float hullMotion=length((.5+.5*ground.xy/max(.01,ground.w)-old)/pitch);
  float uncertainty=1.-smoothstep(.18,1.15,max(shift,hullMotion));
  float error=abs(delta-clamp(delta,minimum.a-src.a,maximum.a-src.a)*uncertainty);
  float confidence=1.-smoothstep(.0014,.0068,error);
  float hot=smoothstep(.92,2.2,peak(now));
  float motion=smoothstep(.14,19.,velocity);
  vec3 lo=sqrt(lower*lower+scatter);
  vec3 hi=sqrt(upper*upper+scatter);
  vec3 padding=vec3(.017)+.069*(hi-lo);
  vec3 history=clamp(last.rgb,lo-padding,hi+padding);
  // Reduce the weight of surfaces that change independently of either
  // rigid frame, such as strobes, steam, jets and the wheels of a vehicle.
  float change=abs(luma(history-now));
  float reactive=smoothstep(.081,.463,change)*(1.-.89*smoothstep(.065,.38,peak(upper-lower)));
  // A closer surface covers more pixels now. Reusing the smaller image
  // for another ten frames blurs its markings, even at the centre of a
  // zoom where pixel velocity alone can be zero. Measure the expansion
  // in the rigid frame selected above (including the moving ship).
  float growth=smoothstep(.001,.031,(prior.w-z)/max(.02,prior.w));
  float travel=smoothstep(.08,3.2,velocity);
  float carry=.925-max(.205*travel+.11*motion,.45*growth)-.19*hot-.34*reactive;
  // Counter the diffusion of repeated bilinear history reads with the
  // current frame's local curvature. Bound the correction by nearby
  // colours and leave static integration and cabin glass alone.
  if(!panel){
    vec3 laplace=4.*src.rgb-a.rgb-b.rgb-c.rgb-d.rgb;
    now=clamp(now+.033*(1.-.55*motion)*laplace,lo,hi);
  }
  float weight=panel?mix(.79,.20,smoothstep(.086,.34,change)):confidence*clamp(carry,.05,.974);
  gl_FragColor=vec4(mix(now,history,weight),src.a);
}
`

// A real bright source must be on screen to drive the secondary lens
// reflection. Sample the *visible* radiance around its projected position;
// the shaft vanishes when the sun disappears behind a roof or mountain.
export const finish=common+displayCurve+`
uniform highp sampler2D highlights;
uniform vec4 sunUV;
uniform float strength;
void main(){
  vec3 c=texture2D(textureSampler,vUV).rgb;
  vec2 dx=vec2(pitch.x,0.),dy=vec2(0.,pitch.y);
  vec3 a=texture2D(textureSampler,vUV+dx).rgb;
  vec3 b=texture2D(textureSampler,vUV-dx).rgb;
  vec3 h=texture2D(textureSampler,vUV+dy).rgb;
  vec3 k=texture2D(textureSampler,vUV-dy).rgb;
  vec3 low=min(min(a,b),min(h,k));
  vec3 high=max(max(a,b),max(h,k));
  vec3 local=c-.25*(a+b+h+k);
  float contrast=peak(high-low);
  float gain=(.46+.56*strength)*(.22+.78*smoothstep(.009,.068,contrast));
  gain*=1.-.79*smoothstep(.2,.66,contrast);
  c+=clamp(local*gain,-.19*c,vec3(.078));
  if(sunUV.z>0.){
    vec3 flux=textureLod(highlights,sunUV.xy,0.).rgb;
    float amount=smoothstep(.89,4.6,luma(flux))*sunUV.z;
    vec2 center=(vUV-.5)*vec2(sunUV.w,1.);
    vec2 axis=(sunUV.xy-.5)*vec2(sunUV.w,1.);
    vec2 q=center+.59*axis;
    float iris=length(q);
    vec2 delta=center-axis;
    float streak=exp(-abs(delta.y)*307.-abs(delta.x)*9.);
    float ghost=exp(-67.*abs(iris-.064))*.34+exp(-135.*dot(q,q))*.45;
    c+=amount*(vec3(.12,.14,.151)*streak+vec3(.052,.091,.079)*ghost);
  }
  gl_FragColor=vec4(develop(c),1.);
}
`
