import { cellsGLSL } from './cells.ts'

/** What a kind of bare ground adds where it lies. */
export const driedGLSL = `
struct Dried{
  vec3 tone;   // times the colour of the clay
  vec2 lean;   // minus the slope
  float open;  // light of the sky that gets there
  float lit;   // and of the sun
  float whole; // share of clay that no sand hides
};
`

/** Ground of dry country. Fine clay settles where water stood and dried away.
 * It shrinks and splits: thick clay into large plates between deep cracks, a
 * thin skin into small chips that curl up at the rim. Every plate splits again,
 * and its cracks end at the older ones. Needs `swell` and `landed` of ground.ts. */
export const desertGLSL =
  cellsGLSL +
  driedGLSL +
  `
/** Share of clay that dried here, and of sand that the wind laid. Guesses, until
 * the survey tells both. */
float panned(float arid,float grade,float crest,float slow){
  return smoothstep(.3,.8,arid)*(1.-smoothstep(.0015,.009,grade))*smoothstep(.25,-.15,crest)*smoothstep(.36,.58,slow);
}
float drifted(float arid,float pan,float slow){return sat(arid*smoothstep(.3,.55,slow));}
/** Clay is paler than the soil around it, for salt and lime dried with it. */
vec3 clayOf(vec3 soil){float m=dot(soil,vec3(.35,.5,.15));return mix(soil,vec3(1.08,1.,.88)*m,.45)*1.08;}
/** thick: 0 no clay, 1 a deep bed of it. footing: width of a pixel in metres. */
Dried driedAt(vec2 p,float thick,float footing,vec3 v,vec3 sun){
  Dried o=Dried(vec3(1.),vec2(0.),1.,1.,0.);
  vec4 slow=swell(p/23.+4.1),mid=vec4(0.),small=vec4(0.),bent=vec4(0.);
  if(footing<1.5)mid=(1.-smoothstep(.7,1.5,footing))*swell(p/3.1+9.3);
  // Cracks bend a little on their way.
  if(footing<.4)bent=(1.-smoothstep(.2,.4,footing))*swell(p/1.07+6.1);
  if(footing<.2)small=(1.-smoothstep(.1,.2,footing))*swell(p/.47+1.7);
  vec2 q=p+.6*mid.xy+.24*bent.xy+.11*small.xy;
  // Crumbs break from the brim, so no edge is a clean cut.
  float rough=0.;
  if(footing<.03){vec4 a=swell(p/.075+2.7);rough+=.011*a.x*(1.-smoothstep(.01,.03,footing));}
  if(footing<.008){vec4 a=swell(p/.019+5.9);rough+=.0045*a.x*(1.-smoothstep(.003,.008,footing));}
  float seep=thick+.35*slow.x+.16*mid.y;
  o.whole=smoothstep(.12,.34,seep);
  if(o.whole<=0.)return o;
  // How far each size of crack is open. Thin clay cannot carry large plates.
  float deep=smoothstep(.3,.95,seep),curls=smoothstep(.05,.3,slow.y+.3*mid.x)*(1.-.7*deep);
  float dust=smoothstep(.12,.42,-slow.y+.5*mid.x)*(1.-.5*deep);
  uint key=77u+uint(landed);
  float size=16.,shade=1.;
  float inside=0.;
  float sky=1.,lit=1.,top=1.; // top: not inside an older crack
  for(int k=0;k<4;k++){
    // Cracks fade before they are too fine to see.
    float fades=1.-smoothstep(.14,.28,footing/size);
    if(fades<=0.)break;
    Cell c=cellAt((k==0?p+4.5*slow.xy+1.9*mid.xy+.5*bent.xy:q)/size,key,k==0?.8:.86);
    key=c.key;
    vec2 own=pairOf(mixed(key+9u));
    float edge=c.edge*size+rough*(k==3?.3:k==2?.6:1.);
    float half_=k==0?mix(.004,.05,deep):k==1?mix(.0025,.021,deep):k==2?mix(.0024,.0052,deep):.0011;
    // Each stretch opens as far as it can, and the youngest have only begun.
    half_*=(.55+.9*fract(own.x*7.3))*clamp(1.+.9*small.y+.5*mid.y,.35,1.45);
    if(k==2)half_*=smoothstep(.0,.35,own.y+.25-.2*deep+curls);
    if(k==3)half_*=smoothstep(.6,.95,own.y+.4*mid.x+.6*small.x);
    float down=min(half_*7.,k==0?.35:k==1?.11:.028)*(1.-.85*dust);
    float soft=.5*footing+.0004;
    float within=(1.-smoothstep(-soft,soft,edge-half_))*min(1.,2.*half_/footing)*top*fades;
    if(within>0.&&half_>0.){
      vec2 to=vec2(.7,.3);
      // Closer than a few pixels to a crack its walls can be told apart.
      if(half_>footing)to=intoCrack(edge,half_,down,c.out_,v,sun);
      float dark=exp(-.42*to.x*down/half_);
      shade*=1.-.5*within*to.x;inside=max(inside,within);
      sky*=mix(1.,dark,within);
      lit*=mix(1.,to.y,within);
    }
    // The rim is worn round, and where the skin is thin it curls up.
    float seen=1.-smoothstep(.06,.3,footing/size);
    if(seen>0.&&k>0){
      float past=max(0.,edge-half_),round_=(k==1?.013:.005)*(1.+own.x);
      o.lean+=seen*(1.-within)*c.out_*(k==3?.1:.55)*smoothstep(0.,.002,half_)*exp(-past/round_);
      float lift=k==1?.1:k==2?.42*curls:0.;
      o.lean-=seen*(1.-within)*c.out_*lift*exp(-past/(.2*size));
      o.lean+=seen*(own-.5)*(k==1?.09:k==2?.07+.12*curls:.05);
      shade*=1.+seen*(k==1?.16:.1)*(own.y-.5);
      // Rims dry first and are paler.
      shade*=1.+seen*(k==3?.02:.07)*exp(-past/(.12*size));
    }
    top*=1.-within;
    size=k==0?.82:k==1?.27:.085;
  }
  // Tiny pits and crumbs, and stains that water left as it shrank.
  float s=1.-smoothstep(.2,.7,footing/.021);
  if(s>0.){vec4 g=swell(p/.021);o.lean-=s*.10*g.zw;shade*=1.+.1*s*g.y;}
  s=1.-smoothstep(.2,.7,footing/.0052);
  if(s>0.){vec4 g=swell(p/.0052+3.3);o.lean-=s*.13*g.zw;shade*=1.+.16*s*g.y;}
  // The last water shrank to its lowest part and left a line wherever it
  // stood for a while. Silt that streams brought lies in darker tongues.
  vec4 lake=swell(p/690.+2.3),arm=swell(p/171.+8.7);
  vec2 drawn=p+34.*arm.xy+9.*slow.xy;
  vec4 silt=swell(drawn/vec2(118.,71.)+5.2);
  float level_=lake.x+.33*arm.x+.07*slow.x+.02*mid.x;
  float rings=0.;
  for(int k=0;k<2;k++){
    float wave=k==0?.115:.031,at=level_/wave+(k==0?0.:1.7*arm.y);
    // Too narrow to see: no line at all, or it would flicker.
    float seen=1.-smoothstep(.1,.4,footing/(k==0?60.:16.));
    float f=fract(at);
    rings+=seen*(k==0?1.:.5)*(smoothstep(0.,.75,f)*(1.-smoothstep(.75,1.,f))-.5);
  }
  float dark=smoothstep(-.02,.3,silt.x+.5*lake.y+.12*slow.y);
  shade*=1.+.12*rings-.23*dark+.08*slow.y+.07*mid.y;
  float salt=smoothstep(.02,.3,.75*level_-.35*dark+.22*silt.y+.3*slow.x+.12*mid.y-.1*small.x)*smoothstep(.5,1.,thick);
  o.tone=shade*mix(vec3(1.),vec3(1.15,1.19,1.25),salt);
  // Below the pale crust the clay is damp and brown.
  o.tone*=mix(vec3(1.),vec3(1.12,.94,.76),inside);
  o.open=sky;o.lit=lit;
  return o;
}
/** Where wind has carried the sand away and left the stones: a floor of angular
 * pieces, close together, darkened by the coat that ages on them. tone is times
 * the colour of the stone, whole the share under stones. */
Dried pavedAt(vec2 p,float close_,float footing){
  Dried o=Dried(vec3(1.),vec2(0.),1.,1.,0.);
  vec4 slow=swell(p/9.7+7.3),mid=swell(p/1.3+2.9),small=swell(p/.17+8.1);
  float many=close_*(.72+.9*slow.x+.5*mid.x),far=0.;
  vec2 q=p+.03*small.xy;
  float size=.13;
  for(int k=0;k<4;k++){
    float share=k==0?.10:k==1?.3:k==2?.62:.75;
    float seen=1.-smoothstep(.12,.45,footing/size);
    float part=sat(many*share*1.25);
    // What is too small to see one by one still covers its share.
    o.tone=mix(o.tone,mix(o.tone,vec3(.86),1.-o.whole),part*(1.-seen));
    far=part*(1.-seen)*(1.-o.whole)*.72;
    if(seen>0.&&o.whole<1.){
      Cell c=cellAt((k==1?oblique*q:q)/size+float(k)*13.7,uint(k)*911u+5u+uint(landed),.95);
      vec2 way=k==1?c.out_*oblique:c.out_;
      vec2 own=pairOf(mixed(c.key+3u)),two=pairOf(mixed(c.key+4u));
      float rim=.03+.13*two.x,soft=.6*footing/size+.012;
      float on=smoothstep(rim-soft,rim+soft,c.edge)*smoothstep(-.06,.06,part-own.x)*seen*(1.-o.whole);
      float past=(c.edge-rim)/(.10+.16*two.y);
      o.lean+=on*((two-.5)*.5+way*.95*exp(-max(0.,past)*2.2)+small.zw*.05);
      // Most have the dark coat, some lie freshly turned.
      vec3 hue=mix(vec3(.62,.55,.5),vec3(1.25,1.13,1.),smoothstep(.25,1.,own.y));
      hue*=mix(vec3(1.06,.98,.9),vec3(.96,1.,1.04),two.x)*(.8+.4*two.y);
      o.tone=mix(o.tone,hue*(.72+.28*smoothstep(0.,1.,past)),on);
      // Sand in the gaps beside a stone lies in its shade.
      o.open*=1.-.45*seen*(1.-on)*smoothstep(-.06,.06,part-own.x)*(1.-smoothstep(0.,rim+.02,abs(c.edge-rim)));
      o.whole+=on;
    }
    o.whole=sat(o.whole+far);
    size*=k==0?.42:k==1?.45:.42;
  }
  return o;
}
`
