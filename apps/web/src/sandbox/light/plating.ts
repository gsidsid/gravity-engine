import { wear } from './wear'

// Skin of a craft that has flown: sheets with fasteners, ceramic blocks and
// what heat, air and hands left on them. A patch of hull hands over its own
// size in metres, so joints follow the shape of the part. Air passes from the
// nose, +x in body axes, and drags stains aft.

export const plating =
  wear +
  String.raw`
// torn is 1 along fresh edges of the skin.
struct Plate{vec3 albedo;float rough;float metal;float ao;float torn;vec3 bump;};
// What the skin has suffered at a place, each 0 to 1: strength lost, how near a
// blow was, and soot. The caller defines harmAt, which is asked for the middle
// of a sheet too, since a sheet goes as a whole.
struct Harm{float damage;float hit;float soot;};
Harm harmAt(vec3 p,vec3 n);
float harmTotal(Harm h){return clamp(max(h.damage,h.hit*1.1)+.35*h.damage*h.hit,0.,1.2);}
// How far a place of a sheet lies inside the opening, in metres, negative on
// skin that is still there. f runs over the sheet of size s from one corner.
// loss 0 to 1 tears it from the corner turn, above 1 only a frayed strip stays
// where the screws hold it.
float tearAt(vec2 f,vec2 s,vec2 turn,float loss,float seed){
  if(loss<=0.)return -1.;
  float rag=(wearNoise(f*9.+seed*37.)-.5)*.17+(wearNoise(f*41.+seed*11.)-.5)*.05;
  vec2 u=mix(f,s-f,turn);
  float corner=loss*(s.x+s.y)*.62-(u.x+.8*u.y)*.62+rag;
  float strip=min(min(f.x,s.x-f.x),min(f.y,s.y-f.y))-.012-max(0.,rag)*.7;
  return loss>=1.?strip:min(corner,strip);
}
// Share of a pixel that a line of half width w covers, d metres from it.
float plateLine(float d,float w,float px){return clamp((w-d)/px+.5,0.,1.)*min(1.,2.*w/px);}
// p, n in body axes. q runs 0 to 1 over the patch, along and down are the ways
// q.x and q.y grow. size is the patch in metres and its number, zero for
// trim. look points to the eye. ceramic marks blocks of heat protection, bare a metal finish. fire is
// how close the drives are, jet the soot of small thrusters.
Plate platingAt(vec3 p,vec3 n,vec2 q,vec3 along,vec3 down,vec3 size,bool ceramic,vec3 paint,float rough,float metal,float ao,float fire,float jet,Harm harm,vec3 look,float px){
  Plate s;
  float number=size.z,near=1.-smoothstep(.0015,.006,px),mid=1.-smoothstep(.006,.03,px);
  bool sheet=size.x>0.;
  float bare=smoothstep(.3,.6,metal);
  // Ageing in three sizes. The middle one is drawn out along the flow.
  float broad=wearCloud(p*vec3(.55,.8,.8)+number*3.1,px*.8);
  float film=wearCloud(p*vec3(1.1,8.,8.)+11.,px*7.);
  float fine=mix(wearNoise(p*vec3(61.,83.,83.)),.5,smoothstep(.004,.016,px));
  vec2 slope=vec2(0.);
  float worn=harmTotal(harm),flake=0.,open=0.,wall=0.,crack=0.;
  vec3 inside=vec3(0.);
  float cut=0.,lip=0.,grime=0.,chips=0.,screw=0.,batch=.5,other=.5,edge=9.,tail=9.;
  if(sheet){
    vec2 m=q*size.xy;
    vec2 cell,f,s1;
    if(ceramic){
      // Courses of blocks, each course started where the last one was not.
      vec2 unit=vec2(.216,.162);
      vec2 many=max(vec2(1.),floor(size.xy/unit+.5));
      unit=size.xy/many;
      float row=floor(m.y/unit.y);
      float x=m.x/unit.x+wearHash(vec2(row,number));
      // Every block is cut to its place, so no two joints stand in step.
      float i=floor(x),lo=i+.34*wearHash(vec3(i,row,number)),hi=i+1.+.34*wearHash(vec3(i+1.,row,number));
      if(x<lo){i-=1.;hi=lo;lo=i+.34*wearHash(vec3(i,row,number));}
      cell=vec2(i,row);
      s1=vec2(hi-lo,1.)*unit;
      f=vec2(x-lo,fract(m.y/unit.y))*unit;
    }else{
      // Sheets, some of them cut again so that no two bays look the same.
      vec2 many=max(vec2(1.),floor(size.xy/vec2(1.46,1.02)+.5));
      vec2 unit=size.xy/many;
      cell=min(floor(m/unit),many-1.);f=m-cell*unit;s1=unit;
      float h=wearHash(cell+number*7.3);
      vec2 part=vec2(.34+.32*wearHash(cell+number+3.),.36+.28*wearHash(cell+number+5.));
      if(h<.34&&unit.x>.7){float k=part.x*unit.x;if(f.x<k){s1.x=k;}else{f.x-=k;s1.x-=k;cell.x+=.5;}}
      else if(h<.6&&unit.y>.6){float k=part.y*unit.y;if(f.y<k){s1.y=k;}else{f.y-=k;s1.y-=k;cell.y+=.5;}}
      else if(h<.7&&unit.x>.7&&unit.y>.6){
        // A hatch let into the sheet.
        vec2 lo=unit*vec2(.27,.24),hi=unit*vec2(.7,.72);
        if(all(greaterThan(f,lo))&&all(lessThan(f,hi))){f-=lo;s1=hi-lo;cell+=.25;}
        else{
          vec2 o=max(lo-f,f-hi);
          edge=max(o.x,o.y);
        }
      }
    }
    batch=wearHash(cell+number*1.7+.5);other=wearHash(cell+number*2.9+31.);
    vec2 side=min(f,s1-f);
    float d=min(min(side.x,side.y),edge);
    vec2 outer=min(q,1.-q)*size.xy;
    float rim=min(outer.x,outer.y);
    tail=s1.x-f.x;
    float w=ceramic?.0014+.0011*other:.0017;
    cut=max(plateLine(d,w,px),plateLine(rim,.007,px)*.95);
    // Dirt settles where the airflow lifts over a joint and is dragged aft.
    grime=exp(-d*mix(30.,70.,batch))*mid*(.1+1.3*smoothstep(.36,.72,broad*.5+film*.5));
    grime+=.55*exp(-tail*5.)*smoothstep(.42,.74,film);
    lip=(1.-smoothstep(w,w+.007,d))*near;
    vec2 way=vec2(f.x<s1.x-f.x?-1.:1.,f.y<s1.y-f.y?-1.:1.);
    slope+=(side.x<side.y?vec2(way.x,0.):vec2(0.,way.y))*lip*(edge<d+.0001?0.:1.)*(ceramic?.42:.2);
    slope+=(vec2(batch,other)-.5)*(ceramic?.013:.009)*mid;
    if(!ceramic){
      // Flush screws in a row behind each edge.
      float run=side.x<side.y?f.y:f.x,length_=side.x<side.y?s1.y:s1.x;
      float pitch=length_/max(2.,floor(length_/.062));
      vec2 at=vec2(mod(run,pitch)-.5*pitch,min(side.x,side.y)-.021);
      float r=length(at);
      screw=(1.-smoothstep(.0042,.0046+px,r))*near*step(.0001,s1.x-.09)*step(.09,s1.y);
      float ring=clamp(1.-abs(r-.0046)/(.0011+px),0.,1.)*near*step(.09,min(s1.x,s1.y));
      cut=max(cut,.55*ring);
      grime+=.5*exp(-max(0.,r-.004)*160.)*near*film;
      // Thin sheet draws in between its frames.
      vec2 bay=sin(m*vec2(8.6,11.3)+number);
      slope+=bay.yx*.0032*mid;
    }
    if(worn>.02){
      // Blocks are glued to sheets of the same kind. The strength of the sheet
      // as a whole decides whether it holds.
      vec2 bay=cell,g=f,s2=s1;
      if(ceramic){
        vec2 many=max(vec2(1.),floor(size.xy/vec2(1.46,1.02)+.5));
        s2=size.xy/many;bay=min(floor(m/s2),many-1.);g=m-bay*s2;
      }
      vec2 off=s2*.5-g;
      float load=mix(harmTotal(harmAt(p+along*off.x+down*off.y,n)),worn,.08);
      // A narrow strip is fixed to the sheet below and seldom outlasts it.
      load+=.35*step(min(size.x,size.y),.3)*step(.3,load);
      float seed=wearHash(bay+number*5.3+17.);
      float loss=max(0.,(load-.36-.8*seed)/.2);
      vec2 turn=step(.5,vec2(wearHash(bay+number+41.),wearHash(bay+number+43.)));
      float deep=tearAt(g,s2,turn,loss,seed);
      // Where the line of sight comes out under the skin.
      vec2 sight=-vec2(dot(look,along),dot(look,down))/max(.22,dot(look,n));
      float thick=ceramic?.05:.016;
      if(deep>0.){
        open=1.;
        wall=1.-smoothstep(-px,px,tearAt(g+sight*thick,s2,turn,loss,seed));
        // Frames across and stringers along carry the sheets. Behind them lies
        // blanket, pipes and dark.
        vec2 unit=vec2(.73,.255);
        vec2 r=(m+sight*(thick+.05))/unit,b=m+sight*.3;
        vec2 rib=(.5-abs(fract(r)-.5))*unit;
        float bar=max(plateLine(rib.x,.036,px),plateLine(rib.y,.019,px));
        // Every frame has holes to save weight.
        float hole=rib.x<rib.y?abs(fract(r.y*2.)-.5)*unit.y*.5-.02:1.;
        bar*=smoothstep(-.004,.004,hole);
        // The skin shades what lies under it, most along its edge.
        float shade=smoothstep(0.,.16,deep);
        float pipe=smoothstep(.36,.44,abs(fract(b.y*3.1+.25*wearNoise(vec2(b.x*.7,number)))-.5));
        vec3 back=mix(vec3(.052,.047,.036),vec3(.16,.15,.13),pipe*.7)*(.35+wearNoise(vec3(b*7.,seed*9.)));
        float lit=rib.x<.036?.75+.25*step(.5,fract(r.x)):.45+.55*smoothstep(.2,1.,rib.y/.019);
        vec3 frame=mix(vec3(.145,.15,.085),vec3(.2,.2,.19),smoothstep(.45,.7,wearNoise(vec3(r*2.3,seed))));
        frame*=lit*(.6+.6*wearNoise(vec3(r*9.,seed)))*(.35+.65*shade);
        inside=mix(back*(.12+.33*shade),frame*.8,bar)*(1.-.75*harm.soot);
      }else{
        float beside=loss>0.?exp(deep*(ceramic?5.:14.)):0.;
        if(ceramic){
          // Blocks come off in fields, first beside a tear and around a blow.
          float grip=.3+.75*wearNoise(p*1.9+number)+.22*wearHash(cell+number*5.3+3.);
          float gone=max(0.,(worn*.9+.45*beside+.3*harm.hit-grip)/.05);
          float under=tearAt(f,s1,turn,gone,batch);
          if(under>0.){
            open=1.;
            wall=.6*(1.-smoothstep(-px,px,tearAt(f+sight*.03,s1,turn,gone,batch)));
            inside=mix(vec3(.105,.1,.075),vec3(.19,.18,.155),smoothstep(.35,.7,wearNoise(vec3(m*23.,seed))));
            inside*=(.5+.5*smoothstep(0.,.03,under))*(1.-.75*harm.soot);
          }
        }else{
          // The sheet curls up beside the opening and loses its paint there.
          flake=beside*1.3;
          slope+=(turn*2.-1.)*beside*.75*mid;
          // Cracks start at the screws and follow the ribs underneath.
          vec2 r=m/vec2(.73,.255)+.5*vec2(0.,1.);
          vec2 rib=(fract(r+.5)-.5)*vec2(.73,.255),line=floor(r+.5)+number;
          // Short straight runs that turn sharply, with smaller ones on them.
          vec2 sway=.05*(vec2(wearNoise(vec2(m.y*6.,line.x)),wearNoise(vec2(m.x*6.,line.y+9.)))-.5)
            +.022*abs(fract(vec2(m.y*11.+line.x*.37,m.x*9.+line.y*.37))-.5)
            +.012*(vec2(wearHash(vec2(floor(m.y*38.),line.x)),wearHash(vec2(floor(m.x*38.),line.y)))-.5);
          vec2 grown=vec2(wearNoise(vec2(m.y*1.7,line.x)),wearNoise(vec2(m.x*1.7,line.y+9.)));
          vec2 run=smoothstep(vec2(0.),vec2(.3),worn*1.1-.3-grown*.95);
          vec2 gap=abs(rib-sway);
          crack=max(plateLine(gap.x,.0045*run.x,px)*step(.01,run.x),plateLine(gap.y,.0045*run.y,px)*step(.01,run.y));
          flake=max(flake,max(run.x*exp(-gap.x*60.),run.y*exp(-gap.y*60.))*.8);
          // Sheets that were pushed in show the ribs behind them.
          slope-=exp(-rib*rib*160.)*rib*(6.*worn)*mid;
        }
      }
    }
    // Paint gives way along edges first, most where tools and grit reach.
    float bite=wearNoise(p*47.+number)*.62+wearNoise(p*131.)*.38;
    float reach=.5+.5*smoothstep(-.1,.75,n.x)+.35*(batch-.5);
    chips=smoothstep(.62,.7,bite+.17*exp(-d*85.)+.1*exp(-rim*42.)-.14+.1*(broad-.5))*reach;
    // Away from an edge only grit leaves a mark, and rarely.
    chips*=mix(.0,1.,exp(-min(d,rim)*70.))+.5*step(.79,bite);
    chips*=ceramic?.4:1.;
    chips*=1.-smoothstep(.006,.03,px)*.75;
  }
  // Grit and rain eat the edges that lead, down to bare metal in the end. A flat
  // face straight ahead holds air in front of it, and fittings are made harder.
  float lead=smoothstep(.45,.95,n.x)*(1.-smoothstep(.96,.99,n.x))*(sheet?1.:.2),pits=wearNoise(p*vec3(23.,31.,31.)+3.)*.6+fine*.4;
  float eaten=lead*smoothstep(.66-.2*lead,.78-.2*lead,pits*.7+broad*.42);
  // Stones and wash from the ground drag scratches along the lowest skin.
  float low=smoothstep(.72,.97,-n.y);
  float scuff=low*smoothstep(.62,.75,wearNoise(vec2(p.x*1.6,p.z*47.))*.62+.5*wearNoise(vec2(p.x*.5+7.,p.z*2.3)))*mid;
  chips=max(chips,max(eaten*(ceramic?.35:.9),scuff*(ceramic?.3:.7)));
  vec3 c=paint;
  // Sheets come from different days in the paint shop.
  c*=1.+(batch-.5)*(ceramic?.13:.075)+(broad-.5)*.12+(fine-.5)*.05;
  if(ceramic&&sheet){
    // A few blocks are new, a few have been baked longer than the rest.
    float young=step(.965,other),old=step(other,.07);
    c=mix(c,c*1.17+.01,young);c=mix(c,c*vec3(.77,.73,.68),old);
  }
  float dull=dot(c,vec3(.3,.6,.1));
  vec3 dirt=vec3(.052,.045,.037);
  grime=clamp(grime,0.,1.);
  c=mix(c,mix(dirt,c*vec3(.55,.5,.43),.4),grime*(.34+.2*smoothstep(.1,.5,dull)));
  // Long faint streaks on light paint.
  float streak=smoothstep(.5,.86,film)*(.4+.8*broad);
  c*=1.-streak*vec3(.17,.19,.215)*(1.-.5*bare);

  // Undersides and leading edges meet hot air on every return.
  float met=clamp(.75*n.x-.62*n.y+.12,0.,1.);
  float scorch=smoothstep(.12,.95,met+.55*(film-.5))*.42;
  scorch=max(scorch,fire*(.46+.95*(film-.35)+.3*(broad-.5)));
  scorch=clamp(max(scorch,jet*(.8+.6*(film-.5)))+harm.soot*(.4+.9*mix(film,broad,.6))*(.62+.5*wearNoise(p*vec3(5.,31.,31.))+.5*(batch-.25)*(ceramic?1.:.4)),0.,1.);
  // First it yellows the paint, then the soot covers it.
  vec3 toast=c*mix(vec3(1.),vec3(.9,.76,.56),smoothstep(0.,.35,scorch));
  toast=mix(toast,vec3(.034,.031,.029),smoothstep(.22,1.,scorch)*.86);
  c=mix(c,toast,1.-bare);
  // Bare metal near the drives shows its temper instead.
  c=mix(c,c*temper(clamp(fire*1.1+.35*(film-.5)*fire+.7*harm.soot,0.,1.)),bare);
  c=mix(c,vec3(.03,.028,.026),bare*smoothstep(.5,1.,max(jet,fire)*(.4+.9*film))*.6);

  vec3 primer=vec3(.21,.215,.15),alloy=vec3(.46,.46,.45);
  // Worn skin loses its paint in patches, and all of it around cracks and tears.
  float patchy=worn>.02&&!ceramic?smoothstep(.93-.5*worn,1.03-.5*worn,wearNoise(p*3.7+5.)*.45+wearNoise(p*13.)*.35+fine*.2+.25*flake):0.;
  float through=clamp(max(max(chips,flake*(.55+.9*fine)),patchy),0.,1.)*(1.-bare);
  vec3 under=ceramic?vec3(.17,.16,.145):mix(primer,alloy,smoothstep(.35,.8,through+.5*(fine-.5)));
  c=mix(c,under*(1.-.6*scorch),through*.85);
  c=mix(c,vec3(.17,.17,.168),screw*.6*(1.-bare));
  c*=1.-.86*cut;

  s.metal=mix(metal,ceramic?0.:.75,through*smoothstep(.35,.8,through));
  s.metal*=1.-.6*grime*(1.-.5*bare)-.35*scorch*(1.-bare);
  s.rough=rough+.15*(broad-.5)+.1*(film-.5)+.07*(batch-.5)+.06*(fine-.5);
  s.rough+=.22*grime+.3*smoothstep(.2,.8,scorch)-.1*through+.1*streak;
  s.rough=clamp(ceramic?max(.5,s.rough):s.rough,.13,.95);
  s.ao=ao*(1.-.5*cut)*(1.-.12*grime);
  c*=1.-.9*crack;
  s.torn=max(crack,flake);
  if(open>.5){
    // A sheet shows its own metal where it tore, a block its pale core.
    vec3 broken=ceramic?vec3(.4,.385,.35):vec3(.56,.56,.55);
    c=mix(inside,broken*(.7+.5*fine)*(1.-.6*harm.soot),wall);
    s.metal=ceramic?0.:.8*wall;s.rough=mix(.85,.38,wall);
    s.ao=ao*mix(ceramic?.7:.42,1.,wall);s.torn=wall;
    cut=0.;slope=vec2(0.);
  }
  s.albedo=clamp(c,0.,.9);
  // Handling and hail leave shallow dents, a hit deep ones.
  if(worn>0.&&open<.5){
    vec3 k=p*2.7;float e=.06;
    float h=wearNoise(k);
    slope+=worn*.5*vec2(wearNoise(k+along*e)-h,wearNoise(k+down*e)-h)/e;
  }
  s.bump=-(along*slope.x+down*slope.y)-(vec3(fine,film,broad)-.5)*.018;
  s.bump-=n*dot(s.bump,n);
  return s;
}
`
