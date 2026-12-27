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
float nearbyCover(vec3 point,vec3 normal){
  if(streetFloor.w==0. || normal.y<.08)return 0.;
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

