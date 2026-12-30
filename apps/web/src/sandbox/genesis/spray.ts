import { canopyGLSL, cornerHeapGLSL, plantSnowGLSL } from '../light/canopy.ts'
import { before, splice, spliced } from '../light/splice.ts'
import { bladeShape, kindsGLSL } from './kinds.ts'
import { grown } from './natives.ts'
import { swayGLSL } from './sway.ts'

// Needles and leaves of a twig from a formula. Position on the card and the
// key of the twig go in. Which leaf is hit, its shape, hue and tilt come out.
// Each leaf has its own address, so each is its own shape at no memory.
const organs = String.raw`
varying vec4 organ;
vec3 leafHue=vec3(1.),leafLean=vec3(0.);
const bool bunched=false;
vec4 fate(uint a,uint b){
  uint h=a*0x9E3779B1u^(b+0x7F4A7C15u)*0x85EBCA77u;
  h^=h>>15;h*=0x2C1B3C6Du;h^=h>>12;h*=0x297A2D39u;h^=h>>15;
  uint k=h*0x9E3779B1u;k^=k>>14;
  return vec4(h&0xFFFFu,h>>16,k&0xFFFFu,k>>16)/65535.;
}
flat varying vec4 organCut;
// Organs along a line of length L. a runs along it, c across.
void leavesOn(float a,float c,float L,uint key,float N,bool broad,float foot,inout vec4 best){
  float len=1./N,lean=broad?.95:.78,slim=broad?clamp(organCut.x/.46,.22,1.25):1.;
  if(a<-.3*len||a>L+len||abs(c)>1.25*len)return;
  // Narrow leaves stand closer together.
  float per=broad?1.25*N*clamp(1./slim,1.,2.6):8.*N,ac=abs(c);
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
        float half_=bladeHalf(u,side,organCut,r);
        if(abs(w)>half_)continue;
        vec4 q=fate(key^0x51u,uint(int(j)*2+(c>0.?1:0)+4096));
        if(q.x>.88&&length(vec2(u-.25-.5*q.y,w-.3*(q.z-.5)*half_))<.06+.06*q.w)continue;
        float rib=1.-smoothstep(.0,.035,abs(w)),vein=.5+.5*cos((u-abs(w)*.75)*52.);
        best=vec4(.44+.24*q.y+.13*rib+.05*vein*(1.-foot*N*6.),1.,0.,1.);
        leafHue=mix(vec3(1.),vec3(1.32,1.08,.62),smoothstep(.62,1.,q.z)*.8)*(.86+.28*q.w);
        leafLean=vec3(q.y-.5,.35*(q.w-.5)+.5*sign(w)*.25,q.z-.5);
      }else if(u>0.&&u<1.&&abs(w)<.036*(1.12-u)){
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
    float tone=.5+.24*(r.x-.5)+.5*rag;
    if(broad){
      // Leaves are gone but bunches of them still show, with gaps between the
      // more the narrower they are. Without them a twig is a smooth sheet.
      vec2 b=vec2(a*per*.4,c*N*2.2);
      float seen=1.-smoothstep(.5,1.1,foot*max(per*.4,N*2.2));
      vec4 q=fate(key^0x2Fu,uint(int(floor(b.x))*61+int(floor(b.y+.5*mod(floor(b.x),2.)))+9000));
      in_*=mix(1.,step(q.x,mix(.62,.86,slim)),seen);
      tone+=.22*(q.y-.5)*seen;
    }
    float cover=in_*blur;
    if(cover>best.a)best=vec4(tone,1.,0.,max(best.a*(1.-blur),cover));
  }
}
varying float broadLeaved;
vec4 twigAt(vec2 uv,float species){
  uint key=uint(organ.x*65535.+.5);
  float N=max(2.,organ.z*1023.98),W=organ.w*8.;
  bool broad=broadLeaved>.5;
  vec4 r=fate(key,1u);
  vec2 p=vec2((uv.x-.5)*W,uv.y);
  p.x+=.035*sin(uv.y*(4.+3.*r.x)+6.28*r.y)*uv.y;
  vec2 dx=dFdx(uv*vec2(W,1.)),dy=dFdy(uv*vec2(W,1.));
  float foot=max(length(dx),length(dy)),lean=1.;
  if(broad){
    // How far the card leans away from the eye: 1 seen flat, 0 along its plane.
    // Leaves on a twig face all ways, but a card seen along its plane closes to
    // a streak. So it goes, and one that leans much keeps its leaves apart.
    float area=abs(dx.x*dy.y-dx.y*dy.x),sum=dot(dx,dx)+dot(dy,dy);
    lean=2.*area/max(1e-12,sum+sqrt(max(0.,sum*sum-4.*area*area)));
    foot=min(foot,1.6*sqrt(area));
  }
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
  best.a*=smoothstep(.13,.22,lean);
  return best;
}
`
// What the other cards show: leaves cut into leaflets or lobes, flesh with
// ribs, spines and flowers. Same rule: where the pixel is and the key of the
// leaf go in, and a detail smaller than a pixel turns into the share it covers.
const cuts = String.raw`
flat varying vec3 organMiddle,organSpine;varying vec3 organEye;flat varying float organKind;
vec3 organN=vec3(0.,1.,0.);bool organFlesh=false;float organGloss=0.;
/** The way over a card in which a number grows, given how the point and the
 * number change on the screen. px and py: the point, n: the normal. */
vec3 growsTo(vec3 px,vec3 py,vec3 n,float a,float b){
  vec3 r1=cross(py,n);
  return normalize((dot(px,r1)<0.?-1.:1.)*(r1*a+cross(n,px)*b)+1e-9);
}
// Longest leaflets a third of the way out, as in the grown leaf.
float leafletAt(float v){return clamp(v<.3?.5+1.36*v:pow(max(0.,1.02-v),.75)*1.17,0.,1.);}
vec4 frond(vec2 uv,vec3 n,uint key){
  float N=max(3.,organ.z*1023.98),W=organ.w*8.;
  vec4 r=fate(key,1u);
  vec3 px=dFdx(pLocal),py=dFdy(pLocal),ahead=growsTo(px,py,n,dFdx(uv.y),dFdy(uv.y)),aside=growsTo(px,py,n,dFdx(uv.x),dFdy(uv.x));
  float side=uv.x<.5?-1.:1.,x=abs(uv.x*2.-1.),v=uv.y,out_=x*W*.5;
  float foot=max(length(dFdx(vec2(out_,v))),length(dFdy(vec2(out_,v))));
  if(out_<max(.0055*(1.1-v),.4*foot))return vec4(.62,.7,0.,1.);
  // Leaflets lean forward, more towards the tip.
  float v0=v-out_*mix(.3,.95,v);
  if(v0<0.||v0>1.)return vec4(0.);
  float u=v0*N,i=floor(u),c=u-i-.5;
  vec4 h=fate(key,uint(int(i)*2+(side>0.?1:0)+64));
  float blur=smoothstep(.35,1.,foot*N),reach_=leafletAt((i+.5)/N)*(.9+.17*h.x),t=x/max(.02,reach_);
  if(t>=1.||h.w<.025)return vec4(0.);
  c+=(h.y-.5)*.14*t;
  float fold_=0.,w=.5*organCut.x*pow(1.-t,.42)*min(1.,.45+t*4.),shine=1.-smoothstep(0.,.16,abs(c)/max(.05,w));
  float cover=1.;
  if(organCut.y>1.5){
    // Divided again: each leaflet is a small frond that runs out to a point, and
    // its own leaflets are rounded tongues that lean outwards.
    w=.6*pow(1.-t,.6)*min(1.,.45+t*4.);
    float M=floor(9.+5.*h.z),side_=abs(c)/max(.02,w),q=t*M-abs(c)*1.6+(c>0.?.5:0.),e=abs(fract(q)-.5);
    float fine_=foot*M*2./max(.02,W*reach_),wide_=.47*pow(max(0.,1.-side_*side_),.45);
    cover-=smoothstep(wide_-fine_*.5,wide_+fine_*.5+.03,e)*smoothstep(.02,.05,abs(c))*mix(1.,.8,blur)*(1.-smoothstep(.5,1.4,fine_)*.6);
    fold_=(fract(q)-.5)*.7*(1.-smoothstep(.3,.9,fine_));
    shine=max(shine*.6,1.-smoothstep(0.,.14+fine_,e));
  }
  float in_=1.-smoothstep(w-foot*N*.6,w+foot*N*.6+1e-4,abs(c));
  // Too far off to tell leaflets apart, the frond is whole and darker. A share of
  // light through every pixel would make it a veil.
  cover*=mix(in_,smoothstep(.36,.6,2.*w),blur);
  leafHue=vec3(.8,1.,.62)*(.84+.2*h.z);
  // Every leaflet is a small roof with a tilt of its own, and hangs a little.
  // One that is cut again has a roof on each of its tongues.
  float roof=clamp(c/max(.05,w),-1.,1.);
  vec3 top=normalize(n+ahead*(.55*roof+.9*(h.y-.5))*(1.-.7*blur)+aside*side*(.12+.5*t*t+.5*(h.z-.5)+fold_));
  organN=dot(n,organEye)<0.?-top:top;
  organGloss=organMiddle.z*(1.-blur);
  return vec4(.47+.12*shine*(1.-blur)+.08*h.z,1.,0.,cover);
}
/** A branch of a loose seed head: threads that sweep forward, each with a row of
 * slim husks and pale hair between them. */
vec4 tassel(vec2 uv,uint key){
  vec4 r=fate(key,1u);
  float N=organ.z*1023.98,x=uv.x*2.-1.,v=uv.y;
  x+=.22*sin(v*3.+6.28*r.x)*v;
  float d=abs(x),wide=(.35+.65*smoothstep(0.,.3,v))*pow(max(0.,1.-v),.55),foot=max(length(dFdx(vec2(d,v))),length(dFdy(vec2(d,v))));
  if(d>=wide)return vec4(0.);
  float cover=0.,tone=.5;
  // Threads start all along the branch and overlap.
  for(int j=0;j<2;j++){
    float s=(v-d*(j==0?.85:1.5))*N+(j==0?0.:.5),i=floor(s);
    if(s<0.)continue;
    vec4 h=fate(key,uint(int(i)*4+j*2+(x>0.?1:0)+300));
    float c=s-i-.5+(h.x-.5)*.5,reach_=wide*(.6+.4*h.y);
    if(d>reach_)continue;
    float q=d*(9.+4.*h.z)+h.w,k=fract(q)-.5,near_=foot*N;
    float husk=1.-smoothstep(.75,1.+near_*2.,length(vec2((c-.12*(mod(floor(q),2.)*2.-1.))/.24,k/.46)));
    float thread=1.-smoothstep(.03,.05+near_*.6,abs(c));
    float hair=.28*(1.-smoothstep(.1,.5,abs(c)))*step(.45,fate(key,uint(int(q*7.)+int(i)*61+j*977)).x);
    float here=max(max(husk,thread*.8),hair);
    here=mix(here,.62,smoothstep(.35,1.1,near_));
    if(here>cover){cover=here;tone=.36+.2*h.z+.12*husk+.2*hair;}
  }
  cover=max(cover,1.-smoothstep(.012,.02+foot,d));
  // From purple brown when young to straw.
  leafHue=mix(vec3(.6,.44,.4),vec3(.95,.86,.74),r.y*r.y);
  organFlesh=true;
  return vec4(tone,1.,0.,cover);
}
vec4 lobed(vec2 uv,uint key){
  float count=max(1.,organ.z*1023.98);
  bool round_=organCut.w>.5;
  vec4 r=fate(key,1u);
  vec2 p=vec2(uv.x*2.-1.,(uv.y-(round_?.5:.34))*2.);
  float R=length(p),turn_=atan(p.x,p.y),half_=round_?3.14159:2.25,foot=max(length(dFdx(p)),length(dFdy(p)));
  if(abs(turn_)>half_)return vec4(0.);
  float s=turn_/half_*.5*count,n=floor(s+.5),off=abs(s-n)*2.;
  vec4 h=fate(key,uint(int(n)+90));
  float deep=organCut.z,edge=(round_?.94:mix(.92,1.3,.5+.5*cos(turn_)))*(.93+.07*h.x+.03*sin(turn_*(5.+4.*r.x)+6.*r.y));
  float sharp=mix(2.2,.8,deep);
  edge*=1.-deep*pow(off,sharp)*.95;
  float gap=deep>.6?smoothstep(.8,.97,off)*smoothstep(1.-deep,1.12-deep,R):0.;
  float cover=(1.-smoothstep(edge-foot,edge+foot,R))*(1.-gap*(1.-smoothstep(.3,1.,foot*count/max(.1,R))));
  float vein=1.-smoothstep(0.,.05+foot*count*.4,abs(s-n)*R);
  leafHue=vec3(.94+.12*h.y);
  // Pleats along the veins.
  leafLean=vec3(cos(turn_),0.,-sin(turn_))*(s-n)*.8*min(1.,count/9.);
  return vec4(.46+.14*vein+.06*h.z+.05*(1.-R),1.,0.,cover);
}
vec4 blossom(vec2 uv,uint key){
  vec2 p=uv*2.-1.;
  float n=max(3.,organ.z*1023.98),disc=organ.w*8.,R=length(p),foot=max(length(dFdx(p)),length(dFdy(p)));
  vec4 r=fate(key,1u);
  if(R<disc){leafHue=organMiddle;return vec4(.5+.12*sin(R*90.)*(1.-smoothstep(.02,.06,foot)),1.,0.,1.);}
  float rings=n>12.&&disc<.3?2.:1.,s=(atan(p.y,p.x)/6.28318+r.x)*n/rings,i=floor(s);
  vec4 h=fate(key,uint(int(i)+40));
  float off=abs(s-i-.5)*2.,u=R/(.86+.14*h.x);
  float w=pow(clamp(u*1.35,0.,1.),.7)*pow(clamp((1.-u)*3.2,0.,1.),.5);
  float cover=1.-smoothstep(w-.12,w+.12,off*(rings>1.?.8:1.));
  if(rings>1.){float s2=fract(s+.5),w2=pow(clamp(u*1.6,0.,1.),.7)*pow(clamp((.72-u)*4.,0.,1.),.5);cover=max(cover,1.-smoothstep(w2-.1,w2+.1,abs(s2-.5)*2.));}
  if(foot*n>1.2)cover=mix(cover,step(u,1.)*.75,.7);
  leafHue=vec3(.8+.25*u);
  leafLean=vec3(p.x,0.,p.y)*.5;
  return vec4(.55,1.,0.,cover);
}
vec4 bristle(vec2 uv,uint key){
  vec2 p=vec2(uv.x*2.-1.,uv.y);
  float n=max(3.,organ.z*1023.98),R=length(p),foot=max(length(dFdx(p)),length(dFdy(p)));
  float s=atan(p.x,p.y)/3.14159*n+n*.5,i=floor(s);
  vec4 h=fate(key,uint(int(i)+40));
  float off=abs(s-i-.5-(h.y-.5)*.6)/n*3.14159*R,long_=.45+.55*h.x;
  float wide_=.022*(1.05-R/long_),seen=max(wide_,.5*foot);
  if(R>long_)return vec4(0.);
  return vec4(.5+.2*h.z,1.,0.,clamp((seen-off)/max(1e-4,.5*foot)+.5,0.,1.)*min(1.,wide_/seen+.06));
}
/** Skin of a stem that stays alive: ribs, cushions of spines, or nodes. */
vec4 flesh(vec2 uv,vec3 n,uint key){
  float ribs=organ.z*1023.98,marks=organ.w*256.,tone=.56;
  organFlesh=true;
  vec3 round_=normalize(cross(abs(n.y)>.95?vec3(1.,0.,0.):vec3(0.,1.,0.),n));
  float footX=fwidth(uv.x*max(1.,ribs)),footY=fwidth(uv.y*max(1.,marks));
  if(ribs>.5){
    float a=uv.x*ribs*6.28318,show_=1.-smoothstep(.3,.8,footX);
    organN=normalize(n-round_*sin(a)*.75*show_);
    tone*=mix(.8,.66+.42*(.5+.5*cos(a)),show_);
  }
  if(marks>.5&&ribs<.5&&organSpine.x<0.){
    float q=fract(uv.y*marks);
    tone*=1.-.35*(1.-smoothstep(.03,.06+footY,min(q,1.-q)))*(1.-smoothstep(.4,1.,footY));
  }else if(marks>.5&&organSpine.x>=0.){
    float around=max(5.,ribs);
    vec2 c=vec2(uv.x*around,uv.y*marks);
    if(ribs<.5)c.x+=.5*mod(floor(c.y),2.);else c.x+=.5;
    vec2 e=fract(c)-.5;
    vec4 h=fate(key,uint(int(floor(c.x))*131+int(floor(c.y))+7));
    float fine_=1.-smoothstep(.35,1.1,max(fwidth(uv.x*around),footY)),R=length(e);
    float ray=abs(fract(atan(e.y,e.x)/6.28318*7.+h.x)-.5)*2.;
    float hit=max(1.-smoothstep(.07,.11,R),(1.-smoothstep(.12,.3,(1.-ray)*R*2.6))*(1.-smoothstep(.32,.46,R))*.8);
    leafHue=mix(vec3(1.),organSpine,mix(.1,hit,fine_));
  }
  return vec4(tone,1.,0.,1.);
}
/** A broad blade. x runs from edge to edge, y along it. Veins run from the pale
 * midrib to the edge, and the leaf bulges between them. Animals have eaten holes
 * in it, and the wind tears it along its veins from the edge. */
vec4 blade(vec2 at,vec3 n,vec4 r,uint key){
  // at.x is in parts of the greatest width and x in parts of the width here, as
  // outline() in dress.ts has it.
  float side=at.x>0.?1.:-1.,y=at.x*side,split=organCut.z,here=at.y<organMiddle.x?pow(max(.08,at.y/organMiddle.x*(2.-at.y/organMiddle.x)),.6):0.;
  if(here==0.){float q=(1.-at.y)/(1.-organMiddle.x);here=pow(max(1e-4,q*(2.-q)),organMiddle.y);}
  float x=min(1.,y/max(.02,here));
  // Leaves that tear easily have many thin veins that run straight out.
  float many=mix(11.,34.,split)+5.*r.x,v=(at.y-.16*y*(1.+y)*(1.-split))*many+side*.19+.12*sin(9.*at.y+6.*r.y);
  float nth=floor(v),c=v-nth-.5,foot=fwidth(v),seen=1.-smoothstep(.12,.45,foot),wide_=fwidth(at.x)/max(.05,here),fine_=fwidth(at.y);
  vec4 h=fate(key,uint(int(nth)*2+int(side)+900));
  float cover=1.,rim=0.;
  // Tears end at some depth and gape towards the edge.
  float deep=h.x<.05+.8*split?(.2+.75*h.y)*(.45+split):0.;
  if(deep>0.&&x>1.-deep){
    float open_=.03+.3*h.w*(x-1.+deep)/deep-abs(c-.6*(h.z-.5)-.06*sin(17.*x));
    cover*=1.-clamp(open_/max(.02,foot)+.5,0.,1.);
    rim=smoothstep(-.14,0.,open_);
  }
  // Bites from the edge, on some leaves only.
  float bite=(x-1.+.3*max(0.,sin(at.y*(9.+8.*r.z)+20.*r.x+side)-.62)*step(.55,r.w)+.03*sin(at.y*71.+side))*3.;
  cover*=1.-clamp(bite/max(.02,3.*wide_)+.5,0.,1.)*step(.55,r.w);
  vec2 p=vec2(at.x*organ.w*4.,at.y);
  // Holes fade out before they are smaller than a pixel.
  float near_=1.-smoothstep(.01,.025,fine_);
  if(near_>0.)for(int i=0;i<4;i++){
    vec4 q=fate(key,uint(700+i));
    if(q.w<.5)continue;
    vec2 d=p-vec2((q.x*1.5-.75)*organ.w*4.,.16+.68*q.y);
    float turn_=atan(d.y,d.x),size=(.008+.026*q.z*q.z)*(1.+.22*sin(turn_*2.+9.*q.x)+.16*sin(turn_*3.+17.*q.y)+.1*sin(turn_*7.+31.*q.y)),in_=size-length(d);
    cover*=1.-near_*clamp(in_/max(.002,fine_)+.5,0.,1.);
    rim=max(rim,near_*smoothstep(-.012,0.,in_));
  }
  float rib=1.-smoothstep(.012,.035+fwidth(at.x),y),vein=seen*smoothstep(.38,.5,abs(c));
  // Cross veins join two side veins like the rungs of a ladder.
  float w=y*(15.+6.*r.z)+h.y+(h.w-.5)*c+.1*sin(6.28318*c+9.*h.x),e=fract(w)-.5,net=1.-smoothstep(.1,.35,max(fwidth(w),foot));
  // Ways on the leaf in which x and v grow, from how both change on the screen.
  vec3 px=dFdx(pLocal),py=dFdy(pLocal),out_=side*growsTo(px,py,n,dFdx(at.x),dFdy(at.x)),on=growsTo(px,py,n,dFdx(v),dFdy(v));
  vec3 top=normalize(n+on*(.85*c*seen+.1*sin(at.y*13.+7.*x+6.*r.x))+out_*(.2*e*(1.-4.*e*e)*2.6*net-.45*(1.-smoothstep(.0,.13,y))+.12*sin(7.*y+5.*at.y+6.*r.y)));
  bool back=dot(n,organEye)<0.;
  organN=back?-top:top;
  organGloss=back?0.:organMiddle.z*(1.-.6*rim);
  // Algae and dust lie in soft spots on old leaves.
  float spot=smoothstep(.72,1.,sin(p.x*61.+9.*r.x+2.*sin(p.y*23.))*sin(p.y*47.+7.*r.y+2.*sin(p.x*37.))+.35*r.z);
  float worn_=max(rim,smoothstep(.9,1.,x)*smoothstep(.45,.8,r.w));
  leafHue=vec3(.8,1.,.72)*(.72+.4*r.z)*(1.-.16*abs(c)*2.*seen)*(1.+.1*h.z-.12*net*smoothstep(.36,.5,abs(e)));
  leafHue=mix(leafHue,vec3(1.5,1.45,1.25),max(.6*rib,.34*vein));
  leafHue=mix(leafHue,vec3(1.1,1.12,1.02),.3*spot);
  leafHue=mix(leafHue,vec3(.8,.5,.3),.75*worn_);
  if(back)leafHue=mix(leafHue,vec3(1.15,1.2,1.2),.45);
  return vec4(.44,1.,0.,cover);
}
/** A long whole leaf: hollow above, with fibres along it and a dry tip. */
vec4 strap(vec2 uv,vec3 n,uint key){
  float x=uv.x*2.-1.,fine_=1.-smoothstep(.015,.07,fwidth(uv.x));
  vec4 r=fate(key,3u);
  if(organCut.y>.105&&organCut.y<.99){
    float half_=floor(organ.z*1023.98+.5);
    if(half_>.5)x=half_<1.5?uv.x-1.:uv.x;
    // Thick flesh has no veins to see and does not tear.
    if(organCut.w>-.5)return blade(vec2(x,uv.y),n,r,key);
  }
  float fibre=sin(uv.x*(37.+20.*r.x)+6.*r.y)*.6+sin(uv.x*91.+9.*r.z)*.4;
  organFlesh=organCut.w<-.5;
  leafLean=vec3(-x*.55,0.,.25*(r.w-.5));
  float dry=smoothstep(.93,.985,uv.y+.03*r.z*fibre);
  leafHue=mix(vec3(.9+.2*uv.y),vec3(.75,.42,.28),dry);
  return vec4(.44+.05*fibre*fine_+.07*smoothstep(.75,1.,abs(x))+.12*r.x*(1.-uv.y),1.,0.,1.);
}
vec4 organAt(vec2 uv,float species,vec3 n){
  if(organKind<.5)return twigAt(uv,species);
  uint key=uint(organ.x*65535.+.5);
  organN=n*(dot(n,organEye)<0.?-1.:1.);
  if(organKind<1.5)return frond(uv,n,key);
  if(organKind<2.5)return lobed(uv,key);
  if(organKind<3.5)return strap(uv,n,key);
  if(organKind<4.5){organN=n;return flesh(uv,n,key);}
  if(organKind<5.5)return bristle(uv,key);
  if(organKind<6.5)return blossom(uv,key);
  organFlesh=true;
  if(organ.w>0.&&organ.z>0.){organN=n;return tassel(uv,key);}
  // A single seed or cone is a card with round ends, an ear is a tube.
  vec2 e=uv*2.-1.;
  float whole=organ.z>0.?1.-smoothstep(.8,1.,dot(e,e)):1.;
  return vec4(.42+.2*fate(uint(uv.x*37.)*97u+uint(uv.y*61.),5u).x,1.,0.,whole);
}
`
/** Old skin of a stem, as in `bark.ts`: plates between cracks, or pores pulled
 * into bands. Around and along the stem in, tone and slope out. */
