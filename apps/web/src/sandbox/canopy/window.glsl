precision highp float;
varying vec2 vUV;
uniform sampler2D textureSampler, thickness, coating;
uniform highp sampler2D rangeMap;
// sheltering and environmental response are evaluated once per physics tick
uniform vec4 surfaceState,slip,eyeSun;
uniform vec2 weather;
uniform vec3 depth;
float sat(float x){return clamp(x,0.,1.);}
float hash(vec2 q) {
  vec3 p=fract(q.xyx*vec3(.1031,.11369,.13787));
  p+=dot(p,p.yzx+19.19);
  return fract((p.x+p.y)*p.z);
}
float field(vec2 p){
  vec2 a=floor(p), b=fract(p);b=b*b*(3.-2.*b);
  return mix(mix(hash(a),hash(a+vec2(1.,0.)),b.x),mix(hash(a+vec2(0.,1.)),hash(a+1.),b.x),b.y);
}
float turb(vec2 p){
  mat2 r=mat2(1.61,1.34,-1.34,1.61);
  return .53*field(p)+.26*field(r*p)+.137*field(r*r*p)+.073*field(r*r*r*p);
}
float blendDepth(vec2 uv) {
  float z=texture2D(rangeMap,uv).r;
  return depth.x/(1.-z+z*(depth.x/depth.y));
}
vec3 exterior(vec2 offset){
   vec2 u=clamp(vUV+offset,.0001,.9999);
   if(depth.z>.5&&blendDepth(u)<1.9)u=vUV;
   return texture2D(textureSampler,u).rgb;
}
float drop(vec2 d){return texture2D(thickness,d).r;}
void main(){
  vec3 src=texture2D(textureSampler,vUV).rgb;
  vec2 uv=vec2(vUV.x,1.-vUV.y);
  vec2 p=(uv-.5)*vec2(1.77778,1.0);
  float reveal=weather.y;
  // The scene depth already includes the real pressure hoop, control panels,
  // sill and pillars. Do not refract objects on the near side of the glass.
  float solid=depth.z>.5 ? 1.-smoothstep(1.58,2.3,blendDepth(vUV)) : 0.;
  float y=smoothstep(.066,.13,uv.y)*(1.-smoothstep(.695,.759,uv.y));
  float post=abs(abs(p.x)-mix(.596,.261,sat((uv.y-.08)/.63)));
  float side=1.-smoothstep(.87,1.,abs(p.x));
  float windowMask=depth.z>.5 ? 1.-solid : y*side*smoothstep(.018,.048,post);
  if(windowMask<.003||reveal<.001){
    gl_FragColor=vec4(src,1.);
    return;
  }
  vec2 q=uv+slip.zw;
  float edge=min(post*.82,min(abs(uv.y-.075),abs(uv.y-.72)));
  float bright=sat(dot(src,vec3(.3,.57,.13)));
  float exposure=.24+.76*eyeSun.w;
  float highlight=pow(sat(eyeSun.z*.5+.5),3.)*exposure;
  float wet=surfaceState.x, frost=surfaceState.y, fog=surfaceState.z;
  vec3 patina=texture2D(coating,q).rgb;
  float grain=hash(floor(q*vec2(2010.,1160.)));
  vec3 outColor=src;
  if(wet>.003||weather.x>.005){
    vec2 pixel=vec2(1./1280.,1./720.);
    float height=drop(q);
    // The bead cap is a local lens. The sloped edge looks into another
    // part of the real exterior and retains a sharp sky glint.
    if(height>.004){
      vec2 gradient=vec2(drop(q+vec2(pixel.x,0.))-drop(q-vec2(pixel.x,0.)),drop(q+vec2(0.,pixel.y))-drop(q-vec2(0.,pixel.y)));
      vec3 normal=normalize(vec3(gradient*vec2(-2.6,2.6),1.));
      vec2 bend=normal.xy*vec2(-.016,-.028)*(.63+.57*height);
      float sky=smoothstep(-.28,.69,normal.y);
      vec3 sun=normalize(vec3(.38*eyeSun.x-.26,.62+.15*eyeSun.y,1.));
      float glint=pow(sat(dot(sun,normal)),49.);
      float focus=pow(sat(dot(normal,vec3(.16,-.564,.81))),24.);
      vec3 refractLight=exterior(bend)*(.68+.28*sky);
      refractLight+=vec3(.77,.9,1.)*(glint*(.31+.61*exposure)+.2*focus+.059*sky);
      outColor=mix(outColor,refractLight,smoothstep(.014,.34,height));
    }
    // Pinhead droplets scatter light before they merge into visible caps.
    vec2 s=q*vec2(267.,150.);
    vec2 j=floor(s);float chance=hash(j);
    vec2 a=fract(s)-.24-.5*vec2(hash(j+3.),hash(j+12.));
    float r=.085+.18*pow(hash(j-13.),2.75);
    float b=step(1.-wet*.49,chance)*(1.-smoothstep(r*.12,r+.045,length(a)));
    outColor*=1.-b*(.21+.14*bright);
    outColor+=vec3(.72,.91,1.)*b*(.25-.58*a.y/r)*(.37+.63*exposure);
  }
  if(frost+fog>.003){
    float sheet=turb(q*vec2(32.,18.));
    float marble=turb(q*vec2(154.,86.)+sheet*3.);
    float cloud=fog*(.38+.92*sheet)*exp(-10.*edge);
    float distance=edge+.11*(.5-sheet)+.045*(.5-marble);
    float cold=1.-smoothstep(.108*frost-.026,.16*frost+.013,distance);
    float melt=sat(frost*2.3)*cold;
    float rime=melt*(.47*marble+.13*grain+patina.r*.86+.09);
    vec3 ice=mix(vec3(.27,.41,.5),vec3(.82,.935,1.),.56*sheet+.42*grain);
    outColor=mix(outColor,ice*(.38+.62*exposure),sat(rime+.29*cloud)*.94);
    outColor+=melt*patina.r*vec3(.23,.28,.29)*(.58+.42*exposure);
  }
  float residue=surfaceState.w;
  float scattered=(.039+.27*highlight+.15*bright)*(.38*patina.g+.21*patina.b);
  outColor+=vec3(.81,.91,1.)*scattered;
  outColor+=vec3(.26,.158,.091)*residue*exp(-11.*edge)*(.2+grain);
  gl_FragColor=vec4(mix(src,outColor,windowMask*reveal),1.);
}
