import { wear } from './wear'

// Skin of a craft that has flown: sheets with fasteners, ceramic blocks and
// what heat, air and hands left on them. A patch of hull hands over its own
// size in metres, so joints follow the shape of the part. Air passes from the
// nose, +x in body axes, and drags stains aft.

export const plating =
  wear +
  String.raw`
struct Plate{vec3 albedo;float rough;float metal;float ao;vec3 bump;};
/** What a part has suffered, each 0 to 1. */
struct Harm{float dent;float scorch;float torn;};
// Share of a pixel that a line of half width w covers, d metres from it.
float plateLine(float d,float w,float px){return clamp((w-d)/px+.5,0.,1.)*min(1.,2.*w/px);}
// p, n in body axes. q runs 0 to 1 over the patch, along and down are the ways
// q.x and q.y grow. size is the patch in metres and its number, zero for
// trim. ceramic marks blocks of heat protection, bare a metal finish. fire is
// how close the drives are, jet the soot of small thrusters.
Plate platingAt(vec3 p,vec3 n,vec2 q,vec3 along,vec3 down,vec3 size,bool ceramic,vec3 paint,float rough,float metal,float ao,float fire,float jet,Harm harm,float px){
  Plate s;
  float number=size.z,near=1.-smoothstep(.0015,.006,px),mid=1.-smoothstep(.006,.03,px);
  bool sheet=size.x>0.;
  float bare=smoothstep(.3,.6,metal);
  // Ageing in three sizes. The middle one is drawn out along the flow.
  float broad=wearCloud(p*vec3(.55,.8,.8)+number*3.1,px*.8);
  float film=wearCloud(p*vec3(1.1,8.,8.)+11.,px*7.);
  float fine=mix(wearNoise(p*vec3(61.,83.,83.)),.5,smoothstep(.004,.016,px));
  vec2 slope=vec2(0.);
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
    // Paint gives way along edges first, most where tools and grit reach.
    float bite=wearNoise(p*47.+number)*.62+wearNoise(p*131.)*.38;
    float reach=.5+.5*smoothstep(-.1,.75,n.x)+.35*(batch-.5);
    chips=smoothstep(.62,.7,bite+.17*exp(-d*85.)+.1*exp(-rim*42.)-.14+.1*(broad-.5))*reach;
    // Away from an edge only grit leaves a mark, and rarely.
    chips*=mix(.0,1.,exp(-min(d,rim)*70.))+.5*step(.79,bite);
    chips*=ceramic?.4:1.;
    chips*=1.-smoothstep(.006,.03,px)*.75;
  }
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
  scorch=clamp(max(scorch,jet*(.8+.6*(film-.5)))+harm.scorch*(.6+.6*broad),0.,1.);
  // First it yellows the paint, then the soot covers it.
  vec3 toast=c*mix(vec3(1.),vec3(.9,.76,.56),smoothstep(0.,.35,scorch));
  toast=mix(toast,vec3(.034,.031,.029),smoothstep(.22,1.,scorch)*.86);
  c=mix(c,toast,1.-bare);
  // Bare metal near the drives shows its temper instead.
  c=mix(c,c*temper(clamp(fire*1.1+.35*(film-.5)*fire+.7*harm.scorch,0.,1.)),bare);
  c=mix(c,vec3(.03,.028,.026),bare*smoothstep(.5,1.,max(jet,fire)*(.4+.9*film))*.6);

  vec3 primer=vec3(.21,.215,.15),alloy=vec3(.46,.46,.45);
  float through=clamp(max(chips,harm.torn),0.,1.)*(1.-bare);
  vec3 under=ceramic?vec3(.36,.34,.31):mix(primer,alloy,smoothstep(.35,.8,through+.5*(fine-.5)));
  c=mix(c,under*(1.-.6*scorch),through*.85);
  c=mix(c,vec3(.17,.17,.168),screw*.6*(1.-bare));
  c*=1.-.86*cut;

  s.metal=mix(metal,ceramic?0.:.75,through*smoothstep(.35,.8,through));
  s.metal*=1.-.6*grime*(1.-.5*bare)-.35*scorch*(1.-bare);
  s.rough=rough+.15*(broad-.5)+.1*(film-.5)+.07*(batch-.5)+.06*(fine-.5);
  s.rough+=.22*grime+.3*smoothstep(.2,.8,scorch)-.1*through+.1*streak;
  s.rough=clamp(ceramic?max(.5,s.rough):s.rough,.13,.95);
  s.ao=ao*(1.-.5*cut)*(1.-.12*grime);
  s.albedo=clamp(c,0.,.9);
  // Handling and hail leave shallow dents, a hit deep ones.
  if(harm.dent>0.){
    vec3 k=p*2.7;float e=.06;
    float h=wearNoise(k);
    slope+=harm.dent*.55*vec2(wearNoise(k+along*e)-h,wearNoise(k+down*e)-h)/e;
  }
  s.bump=-(along*slope.x+down*slope.y)-(vec3(fine,film,broad)-.5)*.018;
  s.bump-=n*dot(s.bump,n);
  return s;
}
`
