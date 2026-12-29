/** Ice on a liquid: plates that drift, press and part. Where two of them press
 * together the rim breaks and slabs pile up into a ridge. Where they part a lead
 * opens, and a thin dark skin grows on it. Needs `hash`, `value`, `saturate`,
 * `iced`, the uniform `ice` and the way of the wind. Lengths are metres. */
export const iceGLSL = `
struct Floe{float depth;float id;vec2 inward;float pair;float gap;};
// Waves and neighbours wear the corners off a floe that has room to turn. In
// widths of a floe.
float worn_=0.;
// Distance inside the nearest edge, a number for the floe, the way from that
// edge into the floe, and a number that both floes at the edge share.
Floe floeAt(vec2 p,float size,float gap){
  vec2 q=p/size,c=floor(q),f=q-c,near=vec2(0.),home=vec2(0.);
  float best=9.,rim=9.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    vec2 g=vec2(x,y),h=vec2(hash(c+g),hash(c+g+71.7)),r=g+.12+.76*h-f;
    float d=dot(r,r);
    if(d<best){best=d;near=r;home=g;}
  }
  Floe o=Floe(9.,hash(c+home+13.1),vec2(0.),0.,gap);
  for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){
    vec2 g=home+vec2(x,y),r=g+.12+.76*vec2(hash(c+g),hash(c+g+71.7))-f,d=r-near;
    if(dot(d,d)<1e-5)continue;
    vec2 n=normalize(d);
    float e=dot(.5*(near+r),n);
    if(e<o.depth){o.depth=e;o.inward=-n;o.pair=hash(floor(2.*c+home+g)+5.3);}
    float h=max(worn_-abs(rim-e),0.);
    rim=min(rim,e)-(worn_>0.?.25*h*h/worn_:0.);
  }
  o.depth=min(o.depth,rim)*size;
  return o;
}
vec2 torn(vec2 p){
  return p+vec2(value(p*.09),value(p*.09+31.))*7.+vec2(value(p*.7),value(p*.7+31.))*.9+vec2(value(p*3.1),value(p*3.1+31.))*.22;
}
// Wind and currents tear the edge of the pack into tongues and lone fields.
float density(vec2 p){
  float x=iced(p);
  if(x>=1.||x<=0.)return x;
  float far=value(p*.00031+vec2(value(p*.00083),value(p*.00083+31.))*1.4)-.5;
  return saturate(x+(1.5*far+.5*(value(p*.0031)-.5))*(1.-x)*4.*x);
}
// The large plates. Close pack is pressed at some borders and open at others.
Floe plateAt(vec2 p,float dense){
  Floe o=floeAt(torn(p)+14.*vec2(value(p*.021),value(p*.021+57.)),190.,0.);
  float open_=1.-smoothstep(.82,.90,dense+.22*(.5-o.pair));
  o.gap=mix(.0,mix(1.2,26.,sqrt(1.-dense))*(.4+1.2*o.pair),open_);
  // Wind and tide also tear the whole pack, in leads that run for kilometres.
  Floe far=floeAt(p+vec2(value(p*.004),value(p*.004+31.))*190.+vec2(value(p*.021),value(p*.021+57.))*22.,2300.,0.);
  far.gap=(9.+55.*far.pair)*smoothstep(.35,.5,far.pair)*smoothstep(.2,.55,value(p*.0013+far.pair*20.));
  if(far.gap>.5&&far.depth-far.gap<o.depth-o.gap){far.id=o.id;return far;}
  return o;
}
// How strongly the ice is pressed at the border of a plate.
// It gives way here and holds there, so a ridge swells and dies out along it.
float pressed(vec2 p,Floe o,float dense){
  float along=value(p*.017+o.pair*50.)*.65+value(p*.053+9.)*.35;
  return smoothstep(.55,.85,dense)*step(o.gap,.01)*smoothstep(.15,.5,o.pair)*smoothstep(.3,.72,along);
}
// Ice at a place: depth inside a floe (below 0 is open water) and its number.
// 2 and more are the broken pieces that crowd a lead.
vec2 iceAt(vec2 p,Floe plate,float dense){
  vec2 a=vec2(plate.depth-plate.gap,plate.id);
  bool split=a.y>mix(.42,.93,smoothstep(.75,.97,dense));
  // Intact plates need neither a finer fracture nor the brash in a lead.
  if(!split&&(a.x>=0.||dense<=.08))return a;
  vec2 bent=torn(p);
  float gap=mix(16.,.35,sqrt(dense));
  // Some plates are whole, others have broken up into pieces of any size.
  if(split){
    Floe b=floeAt(bent,a.y>.75?27.:58.,0.);
    float e=b.depth-(a.y>.75?gap*.7:gap),k=max(.01,(a.y>.75?16.:34.)*worn_),m=max(k-abs(a.x-e),0.);
    a=vec2(min(a.x,e)-.25*m*m/k,b.id);
  }
  if(a.x<0.&&dense>.08){
    Floe b=floeAt(bent*mat2(.8,.6,-.6,.8),6.5,0.);
    b.depth-=mix(2.2,.12,dense);
    // Wide leads are young, and few pieces have drifted into them.
    if(b.id>mix(1.087*(dense-.08),.22,smoothstep(8.,26.,plate.gap)*smoothstep(.7,.85,dense)))b.depth=-9.;
    a=b.depth>a.x?vec2(b.depth,b.id+2.):a;
  }
  return a;
}
// Slabs of broken ice, each tipped its own way and lying on the next: height
// and the slope of the one on top, and how far it is to its rim.
vec4 slabs(vec2 p,float size){
  vec2 q=p/size,c=floor(q),f=q-c;
  vec4 top=vec4(-9.,0.,0.,0.);
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    vec2 g=vec2(x,y),h=vec2(hash(c+g+3.),hash(c+g+44.)),d=f-g-h;
    float a=6.2831853*hash(c+g+17.),b=hash(c+g+29.);
    vec2 way=vec2(cos(a),sin(a)),e=vec2(dot(d,way),dot(d,vec2(-way.y,way.x)));
    // Broken corners make them more than boxes.
    float rim=min(.62+.2*b-abs(e.x),.5-.16*b-abs(e.y+.25*(h.x-.5)*e.x));
    rim=min(rim,.74-dot(abs(e),vec2(.75,.8)));
    if(rim<0.)continue;
    vec2 tip=way*(.25+1.3*b*b);
    float z=.25+.5*h.y+dot(d,tip);
    if(z>top.x)top=vec4(z,tip,rim*size);
  }
  return top;
}
// Height of a ridge of slabs above the ice, at a distance from the border.
vec4 ridgeAt(vec2 p,float d,float force){
  float wide=2.5+5.*force,high=force*(.5+.9*value(p*.06))*exp(-pow(d/wide,2.));
  if(high<.04)return vec4(0.);
  vec4 s=slabs(p,1.9),t=slabs(p*mat2(.8,.6,-.6,.8)+7.,.8);
  t.yz=mat2(.8,.6,-.6,.8)*t.yz;t.x=.55*t.x+.1;
  if(t.x>s.x)s=vec4(t.x,t.yz*.55/.8*1.9*.5,t.w);
  // Snow has filled the ridge from below, so only the upper slabs stand out.
  float z=high*(1.5*s.x-.1);
  return z>.25*high?vec4(z,high*1.5*s.yz/1.9,s.w):vec4(.25*high,0.,0.,-1.);
}
`