/** Where the fragment shader asks for it. */
export const skinned = `if(organ.z>0.){leafHue=rind(scale.zw,floor(organ.z*1023.98+.5),organ.w*256.,uint(organ.x*65535.+.5),vec3(curl,ridge,speck),n);variation=.76+.26*plate+.18*speck;}`
export const rind = String.raw`
flat varying vec4 organRind;
float barkDepth=0.;
/** One draw, for where fate() would give four. */
float lot(uint a,uint b){uint h=a*0x9E3779B1u^b*0x85EBCA77u;h^=h>>15;h*=0x2C1B3C6Du;h^=h>>13;return float(h>>16)/65535.;}
/** Smooth noise around a stem, and its slope. */
vec3 fibre(vec2 p,float around,uint key){
  vec2 c=floor(p),e=p-c,s=e*e*(3.-2.*e),d=6.*e*(1.-e);
  uint row=key^uint(int(c.y)*7919),up=key^uint(int(c.y+1.)*7919);
  uint l=uint(int(mod(c.x,around))),r=uint(int(mod(c.x+1.,around)));
  float a=lot(row,l),b=lot(row,r),g=lot(up,l),h=lot(up,r);
  float low=mix(a,b,s.x),high=mix(g,h,s.x);
  return vec3(mix(low,high,s.y)-.5,mix(b-a,h-g,s.y)*d.x,(high-low)*d.y);
}
/** Depth below the face of a plate this far from the crack, and its slope. */
vec2 furrow(float gap,float half_){
  float t=clamp(abs(gap)/half_,0.,1.),u=1.-t;
  return vec2(u*u,-2.*u/half_*(gap<0.?-1.:1.)*step(t,.999));
}
/** Grain is noise in long fibres from coarse to fine, each around a half. */
vec3 rind(vec2 uv,float around,float rows,uint key,vec3 grain,inout vec3 n){
  vec2 p=vec2(uv.x*around,uv.y*rows),pdx=dFdx(p),pdy=dFdy(p);
  // The seam around the stem jumps by a whole turn.
  pdx.x-=around*floor(pdx.x/around+.5);pdy.x-=around*floor(pdy.x/around+.5);
  vec2 foot=abs(pdx)+abs(pdy);
  float fine_=1.-smoothstep(.3,.9,max(foot.x,foot.y));
  vec3 g=grain-.5,hue=vec3(1.);
  float tone=1.;
  if(organRind.x>.02){
    float deep=organRind.y,sheds=organRind.z,plate_=1.,open_=0.,layer=.4,fallen=0.,strand_=g.z;vec4 who=vec4(.5);
    if(fine_>.01){
      // Skin that holds on tears into fissures. They run along the stem, split
      // and meet again: the lines where a slow noise turns its sign. Skin that
      // lets go breaks into plates, and some of those still hang together.
      float loose_=smoothstep(.36,.54,sheds);
      vec3 bend=fibre(p*vec2(1.,.7),around,key+11u),rough=fibre(p*vec2(4.,2.3),around*4.,key+12u);
      // Old wood has wider ridges than there are plates, so they tell from afar.
      float wide_=max(3.,floor(around*.62+.5))/around;
      vec3 far_=fibre(p*vec2(wide_,.1),wide_*around,key+16u)*vec3(1.,wide_,.1)+rough*vec3(.24,.96,.55)*(1.-.6*loose_);
      vec2 across=far_.yz/max(.25,length(far_.yz));
      float gap=far_.x/max(.25,length(far_.yz)),torn=1.-.1*loose_,half_=.15+.13*deep;
      if(gap<0.){gap=-gap;across=-across;}
      across=-across;
      float tall=mix(.42,.62,loose_);
      p.x+=.45*bend.x+mix(.1,.2,loose_)*rough.x;p.y+=.06*bend.y+(.035+.02*loose_)*rough.y;
      vec2 p2=p*vec2(1.,tall),c=floor(p2),a=vec2(9.),b=vec2(9.);
      float near=99.,next=99.;vec4 other=vec4(.5);
      for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
        vec2 e=c+vec2(float(i),float(j));
        vec4 h=fate(key,uint(int(mod(e.x,around))*521+int(e.y)+1300));
        vec2 d=e+vec2(.02+.96*h.x,.02+.96*h.y)-p2;
        float l=dot(d,d);
        if(l<near){next=near;b=a;other=who;near=l;a=d;who=h;}else if(l<next){next=l;b=d;other=h;}
      }
      vec2 to2=(b-a)/max(.05,length(b-a));
      float gap2=.5*(next-near)/max(.05,length(b-a)),held=mix(1.,step(.34,fract((who.z+other.z)*5.3)),loose_);
      float torn2=mix(.3,1.,held)*mix(.45+.4*abs(to2.x),.35+.35*abs(to2.x),loose_),half2=mix(.05,mix(.13,.1+.06*deep,loose_),held);
      if((1.-gap2/half2)*torn2>(1.-gap/half_)*torn){gap=gap2;across=to2*vec2(1.,tall);torn=torn2;half_=half2;}
      // From here to the skin itself, in metres. Seen from the eye: a float
      // cannot tell millimetres apart some kilometres from the origin.
      vec3 px=-dFdx(organEye),py=-dFdy(organEye),r1=cross(py,n),r2=cross(n,px);
      float det=dot(px,r1);det=(det<0.?-1.:1.)*max(abs(det),1e-9);
      float size=1./max(1e-3,length((pdx.x*r1+pdy.x*r2)/det));
      float depth=min(organRind.x*(.004+.034*deep),.55*size)*torn;
      // Look down into the crack until the eye meets its wall.
      vec3 to=normalize(organEye);float facing=max(.25,dot(to,n));
      vec3 slide=-(to-n*dot(to,n))/facing;
      vec2 step_=(dot(slide,r1)*pdx+dot(slide,r2)*pdy)/det*depth;
      float down=0.;
      for(int i=0;i<7;i++){if(furrow(gap-dot(step_*down,across),half_).x<=down)break;down+=.143*fine_;}
      p+=step_*down;gap-=dot(step_*down,across);
      if(gap<0.)who=other;
      vec2 cut=furrow(gap,half_);
      open_=min(1.,cut.x*mix(.5,1.,torn));plate_=1.-open_;
      vec3 f1=fibre(p*vec2(5.,1.7),around*5.,key+13u),f2=fibre(p*vec2(13.,3.1),around*13.,key+14u),f3=fibre(p*vec2(31.,9.),around*31.,key+15u);
      // Worked out everywhere: with a branch around the finer two, Apple's cards
      // drew the leaves of ferns in glowing blue.
      float near2=1.-smoothstep(.25,.8,13.*foot.x),near3=1.-smoothstep(.25,.8,31.*foot.x);
      strand_=.6*f1.x+.7*f2.x*near2+.5*f3.x*near3;
      // The face of a plate is a stack of thin layers that broke off in turn.
      float s=2.6*(f1.x+.6*bend.x+who.x)+1.5*min(abs(gap),.45),e=fract(s);
      layer=(floor(s)+smoothstep(0.,.3,e))*.33;
      fallen=smoothstep(0.,.35,sheds*1.4-who.z);
      float edge=e<.3?6.*(e/.3)*(1.-e/.3)/.3*.33:0.;
      // Height is minus the depth, and the gap shrinks towards the next plate.
      vec2 rise=cut.y*across*depth;
      vec2 grainy=(f1.yz*vec2(5.,1.7)*(.14+2.6*edge*.2)+f2.yz*vec2(13.,3.1)*.1*near2+f3.yz*vec2(31.,9.)*.06*near3)*min(organRind.x*(.004+.034*deep),.55*size)*(.35+.65*plate_);
      vec2 dh=rise+grainy;
      vec3 slope=(dot(dh,pdx)*r1+dot(dh,pdy)*r2)/det;
      slope*=min(1.,2.2/max(1e-6,length(slope)));
      n=normalize(n-slope*fine_);
    }
    // Weather turns old plates grey. Where one has fallen it is still red.
    hue=mix(vec3(1.),mix(mix(vec3(1.),vec3(dot(tint,vec3(.4,.4,.2)))/max(vec3(.004),tint),.38),vec3(1.08,.98,.9),fallen),deep*plate_)*(.86+.22*who.w+.2*(layer-.4))*(1.+.55*strand_);
    tone=mix(1.-.3*organRind.x*deep,1.-open_*organRind.x*(.6+.36*deep),fine_);
    barkDepth=open_*organRind.x*fine_;
  }
  if(organRind.w>.02){
    // Pores are drawn out sideways as the stem grows round.
    vec2 q=vec2(uv.x*around*.35,uv.y*rows*1.3),c=floor(q),e=fract(q)-.5;
    vec4 h=fate(key,uint(int(c.x)*389+int(c.y)+7000));
    float blur=1.-smoothstep(.2,.7,max(foot.x*.35,foot.y*1.3));
    float slot=(1.-smoothstep(.05,.13,abs(e.y+.5*(h.x-.5))))*(1.-smoothstep(.2,.5,abs(e.x)+.3*h.y))*step(.35,h.z);
    float scar=step(.965,h.w)*(1.-smoothstep(.2,.45,length(e*vec2(1.,.7))));
    tone*=1.-organRind.w*mix(.08,max(.6*slot,.75*scar),blur);
    if(blur>.01){
      // The skin lets go in thin sheets, torn around the stem. Their edges
      // stand up, and what lies under them is fresh.
      vec3 sheet_=fibre(p*vec2(.17,.55),max(1.,floor(around*.17+.5)),key+21u)+.4*fibre(p*vec2(.6,2.1),max(1.,floor(around*.6+.5)),key+22u)*vec3(1.,3.5,3.8);
      float torn=organRind.w*smoothstep(.15,.45,organRind.z)*blur,over=sheet_.x-.17;
      float bare_=smoothstep(0.,.03,over)*torn,lip=(1.-smoothstep(0.,.045,abs(over)))*torn;
      hue=mix(hue,hue*vec3(1.08,.86,.7),bare_*.75);
      tone*=1.-.5*lip*step(0.,over);
      vec3 px=-dFdx(organEye),py=-dFdy(organEye),r1=cross(py,n),r2=cross(n,px);
      float det=dot(px,r1);det=(det<0.?-1.:1.)*max(abs(det),1e-9);
      vec2 dh=-sheet_.yz*vec2(.17,.55)*.03*lip+vec2(0.,.004*slot*sign(e.y+.5*(h.x-.5)));
      vec3 slope=(dot(dh,pdx)*r1+dot(dh,pdy)*r2)/det;
      n=normalize(n-slope*min(1.,1.2/max(1e-6,length(slope))));
    }
  }
  return hue*tone;
}
`
// Only the twig and bark shaders use these. The plate shader has its own
// fragment kind and has no need to interpolate per-twig traits.
export const twigTraits = `organRind=kindRind[kindAt(species)];organMiddle=organKind<1.5||organKind>2.5&&organKind<3.5?kindEdge[kindAt(species)]:kindMiddle[kindAt(species)]/max(vec3(.02),kindPetal[kindAt(species)]);
  organSpine=organKind>3.5&&habit.z<.05?kindSpine[kindAt(species)]/max(vec3(.02),leaf):vec3(-1.);`
