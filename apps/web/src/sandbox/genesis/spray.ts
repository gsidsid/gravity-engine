import { splice } from '../light/splice'

// Needles and leaves of a twig from a formula. Position on the card and the
// key of the twig go in. Which leaf is hit, its shape, hue and tilt come out.
// Each leaf has its own address, so each is its own shape at no memory.
const organs = String.raw`
varying vec4 organ;
vec3 leafHue=vec3(1.),leafLean=vec3(0.);
vec4 fate(uint a,uint b){
  uint h=a*0x9E3779B1u^(b+0x7F4A7C15u)*0x85EBCA77u;
  h^=h>>15;h*=0x2C1B3C6Du;h^=h>>12;h*=0x297A2D39u;h^=h>>15;
  uint k=h*0x9E3779B1u;k^=k>>14;
  return vec4(h&0xFFFFu,h>>16,k&0xFFFFu,k>>16)/65535.;
}
// Organs along a line of length L. a runs along it, c across.
void leavesOn(float a,float c,float L,uint key,float N,bool broad,float foot,inout vec4 best){
  float len=1./N,lean=broad?.95:.78;
  if(a<-.3*len||a>L+len||abs(c)>1.25*len)return;
  float per=broad?1.25*N:5.5*N,ac=abs(c);
  float blur=smoothstep(.45,1.4,foot*per);
  if(blur<1.){
    float j0=floor((a-ac/tan(lean))*per);
    for(int m=broad?-1:0;m<=(broad?1:0);m++){
      float j=j0+float(m);
      vec4 r=fate(key,uint(int(j)*2+(c>0.?1:0)+4096));
      float b0=broad?(j+.5+.7*(r.x-.5))/per:(j+.5)/per;
      if(b0<0.||b0>L)continue;
      float ps=lean*(1.12-.4*b0/L)+(broad?.7:.24)*(r.y-.5),l=len*(broad?.7+.55*r.z:.72+.5*r.z);
      vec2 o=vec2(a-b0,ac),d=vec2(cos(ps),sin(ps));
      float u=dot(o,d)/l,w=(o.x*d.y-o.y*d.x)/l;
      if(broad){
        float stalk=.16+.1*r.x;
        if(u>0.&&u<stalk&&abs(w)<.014){best=vec4(.45,.35,0.,1.);continue;}
        u=(u-stalk)/(1.-stalk);
        if(u<=0.||u>=1.)continue;
        // Base, tip and the two halves differ from leaf to leaf.
        float side=w>0.?r.w:fract(r.w*7.31);
        float half_=(.4+.13*r.y+.07*(side-.5))*pow(u,.42+.3*r.z)*pow(1.-u,.62+.5*r.x)*1.75;
        half_*=1.+.05*sin(u*(34.+14.*r.z)+6.*r.w)+.07*sin(u*9.+side*6.28);
        if(abs(w)>half_)continue;
        vec4 q=fate(key^0x51u,uint(int(j)*2+(c>0.?1:0)+4096));
        if(q.x>.88&&length(vec2(u-.25-.5*q.y,w-.3*(q.z-.5)*half_))<.06+.06*q.w)continue;
        float rib=1.-smoothstep(.0,.035,abs(w)),vein=.5+.5*cos((u-abs(w)*.75)*52.);
        best=vec4(.44+.24*q.y+.13*rib+.05*vein*(1.-foot*N*6.),1.,0.,1.);
        leafHue=mix(vec3(1.),vec3(1.32,1.08,.62),smoothstep(.62,1.,q.z)*.8)*(.86+.28*q.w);
        leafLean=vec3(q.y-.5,.35*(q.w-.5)+.5*sign(w)*.25,q.z-.5);
      }else if(u>0.&&u<1.&&abs(w)<.052*(1.12-u)){
        best=vec4(.38+.34*r.w+.2*u,1.,0.,1.);
        leafLean=.7*vec3(r.y-.5,r.z-.5,r.w-.5);
      }
    }
  }
  if(blur>0.){
    // Smaller than a pixel: the share of it that leaves cover.
    vec4 r=fate(key,77u);
    // Full in the middle and ragged at the rim, so few pixels are in doubt.
    float rag=.16*sin(a*N*2.7+6.*r.y)+.1*sin(a*N*6.1+6.*r.z+c*N*2.);
    float in_=(1.-smoothstep(.7,.9,ac*N/(broad?.95:.72)+rag))*smoothstep(-.1*len,.1*len,a)*(1.-smoothstep(L+.2*len,L+.5*len,a));
    float cover=in_*blur;
    if(cover>best.a)best=vec4(.5+.24*(r.x-.5)+.5*rag,1.,0.,max(best.a*(1.-blur),cover));
  }
}
vec4 twigAt(vec2 uv,float species){
  uint key=uint(organ.x*65535.+.5);
  float N=max(2.,organ.z*1023.98),W=organ.w*8.;
  bool broad=species>2.5;
  vec4 r=fate(key,1u);
  vec2 p=vec2((uv.x-.5)*W,uv.y);
  p.x+=.035*sin(uv.y*(4.+3.*r.x)+6.28*r.y)*uv.y;
  float foot=max(length(dFdx(uv*vec2(W,1.))),length(dFdy(uv*vec2(W,1.))));
  vec4 best=vec4(0.);
  float T=broad?5.+floor(3.*r.z):8.+floor(5.*r.z),phi=broad?.85:.92;
  leavesOn(p.y,p.x,.97,key,N,broad,foot,best);
  if(abs(p.x)<max(.35*foot,.007*(1.1-p.y))&&p.y<.97)best=vec4(.42,.12,0.,1.);
  float x=abs(p.x),i0=floor((p.y-x/tan(phi))*T);
  int s=p.x>0.?1:0;
  for(int k=-1;k<=1;k++){
    float i=i0+float(k);
    if(i<0.||i>=T)continue;
    vec4 h=fate(key,uint(int(i)*2+s+16));
    float y0=(i+.15+.7*h.x)/T,ph=phi*(1.15-.35*y0)+.35*(h.y-.5);
    if(h.w<.07)continue;
    float L=.47*W/sin(phi)*pow(1.-y0,.55)*smoothstep(-.25,.3,y0)*(.62+.5*h.z);
    vec2 o=vec2(p.y-y0,x),d=vec2(cos(ph),sin(ph));
    float a=dot(o,d),c=o.x*d.y-o.y*d.x;
    c+=.05*L*sin(a/L*3.+6.*h.w);
    if(a>0.&&a<L&&abs(c)<max(.3*foot,.004*(1.-a/L)+.0012))best=vec4(.4,.2,0.,1.);
    leavesOn(a,c,L,key+uint(int(i)*2+s+1)*7919u,N,broad,foot,best);
  }
  // The caller divides by the cover, as with a picture of leaves.
  best.rgb*=best.a;
  return best;
}
`
export type Source = { vertexSource: string; fragmentSource: string }
/** Turns the shader of the shared near trees into one for grown trees. */
export function sprays({ vertexSource, fragmentSource }: Source): Source {
  return {
    vertexSource: splice(vertexSource, [
      ['attribute vec4 origin,detail;', 'attribute vec4 own;uniform sampler2D roots;vec4 origin,detail,form;varying vec4 organ;'],
      ['vec3 p=landPoint(origin.xyz);', `int slot=int(own.y*65535.+.5);
  origin=texelFetch(roots,ivec2(slot,0),0);detail=texelFetch(roots,ivec2(slot,1),0);form=texelFetch(roots,ivec2(slot,2),0);
  organ=own;
  vec3 p=landPoint(origin.xyz);`],
      ['float angle=6.283185*seed;', 'float angle=0.;'],
      ['float fullness=.665+.691*fract(72.347*seed);', 'float fullness=form.x;'],
      ['q.xz*=mix(1.,fullness,smoothstep(.01,.069,radial));', ''],
      ['q.xz+=h*vec2(seed-.5,fract(23.21*seed)-.5)*.092+h*h*direction*bend;', 'q.xz+=h*h*direction*bend;'],
      ['q.y+=radial*.213*sin(14.*h+seed*6.);', ''],
      ['*trait.y*(.72+.42*h);', '*trait.y*1.604*(.72+.42*h);'],
    ]),
    fragmentSource: splice(fragmentSource, [
      ['void main(){', organs + 'void main(){'],
      ['vec4 twig=texture2D(shoots,vec2(scale.z,(scale.w+(scale.y>2.6&&abs(scale.y-4.)>.5?1.:0.))*.5));', 'vec4 twig=scale.x>.5?twigAt(scale.zw,scale.y):vec4(1.);'],
      ['if(scale.x>.5&&twig.a<.412)discard;', 'if(scale.x>.5&&twig.a<=.04+.92*grainAt(gl_FragCoord.xy+vec2(37.,17.),prevailing.z))discard;\n if(scale.x>.5)twig/=twig.a;'],
      ['gTone=natural(skin*mix(.9,1.22,leaf));', 'gN=normalize(gN+.62*leafLean*leaf);gTone=natural(skin*mix(.9,1.22,leaf))*mix(vec3(1.),leafHue,leaf);'],
    ]),
  }
}
