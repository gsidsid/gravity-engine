import { litShare, roomLight } from '../../light/rooms'
import { reach } from './windows'

// Same work shifts as the occupied panes. This is the radiance of the
// lit fraction of a façade after blinds and room depth, in the same units
// as paneAt. Lens gain, atmospheric scattering and exposure happen later.
const windowLight = roomLight * litShare * .837 * .8

export const nightWindows = String.raw`
vec3 districtLamp(float district){
  // Warm interior lighting and the colder task lamps are neighbours.
  // The two materials remain distinguishable beneath a shared exposure.
  return mix(vec3(1.03,.586,.287),vec3(.474,.821,1.06),smoothstep(.21,.79,district));
}
ivec4 nightRecord(ivec2 at,int width){
  return ivec4(texelFetch(citySurvey,at+ivec2(0,width*3),0)*255.+.5);
}
vec2 nightLevels(ivec2 at){
  vec4 encoded=texelFetch(citySurvey,at,0);
  return vec2(dot(encoded.rg,vec2(6528.,25.5)),dot(encoded.ba,vec2(6528.,25.5)))-512.;
}

// Integrate each vertical strip over the horizon of the receiving plane.
// The sine difference is the solid angle on a vertical wall, the cosine
// difference on a pavement or soffit. Clip the interval first so a high
// blank storey or a suspended court cannot shine through the floor.
vec2 windowAngle(vec3 z,float gap,float facing,float up){
  if(abs(up)>.001){
    float horizon=-gap*facing/up;
    z=up>0.?max(z,vec3(horizon)):min(z,vec3(horizon));
  }
  vec3 k=(facing*z-up*gap)*inversesqrt(z*z+gap*gap);
  return max(vec2(0.),k.yz-k.xy);
}

void borrowedLight(vec3 p,vec3 n,vec3 v,vec2 cap,float edge,inout vec3 encoded){
  float dark=1.-smoothstep(-.14,.102,citySun.y);
  float weight=dark*(1.-smoothstep(.315,.425,edge));
  if(weight<=.002 || canopyNear.w<=0.)return;
  int width=textureSize(citySurvey,0).x;
  float pitch=canopyNear.w;
  vec2 cell=(p.xz-canopyNear.xy)/pitch+.5*float(width);
  // Step just out of inset reveals. Keep the actual receiver for all
  // metric distances to avoid quantized three-metre rings on the road.
  vec2 atFloor=cell+.58*n.xz;
  ivec2 q=ivec2(floor(atFloor));
  ivec4 reach=nightRecord(q,width);
  if(reach.r>=128 || all(equal(reach,ivec4(0))))return;
  // Resolve the survey's 3 m stair steps at angled frontages in the
  // direction along the wall. Neighbouring runs may adjust the distance
  // and angular width, never illuminate a ray whose own path is shut.
  vec2 local=fract(atFloor)-.5;
  ivec4 crossX=nightRecord(q+ivec2(local.x<0.?-1:1,0),width);
  ivec4 crossZ=nightRecord(q+ivec2(0,local.y<0.?-1:1),width);
  vec3 paint=lumenBase.rgb*lumenBase.rgb;
  float metal=lumenMeta.r, polish=1.-lumenBase.a;
  vec3 diffuse=paint*(1.-.82*metal);
  float rim=1.-clamp(dot(n,v),0.,1.);
  float edgeLight=rim*rim*rim*rim;
  vec3 reflectance=mix(vec3(.037),paint,metal);
  reflectance=mix(reflectance,vec3(.53),edgeLight*polish);
  vec3 reflected=reflect(-v,n), sum=vec3(0.);
  for(int i=0;i<4;++i){
    int steps=reach[i]&31;
    if(steps==0)continue;
    ivec2 delta=i<2?ivec2(1,0):ivec2(0,1);
    if((i&1)!=0)delta=-delta;
    vec2 axis=vec2(delta);
    float facing=dot(n.xz,axis);
    if(facing<-.07 && abs(n.y)<.08)continue;
    ivec2 hit=q+delta*steps;
    // Fragment integer defaults can be 16-bit on mobile. The packed
    // four directions occupy all 24 bits even on the reduced path.
    highp ivec4 mask=nightRecord(hit,width);
    highp int lanes=(mask.g<<16)|(mask.b<<8)|mask.a;
    int bands=(lanes>>(i*6))&63;
    if(bands==0)continue;
    float span=float(mask.r&127)/6.;
    span*=span;
    float head=nightLevels(hit).x-p.y;
    float foot=head-span;
    float sill=foot+min(9.,span*.48);
    ivec4 across=i<2?crossZ:crossX;
    int beside=across.r>=128?0:across[i];
    int shift=(beside&31)-steps;
    float fraction=abs(i<2?local.y:local.x);
    float f=beside>0 && abs(shift)<=2 ? fraction : 0.;
    float distanceCells=dot(vec2(hit)+.5-cell,axis)-.5+float(shift)*f;
    float gap=max(1.35,distanceCells*pitch-1.25);
    // The horizontal sweeps already stop at walls. Check the air under
    // elevated bridges separately because the same asphalt can receive
    // a high row of lights while shielding the market underneath.
    if(cap.y>p.y+.25)head=min(head,(cap.y-p.y)*max(1.,gap*.21));
    if(steps>=4){
      vec2 bridge=nightLevels(q+delta*(steps/2))-p.y;
      float along=gap/max(1.,(dot(vec2(q)+.5-cell,axis)+float(steps/2))*pitch);
      if(bridge.y>.24)head=min(head,bridge.y*along);
      else foot=max(foot,bridge.x*along);
    }
    if(head<=foot+.12 || foot>gap*1.1+5.)continue;
    vec3 z=vec3(foot,clamp(sill,foot,head),head);
    vec2 open=vec2(float((bands>>3)&7),float(bands&7))*(1./7.);
    vec2 lobes=windowAngle(z,gap,facing,n.y)*open*open;
    float power=dot(lobes,vec2(1.26,1.));
    if(power<.0005)continue;
    // Finite width of this run in the cross direction. A long frontage
    // acts like an area source at the kerb and a point across the river.
    float size=4.+6.4*mix(float(reach[i]>>5),float(beside>>5),f);
    float taper=1.-smoothstep(${(reach*.58).toFixed(2)},${reach}.0,gap/pitch);
    if(beside==0)taper*=1.-smoothstep(.02,.5,fraction);
    float scale=size*inversesqrt(size*size+gap*gap)*taper;
    float shop=lobes.x*1.26/power;
    vec2 at=p.xz+axis*gap;
    float key=siteNoise(at*.0057);
    float close=1.-smoothstep(6.,31.,gap);
    float use=.5;
    if(close>.001)use=siteNoise(vec2(dot(at,vec2(.047,.054)),(p.y+clamp(0.,foot,head))*.139)+key*.53);
    vec3 colour=districtLamp(mix(key,use,.37*shop*close));
    // Broad fields collect several rooms. Only a close pass resolves
    // individual circuits reflected in a glazed return or wet paving.
    float variation=.74+.37*key+.61*(use-.5)*close;
    vec3 finish=diffuse;
    if(polish>.05){
      float rise=clamp(reflected.y*gap/max(.2,length(reflected.xz)),foot,head);
      vec3 ray=vec3(axis.x*gap,rise,axis.y*gap)*inversesqrt(gap*gap+rise*rise);
      float error=1.-clamp(dot(ray,reflected),0.,1.);
      float shine=polish*polish/(1.+error*(7.+63.*polish));
      finish+=reflectance*(2.9*shine);
    }
    sum+=finish*colour*(scale*variation*power);
  }
  // Direct snow reflection is less saturated than tinted glass. Keep
  // sharp catches in metal and contain the return to the city G-buffer.
  if(portClimate==1.)sum=mix(sum,vec3(dot(sum,vec3(.2126,.7152,.0722))),.40*max(0.,n.y)*(1.-metal));
  sum*=weight*(.32+.68*lumenMeta.b)*${(.5*windowLight).toFixed(6)};
  if(max(max(sum.r,sum.g),sum.b)>.000002)encoded=pack(unpack(encoded)+sum);
}
`