/** Colour, wind and outline of a kind, in the vertex shader. */
const dressing = String.raw`
flat varying vec4 organCut,organRind;flat varying vec3 organMiddle,organSpine;varying vec3 organEye;flat varying float organKind;varying float broadLeaved;
float organShow(float code){return code>254.5?0.:mod(code,32.);}
// Every plant differs a little from the mean of its kind, and some have turned.
vec3 organTint(float code,float species,float seed){
  int k=kindAt(species);
  float show=organShow(code),age=code>254.5?0.:floor(code/32.);
  vec3 mean=kindFoliage(k)*(.86+.3*fract(seed*41.7))*mix(vec3(1.),vec3(1.14,1.02,.86),fract(seed*15.33));
  // Small plants have thinner, duller leaves than a crown in full light.
  if(kindForm[k].w<.5)mean=.84*mix(vec3(dot(mean,vec3(.25,.6,.15))),mean,.82);
  if(show>4.5&&show<5.5)return kindSpine[k];
  if(show>5.5&&show<6.5)return mix(kindPetal[k],vec3(.3,.2,.11),.75*kindDry(species,seed));
  if(show>6.5)return kindSeed[k];
  return age>2.5?vec3(.2,.13,.065):kindSere(mix(mean,kindOld[k]*.75,age*.33),species,seed);
}
`
export type Source = { vertexSource: string; fragmentSource: string }
/** Small plants have stems a few millimetres thick, too thin for plates and
 * cracks. Without them their shader is a fraction of the length, which counts
 * for every leaf of a meadow. */
