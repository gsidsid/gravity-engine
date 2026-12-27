/** Young volcanic ground. Runny lava froze as smooth lobes with ropes on them,
 * and where it ran on under its skin that broke into sharp blocks. Cinders and
 * ash lie loose. A thick flow shrank into columns as it cooled, which show in
 * its walls. Needs `strewPieces` of pieces.ts, cells.ts, and `swell` and
 * `oblique` of ground.ts. Lengths are metres. */
export const volcanicGLSL = `
/** Noise at every size from \`size\` down that a pixel still shows, folded into
 * sharp backs. Height, then the slope. */
vec3 brokenAt(vec2 p,float size,float finest,float falls,float footing){
  vec3 sum=vec3(0.);float share=1.;mat2 turn=mat2(1.);
  for(int k=0;k<11;k++){
    float seen=1.-smoothstep(.15,.45,footing/size);
    if(seen<=0.||size<finest)break;
    vec4 s=swell(p/size+float(k)*7.7);
    float h=s.x+.35*s.y,e=sqrt(h*h+.0016);
    sum+=seen*share*vec3(.16-e,-h/e*s.zw*turn);
    p=oblique*p;turn=oblique*turn;share*=falls;size*=.41;
  }
  return sum;
}
/** A tongue of lava and the ones around it. The later ones lie on top. */
struct Lobe{float rim;vec2 out_;vec2 in_;uint key;float under;};
Lobe lobeAt(vec2 q,vec2 flow,uint key,float ragged){
  vec2 i=floor(q),f=q-i;ivec2 c=ivec2(i);
  Lobe o=Lobe(-1.,vec2(0.),vec2(0.),0u,1.);
  uint best=0u;
  for(int k=0;k<9;k++){
    ivec2 cell=ivec2(k%3-1,k/3-1);
    uint h=keyOf(c+cell,key);
    vec2 a=pairOf(h),b=pairOf(mixed(h+3u));
    vec2 d=f-vec2(cell)-.5-.66*(a-.5);
    float bend=1.5*(b.x-.5);
    vec2 way=normalize(flow+bend*vec2(-flow.y,flow.x));
    vec2 u=vec2(dot(d,way),dot(d,vec2(-way.y,way.x)));
    // Broad in front, and it bends on its way.
    u.y+=.35*(b.y-.5)*u.x*u.x*2.;
    vec2 half_=vec2(.62+.24*b.y,.34+.17*b.x)*(1.+.22*u.x);
    vec2 e=u/half_;
    float r=length(e),in_=1.-r+ragged*(.5+a.x);
    if(in_>0.&&h>best){
      // What the last winner showed is hidden now.
      best=h;vec2 g=e/half_/max(r,.05);
      o.rim=in_*half_.y;o.out_=way*g.x+vec2(-way.y,way.x)*g.y;o.out_/=max(.01,length(o.out_));o.in_=u;o.key=h;
    }
  }
  // Shade at the foot of those that lie higher.
  for(int k=0;k<9;k++){
    ivec2 cell=ivec2(k%3-1,k/3-1);
    uint h=keyOf(c+cell,key);
    if(h<=best)continue;
    vec2 a=pairOf(h),b=pairOf(mixed(h+3u));
    vec2 d=f-vec2(cell)-.5-.66*(a-.5);
    vec2 way=normalize(flow+1.5*(b.x-.5)*vec2(-flow.y,flow.x));
    vec2 u=vec2(dot(d,way),dot(d,vec2(-way.y,way.x)));
    u.y+=.35*(b.y-.5)*u.x*u.x*2.;
    vec2 half_=vec2(.62+.24*b.y,.34+.17*b.x)*(1.+.22*u.x);
    float gap=(length(u/half_)-1.-ragged*(.5+a.x))*half_.y;
    o.under*=smoothstep(-.02,.13,gap)*.75+.25;
  }
  return o;
}
/** Smooth lava. Tongue flowed over tongue. Each swelled like a cushion, and its
 * skin wrinkled into ropes where it was held back in front. */
Bed ropyAt(vec2 p,float footing,vec3 v,vec3 sun){
  Bed o=level();o.whole=1.;o.rough=.62;
  vec4 slow=swell(p/29.+3.3),mid=vec4(0.),small=vec4(0.);
  if(footing<1.2)mid=(1.-smoothstep(.6,1.2,footing))*swell(p/5.3+8.1);
  if(footing<.3)small=(1.-smoothstep(.12,.3,footing))*swell(p/.83+2.7);
  float turn=5.*slow.x+1.6*mid.x;
  vec2 flow=vec2(cos(turn),sin(turn));
  // Glassy black where it is young, dull grey where the skin has gone.
  vec4 far_=swell(p/131.+5.7);
  o.tone*=(1.+.38*far_.x+.3*slow.y+.22*mid.y)*mix(1.,.72,smoothstep(.02,.2,far_.y+.5*slow.x));
  o.lean-=.16*mid.zw+.15*slow.zw+.09*far_.zw;
  for(int k=0;k<3;k++){
    float size=k==0?7.9:k==1?2.7:.86;
    // From the air a field of tongues runs together, with a trace of the largest.
    float seen=k==0?1.-.6*smoothstep(.015,.06,footing/size)-.4*smoothstep(.1,.25,footing/size):1.-smoothstep(.06,.2,footing/size);
    if(seen<=0.)break;
    // Small toes broke out only here and there.
    float some=k==2?smoothstep(.0,.13,small.y+.8*mid.y-.04):k==1?smoothstep(-.34,-.2,mid.y+.5*slow.y):.25+.75*smoothstep(-.3,.05,slow.x+.4*mid.y);
    if(some<=0.)continue;
    vec2 q=(p+.5*size*(k==0?mid.xy:small.xy))/size;
    float ragged=.5*small.x+(footing<.06?.12*swell(p/.21+4.4).x:0.);
    Lobe b=lobeAt(k==1?oblique*q:q,k==1?oblique*flow:flow,177u+uint(k)+sown,ragged*(k==0?.35:.5));
    if(k==1){b.out_=b.out_*oblique;}
    seen*=some;
    vec2 own=pairOf(mixed(b.key+5u));
    float e=b.rim*size;
    if(b.rim>0.){
      float wide=(k==0?.55:k==1?.3:.13)*(.6+.8*own.x);
      o.lean=mix(o.lean,o.lean*.5+b.out_*1.25*exp(-e/wide)+(own-.5)*.22,seen);
      o.tone*=1.+seen*.4*(own.y-.5);
      o.open*=mix(1.,.72+.28*smoothstep(0.,.5*wide,e),seen);
    }else{
      o.open*=1.-.35*seen;
    }
    o.open*=mix(1.,b.under,seen);o.lit*=mix(1.,smoothstep(.25,.9,b.under),seen*.8);
    // Ropes hang in bows across the way it flowed, most of them in front.
    if(k>0&&footing<.06&&b.rim>0.){
      float wave=(k==1?.12:.062)*(.75+.6*own.y);
      float s=seen*(1.-smoothstep(.13,.4,footing/wave))*smoothstep(-.1,.35,b.in_.x+1.1*own.x-.5+.6*small.y)*smoothstep(.02,.1,b.rim)*step(.18,own.y);
      if(s>0.){
        vec2 u=b.in_*size;
        float bow=(k==1?.75:2.2)*(1.+own.x);
        float a=(u.x+bow*u.y*u.y+.16*small.x+.05*size*mid.x)/wave;
        a+=.35*swell(vec2(a*.31,u.y/(wave*5.))+own*9.).x;
        float f=fract(a)-.5;
        vec2 way=k==1?flow*1.:flow,side=vec2(-way.y,way.x),up=normalize(way+2.*bow*u.y*side);
        float tall=.55+.9*fract(floor(a)*.618+own.x);
        o.lean+=s*up*f*2.1*tall;
        float crease=smoothstep(.5,.28,abs(f));
        o.open*=mix(1.,.45+.55*crease,s*min(1.,tall));
        o.lit*=mix(1.,.6+.4*crease,s);
      }
    }
  }
  // Cooling cracks run on through many tongues, in short straight steps.
  if(footing<.12){
    float s=1.-smoothstep(.03,.12,footing);
    vec2 kink=footing<.06?.16*swell(p/.37+9.).xy:vec2(0.);
    vec4 w=swell((p+kink)/2.9+17.);
    // Where the noise is flat its lines close to rings, and a crack never does.
    float fast=length(w.zw)/2.9,off=abs(w.x)/max(.1,fast);
    float wide_=.013*smoothstep(-.05,.3,w.y+.6*mid.y)*smoothstep(.22,.4,fast);
    float in_=s*(1.-smoothstep(wide_*.6,wide_*1.2+.7*footing,off))*step(.001,wide_)*min(1.,2.5*wide_/footing);
    o.open*=1.-.85*in_;o.lit*=1.-.9*in_;
  }
  // Glassy skin, dented and full of bubbles, that flakes off here and there.
  if(footing<.05){
    vec3 b=brokenAt(p,.11,.004,.8,footing);
    float gone=smoothstep(.05,.3,small.y+.8*b.x+.25*mid.x);
    o.lean+=(.045+.1*gone)*b.yz*-1.;
    o.tone*=1.+(.35+.9*gone)*b.x-.12*gone;
    o.rough=mix(o.rough,.86,gone);
  }
  return o;
}
/** Blocky lava: a mass of torn clinker, all spines and holes, with loose lumps
 * of it on top. */
Bed blockyAt(vec2 p,float footing,vec3 v,vec3 sun){
  Bed o=level(),bits=level();vec2 left_=vec2(1.);
  vec4 slow=swell(p/17.+1.3);
  vec3 b=brokenAt(p,7.1,.004,.88,footing);
  o.lean=-.34*b.yz-.2*slow.zw;
  // Gaps between the lumps are deep and hold no light.
  float deep=smoothstep(-.42,.16,b.x);
  o.open=mix(.22,1.,deep);o.lit=mix(.3,1.,smoothstep(-.4,-.05,b.x));
  o.tone*=(1.+.3*slow.y)*mix(.72,1.18,deep);
  float many=sat(.72+.9*slow.x);
  strewPieces(p+3.,Pieces(.61,.5*many,.6,1.,.7,.35),63u+sown,footing,v,sun,bits,left_);
  strewPieces(oblique*p+7.,Pieces(.23,.7*many,.6,1.,.7,.3),64u+sown,footing,v,sun,bits,left_);
  strewPieces(p+1.3,Pieces(.092,.3+.5*many,.6,1.,.7,.3),65u+sown,footing,v,sun,bits,left_);
  strewPieces(oblique*p+1.9,Pieces(.037,.8,.6,1.,.7,.3),66u+sown,footing,v,sun,bits,left_);
  o.lit*=left_.x;o.open*=left_.y;
  vec3 f=brokenAt(oblique*p,.16,.004,.9,footing);
  bits.lean-=.2*f.yz*oblique;bits.tone*=(1.+1.1*f.x)*.95;
  // Some lumps were baked red, some are ash grey.
  vec4 kind=footing<.2?swell(p/.47+3.1):vec4(0.);
  vec3 hue=mix(vec3(1.),vec3(1.45,.88,.72),smoothstep(.14,.36,kind.x+.7*slow.y));
  hue=mix(hue,vec3(1.75,1.8,1.85),.7*smoothstep(.2,.34,kind.y));
  bits.tone*=hue;o.tone*=mix(vec3(1.),hue,.4);
  o=laid(o,bits);
  o.rough=.95;o.whole=1.;
  return o;
}
/** Cinders the size of nuts and peas over ash, sorted by how far they flew. */
Bed cinderAt(vec2 p,float coarse,float footing,vec3 v,vec3 sun){
  Bed o=level(),under=level();vec2 left_=vec2(1.);
  vec4 mid=vec4(0.);
  if(footing<.7)mid=(1.-smoothstep(.35,.7,footing))*swell(p/1.7+6.1);
  float many=sat(coarse+.7*mid.x);
  // Bombs that flew as lava and landed as stones.
  strewPieces(oblique*p+7.,Pieces(1.9,.014*many*many,.7,1.,.5,.2),68u+sown,footing,v,sun,o,left_);
  strewPieces(p+11.,Pieces(.8,.02*many,.7,1.,.5,.2),69u+sown,footing,v,sun,o,left_);
  strewPieces(p+3.,Pieces(.36,.012*many,.7,1.,.5,.2),70u+sown,footing,v,sun,o,left_);
  strewPieces(p,Pieces(.19,.035*many,.6,1.,.5,.2),71u+sown,footing,v,sun,o,left_);
  strewPieces(oblique*p,Pieces(.055,.5*many*many,.6,.9,.6,.25),72u+sown,footing,v,sun,o,left_);
  strewPieces(p+5.,Pieces(.024,.3+.65*many,.6,.9,.6,.25),73u+sown,footing,v,sun,o,left_);
  strewPieces(oblique*p+2.,Pieces(.0105,.92,.6,.8,.6,.25),74u+sown,footing,v,sun,o,left_);
  strewPieces(p+9.,Pieces(.0047,.95,.6,.8,.6,.25),75u+sown,footing,v,sun,o,left_);
  under.lit=left_.x;under.open=left_.y;under.tone*=.62;
  if(footing<.02){vec3 b=brokenAt(p,.03,.002,.9,footing);under.lean-=.12*b.yz;under.tone*=1.+b.x;}
  vec4 kind=footing<.05?swell(p/.031+3.1):vec4(0.);
  o.tone*=mix(vec3(1.05),vec3(1.7,.95,.75),(1.-smoothstep(.01,.05,footing))*smoothstep(.12,.3,kind.x));
  o=laid(under,o);
  o.lean-=.05*mid.zw;o.tone*=1.+.12*mid.y;o.rough=.95;o.whole=1.;
  return o;
}
/** What rain and sliding draw on a slope of loose cinders: rills, chutes and
 * tongues of coarser stuff, all of them down the slope. Noise is averaged along
 * the way down, so the lines turn with the slope and have no seams.
 * x: how high, -1 to 1, yz: its slope. down: slope downhill, rise over run. */
vec3 rillsAt(vec2 p,vec2 down,float footing){
  float steep=length(down),some=smoothstep(.1,.36,steep);
  vec3 sum=vec3(0.);
  if(some<=0.)return sum;
  vec2 way=down/steep,side=vec2(-way.y,way.x);
  float share=1.;
  for(int k=0;k<4;k++){
    float size=k==0?31.:k==1?11.3:k==2?3.9:1.4;
    float seen=1.-smoothstep(.16,.42,footing/size);
    if(seen<=0.)break;
    vec3 line=vec3(0.);
    for(int i=0;i<5;i++){
      vec4 s=swell((p+way*(float(i)-2.)*1.15*size)/size+float(k)*5.3);
      line+=vec3(s.x+.3*s.y,s.zw);
    }
    // Few are deep, and they end somewhere.
    line*=.42;
    float e=sqrt(line.x*line.x+.004);
    sum+=seen*share*vec3(2.2*(e-.17),1.6*line.x/e*dot(line.yz,side)*side);
    share*=.8;
  }
  // Fresh slides are plain, and washed parts lie between them.
  vec4 where_=swell(p/67.+1.9);
  return some*mix(.22,1.,smoothstep(-.22,.24,where_.x+.6*where_.y))*sum;
}
/** Layers in the wall of a crater, one for each time it threw out cinders: black,
 * rust, ochre and grey, thick and thin. rgb: linear colour, w: how far a layer
 * stands out over the one below it. */
vec4 bedsAt(vec3 p,float footing,float rust){
  vec4 slow=swell(p.xz/57.+2.5),mid=swell(p.xz/9.+4.5);
  float y=p.y+3.4*slow.x+.5*mid.x;
  vec4 sum=vec4(0.);float all=0.;
  for(int k=0;k<3;k++){
    float tall=k==0?6.3:k==1?1.7:.43,seen=(k==0?1.:k==1?.7:.5)*(1.-smoothstep(.25,.7,footing/tall));
    if(seen<=0.)break;
    float at=y/tall+float(k)*.37,i=floor(at),f=at-i;
    vec2 a=pairOf(mixed(uint(int(i)+8192)*2654435761u+uint(k)+sown)),b=pairOf(mixed(uint(int(i)+8193)*2654435761u+uint(k)+sown));
    float e=.06+footing/tall,t=smoothstep(1.-e,1.,f);
    vec2 own=mix(a,b,t);
    float red=smoothstep(.62-.4*rust,.8-.4*rust,own.x);
    vec3 c=mix(mix(vec3(.018,.0175,.018),vec3(.078,.068,.056),own.y*own.y),mix(vec3(.085,.024,.013),vec3(.135,.077,.033),own.y),red);
    sum+=seen*vec4(c,(own.y-.5)+.6*smoothstep(0.,.25,f)-.3);all+=seen;
  }
  return all>0.?sum/all:vec4(.06,.052,.045,0.);
}
/** The wall of a flow. Below stand columns, above them the rock is crooked and
 * broken, and between two flows lies rubble. lean: added to the normal. */
struct Wall{vec2 lean;float tone;float open;float whole;};
Wall columnsAt(vec3 p,float footing,vec3 v){
  Wall o=Wall(vec2(0.),1.,1.,0.);
  vec4 slow=swell(p.xz/41.+5.5);
  float tall=19.+9.*slow.y,at=(p.y+11.*slow.x)/tall,k=floor(at),f=at-k;
  uint key=mixed(uint(int(k)+4096)*2654435761u+sown);
  vec2 own=pairOf(key);
  float size=.7+1.1*own.x,seen=1.-smoothstep(.12,.4,footing/size);
  float stand=smoothstep(.02,.07,f)*(1.-smoothstep(.55+.2*own.y,.63+.2*own.y,f))*step(.25,own.y+.3*slow.x+.2);
  o.whole=stand;
  o.tone=mix(mix(.72,1.12,own.x),1.,.3);
  if(stand*seen<=0.)return o;
  // They lean a little, all the same way.
  vec2 q=(p.xz+(own-.5)*.25*p.y)/size;
  Cell c=cellAt(q,key,.55);
  vec2 id=pairOf(c.key);
  float e=c.edge*size;
  o.lean=seen*c.out_*1.1;
  float gap=smoothstep(.0,.05+footing,e);
  o.open*=mix(1.,.3+.7*gap,seen);
  o.tone*=1.+seen*.5*(id.x-.5);
  // Joints across, where one drum stands on another.
  float drum=.5+.8*id.y,y=p.y/drum+7.*id.x,g=abs(fract(y)-.5)*drum;
  float joint=1.-smoothstep(.015,.03+footing,.5*drum-g);
  o.open*=1.-.6*seen*joint*(1.-smoothstep(.03,.12,footing));
  o.tone*=1.+seen*.24*(fract(floor(y)*.618+id.y)-.5);
  return o;
}
`