/** The look of it: `seeIce` finds what a view ray meets first above the water. */
export const iceLook = `
struct Pack{float on;vec3 n;vec3 tone;float rough;float sun;float ao;float under;};
// Snow on a floe: long drifts behind the wind, cut into ribs, thin at the rim.
float drift(vec2 p,vec2 down,float px){
  vec2 w=vec2(dot(p,down),dot(p,vec2(-down.y,down.x)));
  float a=value(w*vec2(.05,.13)+3.),b=value(w*vec2(.23,.7)+2.*a),h=.34*a+.2*b;
  float k=b*3.6;
  h+=.05*(floor(k)+smoothstep(0.,.45,fract(k))-k)*(1.-smoothstep(.2,.6,px));
  // Ice that broke once and froze together again is full of lumps.
  float broken=smoothstep(.48,.74,value(p*.037+9.))*(1.-smoothstep(.4,1.4,px));
  if(broken>0.)h+=broken*(.42*value(p*.71)+.2*value(p*1.9+4.));
  if(px<.3)h+=.045*value(w*vec2(1.1,3.4)+3.*b)*(1.-smoothstep(.1,.3,px));
  return h;
}
Pack seeIce(vec2 chart,vec3 v,vec3 toSun,vec2 down,float pixel){
  Pack o=Pack(0.,vec3(0.,1.,0.),vec3(0.),.9,1.,1.,0.);
  float dense=density(chart),board=ice.w*.13,up=max(.05,v.y);
  worn_=.42*(1.-smoothstep(.35,.9,dense));
  Floe plate=plateAt(chart,dense);
  float force=pressed(chart,plate,dense);
  // Derive the rim slope while both sides of the ridge are still active.
  // Otherwise a neighbouring pixel that hit a slab may have returned.
  vec2 at=chart+v.xz*board/up,floe=iceAt(at,plate,dense);
  vec2 ax=dFdx(at),ay=dFdy(at),inward=vec2(ay.y*dFdx(floe.x)-ax.y*dFdy(floe.x),ax.x*dFdy(floe.x)-ay.x*dFdx(floe.x))/max(1e-9,abs(ax.x*ay.y-ax.y*ay.x))*sign(ax.x*ay.y-ax.y*ay.x);
  inward/=max(1.,length(inward));
  // Ridges first: slabs stand up to two metres above the ice beside them.
  if(force>.02&&pixel<2.5){
    float d=plate.depth,along=dot(v.xz,plate.inward)/up,top=min(1.9*force+.1,2.);
    if(d<9.+top*abs(along)){
      float hit=-1.,before=top;vec4 s=vec4(0.);
      for(int i=1;i<=16;i++){
        float z=top*(1.-float(i)/16.);
        vec2 q=chart+v.xz*(board+z)/up;
        s=ridgeAt(q,d+along*(board+z),force);
        if(s.x>=z&&z>0.){hit=z;break;}
        before=z;
      }
      if(hit>0.){
        for(int i=0;i<4;i++){
          float m=.5*(hit+before);vec4 t=ridgeAt(chart+v.xz*(board+m)/up,d+along*(board+m),force);
          if(t.x>=m){hit=m;s=t;}else before=m;
        }
        vec2 q=chart+v.xz*(board+hit)/up;
        o.on=1.;
        float step_=s.x-hit;
        bool wall=step_>.05+.02*top;
        bool snowy=s.w<0.;
        vec3 blue=mix(vec3(.13,.36,.43),vec3(.47,.64,.68),value(q*1.7));
        float cap=smoothstep(.0,.12,s.w)*(1.-smoothstep(.5,1.2,length(s.yz)))+(snowy?1.:0.);
        cap*=smoothstep(.12,.34,value(q*.9+9.)*.7+value(q*4.)*.3+(snowy?.4:0.));
        o.n=wall?normalize(vec3(v.x,.25,v.z)+.5*vec3(value(q*3.)-.5,0.,value(q*3.+9.)-.5)):normalize(vec3(-s.y,1.,-s.z));
        o.tone=mix(blue,vec3(.66,.69,.71),saturate(cap)*(wall?0.:1.));
        o.rough=mix(.25,.88,saturate(cap));
        // Other slabs in the way of the sun, and gaps between them.
        float dark=0.,flat_=length(toSun.xz),climb=toSun.y/max(.02,flat_);vec2 way=toSun.xz/max(.02,flat_);
        for(int i=1;i<=5;i++){float t=.16*float(i*i);dark=max(dark,(ridgeAt(q+way*t,d+along*(board+hit)+dot(way,plate.inward)*t,force).x-hit-climb*t-.03)/(.05+.08*t));}
        o.sun=1.-saturate(dark);
        o.ao=mix(.45,1.,smoothstep(-.1,.9,hit/(top*.6)));
        return o;
      }
    }
  }
  vec2 foot=iceAt(chart,plate,dense);
  float soft=max(.02,.7*pixel),on=smoothstep(-soft,soft,floe.x),wall=smoothstep(-soft,soft,foot.x)*(1.-on);
  o.under=saturate(1.+foot.x/min(1.2*ice.w+.2,1.2));
  bool small=floe.y>1.5;
  float cloud=value(at*.9);
  vec3 bare=mix(vec3(.16,.37,.44),vec3(.44,.60,.65),saturate(ice.w*.4+.4*cloud));
  if(max(on,wall)<=.5){
    // On still water a skin grows, dark while it is thin and grey later. It
    // cracks and slides over itself in fingers.
    float calm=smoothstep(.72,.93,dense),grown=smoothstep(.35,.7,value(chart*.011+plate.pair*40.)*.7+.3*value(chart*.05));
    if(calm*grown>.3&&dense>.72){
      float fingers=step(.5,fract(dot(chart,plate.inward)*.09+2.*value(chart*.02)))*step(.55,value(vec2(dot(chart,vec2(-plate.inward.y,plate.inward.x))*.16,plate.pair*9.)));
      float grey=saturate(grown*.55+.25*fingers+.2*(value(chart*.33)-.5));
      o.on=1.;o.tone=mix(vec3(.035,.06,.075),vec3(.27,.32,.35),grey);
      float frost=smoothstep(.55,.8,value(chart*1.3)*.6+value(chart*5.1)*.4)*(1.-smoothstep(.1,.5,pixel));
      o.tone=mix(o.tone,vec3(.62,.66,.68),.5*frost*grey);
      o.rough=mix(.12,.6,saturate(grey+frost));
    }else if(pixel<1.2&&foot.x>-6.){
      // Floes grind each other to slush, which gathers along their rims.
      float crumb=value(chart*1.9)*.5+value(chart*5.3)*.35+value(chart*13.)*.15;
      float much=saturate(1.+foot.x/(1.+3.*dense))*smoothstep(.12,.6,dense)*(1.-smoothstep(.5,1.2,pixel))*smoothstep(.3,.6,value(chart*.11+3.));
      float high_=crumb-1.02+.62*much;
      if(high_>0.){
        o.on=1.;o.tone=mix(vec3(.2,.32,.37),vec3(.5,.57,.61),smoothstep(0.,.2,high_));
        o.n=normalize(vec3(value(chart*5.3+1.7)-.5,1.2,value(chart*5.3+9.1)-.5));o.rough=.45;o.ao=.85;
      }
    }
    return o;
  }
  o.on=1.;
  if(on<=.5){
    // The side: snow above, and below it clear ice that the water has worn and
    // still wets.
    float tall=saturate(foot.x/max(.001,foot.x-floe.x)),lump=value(at*2.1+7.)-.5,small_=value(vec2(at.x+at.y,at.x-at.y)*4.7)-.5;
    float white_=smoothstep(.42,.58,tall+.45*lump+.2*small_*(1.-smoothstep(.1,.4,pixel)));
    o.n=normalize(vec3(v.x,.35+.5*tall*tall,v.z)+vec3(lump+small_,0.,small_-lump)*.7);
    o.tone=mix(bare*vec3(.55,.76,.82)*(.6+.5*tall),vec3(.60,.64,.67),white_);
    o.rough=mix(.24,.85,white_);o.ao=mix(.55,.95,tall);
    return o;
  }
  float e=max(.05,pixel),h=drift(at,down,pixel);
  vec2 lean=vec2(drift(at+vec2(e,0.),down,pixel)-h,drift(at+vec2(0.,e),down,pixel)-h)/e;
  // Floes that rub against each other push up a rim of slush.
  float rub=(small?.12:.3)*(.3+value(at*.33))*(1.-smoothstep(.3,1.2,pixel))*(1.-.7*smoothstep(.8,1.,dense)),out_=floe.x-(small?.25:.7);
  float rim=rub*exp(-out_*out_/(small?.05:.5));
  lean-=inward*rim*2.*out_/(small?.05:.5);h+=.6*rim;
  // Where the wind has swept it the ice shows, blue and scratched. Rims are wet.
  float lies=h+.12*floe.y*(small?0.:1.)-.17-.05*value(at*.6);
  // Off some floes the wind has taken nearly all of it, and they lie grey.
  float bald=smoothstep(.62,.8,fract(floe.y*17.3))*(small?.5:1.);
  lies-=.3*bald;bare=mix(bare,vec3(.36,.43,.46)*(.8+.4*cloud),.75*bald);
  float snow=smoothstep(-.02,.05,lies)*smoothstep(.02,small?.22:.38,floe.x+.3*(value(at*2.3)-.5));
  float worn=.5*value(at*.043+floe.y*31.)+.3*value(at*.19)+.2*value(at*.83);
  vec3 white=mix(vec3(.55,.585,.625),vec3(.69,.71,.73),smoothstep(.25,.62,worn));
  float vein=1.-smoothstep(0.,.02+.7*pixel,abs(value(at*.31+5.)-.5)*3.);
  bare=mix(bare,vec3(.62,.72,.76),.5*vein*(1.-smoothstep(.1,.4,pixel)));
  // Old ridges have worn down to long humps in the middle of a plate.
  o.tone=mix(bare,white,snow);
  o.n=normalize(vec3(-lean.x,1.,-lean.y)*vec3(mix(.15,1.,snow),1.,mix(.15,1.,snow)));
  o.rough=mix(.24,.88,snow);
  if(force>.02)o.ao=1.-.25*exp(-max(0.,floe.x)/3.)*force;
  return o;
}
`