export const barkless = spliced(({ vertexSource, fragmentSource }) => ({
  vertexSource,
  fragmentSource: splice(fragmentSource, [[skinned, 'if(organ.z>0.)variation=(.76+.26*plate+.18*speck)*(1.-.3*organRind.x*organRind.y);']]),
}))
/** The last bits of the place on a stem ride above the slot, see `quads.ts`. */
export const finer = 'vec2 finer=vec2(ivec2(slot>>8,slot>>12)&15)/4080.;slot&=255;'
/** Turns the shader of the shared near trees into one for grown trees. */
export const sprays = spliced(({ vertexSource, fragmentSource }) => {
  return {
    vertexSource: splice(vertexSource, [
      [
        'attribute vec4 origin,detail;',
        'attribute vec4 own;uniform sampler2D roots;vec4 origin,detail,form;varying vec4 organ;',
      ],
      [
        'vec3 p=landPoint(origin.xyz);',
        `int slot=int(own.y*65535.+.5);
  ${finer}
  origin=texelFetch(roots,ivec2(slot,0),0);detail=texelFetch(roots,ivec2(slot,1),0);form=texelFetch(roots,ivec2(slot,2),0);
  organ=own;
  vec3 p=landPoint(origin.xyz);`,
      ],
      ['void main(){', kindsGLSL + dressing + 'void main(){'],
      ['float angle=6.283185*seed;', 'float angle=0.;'],
      [
        'float bend=sat(prevailing.w*.091)',
        'float code=floor(trait.x*255.+.5),leafy=code>.5?1.:0.;bool genes=kindGrown(species);vec4 habit=kindForm[kindAt(species)];float bend=habit.z*sat(prevailing.w*.091)',
      ],
      ['q.y+=trait.x*.008*', 'q.y+=leafy*.008*'],
      // Small plants need not be seen as far as trees.
      [
        'shown=species<3.5&&origin.w>=4.5?1.-smoothstep(38.,47.,d):grow;grow=shown>0.?species<3.5&&origin.w>=4.5?1.:grow:0.;',
        `bool tall=kindTree(species,origin.w);float near_=kindSeen(species,origin.w);
  shown=tall?1.-smoothstep(38.,47.,d):genes?1.-smoothstep(.75*near_,near_,d):grow;grow=shown>0.?tall||genes?1.:grow:0.;
  if(form.w>0.)grow=shown=1.;`,
      ],
      [
        'vec3 leaf=leafTint(species,seed)*lively(species,seed);',
        `vec3 leaf=genes?organTint(code,species,seed):leafTint(species,seed)*lively(species,seed);
  organKind=organShow(code);organCut=organKind<.5?kindBlade[kindAt(species)]:kindCut[kindAt(species)];${twigTraits}organEye=cameraPosition-(world*vec4(p,1.)).xyz;broadLeaved=kindBroad(species)?1.:0.;`,
      ],
      // A small plant stands in the shade of the trees with all of its height.
      [
        'illumination.r*=1.-.57*groundShade;',
        `if(genes&&!tall){illumination.r*=1.-.86*sat(canopyMask.r+.37*canopyMask.g);illumination.g*=1.-.42*canopyMask.g;groundShade=0.;}
  illumination.r*=1.-.57*groundShade;`,
      ],
      ['illumination.r*=min(1.,mix(1.,overtopped(', 'if(!genes||tall)illumination.r*=min(1.,mix(1.,overtopped('],
      [
        'vec3 wood=barkTint(species);',
        'vec3 wood=genes?kindBark[kindAt(species)]*1.15:barkTint(species);',
      ],
      ['mix(wood,leaf,trait.x)', 'mix(wood,leaf,leafy)'],
      ['scale=vec4(trait.x,species,trait.zw);', 'scale=vec4(leafy,species,trait.zw+finer);'],
      ['sun)),5.)*trait.x;', 'sun)),5.)*leafy;'],
      [
        'reachOf(species)*fullness,species<2.5?1.:0.):vec2(1.);',
        '(genes?habit.x:reachOf(species))*fullness,genes?max(0.,habit.y):species<2.5?1.:0.):vec2(1.);if(genes&&habit.y<-.5)bough=vec2(1.,mix(1.,trait.y*1.604,.6));if(leafy<.5)bough=mix(max(bough,vec2(.28,.5)),vec2(1.),.7*kindBare(species,seed));',
      ],
      ['float fullness=.665+.691*fract(72.347*seed);', 'float fullness=form.x;'],
      // The foot lies on the ground under it, not on a plane through the stem.
      // From further off a tree is drawn a little deeper, and it goes down there.
      ['q.y-=.022;', 'float over=q.y*origin.w;q.y-=.022*smoothstep(18.,38.,d);'],
      [
        'p+=q*origin.w;',
        // A broken tree tips over its foot, `form.yz` east and south by `form.w`.
        `if(form.w>0.){float c_=cos(form.w),s_=sin(form.w),a_=dot(q.xz,form.yz),y_=q.y;
    q.y=y_*c_-a_*s_;q.xz+=form.yz*(a_*c_+y_*s_-a_);
    a_=dot(barkAxis.xz,form.yz);y_=barkAxis.y;barkAxis.y=y_*c_-a_*s_;barkAxis.xz+=form.yz*(a_*c_+y_*s_-a_);}
  if(grow>.001){vec2 at_=p.xz+q.xz*origin.w;float rise=landPoint(vec3(at_.x,p.y,at_.y)).y-p.y,far_=1.2*length(q.xz)*origin.w+.05;
    p.y+=clamp(rise,-far_,far_)*(1.-smoothstep(0.,kindTree(species,origin.w)?1.3:max(1.6,2.*origin.w),max(0.,over)));}
  p+=q*origin.w;`,
      ],
      ['q.xz*=mix(1.,fullness,smoothstep(.01,.069,radial));', ''],
      [
        'q.xz+=h*vec2(seed-.5,fract(23.21*seed)-.5)*.092+h*h*direction*bend;',
        'q.xz+=h*h*direction*bend;',
      ],
      ['q.y+=radial*.213*sin(14.*h+seed*6.);', ''],
      ['*trait.y*(.72+.42*h);', '*trait.y*(genes&&habit.w<.5?1.05:1.604)*(.72+.42*h);'],
    ]),
    fragmentSource: splice(fragmentSource, [
      [
        'n=normalize(n+vec3(ridge-.5,speck-.5,curl-.5)*.4);',
        `n=normalize(n+vec3(ridge-.5,speck-.5,curl-.5)*.25);
  ${skinned}`,
      ],
      ['void main(){', bladeShape + organs + cuts + rind + 'void main(){'],
      // The procedural replacement below evaluates each leaf directly.
      // Remove the old atlas binding from the WebGPU pipeline as well.
      ['uniform sampler2D shoots;', ''],
      [
        'vec4 twig=texture2D(shoots,vec2(scale.z,(scale.w+float(scale.y>2.6)*float(abs(scale.y-4.)>.5))*.5));',
        'vec4 twig=scale.x>.5?organAt(scale.zw,scale.y,n):vec4(1.);',
      ],
      [
        'if(scale.x>.5&&twig.a<.412)discard;',
        'if(scale.x>.5&&twig.a<=.04+.92*fract(grainAt(gl_FragCoord.xy+vec2(37.,17.))+organ.x*397.))discard;\n // Each leaf has a pattern of its own, so that leaves behind a gap fill it.\n // These colours are not weighted by their cover, which tree.ts would take out.\n if(scale.x>.5)twig.a=1.;',
      ],
      [
        'gTone=natural(skin*mix(.9,1.22,leaf));',
        `if(organKind>.5||scale.x>.5&&bunched)gN=organN;gN=normalize(gN+.62*leafLean*leaf);
 // Genes give measured colours, the older kinds display colours.
 gTone=(scale.y>${grown - 0.5}?skin*mix(1.,1.2,leaf):natural(skin*mix(.9,1.22,leaf)))*leafHue;`,
      ],
      ['gKind=scale.x>.5?3.:1.;', 'gKind=scale.x>.5&&!organFlesh?3.:1.;'],
      ['gRough=mix(.9,.55,leaf);', 'gRough=mix(.9,.55-organGloss,leaf);'],
      // Little of the sky reaches the bottom of a crack.
      ['gAo=illumination.g*bough.y', 'gAo=(1.-.5*barkDepth)*illumination.g*bough.y'],
    ]),
  }
})

