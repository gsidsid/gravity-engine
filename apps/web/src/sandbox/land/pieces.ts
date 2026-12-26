/** Relief of bare ground, for an eye that stands on it. Every kind of ground is
 * one function that returns a `Bed`, and `laid` puts one over another. The
 * pebbles are solid: the ray from the eye meets each one, and the sun throws
 * its shadow, so no picture and no marching is needed. Lengths are metres.
 * Needs `cellsGLSL`, and `swell` of ground.ts. */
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
  vec3 at=vec3(0.),cut=vec3(0.),scale=vec3(1.);vec2 turn=vec2(1.,0.),own=vec2(.5),two=vec2(.5);
  float dark=1.,shut=1.,brim=1.-.16*b.sharp;
  for(int k=0;k<9;k++){
    ivec2 cell=ivec2(k%3-1,k/3-1);
    uint h=keyOf(c+cell,key);
    vec2 a=pairOf(h),d=pairOf(mixed(h+1u));
    if(d.x>b.share)continue;
    vec2 e=pairOf(mixed(h+2u));
    // Few are large. Their middle keeps far enough from the rim of the cell.
    float r=.17+.2*b.share+(.3-.14*b.share)*sat(1.4*d.y*e.x+.25*a.x);
    vec2 w=f-vec2(cell)-.5-(a-.5)*(1.-.5*r);
    float reach=r*(1.+2.6*b.tall)+px;
    if(dot(w,w)>reach*reach*4.)continue;
    float s=sin(e.y*6.2832),t=cos(e.y*6.2832);
    vec3 size=vec3(r,r*2.*b.tall*(.7+.6*e.x),r*(.62+.34*d.y));
    vec2 u=vec2(t*w.x+s*w.y,-s*w.x+t*w.y);
    vec3 m=vec3(u.x,b.sunk*size.y,u.y)/size;
    vec3 ray=vec3(t*v.x+s*v.z,v.y,-s*v.x+t*v.z)/size;
    float aa=dot(ray,ray),bb=dot(m,ray),off=dot(m,m)-bb*bb/aa;
    float edge=px/min(size.x,size.z)*.75;
    if(off<1.){
      // Broken stone: flat faces cut from the oval, wherever the ray meets them.
      float half_=sqrt((1.-off)/aa),middle=-bb/aa,from=middle-half_,to=middle+half_;
      vec3 face=vec3(0.);
      if(seen>.2)for(int j=0;j<7;j++){
        vec2 g=pairOf(mixed(h+11u+uint(j)));
        float turn_=6.2832*(float(j)*.1667+.15*g.x+a.x),rise=j==0?.93+.07*g.x:.62*g.y*g.y-.05;
        vec3 n=vec3(sqrt(1.-rise*rise)*vec2(cos(turn_),sin(turn_)),rise).xzy;
        float deep=mix(1.,j==0?.42+.4*g.y:.56+.32*g.x,b.sharp),toward=dot(n,ray),meets=(deep-dot(n,m))/toward;
        if(toward>0.){if(meets<to){to=meets;face=n;}}else from=max(from,meets);
      }
      float hit=smoothstep(0.,1.6*edge,(to-from)*sqrt(aa))*smoothstep(0.,.02,to);
      if(to*step(.001,hit)>nearest){nearest=to;on=max(on,hit);at=m+to*ray;cut=face;scale=size;turn=vec2(t,s);own=d;two=e;}
    }
    // Shadow on the ground here.
    ray=vec3(t*l.x+s*l.z,l.y,-s*l.x+t*l.z)/size;
    float al=length(ray),bl=dot(m,ray)/al;
    float past=sqrt(max(0.,dot(m,m)-bl*bl)),soft=edge+.06+.1*max(0.,-bl);
    dark*=1.-(1.-smoothstep(brim-soft,brim+soft,past))*(1.-smoothstep(-.1,.25,bl));
    // Sky that the piece hides from the ground at its foot.
    shut*=1.-.55*exp(-3.2*max(0.,length(m.xz)-.75));
  }
  on*=seen;
  if(on>0.){
    vec3 n=normalize((dot(cut,cut)>0.?mix(at,cut,.55+.4*b.sharp):at)/scale);
    float light=1.+b.varied*(1.9*own.y*own.y-.45);
    // Grain and stains of the rock, and dust that lies on top.
    float near=1.-smoothstep(.02,.09,px);
    if(near>0.){
      vec4 g=swell(at.xz*3.1+at.y*2.3+17.*own),h=swell(at.xz*11.+at.y*7.+29.*two);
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
/** The same on a grid that is turned, so that two sizes never line up. The eye,
 * the sun and the slopes turn with it, or its shadows would fall another way. */
void strewTurned(vec2 p,Pieces b,uint key,float footing,vec3 v,vec3 sun,inout Bed o,inout vec2 left_){
  v.xz=oblique*v.xz;sun.xz=oblique*sun.xz;o.lean=oblique*o.lean;
  strewPieces(oblique*p,b,key,footing,v,sun,o,left_);
  o.lean=o.lean*oblique;
}
`
