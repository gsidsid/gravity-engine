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
// Tears of one size, a few to each cell of the lattice. They lie across the flow,
// bow with it and run out at both ends. Metres inside the widest one here, how
// far this place is from its middle line, half its width, and its number.
vec4 tears(vec2 q,vec2 way,float size,float pull){
  vec2 i=floor(q/size),f=q-i*size;ivec2 c=ivec2(i);
  vec2 side_=vec2(-way.y,way.x);
  vec4 bend=swell(q/(.42*size)+size),jag=swell(q/(.085*size)+3.1);
  vec4 best=vec4(-1e3,0.,0.,0.);
  for(int k=0;k<(size>99.?9:18);k++){
    ivec2 o=ivec2(k%3-1,(k/3)%3-1);
    vec2 h=lots(c+o+(k>8?ivec2(311,97):ivec2(0))),g=lots(c+o+(k>8?ivec2(41,203):ivec2(173,59)));
    vec2 d=f-(vec2(o)+.5+.6*h)*size;
    float a=dot(d,side_)/size,reach=.5+.4*(g.x+.5)*pull;
    if(abs(a)>reach)continue;
    float off=dot(d,way)+size*(.16*g.y*a+.11*a*a+.045*bend.x*a+.02*bend.y)+.008*size*jag.y;
    float end=1.-a*a/(reach*reach);
    float half_=size*((size>99.?.032:.052)*sat(1.25*pull-.55*(g.y+.5))*sqrt(end)*(.72+.5*bend.y)+.004*jag.x*end)-.0015*size;
    if(half_-abs(off)>best.x)best=vec4(half_-abs(off),off,half_,g.x+.5);
  }
  return best;
}
// The walls lean together towards the bottom. Where the ray strikes one follows
// from the width alone, without a march.
Rift riftAt(Home home,vec2 down,vec3 v,vec3 n,float pull,float px){
  Rift r=Rift(0.,vec3(0.),vec2(0.),1.,1.,0.);
  uint chart=sown;sown=0u;
  vec2 q=home.p,way=flowing(q,down);
  vec4 best=vec4(-1e3,0.,0.,0.);
  for(int k=0;k<4;k++){
    float size=k==0?118.:k==1?47.:k==2?17.:5.3;
    if(px>.09*size)break;
    vec4 t=tears(q+37.*float(k),way,size,pull*(k==0?.8:k==3?.8:1.)*smoothstep(4.,40.,home.edge));
    if(t.x>best.x)best=t;
  }
  float half_=best.z;
  if(half_>0.&&best.x>-1.5-px){
    // The edges crumble.
    if(px<.5){
      vec4 a=swell(q/.9+5.1),b=swell(oblique*q/.23+a.xy);
      best.x+=min(1.1*half_,.8)*(1.-smoothstep(.12,.5,px))*(a.x+.45*b.x*(1.-smoothstep(.03,.12,px)));
    }
    vec2 across=way.x*home.turn+way.y*vec2(-home.turn.y,home.turn.x);
    r.share=smoothstep(-.5*px,.5*px,best.x)*min(1.,2.*half_/px);
    r.rim=(1.-r.share)*exp(-max(0.,-best.x)/(.02+.5*min(half_,.9)))*smoothstep(.01,.14,half_)*(1.-smoothstep(.15,.8,px))*(.75+.7*swell(q/1.7+2.3).x);
    float to=best.y<0.?1.:-1.;
    r.lean=across*to*.6*r.rim;
    if(r.share>0.){
      float deep=2.2+8.5*half_,a=-dot(v.xz,across),fall_=max(.04,dot(v,n));
      float s=a<0.?-1.:1.,off=clamp(best.y,-half_,half_);
      float t=(half_-s*off)/(abs(a)+fall_*half_/deep+1e-4),z=min(t*fall_,deep),x=off+a*t;
      // Winters of snow stay in the wall as pale and clear layers.
      vec2 along=vec2(dot(q,vec2(-way.y,way.x))-t*dot(v.xz,vec2(-across.y,across.x)),z);
      vec4 layer=swell(vec2(along.x/5.+best.w*30.,z*1.7+.35*swell(along/2.3).x)),rough_=swell(along*vec2(1.3,2.1)+7.);
      float wide_=min(half_,1.6),d=max(0.,z+min(1.,1.6*wide_)*(.5*layer.x+.3*rough_.x));
      vec3 tone=mix(vec3(.07,.31,.54),vec3(.6,.7,.75),exp(-d/(.03+.55*wide_)));
      tone=mix(vec3(.015,.11,.3),tone,exp(-d/(.9+2.9*wide_)));
      tone*=1.+.5*layer.y+.35*rough_.y;
      r.tone=tone*(1.-.6*smoothstep(.75,1.,z/deep));
      r.lean=mix(r.lean,-across*s*2.6+.5*(rough_.z*vec2(-across.y,across.x)),r.share);
      // Light falls in through the opening, and some comes through the ice.
      float gap=half_*(1.-z/deep)+half_,climb=sun.y/max(.02,abs(dot(sun.xz,across)));
      r.open=mix(1.,.45+.55*half_*2./(half_*2.+.45*z),r.share);
      float room=dot(sun.xz,across)*s<0.?gap:0.;
      r.lit=mix(1.,smoothstep(-.12,.12,room*climb-z)+.3*exp(-z/(1.+3.*half_)),r.share);
    }
  }
  sown=chart;
  return r;
}
// Dust and grit that summer has melted out. The flow has drawn it into bands.
float grime(vec2 q,vec2 way,float px){
  uint chart=sown;sown=0u;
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
  sown=chart;
  return all+close_*(.55*spot.x+.4*hand.x);
}
`
