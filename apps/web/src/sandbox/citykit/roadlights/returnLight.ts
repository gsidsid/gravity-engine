// Short-range diffuse return from the actual lit ground, walls and shopfronts.
// This runs after the lamp pass, before the full-resolution material pass.
// Source values never include this return, so there is no feedback loop.
export const returnLight=String.raw`
uniform sampler2D pools,poolWays;
uniform float kindled;
layout(location=0)out vec4 exchanged;
ivec2 receiverAt(ivec2 t){return min(t*COARSE+COARSE/2,ivec2(full)-1);}

void main(){
  exchanged=vec4(0.);
  ivec2 s=ivec2(gl_FragCoord.xy),q=receiverAt(s);
  int code=int(texelFetch(surfaceMeta,q,0).a*255.+.5);
  if(aboard(code)||code==0||(code&7)==3||(code&7)==5)return;
  float depth=metres(texelFetch(depthMap,q,0).r);
  if(depth>=112.||depth<.06)return;
  // Keep all differences in eye space, including on the curved deck.
  vec3 p=viewRay((vec2(q)+.5)/full)*depth;
  mat3 axis=transpose(mat3(observer));
  vec3 n=axis*normalOf(texelFetch(surfaceNormal,q,0));
  float pitch=max(1.e-4,2.*depth*lens.y*float(COARSE)/full.y);
  ivec2 span=textureSize(pools,0);
  vec3 flux=vec3(0.);
  // Two staggered octagons, in metres. A stable phase matters on thin door
  // frames, since moving objects cannot accumulate a history of their own.
  // The larger ring samples the opposite wall on narrow pedestrian routes.
  vec2 dir=vec2(.98078528,.19509032);
  for(int i=0;i<16;i++){
    if(i==8)dir=vec2(.83146961,.55557023);
    float stepM=i<8?1.14:3.87;
    vec2 arm=dir*clamp(stepM/pitch,i<8?1.46:3.21,i<8?25.:63.);
    dir=mat2(.70710678,.70710678,-.70710678,.70710678)*dir;
    ivec2 l=s+ivec2(round(arm));
    if(any(lessThan(l,ivec2(0)))||any(greaterThanEqual(l,span)))continue;
    ivec2 v=receiverAt(l);
    vec2 uv=(vec2(v)+.5)/full;
    float there=metres(texelFetch(depthMap,v,0).r);
    if(abs(there-depth)>7.5)continue;
    vec3 r=viewRay(uv)*there-p;
    float r2=dot(r,r);
    if(r2>56.25||r2<.0025)continue;
    vec3 h=r*inversesqrt(r2);
    float receive=dot(n,h);
    if(receive<.026)continue;
    vec4 m=texelFetch(surfaceMeta,v,0);
    int donor=int(m.a*255.+.5);
    if(donor==0||aboard(donor)||(donor&7)==5)continue;
    vec3 orient=normalOf(texelFetch(surfaceNormal,v,0));
    float send=-dot(axis*orient,h);
    if(send<=.032)continue;
    // A wall between the donor and receiver blocks the transfer. Evaluate
    // the depth of the 3D midpoint, rather than the midpoint of two UVs.
    vec3 mid=p+.5*r;
    vec2 clipUV=(mid.xy/-mid.z/lens.xy-lens.zw)*.5+.5;
    ivec2 b=clamp(ivec2(clipUV*full),ivec2(0),ivec2(full)-1);
    float test=metres(texelFetch(depthMap,b,0).r);
    float free=smoothstep(-.11-.59*pitch,-.012,test+mid.z);
    if(free<=.001)continue;
    vec4 directions=texelFetch(poolWays,l,0);
    vec3 toward=directions.xyz/max(directions.w,1.e-5);
    float lit=max(0.,dot(toward,orient))+.116*max(0.,1.-length(toward));
    vec3 power=texelFetch(pools,l,0).rgb;
    vec3 colour=texelFetch(surfaceBase,v,0).rgb;
    vec3 exitance=colour*colour*(1.-m.r)*power*lit*.31831*m.b;
    vec4 lamp=texelFetch(emission,v,0);
    if(lamp.a>.5)continue;
    vec3 emitted=unpack(lamp.rgb)*((donor&7)==4?.04:kindled);
    // The fixed return and direct lighting share the same fixture.
    // Suppress pinpricks from diodes smaller than the integration disc.
    vec3 source=max(exitance,emitted)+.23*min(exitance,emitted);
    source/=1.+1.71*luminance(source);
    float reach=stepM*stepM/(r2+.65*stepM*stepM);
    flux+=source*(free*receive*send*reach);
  }
  // A part of the receiving hemisphere lies behind the camera. Estimate
  // that soft component from the local fixture spectrum and a diffuse
  // 18% wall. An unlit room receives none of it. Do not invent a sun.
  vec3 here=texelFetch(pools,s,0).rgb;
  vec4 ways=texelFetch(poolWays,s,0);
  float away=.5-.5*clamp(dot(n,axis*ways.xyz)/max(1.e-5,ways.w),-1.,1.);
  float energy=luminance(here);
  // Multiple reflections mix a narrow-band sign with the other
  // fixtures in the street. Retain the full colour of visible donors.
  vec3 field=mix(here,vec3(energy),.31*away);
  vec3 surrounding=field*(.0573*(.58+.93*away))/(1.+.33*energy);
  vec3 bounce=flux*.317+surrounding;
  exchanged=vec4(bounce/(1.+1.37*luminance(bounce)),1.);
}
`

// Use the direct-light bilateral footprint a second time here. Crossing
// a silhouette or the fold of a fender must not drag a colour across it.
export const returnTap=String.raw`
      if(litStreet){
        vec4 patchLight=texelFetch(nearLight,t,0);
        if(patchLight.w>.5){
          vec3 surface=normalOf(texelFetch(surfaceNormal,min(t*COARSE+COARSE/2,ivec2(full)-1),0));
          float align=smoothstep(.22,.804,dot(surface,N));
          float support=k*align*exp(-38.*abs(there-depth)/depth);
          spill+=patchLight.rgb*support;
          agree+=support;
        }
      }
`

export const returnReceiver=String.raw`
    if(litStreet){
      vec3 diffuse=spill/max(.115,agree);
      // Low-frequency irradiance reaches bare stock through the diffuse
      // base and returns on worn edges through the broad specular lobe.
      // Limit the second term on mirrors, glass and fresh clear lacquer.
      float width=smoothstep(.165,.58,rough);
      vec3 lift=body+f0*(.36+.57*width);
      float fade=urbanNight.x*(1.-smoothstep(62.,108.,depth));
      light+=diffuse*lift*(fade*mix(.19,1.,ao)*(.71+.29*contact));
    }
`
