// The survey uses integer texel addresses. Sample a bilinear footprint
// without ever crossing between district tiles. Each RGBA record holds
// two 2x2 quads. The depth comparison precedes filtering (PCF).
export const settlementGLSL = `
vec4 civicPair(int at,ivec2 c) {
  vec4 raw=routeRecord(at);
  return (c.x&2)==0?mod(raw,4096.):floor(raw/4096.);
}
vec4 civicRow(int source,int stride,ivec2 c) {
  int at=source+(c.y>>1)*stride+(c.x>>2);
  vec4 left=civicPair(at,c);
  if((c.x&1)==0) return left;
  vec4 right=civicPair(at+((c.x&2)>>1),c+ivec2(1,0));
  return vec4(left.y,right.x,left.w,right.z);
}
vec4 civicQuad(int source,int size,vec2 uv) {
  ivec2 c=ivec2(uv);
  vec4 top=civicRow(source,size>>2,c);
  if((c.y&1)==0) return top;
  return vec4(top.zw,civicRow(source,size>>2,c+ivec2(0,1)).xy);
}
float civicFilter(vec4 s,vec2 st) {
  return mix(mix(s.x,s.y,st.x),mix(s.z,s.w,st.x),st.y);
}
bool civicInside(vec2 q,float n) {
  return all(greaterThanEqual(q,vec2(0.)))&&all(lessThan(q,vec2(n-1.)));
}
vec3 civicLight(vec3 point,vec3 incoming,vec3 normal) {
  ivec2 cell=ivec2(floor(point.xz/160.+128.));
  vec3 result=vec3(1.,1.,94.5);
  if(any(lessThan(cell,ivec2(0)))||any(greaterThanEqual(cell,ivec2(256)))) return result;
  ivec2 header=ivec2(texelFetch(guideways,cell,0).ba);
  float day=smoothstep(.015,.12,incoming.y);
  for(int i=0;i<header.y;i++){
    vec4 anchor=routeRecord(header.x+i);
    int tile=int(anchor.w);
    vec3 q=point-anchor.xyz;
    vec4 config=routeRecord(tile+4);
    vec4 scale=routeRecord(tile+5);
    vec2 xz=q.xz*scale.xy+.5*(config.w-1.);
    if(civicInside(xz,config.w)){
      vec4 column=civicQuad(int(config.z),int(config.w),xz);
      float gap=1.5*civicFilter(floor(column/64.),fract(xz));
      float horizon=civicFilter(mod(column,64.),fract(xz))/63.;
      float low=1.-smoothstep(-2.,.67*scale.z+12.,q.y);
      float fade=1.-smoothstep(64.,94.,gap);
      float toe=(1.-smoothstep(.1,13.,gap))*(1.-smoothstep(-2.,9.,q.y));
      result.y=min(result.y,1.-fade*(.38*horizon*low+.28*toe));
      result.z=min(result.z,gap);
    }
    if(day<.001) continue;
    vec4 a=routeRecord(tile+1), b=routeRecord(tile+2);
    vec2 uv=vec2(dot(q,a.xyz)+a.w,dot(q,b.xyz)+b.w);
    if(!civicInside(uv,config.y)) continue;
    vec4 c=routeRecord(tile+3);
    float depth=dot(c.xyz,q)+c.w;
    if(depth>=4095.) continue;
    // Adjust each tap for the actual receiver plane. A fixed bias would
    // either detach the contact edge or leave acne across the snow.
    float d2=dot(c.xyz,c.xyz);
    float nd=max(dot(normal,c.xyz),.075*sqrt(d2));
    vec2 slope=-d2*vec2(dot(normal,a.xyz),dot(normal,b.xyz))/
            (nd*vec2(dot(a.xyz,a.xyz),dot(b.xyz,b.xyz)));
    vec2 st=fract(uv);
    float bias=1.27+.151*sqrt(d2)+.11*length(slope);
    vec4 limit=vec4(depth+bias-dot(slope,st))+vec4(0.,slope.x,slope.y,slope.x+slope.y);
    vec4 taps=civicQuad(int(config.x),int(config.y),uv);
    vec4 lit=step(taps,limit);
    // Empty texels remain lit even below the casting district's datum.
    lit=max(lit,1.-step(.5,taps));
    float travel=max(0.,-dot(q,incoming));
    float reach=routeRecord(tile).w;
    float fade=1.-smoothstep(reach*.82,reach,travel);
    result.x=min(result.x,1.-.94*day*fade*(1.-civicFilter(lit,st)));
  }
  return result;
}
vec2 settlementVisibility(vec3 point,vec3 incoming,vec3 n) {
  return civicLight(point,incoming,normalize(n)).xy;
}
`

// Land shaders include streets before declaring their local varyings.
// Pass those values at the call site, keeping the terminal's own
// pavement (which already receives the near shadow pass) independent.
export const terrainReceiver = `
#ifdef GRADED_SITE
vec3 receiveCivic(vec3 surface,vec4 road,float cover,float aa,vec2 gravel,
                  float wet,float sky,float direct,float seconds,vec3 point,vec3 normal) {
  vec3 shade=civicLight(point,sun,normal);
  vec3 ambient=vec3(.459,.502,.557)*sky+vec3(.066,.059,.047);
  vec3 beam=beamTint()*direct*1.31;
  surface*=(ambient*shade.y+beam*shade.x)/(ambient+beam);
  sky*=shade.y;
  direct*=shade.x;
  if(shade.z<94.&&road.x>11.){
    // Mineral and slush follow the actual structures rather than the
    // chart boundary. The visible snow bank reaches into open passages.
    float grain=dot(gravel,vec2(.58,.42));
    float drift=.5+.21*sin(dot(point.xz,vec2(.073,-.017)))+.29*sin(dot(point.xz,vec2(.021,.094)));
    float width=15.+32.*drift+19.*grain;
    float amount=1.-smoothstep(.08*width,width,shade.z+15.*(grain-.52));
    vec3 albedo=vec3(.338,.307,.243);
#ifdef GLACIAL
    albedo=vec3(.704,.788,.852);
#elif defined(BADLANDS)
    albedo=vec3(.532,.308,.177);
#endif
    vec3 mineral=albedo*(ambient*shade.y+beam*.77*shade.x)*(.703+.541*grain-.21*wet);
    surface=mix(surface,mineral,.72*amount*smoothstep(11.,25.,road.x));
  }
  return pave(surface,road,cover,aa,gravel,wet,sky,direct,seconds);
}
#define pave(M,R,C,A,G,W,S,D,T) receiveCivic(M,R,C,A,G,W,S,D,T,landPoint,normalize(vec3(side)))
#endif
`
