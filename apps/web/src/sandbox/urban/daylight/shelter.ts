// The overhead view is a short stack of four reliefs, one per storey.
// A table can keep light from the paving below it while the roof above
// both stays out of this calculation. The initial texel is reserved for
// clear air in each channel. All other values are metric elevations.
export const shelter = String.raw`
uniform highp sampler2D cityRelief;
float screenAt(ivec2 p,vec3 normal,float y,vec2 horizontal,float scale) {
  vec4 sampleHeight=texelFetch(cityRelief,p,0);
  vec4 dz=vec4(-8.,-4.,0.,4.)+(sampleHeight*255.-1.)*(4./254.)-y;
  vec4 present=step(.002,sampleHeight);
  // Nearest exposed surface above the receiving plane, even when a
  // retaining wall or steps cross from one level to another.
  vec4 h=dz*normal.y+dot(horizontal,normal.xz);
  vec4 rise=max(vec4(0.),h-.019);
  vec4 occlusion=present*smoothstep(.0,.053+scale*.21,rise);
  occlusion*=rise*rise/(vec4(scale*scale*.61+.0002)+rise*rise);
  occlusion*=1./(1.+dz*dz*.93);
  return max(max(occlusion.x,occlusion.y),max(occlusion.z,occlusion.w));
}
// Loss of the upper sky lobe below a projecting slab. The atlas stores
// the *highest* skin in each four metre band. Treat a parapet as a screen,
// never as a new floor, and keep the strongest hit across all bands.
float eaveTap(vec2 q,vec2 run,float y,float eyeY,float radius,float down){
  vec4 h=texelFetch(cityRelief,ivec2(q+run),0);
  vec4 rise=vec4(-8.,-4.,0.,4.)+(h*255.-1.)*(4./254.)-y;
  // As seen from a soffit, continuation of its own skin at this tap
  // reduces the bounce from the open street. A wall only sees the part
  // above it. A low edge to the viewer's side hides less of the sky.
  vec4 face=step(.002,h)*clamp((rise+mix(-.035,.12,down))*6.25,0.,1.);
  vec4 fade=1.-smoothstep(vec4(3.74),vec4(5.10),rise+max(0.,eyeY));
  vec4 shade=(face*fade)/(1.+rise*rise*mix(1./(.82+radius*1.45),.18,down));
  return max(max(shade.x,shade.y),max(shade.z,shade.w));
}
float eaveCover(vec3 local,vec3 normal){
  if(citySun.y<=.01)return 0.;
  // Only the taps move with floorView. Fade about the unsnapped viewer
  // so a five metre change of atlas centre cannot dim the whole wall.
  vec3 toSurface=local;
  #if defined(LUMEN) && defined(THIN_INSTANCES) && defined(PORT_FINISH)
    toSurface=vPositionW-vEyePosition.xyz;
  #endif
  float d2=dot(toSurface.xz,toSurface.xz);
  float down=smoothstep(.15,.93,-normal.y);
  float day=smoothstep(.01,.217,citySun.y)*(1.-smoothstep(.0,.08,normal.y));
  // A slab underside sees ground return rather than a clear hemisphere,
  // including on the next deck above the short four-band contact view.
  float bounce=.17*down*(1.-smoothstep(256.,1156.,d2+toSurface.y*toSurface.y));
  float fade=(1.-smoothstep(71.,169.,d2))*(1.-smoothstep(3.,5.10,abs(toSurface.y)));
  if(fade<=0.||max(abs(local.x),abs(local.z))>16.6||abs(local.y)>7.94)return day*bounce;
  float size=float(textureSize(cityRelief,0).x);
  vec2 centre=(local.xz*streetFloor.w+.5)*size;
  vec2 axis=normal.xz*inversesqrt(max(.001,dot(normal.xz,normal.xz)));
  vec2 across=vec2(-axis.y,axis.x);
  // Six strata, spread along a wall to catch partial eaves and to
  // discriminate a narrow handrail from an enclosed garage. Below a
  // horizontal deck the same fetches span its sides in street axes.
  const vec2 fan[6]=vec2[6](vec2(.19,.042),vec2(.48,-.30),vec2(.81,.49),
    vec2(1.21,-.14),vec2(1.88,-.87),vec2(2.70,.60));
  const vec2 ring[6]=vec2[6](vec2(.37,.18),vec2(-.46,.32),vec2(.12,-.64),
    vec2(.82,-.69),vec2(-1.07,-.24),vec2(.18,1.39));
  float roof=0.;
  for(int i=0;i<6;i++){
    vec2 s=fan[i];
    vec2 delta=mix(axis*s.x+across*s.y,ring[i],down);
    roof+=eaveTap(centre,delta*(size*streetFloor.w),local.y,toSurface.y,s.x,down);
  }
  return day*(bounce+fade*mix(.063,.033,down)*roof);
}
float nearbyCover(vec3 point,vec3 normal){
  if(streetFloor.w==0.)return 0.;
  if(normal.y<.08)return eaveCover(point-streetFloor.xyz,normal);
  vec3 local=point-streetFloor.xyz;
  float edge=max(abs(local.x),abs(local.z));
  if(edge>18. || local.y< -7.9 || local.y>6.)return 0.;
  float fade=(1.-smoothstep(14.,18.,edge))*smoothstep(-7.9,-6.,local.y)
    *(1.-smoothstep(4.,6.,local.y))*smoothstep(.08,.64,normal.y);
  vec2 uv=local.xz*streetFloor.w+.5;
  float span=float(textureSize(cityRelief,0).x);
  vec2 q=uv*span;
  ivec2 p=ivec2(q);
  float pitch=1./(span*streetFloor.w);
  vec2 shift=(.5-fract(q))*pitch;
  float shade=screenAt(p,normal,local.y,shift,pitch*.46)*.31;
  for(int i=0;i<3;i++){
    float r=i==0?2.:i==1?6.:16.;
    float weight=i==0?.331:i==1?.273:.208;
    vec2 axis=i==0?vec2(.447,.894):i==1?vec2(.985,.174):vec2(.772,.636);
    float block=0.;
    for(int j=0;j<6;j++){
      ivec2 delta=ivec2(round(r*axis));
      block+=screenAt(p+delta,normal,local.y,shift+vec2(delta)*pitch,r*pitch);
      axis=mat2(.5,.8660254,-.8660254,.5)*axis;
    }
    shade+=block*(weight/6.);
  }
  return fade*min(.73,shade);
}
`
