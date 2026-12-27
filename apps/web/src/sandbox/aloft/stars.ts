export const softNoise = `float noise(vec2 p){return texture2D(noiseMap,p*(1./256.)).r;}
float fbm(vec2 uv){
  // An integer octave basis keeps periodic world noise seamless at ±180°.
  mat2 m=mat2(2.,-1.,1.,2.);
  float a=.52 * noise(uv);uv=m*uv;
  a+=.26 * noise(uv);uv=m*uv;
  a+=.14 * noise(uv);uv=m*uv;
  return a+.08 * noise(uv);
}
`

/** The stars and the Milky Way. `noiseMap` is a tile of random numbers, 256 wide. */
export const starrySky=`
float sat(float x){return clamp(x,0.,1.);}
${softNoise}float hash(vec2 p){
  vec3 h=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
  h+=dot(h,h.yxz+19.19);
  return fract((h.x+h.y)*h.z);
}
// Stereographic hemispheres keep the star footprints round even when the
// orbital map looks straight at a pole. Fade the two charts at their equator.
vec3 stars(vec2 p,float pixel,float scale,float density){
  vec2 cell=p*scale;
  vec2 tile=floor(cell);
  float h=hash(tile);
  float lum=pow(hash(tile+41.),5.);
  vec2 delta=fract(cell)-.5-.7*(vec2(hash(tile+10.),hash(tile+7.))-.5);
  float r=.00015+.00038*lum;
  float footprint=r*r+.215*pixel*pixel;
  float d=dot(delta,delta)/(scale*scale*footprint);
  float aperture=r*r/footprint;
  float intensity=step(1.-density,h)*(.28+lum)*aperture;
  vec3 tint=mix(vec3(1.,.77,.59),vec3(.65,.8,1.),hash(tile+3.));
  return tint*intensity*(1.67*exp(-d)+.063*lum*exp(-.087*d));
}
vec3 starChart(vec3 d,float pixel,float dust){
  vec2 p=d.xy/(1.+d.z);
  pixel/=1.+d.z;
  return stars(p,pixel,74.,.069)+.73*stars(p,pixel,155.,.086)
     +(.19+.31*dust)*stars(p,pixel,272.,.112);
}
vec3 cosmos(vec3 d,float pixel){
  vec3 g=vec3(dot(d,normalize(vec3(-.24,.93,.22)))+.24,d.x,d.z);
  float milk=exp(-abs(g.x)*7.5);
  vec2 uv=g.yz*vec2(3.9,7.6)+g.x*vec2(2.,12.);
  float n=fbm(uv+1.3*fbm(uv*1.71));
  float haze=milk*pow(sat(n*1.94-.39),3.);
  vec3 c=vec3(.006,.011,.024)+vec3(.089,.148,.218)*haze*(.44+fbm(uv*5.));
  float front=smoothstep(-.22,.22,d.z);
  if(front>0.)c+=front*starChart(d,pixel,milk);
  if(front<1.)c+=(1.-front)*starChart(vec3(-d.x,d.y,-d.z),pixel,milk);
  return c;
}
`
