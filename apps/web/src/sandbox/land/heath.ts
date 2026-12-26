/** Cold ground as an eye close above it sees it: cushions of moss and lichen,
 * small leaves, soil that frost has lifted and sorted, crust of old snow. The
 * forms are those of `Dried` in desert.ts. Needs `cells.ts`, `swell` and `Dried`.
 * All lengths are metres, and `footing` is the width of a pixel on the ground. */
export const heathGLSL = `
struct Dome{float high;uint key;float rim;};
// Round cushions side by side, "size" wide and "tall" high. Those that stand in
// front of the sun shade the seams, and little of the sky reaches down there.
Dome domes(vec2 q,mat2 turned,float size,float tall,float keep,uint key,float footing,vec3 sun,inout Dried o){
  float seen=keep*(1.-smoothstep(.16,.5,footing/size));
  if(seen<=0.)return Dome(.6,key,.3);
  Cell c=cellAt(q/size,key,.95);
  vec2 out_=c.out_*turned,own=pairOf(c.key);
  float high=tall*(.35+1.3*own.x),e=min(1.,c.edge/.4),h=e*(2.-e);
  // Round from the middle, and steeper down into the seam.
  o.lean+=seen*high/size*(3.4*(c.middle*turned)+out_*1.8*(1.-e)*(1.-e));
  // How far the next cushion rises above the way to the sun.
  float climb=sun.y/max(.05,length(sun.xz)),face=dot(out_,sun.xz)/max(.05,length(sun.xz));
  float over=high*(1.-h)-climb*size*(c.edge+.12);
  o.lit*=1.-seen*.85*smoothstep(-.12,.3,face)*smoothstep(0.,.35*high,over);
  o.open*=1.-seen*(1.-h)*min(.62,1.5*high/size+.1);
  return Dome(mix(.6,h,seen),c.key,c.edge);
}
// Low leaves of dwarf shrubs, a nail wide, that lie over each other. "many" is
// the share of ground below them. Hue says how far autumn has come.
void leaflets(vec2 p,float size,float many,float autumn,float footing,vec3 sun,uint key,inout Dried o){
  float seen=1.-smoothstep(.14,.42,footing/size);
  vec3 mean=mix(vec3(.62,.86,.5),vec3(1.5,.62,.36),autumn);
  o.tone=mix(o.tone,mean,(1.-seen)*many*.7);
  if(seen<=0.||many<=0.)return;
  float veil=1.;
  for(int l=0;l<2;l++){
    vec2 q=(l==0?p:oblique*p)/size+float(l)*7.7,i=floor(q),f=q-i;
    ivec2 c=ivec2(i);
    for(int k=0;k<9;k++){
      ivec2 at=ivec2(k%3-1,k/3-1);
      uint h=keyOf(c+at,key+uint(l)*131u);
      vec2 a=pairOf(h),b=pairOf(mixed(h+1u)),d=pairOf(mixed(h+2u));
      if(b.x>many*1.15)continue;
      vec2 r=f-vec2(at)-a;
      float w=6.2831853*b.y,len=.42+.3*d.x;
      vec2 way=vec2(cos(w),sin(w));
      float u=dot(r,way)/len,s=dot(r,vec2(-way.y,way.x))/len;
      // Round, with a short point and toothed at the rim.
      float half_=.78*sqrt(max(0.,1.-u*u))*(1.-.22*u)-.05*abs(sin(u*17.));
      float soft=footing/(size*len)+.02,on=seen*smoothstep(-soft,soft,half_-abs(s));
      vec2 shift=r+.22*sun.xz/max(.25,sun.y);
      float u2=dot(shift,way)/len,s2=dot(shift,vec2(-way.y,way.x))/len;
      veil*=1.-.5*seen*(1.-on)*smoothstep(-.1,.1,.78*sqrt(max(0.,1.-u2*u2))-abs(s2));
      if(on<=0.)continue;
      vec3 hue=mix(mix(vec3(.42,.72,.34),vec3(.95,1.05,.5),d.y),mix(vec3(1.7,.42,.26),vec3(2.2,1.25,.4),d.y*d.y),smoothstep(-.15,.15,autumn-a.y*.8-.1));
      float rib=1.-smoothstep(.0,.07+soft,abs(s));
      hue*=(.78+.4*d.x)*(1.+.25*rib);
      vec2 tip=(pairOf(mixed(h+3u))-.5)*1.3+way*.25*u+vec2(-way.y,way.x)*.55*s*(l==0?1.:-1.);
      if(l==1)tip=tip*oblique;
      o.tone=mix(o.tone,hue,on);o.lean=mix(o.lean,tip,on);
      o.open=mix(o.open,1.,.7*on);veil=mix(veil,1.,on);
      o.lit=mix(o.lit,1.,.7*on);
    }
  }
  o.lit*=veil;
}
// Shoots of moss from above: stars of thin leaves around a bright tip, crowded
// over each other. Lichen has thin arms with dark holes between (thin: 1).
// Returns how high the surface stands, 0 deep between them.
float shoots(vec2 p,float size,float thin,float footing,vec3 sun,uint key,inout Dried o){
  float seen=1.-smoothstep(.17,.42,footing/size);
  if(seen<=0.)return .5;
  float top=0.;vec2 lean=vec2(0.);float tint=.5;
  for(int l=0;l<2;l++){
    vec2 q=(l==0?p:oblique*p)/size+float(l)*5.3,i=floor(q),f=q-i;
    ivec2 c=ivec2(i);
    for(int k=0;k<9;k++){
      ivec2 at=ivec2(k%3-1,k/3-1);
      uint h=keyOf(c+at,key+uint(l)*77u);
      vec2 a=pairOf(h),b=pairOf(mixed(h+1u)),r=f-vec2(at)-a;
      // Each leans its own way, so its near leaves look longer.
      vec2 tilt=(pairOf(mixed(h+2u))-.5)*.7;
      r+=tilt*dot(r,r);
      float far=length(r),reach=.55+.45*b.x;
      if(far>reach)continue;
      float turn=atan(r.y,r.x)+6.2831853*b.y+far*2.2*(b.x-.5),n=5.-thin+floor(3.*b.x);
      float leaf=abs(fract(turn*n/6.2831853)-.5)*2.; // 1 on a leaf, 0 between
      float t=far/reach,wide=mix(.15+.35*thin,.85,smoothstep(.1,1.,t)),on=smoothstep(wide-.25,wide+.2,leaf+.18*(1.-t));
      float high=(1.-t*t)*(.55+.45*b.x)*mix(.35-.3*thin,1.,on)+.12*(1.-t)*(1.-thin);
      if(high>top){
        top=high;tint=b.y;
        float side=fract(turn*n/6.2831853)-.5;
        lean=r/max(.05,far)*(.25+.8*t)+vec2(-r.y,r.x)/max(.05,far)*(side>0.?-1.:1.)*(1.-leaf)*.8+tilt;
        if(l==1)lean=lean*oblique;
      }
    }
  }
  float deep=1.-smoothstep(.05,.6,top);
  o.lean+=seen*lean*.75;
  o.open*=1.-.72*seen*deep;o.lit*=1.-.7*seen*deep*(1.-.5*sun.y);
  o.tone*=1.+seen*(.55*(top-.5)+.3*(tint-.5));
  return mix(.5,top,seen);
}
// Soft lumps with creases that wander, as moss swells between its neighbours.
// Returns how far a place is out of the creases, 0 to 1.
float billow(vec2 q,mat2 turned,float size,float tall,float keep,float footing,vec3 sun,inout Dried o){
  float seen=keep*(1.-smoothstep(.14,.45,footing/size));
  if(seen<=0.)return .5;
  vec4 s=swell(q/size);
  float x=s.x*4.2,w=x*x+.22,h=x*x/w;
  vec2 slope=(s.zw*turned)*4.2*.44*x/(w*w);
  o.lean-=seen*tall/size*slope;
  float deep=(1.-h)*(1.-h);
  // The side of a crease that turns from the sun lies in shade.
  float away=smoothstep(-.4,.9,dot(slope,sun.xz)/max(.15,sun.y)*tall/size*2.);
  o.lit*=1.-seen*.8*away*deep;
  o.open*=1.-seen*deep*min(.6,.15+1.6*tall/size);
  return mix(.5,h,seen);
}
// Reindeer lichen from above: round heads side by side, each a sponge of pale
// twigs that fork and fork again.
void coral(vec2 p,float footing,vec3 sun,inout Dried o){
  vec2 q=p+.012*swell(p/.041).xy;
  Dome a=domes(q,mat2(1.),.058,.007,.55,51u,footing,sun,o);
  o.tone*=.8+.34*a.high;
  shoots(oblique*p,.0105,1.,footing,sun,57u,o);
  shoots(p+.003,.0058,1.,footing,sun,61u,o);
}
/** What grows on frozen ground. wet: 0 dry rims to 1 the shore of a pool. */
Dried heathAt(vec2 p,float wet,float autumn,float footing,vec3 sun){
  Dried o=Dried(vec3(1.),vec2(0.),1.,1.,1.);
  if(footing>.35)return o;
  vec4 slow=swell(p/5.3+3.1),mid=swell(p/1.27+8.7),small=swell(p/.31+2.3),bent=swell(oblique*p/.097+5.1);
  vec2 q=p+.23*mid.xy+.09*small.xy+.03*bent.xy;
  // Hummocks a stride apart, on them cushions as wide as a hand.
  float a=billow(q,mat2(1.),1.3,.13,smoothstep(-.35,.1,slow.x),footing,sun,o);
  float b=billow(oblique*q,oblique,.37,.034,.2+.6*smoothstep(-.2,.2,mid.y),footing,sun,o);
  billow(q+5.,mat2(1.),.11,.009,.4,footing,sun,o);
  // Kinds grow in patches that ignore the cushions. Lichen holds dry tops.
  float kind=slow.y+.8*mid.y+.55*small.x+.35*bent.x;
  float pale=smoothstep(.12,.2,kind+.22*(a-.5)+.3*(b-.5)-.45*wet+.1);
  float red=smoothstep(.02,.2,mid.x-.5*slow.y+.5*small.y+.3*bent.y-.2);
  vec3 moss=mix(mix(vec3(.72,.95,.5),vec3(1.35,1.3,.55),sat(.5+1.3*small.y+.7*bent.x)),vec3(1.35,.62,.46),.85*red);
  Dried m=o;
  if(pale<1.){m.tone*=moss;shoots(p+.006*bent.xy,.0165,0.,footing,sun,9u,m);}
  if(pale>0.){
    Dried l=o;l.tone*=mix(vec3(2.25,2.25,1.8),vec3(1.95,2.,1.35),sat(.5+small.y));
    coral(p,footing,sun,l);
    m.tone=mix(m.tone,l.tone,pale);m.lean=mix(m.lean,l.lean,pale);m.open=mix(m.open,l.open,pale);m.lit=mix(m.lit,l.lit,pale);
  }
  o=m;
  // Tufts of shoots, for an eye that stands too high to see single ones.
  float size=.034;vec2 r=p;mat2 turned=mat2(1.);
  for(int k=0;k<3;k++){
    float s=1.-smoothstep(.2,.55,footing/size);
    if(s>0.){
      vec4 t=swell(r/size+float(k)*4.3);
      o.tone*=1.+s*(.62*t.x+.3*abs(t.y)-.07);o.lean-=.13*s*(t.zw*turned);o.open*=1.-.5*s*sat(-1.6*t.x);
    }
    r=oblique*r;turned=oblique*turned;size*=2.6;
  }
  // Old growth in the seams is brown.
  o.tone=mix(o.tone,vec3(.6,.47,.36),.7*smoothstep(.45,1.,1.-b)*(1.-.6*pale));
  float woody=smoothstep(.02,.26,slow.y*.9+.7*mid.y-.25*wet+.3*small.x+.02);
  leaflets(p+.02*small.xy,.021,.6*woody,sat(autumn+1.3*mid.x+.9*slow.x),footing,sun,17u,o);
  // Cowberry and bearberry, smaller and dark.
  leaflets(p+.01*small.xy,.0105,.6*smoothstep(.05,.35,small.y+.6*mid.x-.3*pale)*(1.-woody),sat(.45*autumn),footing,sun,29u,o);
  float full=1.-smoothstep(.12,.35,footing);
  o.tone=mix(vec3(1.),o.tone,full);o.lean*=full;
  return o;
}
/** Soil that frost lifts every winter: silt in the middle, that dries into a fine
 * net of cracks and crumbs, and the stones pushed out to the rim.
 * inside: 0 at the rim, .5 in the middle. */
Dried heavedAt(vec2 p,float inside,float moist,float footing,vec3 v,vec3 sun){
  Dried o=Dried(vec3(1.),vec2(0.),1.,1.,1.);
  if(footing>.3)return o;
  vec4 mid=swell(p/.83+4.4),small=swell(p/.21+7.9);
  vec2 q=p+.09*mid.xy+.035*small.xy;
  // Crumbs fall from the brim of a crack.
  float rough=.0013*swell(p/.017+2.).x+.0006*swell(p/.005).x;
  uint key=41u;float size=.27,top=1.;
  for(int k=0;k<3;k++){
    float fades=1.-smoothstep(.12,.3,footing/size);
    if(fades<=0.)break;
    Cell c=cellAt((k==1?oblique*q:q)/size,key,.92);key=c.key;
    vec2 way=k==1?c.out_*oblique:c.out_,own=pairOf(mixed(key+9u));
    float edge=c.edge*size,half_=(k==0?.0022:k==1?.0011:.0005)*(.2+1.2*own.x)*clamp(.75+2.2*mid.y+1.8*small.y,0.,1.8)*(1.1-.7*moist)+rough;
    float down=half_*5.,soft=.5*footing+.0003;
    float within=half_>2e-4?(1.-smoothstep(-soft,soft,edge-half_))*min(1.,2.*half_/footing)*top*fades:0.;
    if(within>0.){
      vec2 to=half_>footing?intoCrack(edge,half_,down,way,v,sun):vec2(.7,.3);
      o.tone*=1.-.35*within*to.x;
      o.open*=mix(1.,exp(-2.1*to.x),within);o.lit*=mix(1.,to.y,within);
    }
    // Each plate is pushed up a little and tilts.
    float past=max(0.,edge-half_);
    o.lean+=fades*(1.-within)*(way*(k==0?.3:.2)*exp(-past/(.16*size))+(own-.5)*(k==0?.13:.17));
    o.tone*=1.+fades*.13*(own.y-.5);
    top*=1.-within;size*=.36;
  }
  // Needles of ice left the top loose: crumbs on crumbs.
  float loose=smoothstep(-.25,.2,mid.x+.5*small.x);
  vec2 r=p+.0045*swell(p/.03).xy+.0012*swell(p/.009).xy;
  Dome a=domes(r,mat2(1.),.026,.0052,.8*loose,71u,footing,sun,o);
  Dome b=domes(oblique*r,oblique,.0094,.0022,.4+.6*loose,a.key,footing,sun,o);
  Dome d=domes(r,mat2(1.),.0031,.0008,1.,b.key,footing,sun,o);
  o.lean-=.16*small.zw*(1.-smoothstep(.03,.1,footing));
  o.tone*=(.9+.14*b.high)*(1.+.16*(1.-smoothstep(.0015,.006,footing))*(pairOf(d.key).x-.5));
  // Wet silt is darker, and dries from its high places.
  o.tone*=mix(1.12,.74,smoothstep(-.2,.35,mid.y+.6*small.x+moist-.55));
  return o;
}
/** Old snow: grains that melted together, small cups and thin lips of crust that
 * the wind has cut from the side it comes from. */
Dried crustAt(vec2 p,float footing,vec3 sun){
  Dried o=Dried(vec3(1.),vec2(0.),1.,1.,1.);
  if(footing>.12)return o;
  vec2 w=vec2(dot(p,lay),dot(p,vec2(-lay.y,lay.x)));
  mat2 back=mat2(lay.x,-lay.y,lay.y,lay.x);
  vec4 mid=swell(w*vec2(.7,1.5)+3.),bent=swell(w*vec2(3.1,7.)+1.7);
  // Lips: steps of a layer a finger thick.
  float s=1.-smoothstep(.02,.07,footing);
  if(s>0.){
    float t=(mid.x+.5)*5.+.9*bent.x,f=fract(t),soft=.05+footing*8.;
    float at=smoothstep(1.-2.*soft,1.-soft,f)*(1.-smoothstep(1.-.3*soft,1.,f));
    vec2 down=(mid.zw*vec2(.7,1.5)*5.+.9*bent.zw*vec2(3.1,7.));down/=max(1e-3,length(down));
    float cut=s*smoothstep(-.05,.2,mid.y+.4*bent.y);
    o.lean-=cut*at*.45*(back*down);
    float shade_=smoothstep(0.,.22,f)<1.?1.-smoothstep(.0,.16,f):0.;
    o.lit*=1.-.45*cut*shade_*smoothstep(-.1,.4,dot(back*down,sun.xz));
    o.open*=1.-.16*cut*shade_;
  }
  vec2 q=w*vec2(.62,1.);mat2 turned=mat2(lay.x*.62,-lay.y,lay.y*.62,lay.x);
  s=(1.-smoothstep(.008,.025,footing));
  if(s>0.){vec4 a=swell(q/.055+bent.xy),b=swell(oblique*q/.021);
    o.lean-=s*(turned*(.10*a.zw)+.07*b.zw);o.open*=1.-.1*s*sat(-2.*a.x);}
  s=1.-smoothstep(.0012,.004,footing);
  if(s>0.){
    Cell c=cellAt(p/.0042,5u,1.);vec2 own=pairOf(c.key);
    o.lean+=s*((own-.5)*.22+c.middle*.42);
    o.open*=1.-.13*s*(1.-smoothstep(0.,.25,c.edge));o.tone*=1.+.05*s*(own.x-.5);
  }
  return o;
}
`
