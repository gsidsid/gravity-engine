/** Relief of bare ground, for an eye that stands on it. Every kind of ground is
 * one function that returns a `Bed`, and `laid` puts one over another. The
 * pebbles are solid: the ray from the eye meets each one, and the sun throws
 * its shadow, so no picture and no marching is needed. Lengths are metres.
 * Needs `cellsGLSL`, and `swell` and `landed` of ground.ts. */
export const reliefGLSL = `
struct Bed{
  vec3 tone;   // times the colour of what the ground is made of
  vec2 lean;   // minus the slope
  float open;  // light of the sky that gets there
  float lit;   // and of the sun
  float rough;
  float whole; // share of the ground it covers
};
Bed level(){return Bed(vec3(1.),vec2(0.),1.,1.,.95,0.);}
/** One kind of ground over another. */
Bed laid(Bed under,Bed top){
  float w=top.whole;
  return Bed(mix(under.tone,top.tone,w),mix(under.lean,top.lean,w),mix(under.open,top.open,w),
    mix(under.lit,top.lit,w),mix(under.rough,top.rough,w),under.whole+(1.-under.whole)*w);
}
/** What loose pieces are like. */
struct Pieces{
  float size;   // width of a cell. The largest pieces are nearly as wide
  float share;  // of cells with a piece in them. Where most have one, they are wider too
  float tall;   // height as a share of the width
  float sharp;  // 0 pebbles worn by water, 1 splinters
  float varied; // how much they differ in light and hue
  float sunk;   // how deep they sit in the ground, 0 to .8
};
/** Lays pieces of one size on the ground that is still free. left_: light of the
 * sun and of the sky that they leave to whatever is under and between them.
 * v: towards the eye. */
void strewPieces(vec2 p,Pieces b,uint key,float footing,vec3 v,vec3 sun,inout Bed o,inout vec2 left_){
  float seen=1.-smoothstep(.13,.34,footing/b.size),free=1.-o.whole;
  if(free<=.004||b.share<=0.)return;
  if(seen<1.){
    // Too small to see one by one, they still cover their share, half of it shade.
    float w=free*(1.-seen)*b.share*(.13+.3*b.share),all=o.whole+w;
    o.tone=mix(o.tone,vec3(.8),w/all);o.lean*=1.-w/all;o.lit=mix(o.lit,left_.x,w/all);o.open=mix(o.open,left_.y,w/all);
    o.whole=all;free-=w;
    if(seen<=0.)return;
  }
  // Beyond these angles a piece would reach past the cells that are looked at.
  v.y=max(v.y,.42*length(v.xz));
  vec3 l=sun;l.y=max(l.y,.34*length(l.xz));
  vec2 q=p/b.size,i=floor(q),f=q-i;ivec2 c=ivec2(i);
  float px=footing/b.size,nearest=0.,on=0.;
  vec3 at=vec3(0.),scale=vec3(1.);vec2 turn=vec2(1.,0.),own=vec2(.5),two=vec2(.5);
  float dark=1.,shut=1.;
  for(int k=0;k<9;k++){
    ivec2 cell=ivec2(k%3-1,k/3-1);
    uint h=keyOf(c+cell,key);
    vec2 a=pairOf(h),d=pairOf(mixed(h+1u));
    if(d.x>b.share)continue;
    vec2 e=pairOf(mixed(h+2u));
    // Few are large. Their middle keeps far enough from the rim of the cell.
    float r=.2+.13*b.share+(.27-.1*b.share)*sat(1.3*d.y*e.x+.25*a.x);
    vec2 w=f-vec2(cell)-.5-(a-.5)*(1.-.5*r);
    float reach=r*(1.+2.6*b.tall)+px;
    if(dot(w,w)>reach*reach*4.)continue;
    float s=sin(e.y*6.2832),t=cos(e.y*6.2832);
    vec3 size=vec3(r,r*2.*b.tall*(.7+.6*e.x),r*(.62+.34*d.y));
    vec2 u=vec2(t*w.x+s*w.y,-s*w.x+t*w.y);
    vec3 m=vec3(u.x,b.sunk*size.y,u.y)/size;
    // Its outline is never quite an oval.
    float bend=atan(m.z,m.x),out_=1.-b.sharp*(.1+.1*sin(3.*bend+6.*a.x)+.07*sin(5.*bend+9.*a.y));
    vec3 ray=vec3(t*v.x+s*v.z,v.y,-s*v.x+t*v.z)/size;
    float aa=dot(ray,ray),bb=dot(m,ray),off=dot(m,m)-bb*bb/aa;
    float edge=px/min(size.x,size.z)*.75;
    float hit=sat((out_-sqrt(max(0.,off)))/edge+.5);
    if(hit>0.){
      float far=(-bb+sqrt(max(0.,bb*bb-aa*(dot(m,m)-1.))))/aa;
      hit*=smoothstep(0.,.02,far);
      if(far*step(.001,hit)>nearest){nearest=far;on=max(on,hit);at=m+far*ray;scale=size;turn=vec2(t,s);own=d;two=e;}
    }
    // Shadow on the ground here.
    ray=vec3(t*l.x+s*l.z,l.y,-s*l.x+t*l.z)/size;
    float al=length(ray),bl=dot(m,ray)/al;
    float past=sqrt(max(0.,dot(m,m)-bl*bl)),soft=edge+.06+.1*max(0.,-bl);
    dark*=1.-(1.-smoothstep(out_-soft,out_+soft,past))*smoothstep(.25,-.1,bl);
    // Sky that the piece hides from the ground at its foot.
    shut*=1.-.55*exp(-3.2*max(0.,length(m.xz)-.75));
  }
  on*=seen;
  if(on>0.){
    // Broken faces are flat and meet in edges.
    vec3 u=normalize(at),shift=vec3(own,two.x);
    vec3 flat_=normalize(floor(u*1.6+shift)+.5-shift+.001);
    vec3 n=normalize(mix(u,flat_,.62*b.sharp)/scale);
    float light=1.+b.varied*(1.9*own.y*own.y-.45);
    // Grain and stains of the rock, and dust that lies on top.
    float near=1.-smoothstep(.02,.09,px);
    if(near>0.){
      vec4 g=swell(at.xz*3.1+17.*own),h=swell(at.xz*11.+at.y*7.+29.*two);
      light*=1.+near*(.5*g.x+.5*h.x);n=normalize(n+near*vec3(h.z,0.,h.w)*.035/scale);
    }
    vec2 lean=n.xz/max(.22,n.y);
    lean=vec2(turn.x*lean.x-turn.y*lean.y,turn.y*lean.x+turn.x*lean.y);
    vec3 hue=mix(vec3(1.),mix(vec3(1.1,.97,.84),vec3(.97,1.,1.01),two.y),b.varied);
    float w=free*on;
    o.tone=mix(o.tone,hue*light,w/max(.0001,o.whole+w));
    o.lean=mix(o.lean,lean,w/max(.0001,o.whole+w));
    o.lit=mix(o.lit,left_.x,w/max(.0001,o.whole+w));
    // Its foot sees little sky.
    o.open=mix(o.open,left_.y*mix(.5,1.,smoothstep(-.1,.8,at.y)),w/max(.0001,o.whole+w));
    o.rough=mix(o.rough,mix(.62,.9,own.y),w/max(.0001,o.whole+w));
    o.whole+=w;
  }
  left_*=mix(vec2(1.),vec2(dark,shut),seen);
}
`
