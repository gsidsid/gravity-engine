// Nearest surveyed centreline. Look up only the sections sharing this
// cell and preserve signed offsets through all terrain LOD transitions.
export const routeMapName = 'Surveyed road sections'
export const streets = `
#if defined(STREETS) && defined(WEBGL2)
uniform highp sampler2D guideways;
vec4 routeRecord(int i){
  return texelFetch(guideways,ivec2(i%256,i/256),0);
}
vec4 roadAt(vec2 p){
  ivec2 cell=ivec2(floor(p/80.+128.));
  vec4 result=vec4(99999.,0.,0.,0.);
  if(any(lessThan(cell,ivec2(0)))||any(greaterThanEqual(cell,ivec2(256))))return result;
  ivec2 head=ivec2(texelFetch(guideways,cell,0).rg);
  for(int i=0;i<head.y;i++){
     int k=head.x+i*2;
     vec4 line=routeRecord(k);
     vec3 attr=routeRecord(k+1).xyz;
     vec2 delta=line.zw-line.xy;
     float len=length(delta);
     vec2 axis=delta/len;
     vec2 eye=p-line.xy;
     float travel=clamp(dot(axis,eye),0.,len);
     float dist=length(eye-travel*axis);
     float width=mix(attr.x,attr.z,travel/len);
     if(dist-width<result.x)result=vec4(dist-width,travel+attr.y,width,dist*sign(dot(eye,vec2(-axis.y,axis.x))));
  }
  return result;
}
float marking(float x,float r,float aa){
 return (1.-smoothstep(r-aa,r+aa,abs(x)))*min(1.,r*1.31/aa);
}
vec3 pave(vec3 surface,vec4 road,float coverage,float aa,vec2 gravel,float wet,float sky,float daylight,float seconds){
  if(coverage<.001)return surface;
  float edge=road.x,u=abs(road.w),s=road.y;
  float seal=1.-smoothstep(-aa,aa,edge);
  // The road survey carries the paved half-width. Wider dual roads have
  // a protected third lane and an arctic trench for service equipment.
  float trunk=smoothstep(10.,14.,road.z);
  float seam=marking(u-.71*road.z,.193,aa);
  float channel=marking(edge+.434,.819,aa);
  float joint=marking(fract(s*.061)*16.3934-8.19,.051,aa);
  float crossing=marking(fract(s*.0039)*256.41-124.,13.,aa);
  float reserve=marking(edge+2.21,1.27,aa);
  float box=marking(fract((s+u)*.299)*3.344-1.67,.343,aa);
  float chevron=trunk*reserve*box*crossing;
  float stripe=max(marking(u-.31,.139,aa),marking(edge+1.1,.159,aa));
  float skip=marking(fract(s*.056)*17.857-8.93,3.14,aa);
  stripe=max(stripe,marking(u-.44*road.z,.137,aa)*skip);
  stripe=max(stripe,seam*trunk*skip);
  stripe=max(stripe,chevron);
  // Axle tracks have the same lane offset as the autonomous line-haul
  // fleet. Two polished bands merge into a braking fan at the gates.
  float apron=1.-smoothstep(23.,133.,abs(s));
  float approach=5.7+.18*sin(.086*s)*smoothstep(20.,80.,abs(s));
  float track=abs(u-approach);
  float tyre=marking(track-1.301,.436+.28*apron,aa);
  float drag=marking(track-1.38,.902,aa)*smoothstep(.197,.643,gravel.g);
  float grease=marking(track,1.827,aa)*smoothstep(.213,.773,gravel.r);
  float dock=apron*marking(u-5.7,3.11,aa);
  float rib=marking(fract(s*.131)*7.633-3.81,.263,aa)*dock;
  float stop=marking(s+23.667,.398,aa)*dock;
  stripe=max(stripe,max(.27*rib,stop));
  vec3 ash=vec3(.291,.301,.294);
  vec3 verge=vec3(.434,.401,.335);
#ifdef GLACIAL
  float plow=smoothstep(.38,.724,.38*gravel.r+.61*gravel.g+.167*smoothstep(-4.,0.,edge));
  ash=mix(vec3(.235,.279,.329),vec3(.59,.671,.746),.073+.663*plow);
  ash*=1.-.114*marking(edge+4.16,1.53,aa);
  ash*=1.-.153*marking(u-.216*road.z,1.84,aa);
  ash=mix(ash,vec3(.253,.316,.374),.548*drag+.136*tyre);
  verge=vec3(.57,.633,.702);
#elif defined(BADLANDS)
  ash=vec3(.329,.239,.192);
  verge=vec3(.521,.332,.225);
#endif
  vec3 tarmac=ash*(.93+.21*gravel.r+.17*(gravel.g-.5)-.107*tyre);
  tarmac*=1.-.159*channel-.194*joint-.069*reserve;
  tarmac*=.87+.173*gravel.r+.117*gravel.g;
  tarmac*=1.-.133*drag-.086*grease-.089*apron*tyre;
  stripe*=1.-(.101+.368*gravel.g+.141*drag);
  vec3 albedo=mix(verge*(.76+.534*gravel.g),tarmac,seal);
#ifdef GLACIAL
  albedo+=vec3(.113,.129,.164)*marking(edge-1.67,1.38,aa)*(.621+.41*plow);
  stripe*=1.-.69*plow;
  albedo*=1.-.21*marking(edge-3.14,1.16,aa);
#endif
  albedo=mix(albedo,mix(vec3(.76,.789,.801),vec3(.97,.632,.219),1.-step(1.,u)),stripe);
  vec3 color=albedo*(vec3(.478,.523,.574)*sky+vec3(1.141,.958,.788)*daylight)*(1.-.266*wet);
  // Embedded amber route lights and an illuminated two-way transit strip.
  float interval=fract(s*.027)*37.037-18.52;
  float beacon=marking(edge+.46,.423,aa)*marking(interval,1.434,aa);
  float guide=marking(edge+.41,.059,aa)*(.39+.23*trunk);
  float bloom=exp(-.137*edge*edge-.043*interval*interval)*smoothstep(.21,1.57,aa);
  // Sequential inset signals indicate the safe running direction. Use
  // sub-metre white studs instead of vehicle silhouettes on the surface.
  float eta=fract((s+sign(road.w)*seconds*18.)*.00421);
  float travel=exp(-6.93*eta);
  float stud=marking(edge+1.37,.157,aa)*marking(fract(s*.0917)*10.906-5.45,.729,aa);
  color+=(bloom*.38+guide)*vec3(1.,.548,.193);
  color+=beacon*vec3(2.14,1.13,.483);
  color+=stud*(.082+2.83*travel)*vec3(.772,.951,1.13);
  float handoff=marking(u-9.15,.119,aa)*marking(fract(s*.18)*5.556-2.78,1.1,aa);
  color+=vec3(.812,1.27,1.43)*handoff*apron*(.263+1.71*travel);
  float mulch=smoothstep(-1.71,2.94,edge)*(.437+.22*gravel.r);
  color=mix(color,surface,.094+mulch);
  return mix(surface,color,coverage);
}
#endif
`
