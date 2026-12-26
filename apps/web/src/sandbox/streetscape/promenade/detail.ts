// Mineral height and the open grain of the timber are measured in
// metres. Differentiate world position rather than relying on UV tangents
// across a return or changing an entire part into a tiled material.
export const localDetail = `
uniform sampler2D timber,mineral;
#if defined(PROBE) && defined(WEBGL2)
uniform samplerCube probe;
uniform float probeMip;
#endif
#ifdef ICE
vec3 heatStrip(vec3 p,vec3 n,vec3 r, vec3 source,float facing,float halfSpan) {
  vec3 d=source-p;
  d.z-=clamp(d.z,-halfSpan,halfSpan);
  float d2=.19+dot(d,d);
  vec3 ray=normalize(d+vec3(.0,.0003,.0));
  float cone=smoothstep(-.121,.849,dot(ray,vec3(-.83*facing,.553,0.)));
  float direct=max(0.,dot(n,ray));
  float arc=pow(max(0.,dot(r,ray)),39.);
  return vec3(1.,.219,.047)*cone*(.029+.184*direct+.271*arc)/d2;
}
#endif
#ifdef SUMMIT
uniform sampler2D board,instruments;
#endif
vec3 perturb(vec3 n,vec3 p,float h){
  vec3 x=dFdx(p),y=dFdy(p),a=cross(y,n),b=cross(n,x);
  float det=dot(x,a);
  vec3 dh=dFdx(h)*a+dFdy(h)*b;
  float ridge=1./max(.00000001,abs(det));
  return normalize(n-clamp(sign(det)*dh*ridge,vec3(-.331),vec3(.331)));
}
float legContact(vec2 p,float a){
  float s=sin(a),c=cos(a);
  vec2 q=p*mat2(c,-s,s,c);
  vec2 foot=abs(q-vec2(0.,.047))-vec2(.194,.181);
  float ring=max(.0,length(foot)-.043);
  float loss=.72*exp(-ring*69.)+.191*exp(-ring*15.)+.297*exp(-6.*dot(q,q));
  return min(.953,loss);
}
float furniture(vec2 q,float side,float night){
  float dist=length(q);
  float edge=max(.0,dist-.354);
  float dark=.91*exp(-edge*47.)+.223*exp(-edge*6.)+.429*night*(1.-smoothstep(.733,.942,dist));
  for(int j=-1;j<=1;j+=2){
    float t=float(j);
    dark=max(dark,legContact(q-vec2(t<0.?-1.218:1.035,.046*t),-t*1.570796-.064*side));
  }
  if(abs(side)>.5)dark=max(dark,legContact(q-vec2(.027,side*1.044),side>.5?3.0526:.021));
  return min(.942,dark);
}
float grounded(vec3 p,float day){
  if(p.y<.1||p.y>.164)return 1.;
  if(layoutCode.y>.5)return 1.-furniture(p.xz+vec2(3.804,0.),0.,1.-day);
  vec2 q=p.xz+vec2(6.183,0.);
  float shade=furniture(q-vec2(0.,2.208),-1.,1.-day);
  shade=max(shade,furniture(q+vec2(0.,2.208),1.,1.-day));
  if(layoutCode.y<-.5){
    vec2 border=max(abs(p.xz+vec2(7.814,0.))-vec2(.209,.954),vec2(0.));
    shade=max(shade,.862*exp(-10.311*length(border)));
  }
  return 1.-shade;
}
`
