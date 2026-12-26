/** Young volcanic ground. Runny lava froze as smooth lobes with ropes on them,
 * and where it ran on under its skin that broke into sharp blocks. Cinders and
 * ash lie loose. A thick flow shrank into columns as it cooled, which show in
 * its walls. Needs `strewPieces` of pieces.ts, cells.ts, and `swell` and
 * `oblique` of ground.ts. Lengths are metres. */
export const volcanicGLSL = `
/** Smooth lava. Each lobe swelled like a cushion and wrinkled where its skin was
 * pushed together. */
Bed ropyAt(vec2 p,float footing,vec3 v,vec3 sun){
  Bed o=level();o.whole=1.;o.rough=.5;
  vec4 slow=swell(p/23.+3.3),mid=vec4(0.),small=vec4(0.);
  if(footing<1.)mid=(1.-smoothstep(.5,1.,footing))*swell(p/3.9+8.1);
  if(footing<.25)small=(1.-smoothstep(.1,.25,footing))*swell(p/.61+2.7);
  o.tone*=1.+.22*slow.x+.16*mid.y;
  uint key=177u+sown;
  float size=4.6;
  float low=1.;
  vec2 q=p+1.7*slow.xy*4.+1.3*mid.xy+.13*small.xy;
  for(int k=0;k<2;k++){
    float seen=1.-smoothstep(.07,.22,footing/size);
    if(seen<=0.)break;
    Cell c=cellAt(q/size,key,.95);
    vec2 own=pairOf(mixed(c.key+5u));
    key=k==0?c.key:key;
    float e=c.edge*size,wide=size*(.1+.12*own.x);
    // Cushions fall off towards the seam and press on each other there.
    float brim=exp(-e/wide);
    o.lean+=seen*c.out_*(k==0?.95:.6)*brim;
    o.lean+=seen*(own-.5)*(k==0?.22:.18);
    float seam=smoothstep(0.,.13*size*(.4+own.y),e+.03*small.x);
    o.open*=mix(1.,mix(.38,1.,seam),seen);
    o.lit*=1.-seen*(1.-seam)*smoothstep(-.2,1.2,dot(sun.xz,c.out_)/max(.1,sun.y));
    o.tone*=1.+seen*(k==0?.34:.2)*(own.y-.5);
    if(k==0)low=seam;
    // A swollen cushion splits along its back.
    if(k==0&&own.x>.55&&footing<.06){
      float s=1.-smoothstep(.02,.06,footing);
      vec2 way=normalize(own-vec2(.77,.5)+.01);
      float off=dot(c.middle*size,vec2(-way.y,way.x))+.32*small.x+.5*mid.x,wide_=.05*own.x*smoothstep(1.3,.2,abs(dot(c.middle*size,way)));
      float in_=1.-smoothstep(wide_*.7,wide_*1.3+footing,abs(off));
      o.open*=1.-.85*s*in_*step(.004,wide_);o.lit*=1.-.9*s*in_*step(.004,wide_);
      o.lean-=s*sign(off)*vec2(-way.y,way.x)*.4*exp(-abs(off)/.14)*(1.-in_);
    }
    // Ropes, in bows across the way it flowed.
    if(k==1&&footing<.05){
      vec2 way=normalize(pairOf(mixed(key+31u))-.5+.6*(own-.5)+.001),side=vec2(-way.y,way.x);
      float x=dot(c.middle*size,side),wave=.075+.07*own.x;
      float s=(1.-smoothstep(.15,.42,footing/wave))*smoothstep(-.15,.2,mid.x+own.y-.42)*smoothstep(0.,.3,e/size*2.);
      float bow=1.9+2.*own.y;
      float a=(dot(p,way)+bow*x*x+.09*small.x+.05*mid.y)/wave,f=fract(a)-.5;
      // Round backs, and a sharp crease between them.
      vec2 up=way+2.*bow*x*side;
      o.lean+=s*up*f*2.*1.05;
      float crease=smoothstep(.5,.3,abs(f));
      o.open*=mix(1.,.5+.5*crease,s);o.lit*=mix(1.,.55+.45*crease,s*smoothstep(.0,.8,abs(dot(sun.xz,way))/max(.1,sun.y)));
    }
    size=1.15;
  }
  // Glassy skin with bubbles just below it, flaking off here and there.
  if(footing<.02){
    float s=1.-smoothstep(.006,.02,footing);
    vec4 a=swell(p/.043+7.7),b=swell(p/.011+1.9);
    float gone=smoothstep(.02,.16,a.x+.6*small.y);
    o.lean-=s*(.07*a.zw+(.03+.16*gone)*b.zw);
    o.tone*=1.+s*(.18*a.y+.3*gone*b.x-.14*gone);
    o.rough=mix(o.rough,.82,s*gone);
  }
  // Loose scraps gather in the seams.
  if(footing<.02&&low<.98){
    Bed bits=level();vec2 left_=vec2(1.);
    strewPieces(p,Pieces(.07,.7*(1.-low),.5,1.,.5,.2),51u,footing,v,sun,bits,left_);
    strewPieces(oblique*p,Pieces(.028,1.-low,.5,1.,.5,.2),52u,footing,v,sun,bits,left_);
    o.lit*=left_.x;o.open*=left_.y;o=laid(o,bits);o.whole=1.;
  }
  return o;
}
/** Blocky lava: nothing but sharp rubble, from the size of a chair down, thrown
 * up into ridges. */
Bed blockyAt(vec2 p,float footing,vec3 v,vec3 sun){
  Bed o=level(),under=level();vec2 left_=vec2(1.);
  vec4 slow=swell(p/13.+1.3),mid=vec4(0.);
  if(footing<1.2)mid=(1.-smoothstep(.6,1.2,footing))*swell(p/2.9+4.9);
  float big=sat(.55+1.4*slow.x+.8*mid.x);
  strewPieces(p,Pieces(1.7,.35*big,.62,1.,.55,.3),61u+sown,footing,v,sun,o,left_);
  strewPieces(oblique*p,Pieces(.83,.35+.5*big,.62,1.,.55,.25),62u+sown,footing,v,sun,o,left_);
  strewPieces(p+3.,Pieces(.37,.6+.35*big,.62,1.,.55,.2),63u+sown,footing,v,sun,o,left_);
  strewPieces(oblique*p+7.,Pieces(.165,.9,.62,1.,.5,.2),64u+sown,footing,v,sun,o,left_);
  strewPieces(p+1.3,Pieces(.071,.95,.6,1.,.5,.2),65u+sown,footing,v,sun,o,left_);
  strewPieces(oblique*p+1.9,Pieces(.03,1.,.6,1.,.45,.2),66u+sown,footing,v,sun,o,left_);
  under.lit=left_.x;under.open=left_.y*.7;under.tone*=.7;
  o.lean*=1.15;
  o=laid(under,o);
  o.lean-=.5*slow.zw*.3+.35*mid.zw;
  o.tone*=1.+.25*slow.y+.25*mid.y;
  // Clinker is full of holes. They swallow light and leave no sheen.
  if(footing<.012){
    float s=1.-smoothstep(.004,.012,footing);vec4 b=swell(p/.009),c=swell(p/.0041+3.);
    o.lean-=s*(.2*b.zw+.16*c.zw);o.tone*=1.+s*(.55*b.x+.35*c.x);
  }
  o.rough=.93;o.whole=1.;
  return o;
}
/** Cinders the size of nuts and peas over ash, sorted by how far they flew. */
Bed cinderAt(vec2 p,float coarse,float footing,vec3 v,vec3 sun){
  Bed o=level(),under=level();vec2 left_=vec2(1.);
  vec4 mid=vec4(0.);
  if(footing<.7)mid=(1.-smoothstep(.35,.7,footing))*swell(p/1.7+6.1);
  float many=sat(coarse+.7*mid.x);
  strewPieces(p,Pieces(.19,.035*many,.6,1.,.5,.2),71u+sown,footing,v,sun,o,left_);
  strewPieces(oblique*p,Pieces(.055,.5*many*many,.6,.9,.6,.25),72u+sown,footing,v,sun,o,left_);
  strewPieces(p+5.,Pieces(.024,.3+.65*many,.6,.9,.6,.25),73u+sown,footing,v,sun,o,left_);
  strewPieces(oblique*p+2.,Pieces(.0105,.92,.6,.8,.6,.25),74u+sown,footing,v,sun,o,left_);
  strewPieces(p+9.,Pieces(.0047,.95,.6,.8,.6,.25),75u+sown,footing,v,sun,o,left_);
  under.lit=left_.x;under.open=left_.y;under.tone*=.82;
  o=laid(under,o);
  o.lean-=.05*mid.zw;o.tone*=1.+.12*mid.y;o.rough=.95;o.whole=1.;
  return o;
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
