// The small parts of a building's skin, for the last few metres: screws along
// the ribs, laps between sheets, boxes with their pipes, hatches, labels, and
// the dirt that rain draws down from every edge. Everything is placed in
// metres on the face it belongs to, so it stays put when that face moves.
// Uses wear.ts.

export const fixings = String.raw`
// cover: share of the ribs that something flat hides.
struct Face{vec3 albedo;float rough;float metal;float ao;vec2 slope;float cover;};
float fixLine(float d,float w,float px){return clamp((w-d)/px+.5,0.,1.)*min(1.,2.*w/px);}
float fixBox(vec2 p,vec2 h){vec2 d=abs(p)-h;return length(max(d,0.))+min(max(d.x,d.y),0.);}

// A thing standing off the wall: covers what is behind it, rounds its rim,
// and throws a soft shade below and beside itself.
void fixRaise(inout Face s,vec2 p,vec2 h,float off,vec3 paint,float rough,float metal,float px){
  float d=fixBox(p,h),in_=clamp(.5-d/px,0.,1.);
  float shade=1.-smoothstep(0.,off*1.6+px,fixBox(p-vec2(0.,off*.7),h));
  s.ao*=1.-.6*shade*(1.-in_);s.albedo*=1.-.62*shade*(1.-in_);s.cover=max(s.cover,in_);
  s.albedo=mix(s.albedo,paint,in_);s.rough=mix(s.rough,rough,in_);s.metal=mix(s.metal,metal,in_);
  s.ao=mix(s.ao,1.,in_*.7);
  // Folded edges catch grime in the corner and lose paint on the fold.
  s.albedo*=1.-.45*in_*fixLine(abs(d+.003),.003,px);
  vec2 rim=smoothstep(h-.012,h,abs(p))*sign(p);
  s.slope=mix(s.slope,rim*.8,in_*(1.-smoothstep(.006,.03,px)));
}
// Rows of print, too small to read, as ink on a plate.
float fixPrint(vec2 q,float seed,float px){
  vec2 c=floor(q*vec2(70.,26.));
  float word=step(.28,wearHash(vec2(floor(c.x/4.)+seed*31.,c.y)))*step(.2,wearHash(c+seed*17.));
  float row=step(.25,fract(q.y*26.))*step(fract(q.y*26.),.75);
  return mix(word*row,.3,smoothstep(.004,.02,px));
}

// m: metres from the upper left corner of the face, y down. size: its extent.
// pitch: distance between ribs, 0 for flat sheets. fit: how much equipment
// may be mounted on it. age: wear, changing slowly from place to place.
void fixFace(inout Face s,vec2 m,vec2 size,float pitch,float fit,float age,float px){
  float seed=floor(size.x*7.+.5)*.37+floor(size.y*11.+.5)*.71;
  vec3 coat=s.albedo;
  float near=1.-smoothstep(.012,.05,px);

  // Sheets are a rib count wide and one lift tall. The lower one is tucked
  // under the upper, which leaves a dark line and a slight step.
  float wide=pitch>0.?pitch*4.:1.2,tall=3.6;
  vec2 sheet=vec2(floor(m.x/wide),floor(m.y/tall)),f=m-sheet*vec2(wide,tall);
  float seen=1.-smoothstep(.08,.6,px);
  float tone=wearHash(sheet+seed);
  s.albedo*=1.+(tone-.5)*.13*seen;
  s.rough+=(wearHash(sheet+seed+9.)-.5)*.1*seen;
  float lapY=m.y>.3?fixLine(abs(f.y),.004,px):0.,lapX=fixLine(abs(f.x),.0025,px);
  float lap=max(lapY,lapX*.8);
  s.albedo*=1.-.6*lap;s.ao*=1.-.45*lap;
  s.ao*=1.-.22*(1.-smoothstep(0.,.05,f.y))*near*step(.3,m.y);

  // Screws with washers, one to a rib, closer together at the laps.
  if(px<.02){
    float dx=pitch>0.?pitch:.3,dy=f.y<.12||f.y>tall-.1?.07:1.2;
    vec2 q=vec2(m.x-dx*.05,f.y-(dy<.1?(f.y<.12?.05:tall-.05):0.));
    vec2 c=vec2(floor(q.x/dx+.5),dy<.1?0.:clamp(floor(q.y/dy+.5),1.,2.));
    vec2 o=q-c*vec2(dx,dy);
    vec2 id=c+sheet*vec2(0.,19.)+seed;
    o+=(vec2(wearHash(id+3.),wearHash(id+5.))-.5)*.012;
    float r=length(o),head=clamp((.0065-r)/px+.5,0.,1.),washer=clamp((.012-r)/px+.5,0.,1.);
    float k=1.-smoothstep(.008,.02,px),rusted=smoothstep(.62,.95,wearHash(id+8.)+.35*(age-.5));
    s.ao*=1.-.35*(1.-smoothstep(.011,.02,r))*(1.-washer)*k;
    s.albedo=mix(s.albedo,mix(vec3(.3,.3,.29),vec3(.13,.05,.022),rusted),washer*k*.8);
    s.albedo*=1.-.35*(washer-head)*k;
    s.slope+=o/max(r,.001)*(washer-.6*head)*.7*k;
    // A bad one weeps down the paint.
    float run=exp(-max(0.,o.y)*5.)*step(0.,o.y)*(1.-smoothstep(.002,.009+.012*o.y,abs(o.x+.004*sin(o.y*31.+id.x))));
    s.albedo=mix(s.albedo,coat*vec3(.62,.38,.24),run*rusted*.7*k);
  }

  // Equipment, by bays. Never where a bay is cut off by the edge.
  vec2 bay=vec2(4.3,3.2),b=floor(m/bay),q=m-b*bay;
  float pick=wearHash(b+seed+21.),r1=wearHash(b+seed+23.),r2=wearHash(b+seed+27.),r3=wearHash(b+seed+31.);
  bool whole=(b.x+1.)*bay.x<size.x&&(b.y+1.)*bay.y<size.y+.2;
  float weep=0.;
  if(whole&&pick<fit&&px<.12){
    float sort=pick/fit;
    vec2 at=vec2(.9+2.4*r1,1.1+.9*r2);
    vec3 grey=mix(vec3(.075,.08,.082),vec3(.21,.205,.19),r3);
    if(sort<.42){
      // A switch box and the pipe that feeds it from above.
      vec2 h=vec2(.16+.12*r2,.2+.17*r3);
      float x=q.x-at.x-(r3-.5)*h.x;
      if(q.y<at.y){
        float w=.017+.012*r1,in_=clamp((w-abs(x))/px+.5,0.,1.);
        s.ao*=1.-.45*(1.-smoothstep(w,w+.05,abs(x-.012)))*(1.-in_);
        s.cover=max(s.cover,in_);s.albedo=mix(s.albedo,vec3(.2,.205,.21)*(1.-.45*smoothstep(.2,1.,abs(x)/w)),in_);s.metal=mix(s.metal,.6,in_);s.rough=mix(s.rough,.42,in_);
        s.slope=mix(s.slope,vec2(clamp(x/w,-1.,1.)*.9,0.),in_*(1.-smoothstep(.01,.03,px)));
        float clip_=abs(fract(q.y/.8+r1)-.5)*.8;
        fixRaise(s,vec2(x,clip_),vec2(w+.03,.014),.008,vec3(.24),.45,.7,px);
      }
      fixRaise(s,q-at,h,.09,grey,.5,.1,px);
      vec2 e=q-at;
      s.albedo*=1.-.6*fixLine(abs(fixBox(e,h-.022)),.0018,px);
      float latch=fixBox(e-vec2(h.x-.05,0.),vec2(.012,.03));
      s.albedo=mix(s.albedo,vec3(.05),clamp(.5-latch/px,0.,1.));
      vec2 tag=e+vec2(0.,h.y*.45);
      float plate=clamp(.5-fixBox(tag,vec2(.055,.04))/px,0.,1.);
      vec3 ground=r1>.5?vec3(.42,.27,.03):vec3(.36,.36,.34);
      s.albedo=mix(s.albedo,mix(ground,vec3(.03),fixPrint(tag+.06,r2,px)),plate);
      weep=step(at.y+h.y,q.y)*(1.-smoothstep(h.x*.8,h.x,abs(e.x)))*exp(-(q.y-at.y-h.y)*1.7);
    }else if(sort<.68){
      // A louvred outlet, with the grease and dust it breathes out.
      vec2 h=vec2(.3+.25*r2,.18+.1*r3),e=q-at;
      fixRaise(s,e,h,.04,coat*.92,.55,.1,px);
      float in_=clamp(.5-fixBox(e,h-.04)/px,0.,1.),y=fract(e.y/.05),k=1.-smoothstep(.012,.04,px);
      s.albedo=mix(s.albedo,coat*mix(.3,.08+.75*smoothstep(.35,.6,y),k),in_);
      s.slope.y=mix(s.slope.y,-.6*k,in_);s.ao=mix(s.ao,mix(.5,smoothstep(0.,.6,y),k),in_*.8);
      weep=1.3*step(at.y+h.y,q.y)*(1.-smoothstep(h.x*.7,h.x,abs(e.x)))*exp(-(q.y-at.y-h.y)*1.1);
    }else if(sort<.86){
      // An inspection hatch, flush, on a gasket, held by a row of fasteners.
      vec2 h=vec2(.34+.2*r2,.42+.2*r3),e=q-at;
      float d=fixBox(e,h),in_=clamp(.5-d/px,0.,1.);
      s.albedo=mix(s.albedo,coat*(.86+.2*r1),in_*.8);
      s.slope*=1.-in_;s.cover=max(s.cover,in_);
      float gap=fixLine(abs(d),.004,px);s.albedo*=1.-.75*gap;s.ao*=1.-.5*gap;
      vec2 a=abs(e)-(h-.035);float along=a.x>a.y?e.y:e.x;
      float bolt=length(vec2((fract(along/.13)-.5)*.13,max(a.x,a.y)));
      float k=1.-smoothstep(.007,.02,px);
      s.albedo=mix(s.albedo,vec3(.2,.2,.19),clamp((.008-bolt)/px+.5,0.,1.)*k);
      vec2 tag=e-vec2(0.,-h.y*.5);
      float plate=clamp(.5-fixBox(tag,vec2(.1,.045))/px,0.,1.);
      s.albedo=mix(s.albedo,mix(vec3(.5,.5,.47),vec3(.05),fixPrint(tag+.1,r3,px)),plate);
      weep=.6*step(at.y+h.y,q.y)*(1.-smoothstep(h.x*.9,h.x,abs(e.x)))*exp(-(q.y-at.y-h.y)*2.);
    }else{
      // A sheet that was replaced and never painted to match.
      vec2 h=vec2(.5+.4*r1,.35+.5*r2),e=q-at;
      float d=fixBox(e,h),in_=clamp(.5-d/px,0.,1.);
      s.albedo=mix(s.albedo,mix(coat*1.12,vec3(.21,.2,.18),r3*.7),in_*.75);
      s.rough=mix(s.rough,.55,in_*.5);
      s.albedo*=1.-.5*fixLine(abs(d),.004,px);
    }
  }

  // Rain runs down in threads. They start under edges and thin out below.
  float fine=mix(wearNoise(vec2(m.x*23.+seed,m.y*.35)),.5,smoothstep(.015,.05,px));
  float broad=mix(wearNoise(vec2(m.x*4.1+seed*3.,m.y*.16+5.)),.5,smoothstep(.1,.3,px));
  float thread=smoothstep(.42,.95,fine*.5+broad*.6);
  float under=exp(-m.y*.75)+.35*exp(-f.y*1.6)*step(.3,m.y)*(.3+tone);
  float dirt=clamp((under*(.25+1.1*thread)+weep*(.25+thread))*(.45+1.1*age),0.,1.);
  s.albedo=mix(s.albedo,coat*vec3(.36,.34,.31),dirt*.62);
  // Chalked paint between the runs.
  float bloom=mix(wearNoise(m*1.7+seed),.5,smoothstep(.2,.6,px));
  s.albedo*=1.+.12*(bloom-.5);
  s.rough=clamp(s.rough+.12*dirt+.1*(bloom-.5),.08,1.);
  s.metal*=1.-.6*dirt;
}

#ifndef WALL_FABRIC
// The same weather on parts with no sheet of their own, by place on the part,
// y up. Cast walls also keep the print of their formwork and its tie holes.
void fixBare(inout Face s,vec2 m,bool cast_,float age,float px){
  vec3 coat=s.albedo;
  float near=1.-smoothstep(.02,.09,px);
  if(cast_){
    vec2 board=vec2(2.4,1.25),b=floor(m/board),f=m-b*board;
    s.albedo*=1.+(wearHash(b+3.)-.5)*.16*(1.-smoothstep(.1,.8,px));
    vec2 e=min(f,board-f);
    float seam=fixLine(min(e.x,e.y),.004,px);
    s.albedo*=1.-.4*seam;s.ao*=1.-.3*seam;
    vec2 o=abs(f-board*.5)-vec2(.6,0.);o.x=min(abs(o.x),4.);
    float r=length(o),hole=clamp((.016-r)/px+.5,0.,1.)*near;
    s.ao*=1.-.7*hole;s.albedo*=1.-.55*hole;
    // Trapped air leaves small pits where the mix met the board.
    vec2 g=m*13.,c=floor(g);float a=wearHash(c+17.);
    float pit=clamp((.0125*a*a*a-.005-length(g-c-.3-.4*vec2(wearHash(c+5.),wearHash(c+7.)))/13.)/px+.5,0.,1.)*step(.8,a)*(1.-smoothstep(.003,.012,px));
    s.albedo*=1.-.5*pit;s.ao*=1.-.5*pit;
  }
  float fine=mix(wearNoise(vec2(m.x*21.,m.y*.4)),.5,smoothstep(.015,.05,px));
  float broad=mix(wearNoise(vec2(m.x*3.3,m.y*.21+9.)),.5,smoothstep(.12,.35,px));
  float patchy=mix(wearNoise(m*.8+31.),.5,smoothstep(.4,1.2,px));
  float dirt=clamp(smoothstep(.46,.98,fine*.45+broad*.65)*(.3+.9*patchy)*(.45+1.1*age),0.,1.);
  s.albedo=mix(s.albedo,coat*vec3(.4,.38,.35),dirt*(cast_?.75:.55));
  if(cast_){
    // Lime washed out of cracks dries white.
    float lime=smoothstep(.74,.95,mix(wearNoise(vec2(m.x*5.7+40.,m.y*.3)),.5,smoothstep(.08,.2,px)))*patchy;
    s.albedo=mix(s.albedo,coat*1.5+.03,lime*.35);
  }
  s.rough=clamp(s.rough+.13*dirt,.08,1.);s.metal*=1.-.5*dirt;
}
#endif
`