/** Sway and snow on fully grown near trees. */
export const burden = spliced(({ vertexSource, fragmentSource }) => {
  return {
    vertexSource: splice(vertexSource, [
      before('void main(){', swayGLSL + cornerHeapGLSL + 'uniform float sprigCover;varying vec3 ladenAt;varying float ladenHeap;\n'),
      before('if(form.w>0.)grow=shown=1.;', `if(!tall&&form.w<0.)shown*=plantArrival(-1.-form.w);
  // A tree keeps its own moving crown while its leaf sheets are drawn.
  // Palms and other open plants do not use the sheets.
  if(tall&&habit.y>-.5&&form.w<=0.){
    if(sprigCover>=1.){gl_Position=vec4(2.,2.,2.,1.);return;}
    shown*=1.-sprigCover;
  }
  `),
      // A felled tree lies still.
      ['q.xz+=h*h*direction*bend;', `vec3 rest=q;
  if(form.w<=0.)sway(q,(world*vec4(p,1.)).xyz,origin.w,seed,habit.z);
  // The heap belongs to this branch. Keep its coordinates at rest even
  // when a gust takes the needles a metre or more from their place.
  rest=(rest-q)*origin.w;`],
      ['q.y+=leafy*.008*bend*17.*sin(h*39.+prevailing.z*3.+seed);', ''],
      ['  pLocal=p;', '  pLocal=p;ladenAt=(world*vec4(p+rest,1.)).xyz;ladenHeap=laden.x>.002&&leafy>.5?snowHeapAt(ladenAt+ladenPlace.xyz):0.;'],
    ]),
    fragmentSource: splice(fragmentSource, [
      before('\nvarying vec4 organ;', '\n' + canopyGLSL + plantSnowGLSL + 'varying vec3 ladenAt;varying float ladenHeap;'),
      [
        'gSun=illumination.r*bough.x;',
        `{
  bool leafy=scale.x>.5,needles=broadLeaved<.5;
  // gN is the side of this leaf or needle that is seen.
  // Its own tilt counts little: the heap on the bough lies over many of them.
  vec3 up=leafy?vec3(gN.x*.3,clamp((needles?.22:.08)+.25*gN.y+.62*ladenHeap,-1.,1.),gN.z*.3):n;
  // Broad leaves are smooth and give way, so less stays on them.
  float hold=leafy?(needles?.8:.6):.3;
  if(laden.x+laden.y>.002&&snowPlant(ladenAt,up,leafy?.4+.6*scale.w:0.,hold,.85*(1.-smoothstep(.06,.42,bough.y)),gTone,gRough,gN)>.6)gKind=1.;
 }
 gSun=illumination.r*bough.x;`,
      ],
    ]),
  }
})
