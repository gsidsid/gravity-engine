import { wear } from './wear'

// What years of traffic do to poured ground: repairs, tar in the cracks,
// spills where machines stand, rubber where wheels turn and burnt rings where
// ships come down. Worked out from the place in metres, east and south, so
// nothing is stored and nothing comes back.

export const apron =
  wear +
  String.raw`
struct Worn{vec3 albedo;float rough;float ao;vec2 slope;};
// The airfield receives a final repaint over its repairs. All other
// concrete, including the streets and service floors, uses the bare mix.
float apronCoat=0.;
// Share of a pixel that a line of half width w covers, d metres from it.
float apronLine(float d,float w,float px){return clamp((w-d)/px+.5,0.,1.)*min(1.,2.*w/px);}
float apronField(vec2 p,float px){return px>1.1?.5:mix(wearNoise(p),.5,smoothstep(.3,1.1,px));}

// Marks on any poured ground. busy says how much is parked and handled here.
void apronAge(inout Worn s,vec2 p,float busy,float px){
  float dull=dot(s.albedo,vec3(.3,.6,.1));
  float wide=apronField(p*.043,px*.043)*.6+apronField(p*.17+31.,px*.17)*.4;
  float some=apronField(p*1.3+7.,px*1.3),fine=apronField(p*9.,px*9.);
  s.albedo*=1.+.34*(wide-.5)+.12*(some-.5);

  // Cut-out and refilled squares, some paler, some in asphalt, tar around.
  vec2 cell=floor(p/vec2(19.,23.)),f=p-cell*vec2(19.,23.);
  float r=wearHash(cell+3.1);
  if(r<.42){
    vec2 half_=vec2(.6+2.6*wearHash(cell+5.7),.5+1.9*wearHash(cell+8.3));
    if(r<.09)half_*=1.9;
    vec2 mid=vec2(6.)+vec2(7.,11.)*vec2(wearHash(cell+11.9),wearHash(cell+13.1));
    vec2 o=abs(f-mid)-half_;
    float d=max(o.x,o.y),inside=clamp(.5-d/px,0.,1.);
    float kind=wearHash(cell+17.3);
    vec3 fill=kind<.4?vec3(.034,.034,.035)*(.8+.5*fine):s.albedo*(kind<.75?1.16:.86)*(.94+.12*fine);
    // Preserve the change in level and roughness through a new coat,
    // but the black infill and joint sealer are below the stencil.
    float exposed=1.-apronCoat;
    s.albedo=mix(s.albedo,fill,inside*.86*exposed);
    s.rough+=inside*(kind<.4?.05:-.05)*(1.-.73*apronCoat);
    float tar=apronLine(abs(d+.03*(some-.5)),.022+.02*wearHash(cell+2.),px)*exposed;
    s.albedo=mix(s.albedo,vec3(.016),tar*.85);s.rough=mix(s.rough,.62,tar);
    // A repair never ends up quite level.
    s.slope+=vec2(o.x>o.y?sign(f.x-mid.x):0.,o.x>o.y?0.:sign(f.y-mid.y))*clamp(1.-abs(d)/.05,0.,1.)*.12*(1.-smoothstep(.01,.05,px));
  }

  // Slabs break across, and each crack is filled by hand.
  vec2 slab=floor(p/vec2(7.,6.));vec2 g=p-slab*vec2(7.,6.);
  float h=wearHash(slab+41.);
  if(h<.2){
    bool turned=h<.09;
    float run=turned?g.y:g.x,over=turned?g.x:g.y,len=turned?7.:6.;
    float path=len*(.22+.56*wearHash(slab+43.))+1.1*(wearNoise(vec2(run*.45,h*900.))-.5)+.22*(wearNoise(vec2(run*3.1,h*700.))-.5);
    float d=abs(over-path);
    float filled=step(.4,wearHash(slab+47.));
    float line=apronLine(d,mix(.005,.028+.02*(some-.5),filled),px);
    s.albedo=mix(s.albedo,vec3(.018,.018,.019),line*.88);
    s.rough=mix(s.rough,mix(.9,.62,filled),line);
    s.ao*=1.-.5*line*(1.-filled);
  }

  // Drops and pools. Fluids darken the ground and stay smoother than it.
  // Neither these nor the wheel marks below show once a pixel spans them.
  if(px<.5)for(int k=0;k<2;k++){
    float size=k==0?6.3:2.1;
    vec2 q=p+float(k)*vec2(13.7,5.1);
    vec2 c=floor(q/size),v=q-c*size;
    float a=wearHash(c+float(k)*61.+.7);
    // Machines leak where they stand, so spills keep to a few busy places.
    float place=wearNoise(q*.031+float(k)*40.);
    float often=(k==0?.26:.3)*busy*smoothstep(.55,.85,place);
    if(a>often)continue;
    float b=wearHash(c+71.3),e=wearHash(c+83.9);
    float R=size*(.02+.17*b*b*b);
    vec2 to=v-size*(.16+.68*vec2(e,wearHash(c+91.7)));
    // Runs a little way down the drainage fall.
    to.y*=mix(1.,.62,e);
    float edge=wearNoise(p/R*.9+e*50.)*.62+wearNoise(p/R*2.3+b*70.)*.26+wearNoise(p/R*6.+a*30.)*.12;
    float ragged=R*(.4+1.35*edge);
    float d=length(to)-ragged;
    float pool=1.-smoothstep(-.28*R,.02+px,d);
    float halo=1.-smoothstep(0.,R*1.3+px,d);
    float drops=smoothstep(.72,.8,wearNoise(p*(9./size)*2.2+b*90.))*(1.-smoothstep(R,R*3.4,length(to)))*(1.-smoothstep(.02,.1,px));
    float old=wearHash(c+97.);
    vec3 tone=mix(vec3(.4,.38,.36),vec3(.62,.5,.4),step(.8,old));
    s.albedo*=mix(vec3(1.),tone,clamp(pool*.85+halo*.22+drops*.6,0.,1.)*(.45+.55*old));
    s.rough=mix(s.rough,.42,pool*smoothstep(.45,.9,old)*.8);
  }

  // Turning wheels: two thin tracks on part of a circle, broken and faint.
  if(px<.5)for(int k=0;k<2;k++){
    float size=k==0?46.:31.;
    vec2 q=p+float(k)*vec2(17.,29.);
    vec2 c=floor(q/size),v=q-(c+.5)*size;
    float a=wearHash(c+float(k)*103.+2.3),R=size*(.16+.25*wearHash(c+107.));
    vec2 to=v-(size*.48-R)*(2.*vec2(a,wearHash(c+109.))-1.);
    float turn=atan(to.y,to.x)*.15915494+.5,start=wearHash(c+113.);
    float part=fract(turn-start),long_=.16+.42*a;
    float ends=smoothstep(0.,.07,part)*(1.-smoothstep(long_*.6,long_,part));
    if(ends<=0.)continue;
    float off=length(to)-R,wheel=.1+.05*a,gauge=.78+.35*a;
    float track=apronLine(abs(abs(off)-gauge),wheel,px+.03);
    float ribs=.7+.3*mix(sin(off*160.),0.,smoothstep(.004,.016,px));
    float broken=smoothstep(.25,.7,apronField(to*1.1+a*40.,px*1.1)*.6+some*.4);
    s.albedo*=1.-ends*track*ribs*broken*(.24+.3*a)*(.35+.65*busy)*(1.-.63*apronCoat);
  }

  // Steel eyes for tying down, sunk at some corners, with rust below them.
  vec2 corner=floor(p/vec2(7.,6.)+.5),t=p-corner*vec2(7.,6.);
  if(wearHash(corner+131.)<.3*busy&&px<.05){
    t-=vec2(.31,.27);
    float d=length(t);
    float cup=clamp((.085-d)/px+.5,0.,1.),rim=apronLine(abs(d-.093),.011,px);
    float rust=exp(-max(0.,d-.09)*9.)*(.3+.7*some)*smoothstep(-.2,.12,t.y+.1);
    s.albedo=mix(s.albedo,s.albedo*vec3(.82,.55,.38),rust*.6);
    s.albedo=mix(s.albedo,vec3(.02),cup);s.ao*=1.-.7*cup;
    s.albedo=mix(s.albedo,vec3(.17,.13,.1),rim);
    float bar=apronLine(abs(t.x+t.y*.3),.012,px)*cup;
    s.albedo=mix(s.albedo,vec3(.16,.12,.09),bar);
  }
  // Paint and stains alike end up as thin as the ground is worn.
  vec2 w=mat2(.8,.6,-.6,.8)*p;
  float polish=apronField(w*.61+13.,px*.61)*.5+apronField(p*1.7+23.,px*1.7)*.3+apronField(w*4.9,px*4.9)*.2;
  s.rough+=.07*(polish-.5)-.05*(wide-.5);
}

// Outdoor concrete is broomed while wet, then weathers unevenly: some of it
// keeps its skin, some wears down to the stones, wheels polish a little of it
// and dust settles on the rest. grain is how coarse the stones are.
vec2 apronTilt(vec2 p,float at){
  float h=wearNoise(p);
  return vec2(wearNoise(p+vec2(at,0.))-h,wearNoise(p+vec2(0.,at))-h)/at;
}
void apronWeather(inout Worn s,vec2 p,float busy,float grain,float px){
  vec2 w=mat2(.8,.6,-.6,.8)*p,size=vec2(7.,6.);
  vec2 slab=floor(p/size),g=p-slab*size,e=min(g,size-g);
  float keep=1.-smoothstep(.3,1.6,px);
  float cure=mix(.5,wearHash(slab+151.),keep),mix_=mix(.5,wearHash(slab+157.),keep);
  float broad=apronField(w*.057+3.,px*.057)*.55+apronField(p*.21+9.,px*.21)*.3+apronField(w*.83,px*.83)*.15;
  float mid=apronField(p*.93+17.,px*.93)*.5+apronField(w*2.6+5.,px*2.6)*.3+apronField(p*7.3,px*7.3)*.2;
  float fine=apronField(w*23.,px*23.);
  // Open, dry concrete scatters nearly all light.
  float rough=mix(s.rough,.94,.68)+.07*(cure-.5);
  // The skin is gone where wear and a weak pour meet.
  float bare=smoothstep(.5,.62,broad*.55+mid*.5+.16*(mix_-.5)-.03);
  // Wheels and boots close the pores in patches, more where work is done.
  float shine=smoothstep(.5,.7,broad*.6+apronField(p*.37+41.,px*.37)*.4)*(1.-bare)*(.45+.55*busy);
  rough-=shine*(.16+.12*mid);
  rough=mix(rough,.95,bare*.8);
  // Dust drifts into hollows, thin and pale.
  float dust=smoothstep(.48,.72,apronField(w*.12+27.,px*.12)*.6+mid*.4);
  float tone=dot(s.albedo,vec3(.3,.6,.1));
  s.albedo=mix(s.albedo,vec3(tone)*vec3(1.2,1.12,.98)+vec3(.012,.011,.009),dust*.3);
  rough+=dust*.05;
  s.albedo*=1.+.13*(mid-.5)+.12*(fine-.5);
  // Dirt and damp gather along the joints, and lime creeps out of some.
  float edge=min(e.x,e.y),side=e.x<e.y?g.y:g.x+31.;
  float creep=apronField(vec2(side*1.9,dot(slab,vec2(17.,29.))),px*1.9);
  float grime=exp(-edge/(.08+.5*creep*creep))*keep;
  s.albedo*=1.-.3*grime*(.4+.6*mix_);
  float lime=smoothstep(.62,.85,creep)*exp(-edge/.09)*step(.72,mix_)*keep;
  s.albedo=mix(s.albedo,vec3(.3,.29,.27),lime*.35);
  // Rain stands in low spots and leaves a faint rim each time it dries.
  if(px<.35){
    float low=wearNoise(p*.31+53.)*.62+wearNoise(w*.9+61.)*.28+wearNoise(p*2.7+67.)*.1;
    float rim=0.;
    for(int i=0;i<3;i++)rim+=(1.-smoothstep(.004,.012+px*.3,abs(low-.63-.022*float(i))))*(.9-.25*float(i));
    s.albedo*=1.+.13*rim-.12*smoothstep(.62,.7,low);
    rough-=.05*smoothstep(.62,.7,low);
  }
  // Up close: broom lines on the skin, stones where it has gone.
  float near=1.-smoothstep(.006,.03,px);
  if(near>0.){
    bool turned=cure>.5;
    vec2 lay=turned?p.yx:p;
    vec2 at=vec2(lay.x*2.3+.6*wearNoise(lay*1.3),lay.y*92.);
    float line=wearNoise(at),next=wearNoise(at+vec2(0.,.35));
    float broom=(next-line)/.35*(1.-bare)*(1.-.75*shine)*near;
    s.slope+=(turned?vec2(1.,0.):vec2(0.,1.))*broom*.2;
    s.albedo*=1.+.1*(line-.5)*(1.-bare)*near;
    float scale_=mix(120.,62.,grain);
    vec2 q=w*scale_;
    float stone=wearNoise(q)*.65+wearNoise(p*scale_*2.3)*.35;
    s.slope+=(apronTilt(q,.4)*mat2(.8,-.6,.6,.8)*.3+apronTilt(p*scale_*.31,.4)*.12)*(.3+.7*bare)*near;
    s.albedo*=mix(vec3(1.),mix(vec3(.62,.6,.57),vec3(1.34,1.27,1.16),smoothstep(.3,.7,stone)),(.12+.5*bare)*near);
    s.ao*=1.-.22*bare*near*smoothstep(.45,.25,stone);
  }
  s.albedo*=mix(1.12,1.,bare);
  s.rough=rough;
}

// Rubber of landing gear along a strip that runs south, laid down over and
// over where wheels first touch.
void apronRubber(inout Worn s,vec2 p,float px){
  float a=abs(p.y),touch=(1.-smoothstep(690.,790.,a))*smoothstep(330.,610.,a);
  vec2 offset=vec2((abs(p.x)-5.2)/2.7,p.x/1.3);
  float gear=exp(-offset.x*offset.x)+.5*exp(-offset.y*offset.y);
  float hair=0.,k=0.;
  for(int i=0;i<3;i++){
    float w=float(i)*3.7+1.,at=p.x*w*1.7+float(i)*19.;
    // Every touch starts and ends somewhere else along the strip.
    float lane=floor(at),long_=wearNoise(vec2(lane*7.3,p.y*.021+wearHash(vec2(lane,3.))*60.));
    float line=(1.-smoothstep(.2,.5,abs(fract(at)-.5)))*smoothstep(.38,.7,long_);
    float seen=1.-smoothstep(.2,.7,px*w*1.7);
    hair+=mix(.27,line,seen);k+=1.;
  }
  hair/=k;
  float cover=gear*(touch*.95+.12)*(.3+1.25*hair);
  // New paint carries a dusting from later landings, not the full
  // accumulated tyre bed of the strip beneath it.
  float recent=1.-.79*apronCoat;
  s.albedo=mix(s.albedo,vec3(.021,.021,.022),clamp(cover,0.,.82)*recent);
  s.rough=mix(s.rough,.62,clamp(cover,0.,1.)*.6*recent);
}

// Under a rocket the middle is scoured pale and spalled, the ring around it
// carries soot, and rays of both reach outward. No two landings hit one spot.
void apronScorch(inout Worn s,vec2 p,float px){
  float soot=0.,scour=0.;
  for(int i=0;i<4;i++){
    float n=float(i);
    vec2 at=(vec2(wearHash(vec2(n,2.)),wearHash(vec2(n,5.)))-.5)*(i==0?2.:15.);
    float power=i==0?1.:.35+.4*wearHash(vec2(n,9.));
    vec2 v=p-at;float r=length(v)/(.62+.5*power);
    vec2 u=v/max(length(v),.01);
    float ray=wearNoise(vec3(u*5.5,r*.07+n*9.))*.5+wearNoise(vec3(u*17.,r*.11+n*5.))*.32+mix(wearNoise(vec3(u*53.,r*.2+n*3.)),.5,smoothstep(.05,.4,px))*.18;
    // Close in the blast is a full disc. It breaks into rays further out.
    float reach=r/mix(.95,.45+1.1*ray,smoothstep(1.,9.,r))/1.5;
    soot=max(soot,power*smoothstep(1.6,6.5,reach)*exp(-pow(max(0.,reach-6.)/13.,2.))*(.45+.8*ray));
    scour=max(scour,power*(1.-smoothstep(.8,5.5,reach+1.6*(wearNoise(p*.9+n*7.)-.5))));
  }
  vec2 w=mat2(.8,.6,-.6,.8)*p;
  float some=apronField(w*1.1,px*1.1)*.6+apronField(p*2.7+5.,px*2.7)*.4,fine=apronField(p*11.,px*11.);
  s.albedo=mix(s.albedo,vec3(.024,.022,.021)*(.8+.5*fine),clamp(soot*(.75+.5*(some-.5)),0.,.88));
  s.rough=mix(s.rough,.93,soot*.7);
  // Scoured ground is the same stone without its skin of grime and paint.
  float base=dot(s.albedo,vec3(.3,.6,.1));
  vec3 bone=mix(vec3(base),vec3(.105,.097,.086),.65)*(.8+.4*fine);
  s.albedo=mix(s.albedo,bone,scour*.8*(.55+.9*some));
  float spall=smoothstep(.6,.78,some*.35+fine*.4+.25*apronField(p*4.3+9.,px*4.3)+.06*scour)*scour;
  s.albedo*=1.-.3*spall;s.ao*=1.-.3*spall;
}
`
