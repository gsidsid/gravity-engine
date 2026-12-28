// Optional one-pass bandwidth/quality test for the full-rate resolve.
// Never used by the game. Every world coordinate keeps all 32 bits. The
// sample spacing and four MRTs of the final geometry buffer are unchanged.
// Thermal offsets protect the cold thresholds from half-precision steps.
export function packedContact({load,mark,screen}){
  const header=[
    '#version 300 es','precision highp float;precision highp int;',
    'in vec3 landPoint,eye,illumination;',
    'in vec4 side,biome,dry,soil,lasting,green,fired;',
    'layout(location=0) out highp uvec4 position_;',
    'layout(location=1) out highp uvec4 derivatives_;',
    'layout(location=2) out highp uvec4 view_;',
    'layout(location=3) out highp uvec4 cover_;',
    'uint unit3_(vec3 raw){',
    '  uvec3 v=uvec3(round(clamp(raw,0.,1.)*1023.));',
    '  return v.x|(v.y<<10)|(v.z<<20);',
    '}',
    'void main(){',
    '  vec3 a=dFdx(landPoint),b=dFdy(landPoint);',
    '  float living=clamp(green.x+green.y+green.z+.6*green.w+.35*dry.x,0.,1.);',
    '  position_=uvec4(floatBitsToUint(landPoint),packHalf2x16(vec2(biome.z-270.,lasting.w-.6)));',
    '  derivatives_=uvec4(packHalf2x16(a.xy),packHalf2x16(b.xy),packHalf2x16(vec2(a.z,b.z)),packHalf2x16(illumination.rg));',
    '  view_=uvec4(packHalf2x16(eye.xy),packHalf2x16(vec2(eye.z,side.x)),packHalf2x16(vec2(side.y-1.,side.z)),packHalf2x16(vec2(lasting.z,biome.x)));',
    // Only whether either deposit exists matters in these two certified
    // climates. Both are strictly below the fired.x threshold of .02.
    '  uint placed=max(fired.x,lasting.x)>0.?1073741824u:0u;',
    '  cover_=uvec4(packHalf2x16(soil.xy),packHalf2x16(soil.zw),unit3_(vec3(green.yz,dry.w))|placed,unit3_(vec3(living,dry.y,biome.w))|2147483648u);',
    '}','',
  ].join('\n')
  const start=load.lastIndexOf('\nvoid main(){')
  if(start<0||!load.includes('uniform highp sampler2DArray record_;')||!load.includes('footX_,footY_;'))
    throw Error('Unknown contact payload')
  const unpack=[
    'highp vec3 read3_(highp uint b){return vec3(uvec3(b,b>>10,b>>20)&1023u)/1023.;}',
    'void main(){',
    '  ivec2 ip_=ivec2(gl_FragCoord.xy);',
    '  highp uvec4 cov_=texelFetch(record_,ivec3(ip_,3),0);',
    '  if((cov_.w&2147483648u)==0u)discard;',
    '  highp uvec4 pos_=texelFetch(record_,ivec3(ip_,0),0);',
    '  highp uvec4 grad_=texelFetch(record_,ivec3(ip_,1),0);',
    '  highp uvec4 view_=texelFetch(record_,ivec3(ip_,2),0);',
    '  vec2 weather_=unpackHalf2x16(pos_.w)+vec2(270.,.6);',
    '  vec2 rise_=unpackHalf2x16(grad_.z);',
    '  vec2 sub_=unpackHalf2x16(view_.y),wet_=unpackHalf2x16(view_.w);',
    '  vec3 leaves_=read3_(cov_.z),dry_=read3_(cov_.w);',
    '  landPoint=uintBitsToFloat(pos_.xyz);',
    '  eye=vec3(unpackHalf2x16(view_.x),sub_.x);',
    '  footX_=vec3(unpackHalf2x16(grad_.x),rise_.x);footY_=vec3(unpackHalf2x16(grad_.y),rise_.y);',
    '  side=vec4(sub_.y,unpackHalf2x16(view_.z)+vec2(1.,0.),0.);',
    '  biome=vec4(wet_.y,0.,weather_.x,dry_.z);dry=vec4(0.,dry_.y,0.,leaves_.z);',
    '  soil=vec4(unpackHalf2x16(cov_.x),unpackHalf2x16(cov_.y));',
    '  illumination=vec3(unpackHalf2x16(grad_.w),0.);',
    '  lasting=vec4((cov_.z&1073741824u)!=0u?.001:0.,0.,wet_.x,weather_.y);',
    '  green=vec4(dry_.x,leaves_.xy,0.);fired=vec4(0.);',
    '  tilePool=-.5;veil=vec3(0.);transmission=1.;',
    '  evaluateContact_();','}','',
  ].join('\n')
  return {store:[header],load:load.slice(0,start).replace('sampler2DArray record_;','usampler2DArray record_;')+'\n'+unpack,
    mark,screen,packed:true}
}
