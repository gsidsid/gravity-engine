import { cellsGLSL } from './cells.ts'
import { reliefGLSL } from './pieces.ts'

/** Ground of dry country. Fine clay settles where water stood and dried away.
 * It shrinks and splits: thick clay into large plates between deep cracks, a
 * thin skin into small chips that curl up at the rim. Every plate splits again,
 * and its cracks end at the older ones. Needs `swell` and `sown` of ground.ts. */
export const desertGLSL =
  cellsGLSL +
  reliefGLSL +
  `
/** Share of clay that dried here, and of sand that the wind laid. Guesses, until
 * the survey tells both. */
float panned(float arid,float grade,float crest,float slow){
  return smoothstep(.3,.8,arid)*(1.-smoothstep(.0015,.009,grade))*smoothstep(.25,-.15,crest)*smoothstep(.36,.58,slow);
}
float drifted(float arid,float pan,float slow){return sat(arid*smoothstep(.3,.55,slow));}
/** Clay is paler than the soil around it, for salt and lime dried with it. */
vec3 clayOf(vec3 soil){float m=dot(soil,vec3(.35,.5,.15));return mix(soil,vec3(1.08,1.,.88)*m,.45)*1.08;}
/** Salt that dries out of a lake grows into a hard white crust. It has no room,
 * so its plates push each other up into ridges, and buds of salt cover them. */
Bed saltAt(vec2 p,float footing,vec3 v,vec3 sun){
  Bed o=level();
  vec4 mid=swell(p/2.3+31.),small=vec4(0.);
  if(footing<.12)small=(1.-smoothstep(.06,.12,footing))*swell(p/.29+3.);
  float size=1.9,seen=1.-smoothstep(.03,.07,footing/size);
  o.tone*=1.+.1*mid.x+.1*small.x;o.rough=.55;
  o.lean-=.05*small.zw;
  float ridge=0.;
  if(seen>0.){
    Cell c=cellAt((p+.5*mid.xy+.12*small.xy)/size,91u+sown,.9);
    float e=c.edge*size+.03*small.y,wide=.05+.05*max(0.,mid.y+.4),tall=.055*(.45+1.1*fract(float(c.key&255u)*.137))*(1.+.8*small.x);
    ridge=exp(-e*e/(wide*wide));
    o.lean-=seen*c.out_*2.*e/(wide*wide)*tall*ridge*.6;
    float toward=dot(sun.xz,c.out_)/max(.1,sun.y);
    // It shades the plate behind it.
    o.lit*=1.-.8*seen*smoothstep(.7,1.2,tall*max(0.,toward)/(e+.5*wide))*(1.-ridge);
    o.tone*=1.+seen*(.12*ridge-.1*exp(-pow((e-2.*wide)/wide,2.)));
  }
  // Buds, thick on the ridges and thin on the plates.
  Bed buds=level();vec2 left_=vec2(1.);
  float many=.35+.65*ridge+.5*small.y;
  strewPieces(p,Pieces(.046,.75*many*many,.42,.3,.1,.72),21u,footing,v,sun,buds,left_);
  strewPieces(oblique*p,Pieces(.0185,many,.45,.3,.1,.7),22u,footing,v,sun,buds,left_);
  strewPieces(p+2.,Pieces(.0074,.95,.45,.3,.1,.65),23u,footing,v,sun,buds,left_);
  o.lit*=left_.x;o.open*=left_.y;
  buds.tone=mix(buds.tone,vec3(1.04),.4);
  return laid(o,buds);
}
/** thick: 0 no clay, 1 a deep bed of it. footing: width of a pixel in metres. */
Bed driedAt(vec2 p,float thick,float footing,vec3 v,vec3 sun){
  Bed o=level();
  vec4 slow=swell(p/23.+4.1),mid=vec4(0.),small=vec4(0.),bent=vec4(0.);
  if(footing<1.5)mid=(1.-smoothstep(.7,1.5,footing))*swell(p/3.1+9.3);
  // Cracks bend a little on their way.
  if(footing<.4)bent=(1.-smoothstep(.2,.4,footing))*swell(p/1.07+6.1);
  if(footing<.2)small=(1.-smoothstep(.1,.2,footing))*swell(p/.47+1.7);
  vec2 q=p+.6*mid.xy+.24*bent.xy+.11*small.xy;
  // Crumbs break from the brim, so no edge is a clean cut.
  float rough=0.;
  vec4 chip=vec4(0.),grit=vec4(0.);
  if(footing<.03){chip=(1.-smoothstep(.01,.03,footing))*swell(p/.075+2.7);rough+=.021*chip.x;}
  if(footing<.008){grit=(1.-smoothstep(.003,.008,footing))*swell(p/.019+5.9);rough+=.0085*grit.x;}
  // Clods break out of it at corners.
  rough+=.06*(abs(small.y)-.12)+.03*abs(chip.y);
  float seep=thick+.35*slow.x+.16*mid.y;
  o.whole=smoothstep(.12,.34,seep);
  if(o.whole<=0.)return o;
  // How far each size of crack is open. Thin clay cannot carry large plates.
  float deep=smoothstep(.3,.95,seep),curls=smoothstep(.05,.3,slow.y+.3*mid.x)*(1.-.7*deep);
  float dust=smoothstep(.12,.42,-slow.y+.5*mid.x)*(1.-.5*deep);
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
  float salt=smoothstep(.02,.3,.75*level_-.35*dark+.22*silt.y+.3*slow.x+.12*mid.y-.1*small.x)*smoothstep(.5,1.,thick);
  float crust=smoothstep(.45,.8,salt+.2*small.x);
  // Where sand blows over the clay it has filled the cracks first.
  float filled=1.-smoothstep(.45,1.,seep+.2*small.y);
  // Old pans: wind and rain wore the plates to low cushions, and sand lies in
  // the wide cracks between them.
  float worn=smoothstep(.02,.24,-slow.x+.35*mid.x)*smoothstep(.3,.7,seep);
  uint key=77u+sown;
  float size=16.,shade=1.;
  float inside=0.,gap=0.;
  float sky=1.,lit=1.,top=1.; // top: not inside an older crack
  // Nothing shows of the clay under a thick crust.
  if(crust<.99)for(int k=0;k<5;k++){
    // Cracks fade before they are too fine to see, all plates of an order
    // together. Then the land is as much darker as they were.
    float usual=k==0?16.:k==1?.62:k==2?.19:k==3?.06:.02,fades=1.-smoothstep(.06,.16,footing/usual);
    shade*=1.-(k==1?.13+.05*worn:k==2?.05:0.)*(1.-fades);
    if(fades<=0.){if(k==1)shade*=.95;break;}
    Cell c=cellAt((k==0?p+4.5*slow.xy+1.9*mid.xy+.7*bent.xy+.3*small.xy:q)/size,key,k==0?.8:.95);
    key=c.key;
    vec2 own=pairOf(mixed(key+9u)),next=pairOf(mixed(c.other+9u)),kind=pairOf(mixed(key+5u));
    // Brims crumble a lot in one place and hardly in the next.
    float edge=c.edge*size+rough*min(1.,size*(k==1?1.5:3.5))*(.35+1.5*sat(.5+1.6*small.x));
    float half_=k==0?mix(.003,.034,deep):k==1?mix(.003,.024,deep):k==2?mix(.0026,.0095,deep)*min(1.,size*4.):k==3?.0013:.00045;
    // A crack gapes, narrows and gapes again on its way, and the young ones
    // end inside a plate.
    float runs=1.7*small.y+.9*bent.x+1.1*mid.y;
    half_*=(.45+1.1*fract(own.x*7.3))*clamp(.95+runs,.2,2.1);
    if(k==0)half_*=smoothstep(-.25,.2,mid.x+.5*bent.y);
    // How far this plate has parted from the others at all.
    float parted=k==2?smoothstep(-.1,.12,own.y-.06-.1*deep+.5*curls):1.;
    half_*=1.+worn*(k==1?1.1:-.45);
    if(k==2){parted*=smoothstep(-.45,-.2,small.x+.4*own.x);half_*=parted;}
    if(k==3)half_*=smoothstep(.3,.6,own.y+.4*mid.x+1.*small.x);
    if(k==4)half_*=smoothstep(.5,.8,own.y+.6*bent.y+1.2*small.y);
    float down=min(half_*7.,k==0?.3:k==1?.11:k==2?.035:.01)*(1.-.85*dust)*(1.-.93*filled)*(1.-.6*worn);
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
    float seen=fades*(1.-smoothstep(.05,.2,footing/usual));
    if(seen>0.&&k>0&&k<4){
      float past=max(0.,edge-half_),open_=smoothstep(0.,.002,half_),flat_=1.-within;
      float round_=(k==1?.017+.05*worn:.006)*(.4+1.7*own.x);
      o.lean+=seen*flat_*c.out_*(k==3?.1:.55+.5*worn)*open_*exp(-past/round_);
      // Every plate settled on its own: some high, some sunk, most askew. Thin
      // ones curl, one side more than the others.
      float reach=k==1?.03*(1.-.4*deep):k==2?.013:.003,uneven=min(1.,size*(k==1?1.6:5.));
      vec2 askew=(own-.5)*(k==1?.16:k==2?.24:.1)*(.35+1.3*kind.y);
      o.lean+=seen*parted*askew;
      float turn_=6.2832*kind.x,most=sat(.35+dot(c.out_,vec2(cos(turn_),sin(turn_))));
      float lift=k==1?.16*most*own.y:k==2?(.1+.75*curls)*most*smoothstep(.25,.9,kind.y):0.;
      o.lean-=seen*flat_*open_*c.out_*lift*exp(-past/(.22*size));
      // What stands higher across the crack, or lies between here and the sun,
      // keeps the light off. Where a plate broke away there is a hollow.
      float lost=k==2&&own.x<.055+.1*curls?parted:0.;
      float high=uneven*reach*(next.y-own.y)+lift*.12*size+.02*lost+(k==1?.003:.001);
      float toward=dot(sun.xz,c.out_)/max(.1,sun.y);
      float shaded=smoothstep(.7,1.2,high*max(0.,toward)/(past+.0008+footing));
      lit*=1.-.88*seen*shaded*flat_*max(open_,lost);
      sky*=1.-.4*seen*flat_*open_*smoothstep(0.,.02,high)*exp(-past/(.012+.6*max(0.,high)));
      // Its brim is ragged and falls away to the damp clay below.
      lost*=smoothstep(-soft,soft,past-.003);
      o.lean-=seen*lost*c.out_*1.3*exp(-past/.006);
      gap=max(gap,lost*seen*top*flat_);
      shade*=1.+seen*parted*(k==1?.24:k==2?.22:.08)*(kind.y-.5);
      // Rims dry first and are paler.
      shade*=1.+seen*(k==3?.02:.08*own.x)*exp(-past/(.12*size));
    }
    top*=1.-within;
    // Each plate breaks up in its own way: slabs that stay whole beside heaps
    // of small ones. A size holds for a whole plate, or its cells would shear.
    size=k==0?mix(.36,1.1,sat(.2+.8*kind.x)):size*(k==1?mix(.14,.55,kind.y*kind.y+.08):k==2?mix(.2,.45,kind.x):.33);
    size=max(size,.012);
  }
  // The skin of a plate weathers: it is lumpy, and thin sheets of it flake off
  // and leave a low step, with fresh and darker clay below.
  if(footing<.03){
    float seen=1.-smoothstep(.01,.03,footing);
    vec4 sheet=(1.-smoothstep(.02,.05,footing))*swell(p/vec2(.31,.23)+bent.xy+11.3);
    float at=sheet.x+.34*chip.x+.12*grit.x-.1-.25*slow.y;
    // Metres to the step, by how fast the noise changes.
    vec2 rise=sheet.zw/vec2(.31,.23)+.34*chip.zw/.075+.12*grit.zw/.019;
    float fast=max(1.5,length(rise)),far=at/fast,wide=max(.0022,1.2*footing);
    float step_=exp(-far*far/(wide*wide));
    float gone=smoothstep(-wide,wide,far)*seen;
    o.lean-=seen*step_*.62*min(1.,.0022/wide)*rise/fast;
    float back=dot(sun.xz,rise)/fast/max(.1,sun.y);
    lit*=1.-.7*seen*smoothstep(.2,.9,back)*step_;
    shade*=1.-.11*gone+.05*seen*chip.y;
    o.lean-=seen*(.085+.05*gone)*chip.zw+.11*(1.-.4*gone)*grit.zw;
  }
  // Tiny pits and crumbs, and stains that water left as it shrank.
  float s=1.-smoothstep(.2,.7,footing/.021);
  if(s>0.){vec4 g=swell(p/.021);o.lean-=s*.10*g.zw;shade*=1.+.1*s*g.y;}
  s=1.-smoothstep(.2,.7,footing/.0052);
  if(s>0.){vec4 g=swell(p/.0052+3.3);o.lean-=s*.13*g.zw;shade*=1.+.16*s*g.y;}
  shade*=1.+.12*rings-.23*dark+.14*slow.y+.15*mid.y+.12*bent.x;
  o.tone=shade*mix(vec3(1.),vec3(1.15,1.19,1.25),salt);
  // Below the pale crust the clay is damp and brown.
  o.tone*=mix(vec3(1.),mix(vec3(1.,.93,.84),vec3(1.02,.96,.86),max(filled,.8*worn)),inside);
  o.tone*=1.-.2*gap;o.lean*=1.-.5*gap;
  o.open=sky;o.lit=lit;
  float covered=o.whole;
  if(footing<.006&&crust<.99){
    // Crumbs that broke off lie about, most of them along the cracks.
    Bed bits=level();vec2 left_=vec2(1.);
    float many=max(.9*gap,smoothstep(.1,.45,.5*mid.y+small.x+.22));
    strewPieces(p,Pieces(.034,.3*many,.4,1.,.3,.2),31u,footing,v,sun,bits,left_);
    strewPieces(oblique*p,Pieces(.0125,.55*many,.42,1.,.3,.2),32u,footing,v,sun,bits,left_);
    strewPieces(p+5.,Pieces(.0048,.75*many,.45,.9,.3,.2),33u,footing,v,sun,bits,left_);
    bits.whole*=1.-inside;o.lit*=mix(left_.x,1.,inside);o.open*=mix(left_.y,1.,inside);
    o=laid(o,bits);
  }
  if(crust>0.){Bed c=saltAt(p,footing,v,sun);c.whole=crust;c.tone*=vec3(1.17,1.21,1.27);o=laid(o,c);}
  o.whole=covered;
  return o;
}
/** Sand at arm's length: it lies in small waves, and coarse grains stay on top. */
Bed sandAt(vec2 p,float footing,vec3 v,vec3 sun){
  Bed o=level();
  float size=.083;
  for(int k=0;k<3;k++){
    float seen=1.-smoothstep(.15,.45,footing/size);
    if(seen<=0.)break;
    vec4 s=swell((k==1?oblique*p:p)/size+float(k)*5.3);
    if(k==1)s.zw=s.zw*oblique;
    o.lean-=seen*(k==0?.05:k==1?.07:.13)*s.zw;o.tone*=1.+seen*(k==2?.24:.08)*s.y;
    size*=k==0?.27:.16;
  }
  Bed bits=level();vec2 left_=vec2(1.);
  strewPieces(p,Pieces(.0125,.16,.5,.6,.7,.3),41u+sown,footing,v,sun,bits,left_);
  strewPieces(oblique*p,Pieces(.0052,.5,.5,.5,.7,.3),42u+sown,footing,v,sun,bits,left_);
  o.lit*=left_.x;o.open*=left_.y;
  return laid(o,bits);
}
/** Where wind has carried the sand away and left the stones: a floor of angular
 * pieces, close together, darkened by the coat that ages on them. tone is times
 * the colour of the stone. left_: light that the stones leave to the sand. */
Bed pavedAt(vec2 p,float close_,float footing,vec3 v,vec3 sun,out vec2 left_){
  Bed o=level();left_=vec2(1.);
  vec4 slow=swell(p/9.7+7.3),mid=vec4(0.);
  if(footing<.6)mid=(1.-smoothstep(.3,.6,footing))*swell(p/1.3+2.9);
  float many=close_*sat(.95+1.2*slow.x+.8*mid.x);
  strewPieces(p,Pieces(.26,.1*many,.3,1.,.6,.25),3u+sown,footing,v,sun,o,left_);
  strewPieces(oblique*p,Pieces(.115,.42*many,.33,1.,.6,.25),4u+sown,footing,v,sun,o,left_);
  strewPieces(p+3.,Pieces(.049,.9*many,.36,1.,.6,.25),5u+sown,footing,v,sun,o,left_);
  strewPieces(oblique*p+7.,Pieces(.021,many,.4,1.,.55,.25),6u+sown,footing,v,sun,o,left_);
  strewPieces(p+1.3,Pieces(.0088,many,.45,.8,.5,.25),7u+sown,footing,v,sun,o,left_);
  strewPieces(oblique*p+1.9,Pieces(.004,many,.45,.7,.5,.25),8u+sown,footing,v,sun,o,left_);
  return o;
}
`
