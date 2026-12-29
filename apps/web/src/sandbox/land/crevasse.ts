/** Ice that flows: it tears open in rows of crevasses where the bed grows
 * steeper or bulges, and carries dust that melting draws out into bands. Needs
 * `lots`, `swell`, `oblique` and `Home` of the ground shader. Metres. */
export const crevasseGLSL = `
// What a view ray meets in a crevasse, or at its rim.
struct Rift{float share;vec3 tone;vec2 lean;float lit;float open;float rim;};

// The way the ice moves, in the metres of a station: down the slope, and where
// it is nearly level wherever the land around it leads.
vec2 flowing(vec2 q,vec2 down){
  vec4 s=swell(q/410.+4.4);
  return normalize(down*16.+1.6*s.xy+vec2(1e-3,0.));
}
// How hard the ice is pulled apart, 0 to 1.
float strained(vec2 q,float grade,float crest){
  vec4 a=swell(q/290.+8.1),b=swell(oblique*q/83.+1.9);
  return sat(smoothstep(.02,.3,grade)*.9+.5*crest+.75*a.x+.45*b.x-.12);
}
// Ice that is pulled apart breaks into blocks, longer across the flow than along
// it. Only some of their seams stand open, most of them across the flow, and
// one is wide here and closed a little further on. Where the pull is strong all
// of them open, and an icefall stands there. "size" is the length of a block
// across the flow. Metres inside the closest gap, half its width, the way from
// it into the block, a number for the block, and how its rounded top leans.
const float NARROW=3.8;
struct Block{float inside;float half_;vec2 inward;float id;vec2 lean;float hollow;};
Block blocksAt(vec2 q,vec2 way,float size,float pull,float px){
  vec4 warp=swell(q/(.61*size)+size),jag=swell(q/(.17*size)+7.7),fine=swell(oblique*q/(.052*size)+2.1);
  vec2 u=q/size+.15*warp.xy+.055*jag.xy+.018*(1.-smoothstep(.01,.05,px/size))*fine.xy,i=floor(u),f=u-i,side_=vec2(-way.y,way.x);
  ivec2 c=ivec2(i);
  Block b=Block(-1e3,0.,vec2(1.,0.),0.,vec2(0.),0.);
  // First the block that holds the point, then the seams around it.
  vec2 mid=vec2(0.),mine=vec2(0.);float best=1e9;
  for(int k=0;k<50;k++){
    ivec2 o=ivec2(k%5-2,(k/5)%5-2);
    vec2 own=lots(c+o),d=vec2(o)+.5+.9*own-f;
    vec2 at=vec2(dot(d,way)*NARROW,dot(d,side_));
    if(k<25){
      float m=dot(at,at);
      if(m<best){best=m;mid=at;mine=own;}
      continue;
    }
    d=at-mid;float l=dot(d,d);
    if(l<1e-5||l>9.)continue;
    d/=sqrt(l);
    // Back from the squeezed plane to metres.
    vec2 n=vec2(d.x*NARROW,d.y);float r=length(n);n/=r;
    float e=dot(.5*(mid+at),d)/r*size;
    float seam=fract((own.x+mine.x)*5.7+(own.y+mine.y)*9.1);
    // A crack is widest in its middle and closes towards its ends. Seams along
    // the flow open last, and never as wide.
    float cross_=smoothstep(.55,.95,abs(n.x)),end_=dot(.5*(mid+at),vec2(-d.y,d.x));
    float open_=pull*1.75-1.05*seam-(1.-cross_)*(1.45-pull)-end_*end_*(2.1-1.7*pull)+.26*warp.z+.5*jag.x;
    float half_=size*min(.03+.1*seam*seam,.09)*sat(open_)*mix(.4,1.,cross_);
    vec2 inward=-(n.x*way+n.y*side_);
    if(half_-e>b.inside){b.inside=half_-e;b.half_=half_;b.inward=inward;}
    // Melting and falling have rounded the edges of every block.
    float round_=exp(-max(0.,e-half_)/(size*(.05+.075*pull)))*sat(open_*1.6+.25*pull);
    b.lean-=inward*round_;b.hollow=max(b.hollow,round_);
  }
  // Every block has settled its own way.
  b.id=fract(mine.x*7.3+mine.y*3.1);
  vec2 tip=vec2(b.id-.5,fract(b.id*13.7)-.5);
  b.lean=b.lean*(.4+1.1*pull)+tip*pull*.7;
  return b;
}
// The walls lean together towards the bottom. Where the ray strikes one follows
// from the width alone, without a march.
Rift riftAt(Home home,vec2 down,vec3 v,vec3 n,float pull,float px){
  Rift r=Rift(0.,vec3(0.),vec2(0.),1.,1.,0.);
  if(pull<.03)return r;
  uint savedSeed=sown;sown=0u;
  vec2 q=home.p,way=flowing(q,down);
  pull*=smoothstep(4.,40.,home.edge);
  Block b;vec2 lean=vec2(0.);
  // Large blocks break up further where the ice falls.
  for(int l=0;l<2;l++){
    if(l>0&&px>=2.5)break;
    vec2 p=q,w=way;float size=41.,force=pull,seen=1.-smoothstep(3.,9.,px);
    if(l>0){p=oblique*q+57.;w=oblique*way;size=13.;force=sat(pull*1.15-.22);seen=.75*(1.-smoothstep(.9,2.5,px));}
    Block at=blocksAt(p,w,size,force,px);
    if(l>0){at.inward=at.inward*oblique;at.lean=at.lean*oblique;}
    lean+=at.lean*seen;r.rim=max(r.rim,at.hollow*seen);
    if(l==0||at.inside>b.inside)b=at;
  }
  mat2 turn=mat2(home.turn,vec2(-home.turn.y,home.turn.x));
  lean=turn*lean;
  float half_=b.half_;
  r.lean=lean;
  r.open=1.-.45*r.rim*pull;
  if(half_>.01&&b.inside>-px){
    vec2 across=turn*b.inward;
    r.share=smoothstep(-.5*px,.5*px,b.inside)*min(1.,2.*half_/px);
    float deep=2.+7.*half_,a=-dot(v.xz,across),fall_=max(.04,dot(v,n));
    // The gap lies on the outer side of the block, so its middle is where inside is half_.
    float s=a<0.?-1.:1.,off=clamp(half_-b.inside,0.,half_);
    float t=(half_-s*off)/(abs(a)+fall_*half_/deep+1e-4),z=min(t*fall_,deep);
    vec2 side_=vec2(-across.y,across.x);
    vec2 along=vec2(dot(q,vec2(-b.inward.y,b.inward.x))-t*dot(v.xz,side_),z);
    // Winters of snow stay in the wall as pale and clear layers.
    vec4 layer=swell(vec2(along.x/7.+b.id*30.,z*1.3+.35*swell(along/2.3).x)),rough_=swell(along*vec2(.9,1.1)+7.);
    float wide_=min(half_,1.8),d=max(0.,z+min(1.,1.4*wide_)*(.45*layer.x+.3*rough_.x));
    vec3 tone=mix(vec3(.19,.42,.54),vec3(.62,.72,.77),exp(-d/(.05+.75*wide_)));
    tone=mix(vec3(.03,.115,.2),tone,exp(-d/(.7+2.4*wide_)));
    tone*=1.+.5*layer.y+.4*rough_.y;
    r.tone=tone*(1.-.6*smoothstep(.75,1.,z/deep));
    r.lean=mix(lean,-across*s*2.2+.35*rough_.z*side_,r.share);
    // Light falls in through the opening, and some comes through the ice.
    float gap=half_*(1.-z/deep)+half_,climb=sun.y/max(.02,abs(dot(sun.xz,across)));
    r.open=mix(r.open,.4+.6*half_*2./(half_*2.+.5*z),r.share);
    float room=dot(sun.xz,across)*s<0.?gap:0.;
    r.lit=mix(1.,smoothstep(-.15,.15,room*climb-z)+.25*exp(-z/(1.+3.*half_)),r.share);
  }
  sown=savedSeed;
  return r;
}
// Dust and grit that summer has melted out. The flow has drawn it into bands.
float grime(vec2 q,vec2 way,float px){
  uint savedSeed=sown;sown=0u;
  vec2 side_=vec2(-way.y,way.x);float all=0.;
  for(int l=0;l<3;l++){
    float size=l==0?140.:l==1?41.:11.,seen=1.-smoothstep(.04,.16,px/size);
    if(seen<=0.)continue;
    vec2 u=(l==1?oblique*q:q)/size,i=floor(u),f=u-i;ivec2 c=ivec2(i);
    vec2 w=l==1?oblique*way:way,s=l==1?oblique*side_:side_;
    vec4 bend=swell(u*2.3+float(l)*9.);
    for(int k=0;k<18;k++){
      ivec2 o=ivec2(k%3-1,(k/3)%3-1);
      ivec2 id=c+o+(k>8?ivec2(211,17):ivec2(0));
      vec2 h=lots(id),g=lots(id+ivec2(91,33)),d=f-(vec2(o)+.5+.6*h);
      float a=dot(d,w),e=max(0.,1.-a*a/.49),b=(dot(d,s)+.1*bend.x+.12*g.x*a)/(.025+.1*(g.y+.5));
      all+=seen*(l==0?.5:l==1?.36:.24)*e*e*exp(-b*b)*(g.x+.65);
    }
  }
  vec4 spot=swell(q/.83),hand=swell(oblique*q/.19+spot.xy);
  float close_=1.-smoothstep(.08,.4,px);
  sown=savedSeed;
  return all+close_*(.55*spot.x+.4*hand.x);
}
`
