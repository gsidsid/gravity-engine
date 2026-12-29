import { Sweep } from '../../gpu/work.ts'
import type { SurveyBudget, SurveyWriter } from './survey.ts'
import { Constants } from '@babylonjs/core/Engines/constants'
import '@babylonjs/core/Engines/WebGPU/Extensions/engine.renderTarget'
import type { Effect } from '@babylonjs/core/Materials/effect'
import type { InternalTexture } from '@babylonjs/core/Materials/Textures/internalTexture'
import type { RenderTargetWrapper } from '@babylonjs/core/Engines/renderTargetWrapper'
import type { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine'
import { bankLimit, Ledger, sheets, slotOf, type Piece, type Sheet } from './ledger'
import { bankReach, bedClearance, windSize } from './rings'
import { detailGLSL, grain } from '../view/detail.ts'
import { depositGLSL, packDeposit, type Deposit } from './matter'
import { traversal } from './trace'

// Settled snow has a thickness, worked out once per piece of ground and kept.
// Rays from above find what lies under the sky. From those heights follows
// where snow holds, where it slides off, how it rounds off at an edge and
// where it banks up against a wall. The frame then only reads the result.
//
// The site has two such sheets around the camera, a fine and a wide one, that
// wrap around like a treadmill. Things that move carry a sheet of their own in
// their own axes, so the snow turns with them.

const head = `
precision highp float;
precision highp int;
in vec2 vUV;
layout(location=0) out vec4 outColor;
uniform vec4 piece;      // metres at the low corner, texel at the low corner
uniform float texel;
`
// See Ledger.tiles. The requested footprint can cross a seam in either
// direction. Check its rows together, before wrapping any texture coordinate.
export const sheetRead = detailGLSL + String.raw`
uniform vec4 nearTiles,wideTiles;
uniform vec2 snowShare;
const float NEAR=${(sheets.near.size * sheets.near.texel).toFixed(1)},WIDE=${(sheets.wide.size * sheets.wide.texel).toFixed(1)};
const float NEARPIECE=${(sheets.near.piece * sheets.near.texel).toFixed(1)},WIDEPIECE=${(sheets.wide.piece * sheets.wide.texel).toFixed(1)};
// The six active pieces are centred on a rounded piece coordinate. At
// worst only 2.5 pieces remain on one side. Leave room for the complete
// filter and shadow footprint before that side can move. The lens moves
// continuously, in contrast with the address of the rolling texture.
float nearSnow(vec2 p,vec3 eye){
  vec2 d=p-eye.xz;
  return snowShare.x*stays(${windSize.near.toFixed(2)},length(vec3(d,eye.y)))*(1.-smoothstep(23.,35.,length(d)));
}
float wideSnow(vec2 p,vec3 eye){
  vec2 d=p-eye.xz;
  return snowShare.y*stays(${windSize.wide.toFixed(2)},length(vec3(d,eye.y)))*(1.-smoothstep(105.,147.,length(d)));
}
int snowRow(vec4 tiles,int row){return int(row<3?tiles.z:tiles.w)>>((row%3)*6);}
bool holdsSnow(vec4 tiles,vec2 p,float width,float radius){
  vec2 lo=(p-radius)/width-tiles.xy,hi=(p+radius)/width-tiles.xy;
  if(min(lo.x,lo.y)<0.||max(hi.x,hi.y)>=6.||radius>=width*.5)return false;
  if(tiles.z==262143.&&tiles.w==262143.)return true;
  int columns=(1<<int(lo.x))|(1<<int(hi.x));
  return (snowRow(tiles,int(lo.y))&snowRow(tiles,int(hi.y))&columns)==columns;
}
`

export const snowNoise = String.raw`
float hash(vec2 p){vec3 a=fract(p.xyx*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float value(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
// Gradient noise about .5. Its shapes do not show the lattice, so it draws edges.
vec2 tilt_(vec2 i){float a=6.2831853*hash(i);return vec2(cos(a),sin(a));}
float smoothed(vec2 p){vec2 i=floor(p),f=p-i,u=f*f*f*(f*(f*6.-15.)+10.);
  float a=dot(tilt_(i),f),b=dot(tilt_(i+vec2(1,0)),f-vec2(1,0)),c=dot(tilt_(i+vec2(0,1)),f-vec2(0,1)),d=dot(tilt_(i+vec2(1,1)),f-vec2(1,1));
  return .5+.78*mix(mix(a,b,u.x),mix(c,d,u.x),u.y);}
`
/** Ground that is ploughed. yard 1 is the frozen port, 0 the others, -1 wild land. Same
 * lanes as painted by port/arcticIce and port/weathering. */
export const cleared = String.raw`
float swept(vec2 p,float yard){
  if(yard<-.5)return 0.;
  vec2 a=abs(p);
  if(yard>.5){
    float crossing=abs(fract((p.y+207.)/414.)-.5)*414.,centre=abs(a.x-116.);
    float taxi=(1.-smoothstep(8.5,31.,crossing))*(1.-smoothstep(312.,716.,a.x));
    float strip=(1.-smoothstep(39.6,49.,a.x))*(1.-smoothstep(1470.,1528.,a.y));
    float traffic=(1.-smoothstep(5.,7.4,abs(centre-20.)))*(1.-smoothstep(1451.,1480.,a.y));
    return max(max(taxi,1.-smoothstep(45.,51.,length(p))),max(strip,traffic));
  }
  float cross_=abs(a.y-927.),side=abs(a.x-95.);
  float spine=(1.-smoothstep(38.6,44.1,a.x))*(1.-smoothstep(771.,801.,a.y));
  float taxi=min(min(abs(a.y-218.),abs(a.y-105.)),a.y);
  float links=(1.-smoothstep(9.,13.,taxi))*(1.-smoothstep(121.,157.,a.x));
  float bridge=1.-smoothstep(13.,17.3,cross_);
  float loop=(1.-smoothstep(9.5,12.6,side))*(1.-smoothstep(1047.,1050.,a.y));
  return max(max(spine,1.-smoothstep(40.,47.,length(p))),max(links,max(bridge,loop)));
}
`

/** Steepest slope that keeps a deposit, needs `value` and `deposit`. */
const holds = `
// Steepest slope that holds snow. It lets go in slabs, so the limit wanders.
float limit(vec2 w){return deposit[2].x+deposit[2].y*2.*(.34*smoothed(w*.09+9.)+.34*smoothed(w*.37+3.)+.32*smoothed(w*1.1)-.5);}
// Lanes with a ragged edge: how far cleared, and how much lies pushed beside.
vec2 lanes(vec2 at,float yard){
  float lane=swept(at,yard);
  float ragged=lane+(.44*(smoothed(at*.23)-.5)+.24*(smoothed(at*.9+5.)-.5)+.14*(smoothed(at*3.9)-.5))*smoothstep(.0,.2,lane);
  return vec2(smoothstep(.42,.58,ragged),smoothstep(.12,.36,ragged)*(1.-smoothstep(.36,.5,ragged)));
}
`

/** On the site: thickness on top (r), how trodden (g), and thickness at
 * ground level (a), also below roofs, so a floor stays whole where something
 * hangs above it. On an object: thickness,
 * trodden, and the slope of its form (ba). */
export const settleShader =
  head +
  traversal +
  depositGLSL +
  snowNoise +
  cleared +
  holds +
  String.raw`
uniform highp sampler2D heights;
uniform vec4 bed;        // open depth m, yard, object (1) or site (0), wetness of the snow
uniform vec4 scars[6];   // where wash or wheels removed snow: x, z, radius, share
uniform vec2 WIND;       // where the wind that lays the snow blows to
ivec2 mask;
float H(ivec2 t){
  if(bed.z>.5)t=clamp(t,ivec2(0),mask);else t&=mask;
  float h=texelFetch(heights,t,0).r;
  // Open ground beside the solids is the apron, level with the origin.
  return h<-150.&&bed.z<.5?0.:h;
}
float least(float a,float b){return abs(a)<abs(b)?a:b;}
// Slope of the surface under a texel, blind to steps beside it.
vec2 lean(ivec2 t,float h){
  return vec2(least(H(t+ivec2(1,0))-h,h-H(t-ivec2(1,0))),least(H(t+ivec2(0,1))-h,h-H(t-ivec2(0,1))))/texel;
}
// Long low swells, and on them plates that the wind has cut, with a clear edge
// on one side and a slow fall on the other.
float waves(vec2 p){
  vec2 w=vec2(dot(p,WIND),dot(p,vec2(-WIND.y,WIND.x)));
  vec2 warp=vec2(value(w*.21+11.),value(w*.21+29.))-.5;
  float swell=value(w*vec2(.045,.12)+warp)*.7+value(w*vec2(.17,.38)+warp*2.+40.)*.3;
  float patchy=smoothstep(.45,.75,value(w*.085+51.));
  vec2 q=w*vec2(.33,1.15)+warp*2.6+.35*(value(w*1.9)-.5);
  float n=value(q),ahead=value(q+vec2(.22,0.));
  float plate=smoothstep(.40,.50,n)*(.45+.55*smoothstep(-.05,.2,n-ahead));
  float fine=value(w*vec2(1.1,3.6)+warp*5.)-.5;
  // Heaps a stride across, most where the wind drops its load.
  float heap=smoothed(p*.9+63.)*.6+smoothed(p*2.7+5.)*.4;
  heap=max(0.,heap-.42)*2.6*smoothstep(.45,.72,smoothed(w*.09+77.));
  return mix(1.,.12+1.15*swell+1.1*heap+.42*(smoothed(w*vec2(.55,1.3)+warp*3.)-.5)+patchy*(1.3*plate+.5*fine),deposit[2].w);
}
// What ploughs, wheels and engines did to snow at ground level.
float worked(float s,vec2 at,float level,inout float crust){
  vec2 way=lanes(at,bed.y)*level;
  float gone=way.x,edge=way.y;
  // The plough leaves its load beside the lane, in lumps.
  float clods=smoothed(at*1.7)*.5+smoothed(at*4.3)*.3+smoothed(at*7.7)*.2;
  float heap=smoothed(at*.31+23.)*.6+smoothed(at*.77)*.4;
  // A heap stands no steeper than loose snow holds, so a narrow one stays low.
  float broad=.38/max(.02,length(vec2(swept(at+vec2(.4,0.),bed.y)-swept(at-vec2(.4,0.),bed.y),swept(at+vec2(0.,.4),bed.y)-swept(at-vec2(0.,.4),bed.y)))/.8);
  float bank=edge*min(min(.8,bed.x*3.4),.34*broad)*(.2+1.15*heap+.3*(clods-.5));
  // What stays on the lane is pressed thin along the traffic.
  float film=bed.x*.22*smoothstep(.52,.86,smoothed(at*vec2(.7,.11)+31.)*.62+smoothed(at*vec2(2.3,.9))*.28+smoothed(at*5.3)*.1);
  if(bed.y>.5){
    // Wheels keep to their own lines and leave a rib of pressed snow between.
    float u=abs(abs(abs(at.x)-116.)-20.),v=min(abs(u-1.1),abs(u-3.2));
    float ways=(1.-smoothstep(4.6,5.6,u))*(1.-smoothstep(1440.,1470.,abs(at.y)));
    float rut=1.-smoothstep(.22,.42,v+.16*(smoothed(at*vec2(1.7,.23))-.5));
    film=mix(film,bed.x*.3*(.35+1.1*smoothed(at*vec2(1.9,.37)+7.))*(1.-rut),ways);
  }
  s=mix(max(s,bank)+.35*min(s,bank),film,gone);
  crust=max(gone,edge*(.3+.5*clods));
  // The plume strips loose powder. Overlapping jets cannot erode the
  // same pressed base repeatedly or cut an empty disc through the pack.
  float pressed=s*mix(.14,.28,clamp(clods,0.,1.));
  for(int i=0;i<6;i++){
    vec4 c=scars[i];
    if(c.w<=0.)continue;
    float r=length(at-c.xy)/c.z,torn=r+.3*(value(at*.8+9.)-.5)+.12*(value(at*3.1)-.5);
    float blown=(1.-smoothstep(.72,1.,torn))*c.w;
    float lip=smoothstep(.8,1.02,torn)*(1.-smoothstep(1.02,1.3,torn));
    s=max(pressed,s*(1.-blown))+min(.48,max(0.,s-pressed)*1.35)*c.w*lip;
    crust=max(crust,blown*.6);
  }
  return max(0.,s);
}
// What the wind does around solids. In their lee the snow fills up to a long
// tail that falls one in six. Before a wall stands a low bank with a scoured
// hollow behind it, and where the air squeezes past a corner little stays.
const float FEEL=14.;
float topAt(ivec2 t,vec2 way,float d){
  float a=H(t+ivec2(round(way*(d+1.2*texel+.08)/texel))),b=H(t+ivec2(round(way*(d+1.2*texel+.7)/texel)));
  return max(a,b);
}
// How high a wall is that a ray has met. Seen from above, an open shelter looks
// like a block as tall as its roof, so a second ray feels for its upper part.
float riseOf(ivec2 t,vec3 from,vec2 way,float d,float h){
  float rise=topAt(t,way,d)-h;
  if(rise>1.3&&!blocked(from+vec3(0.,1.,0.),normalize(vec3(way.x,.015,way.y)),d+1.))return .7;
  return max(0.,rise);
}
float drifted(ivec2 t,vec2 at,float h,float open_){
  float supply=min(1.1,bed.x*4.),tail=0.,bank=0.,keep=1.,sum=0.;
  vec2 across=vec2(-WIND.y,WIND.x);
  vec3 from=vec3(at.x,h+.28,at.y);
  // Many ways the wind has blown. A few would draw their rays into the snow.
  for(int i=0;i<9;i++){
    float u=float(i-4),a=.13*u,w=exp(-.09*u*u);sum+=w;
    vec2 up=-vec2(WIND.x*cos(a)-WIND.y*sin(a),WIND.x*sin(a)+WIND.y*cos(a));
    vec3 o=from;o.xz+=across*u*.05;
    Hit k=castRay(o,normalize(vec3(up.x,.015,up.y)),FEEL);
    if(k.solid<0)continue;
    float rise=min(9.,riseOf(t,o,up,k.t,h));
    float high=max(0.,min(rise*.5,supply)-k.t*.13);
    // The air also turns back at the foot of the wall and keeps it a little free.
    tail+=w*high*mix(.45,1.,smoothstep(.0,.3+.2*min(rise,3.),k.t));
  }
  tail/=sum;
  for(int i=-1;i<=1;i++){
    float a=.3*float(i);
    vec2 way=vec2(WIND.x*cos(a)-WIND.y*sin(a),WIND.x*sin(a)+WIND.y*cos(a));
    Hit k=castRay(from,normalize(vec3(way.x,.015,way.y)),6.);
    if(k.solid<0)continue;
    float rise=min(2.4,riseOf(t,from,way,k.t,h)),far=.35+.85*rise,share=i==0?.5:.25;
    float u=(k.t-far)/(.55*far);
    bank+=share*min(rise*.36,supply*.6)*exp(-u*u);
    keep-=share*.8*(1.-smoothstep(.12*far,.8*far,k.t))*smoothstep(.2,.7,rise);
  }
  for(int i=0;i<4;i++){
    float a=.35*(float(i&1)-.5);
    vec2 side=across*(i<2?1.:-1.);side=vec2(side.x*cos(a)-side.y*sin(a),side.x*sin(a)+side.y*cos(a));
    Hit c=castRay(from,normalize(vec3(side.x,.015,side.y)),3.);
    if(c.solid>=0)keep-=.13*(1.-smoothstep(.1,2.6,c.t))*smoothstep(.3,1.2,topAt(t,side,c.t)-h);
  }
  float uneven=.62+.5*smoothed(at*.36+17.)+.25*smoothed(at*1.1);
  return open_*max(max(.05,keep),min(1.,tail*3.))+(tail+bank)*uneven;
}
// Open ground: whalebacks a man lies behind, steep on the side the wind blows
// to, and between them places where it has left nothing.
float dunes(vec2 p){
  vec2 w=vec2(dot(p,WIND),dot(p,vec2(-WIND.y,WIND.x)));
  vec2 bend=vec2(smoothed(w*.031+5.),smoothed(w*.031+19.))-.5;
  float along=w.x*.058+bend.x*2.2+1.1*smoothed(w*vec2(.02,.06)+41.),x=fract(along);
  float crest=smoothstep(0.,.74,x)*(1.-smoothstep(.78,1.,x));
  float broken=smoothstep(.42,.66,smoothed(vec2(floor(along)*7.3,w.y*.055)+bend*1.5));
  return min(.55,bed.x*2.2)*crest*crest*broken;
}
// Share of roofs around a place under one, so that no drift fills a hall.
// Containers and vehicles are lower and shelter nothing.
float housed(ivec2 t,vec2 at){
  float under=0.;
  for(int i=0;i<32;i++){
    float a=2.4*float(i),r=9.*sqrt((float(i)+.5)/32.)/texel;
    under+=smoothstep(3.5,6.,H(t+ivec2(round(r*vec2(cos(a),sin(a))))));
  }
  // What blows in ends in tongues and not in a line.
  return smoothstep(.56,.86,under/32.+.9*(smoothed(at*.11+3.)-.5)+.45*(smoothed(at*.43)-.5)+.2*(smoothed(at*1.7)-.5));
}
void main(){
  mask=textureSize(heights,0)-1;
  // A whole piece is staged before publication. Heights stay in the
  // wrapping sheet, while the output uses piece-local coordinates.
  ivec2 t=ivec2(gl_FragCoord.xy+piece.zw);
  vec2 at=piece.xy+gl_FragCoord.xy*texel;
  float h=H(t);
  vec2 g=lean(t,h);
  bool object=bed.z>.5;
  if(object&&h<-150.){outColor=vec4(0.);return;}
  // The frame decides the exact edge from the true slope of each pixel.
  float hold=texel>.2?1.:1.-smoothstep(.2,.45,length(g)-limit(at));
  // Snow on a solid came down in gusts, sagged and slid, so it lies in mounds.
  float mound=smoothed(at*.23+7.)*.5+smoothed(at*.8)*.3+smoothed(at*2.3+4.)*.2;
  float open_=bed.x*(object?max(.12,.1+3.2*(mound-.22)):waves(at));
  float plain=open_;
  if(!object&&deposit[2].w>0.){
    float swept_=smoothstep(.36,.50,smoothed(at*vec2(.052,.071)+61.)*.62+smoothed(at*.21+8.)*.26+smoothed(at*1.3)*.12);
    plain=open_*mix(.015,1.,swept_)+dunes(at)*deposit[2].w;
    open_=mix(open_,plain,h>1.2?.4:1.);
    if(h>1.2){
      // On a roof the wind shifts it into long loads, and where it leans a slab
      // has slid off here and there, with a clean step at its upper end.
      vec2 w=vec2(dot(at,WIND),dot(at,vec2(-WIND.y,WIND.x)));
      float load=smoothed(w*vec2(.09,.16)+31.)*.6+smoothed(w*vec2(.27,.5)+3.)*.4;
      float steep=length(g),slab=smoothed(at*.16+71.)*.65+smoothed(at*.55+9.)*.35+.06*(smoothed(at*2.7)-.5);
      open_*=clamp(.25+3.4*(load-.28),.2,1.9);
      open_*=mix(1.,smoothstep(.40,.43,slab),smoothstep(.2,.45,steep));
    }
  }
  // Ring by ring: how near is an edge to round off, how near a wall.
  float bare=9.,wall=9.,rise=0.,lee=0.;vec2 toWall=vec2(0.);
  float reach=object?min(1.6,max(.35,bed.x*5.)):.5;
  int rings=min(10,int(ceil(reach/texel)));
  for(int r=1;r<=rings;r++)for(int k=0;k<10;k++){
    float a=.6283185*float(k)+.31*float(r);
    vec2 d=vec2(cos(a),sin(a))*float(r);
    ivec2 o=ivec2(round(d));
    float there=H(t+o);
    float off=there-h-dot(g,vec2(o))*texel,far=length(vec2(o))*texel;
    if(off<-max(.14,.55*far)||(object&&there<-150.))bare=min(bare,far);
    else if(off>max(.12,.5*far)){
      if(far<wall){wall=far;rise=off;lee=dot(d,-WIND)/float(r);toWall=d/float(r);}
    }
  }
  // It has broken away from a rim here and there.
  if(object)bare-=1.6*max(0.,smoothed(at*.45+13.)*.6+smoothed(at*1.7)*.4-.5);
  float s=open_*hold;
  // A lip as round as the snow is deep.
  // On a solid at least two texels wide, or its rim shows their steps.
  float radius=max(object?2.2*texel:.02,open_*deposit[3].x);
  if(texel<.2){float e=1.-clamp((bare-.5*texel)/radius,0.,1.);s*=sqrt(max(0.,1.-e*e));}
  float crust=0.;
  if(!object&&deposit[2].w>0.&&bed.x>.004)s=mix(s,drifted(t,at,h,s),hold);
  // On an object: a bank against what stands up from it.
  if(object&&wall<9.){
    float width=(bed.x*mix(3.,7.,.5+.5*lee)+.05)*(.45+1.1*smoothed(at*.6+21.)),u=clamp(1.-wall/width,0.,1.);
    float lumpy=.25+.9*smoothed(at*.7+17.)+.6*smoothed(at*2.6);
    float high=min(rise*.8,bed.x*mix(.35,1.9,.5+.5*lee)*lumpy);
    s=max(0.,s+high*u*u*hold*deposit[2].w);
  }
  float ground=0.;
  if(!object){
    float level=1.-smoothstep(1.,2.2,h);
    // The rule is the same on both sides of an eave, or its line would show.
    // A narrow roof can be smaller than the nine-metre wind survey. Keep
    // the lower mesh out of its interior, even when snow gets round its rim.
    bool inside=h>1.2&&H(t+ivec2(1,0))>1.2&&H(t-ivec2(1,0))>1.2&&H(t+ivec2(0,1))>1.2&&H(t-ivec2(0,1))>1.2;
    float shelter=inside?1.:housed(t,at);
    s=worked(s,at,level,crust)*mix(1.,1.-shelter,level);
    ground=s;
    if(h>1.2){
      // Little blows in under a low roof.
      float under=(1.-shelter)*mix(.8,1.,smoothstep(3.,9.,h));
      ground=under>0.?worked(deposit[2].w>0.?drifted(t,at,0.,plain):plain,at,1.,crust)*under:0.;
    }
  }
  // A solid keeps its broad slope here. Its painted relief must not show in snow.
  vec2 form=g*2.;float sum=2.;
  if(object)for(int k=0;k<8;k++){
    ivec2 o=ivec2(round(vec2(cos(.7853982*float(k)),sin(.7853982*float(k)))*(k%2==0?1.6:2.9)));
    float there=H(t+o);vec2 q=lean(t+o,there);
    float w=there<-150.?0.:1.-smoothstep(.25,.6,length(q-g));
    form+=q*w;sum+=w;
  }
  outColor=object?vec4(max(0.,s),crust,form/sum):vec4(s,crust,0.,ground);
}`

/** A small tile of snow grain: slope (rg), height (b), facets (a). Read at two
 * unrelated scales and angles, so that it never lines up with itself. */
export const grainShader =
  `
precision highp float;
precision highp int;
in vec2 vUV;
layout(location=0) out vec4 outColor;
` +
  String.raw`
float h2(ivec2 p,int n,int seed){
  p=((p%n)+n)%n;
  uvec2 v=uvec2(p)*uvec2(1597334677u,3812015801u);uint q=(v.x^v.y^uint(seed)*2654435769u)*1597334677u;
  return float(q>>8)*(1./16777216.);
}
vec2 dir(ivec2 c,int n,int seed){float a=6.2831853*h2(c,n,seed);return vec2(cos(a),sin(a));}
float val(vec2 u,int n,int seed){
  vec2 p=u*float(n),i=floor(p),f=p-i,w=f*f*f*(f*(f*6.-15.)+10.);ivec2 c=ivec2(i);
  float a=dot(dir(c,n,seed),f),b=dot(dir(c+ivec2(1,0),n,seed),f-vec2(1,0));
  float d=dot(dir(c+ivec2(0,1),n,seed),f-vec2(0,1)),e=dot(dir(c+ivec2(1),n,seed),f-vec2(1));
  return .5+.78*mix(mix(a,b,w.x),mix(d,e,w.x),w.y);
}
// Weights per octave as measured on the scan of fresh snow in recipes.ts.
float height(vec2 u){
  return val(u,4,1)*.14+val(u,8,2)*.15+val(u,16,3)*.17+val(u,32,4)*.16+val(u,64,5)*.15+val(u,128,6)*.13+val(u,256,7)*.10;
}
void main(){
  vec2 e=vec2(1./512.,0.);
  float c=height(vUV);
  vec2 g=vec2(height(vUV+e.xy)-height(vUV-e.xy),height(vUV+e.yx)-height(vUV-e.yx))*7.;
  outColor=vec4(clamp(g*.5+.5,0.,1.),clamp((c-.5)*1.9+.5,0.,1.),h2(ivec2(gl_FragCoord.xy)/2,256,9));
}`

/** A tile of frost as it grows on cold paint: feathers that start at specks,
 * bend as they run, and stop where they meet. Slope (rg), height (b), and how
 * soon the frost got there, 1 first (a). */
export const frostShader =
  `
precision highp float;
precision highp int;
in vec2 vUV;
layout(location=0) out vec4 outColor;
` +
  String.raw`
vec4 h4(ivec2 p,int n,int seed){
  p=((p%n)+n)%n;
  uvec4 v=uvec4(uint(p.x)+uint(p.y)*uint(n)+uint(seed)*7919u)*uvec4(1597334677u,3812015801u,2798796415u,1979697957u);
  v^=v>>15;v*=2246822519u;v^=v>>13;v*=3266489917u;v^=v>>16;
  return vec4(v>>8)*(1./16777216.);
}
// Crystals of one size, n by n stars of three needles per tile. Every needle has
// its own time to appear, so that frost thickens instead of being laid on.
void needles(vec2 u,int n,int seed,float late,inout float first,inout float high){
  vec2 p=u*float(n);ivec2 c=ivec2(floor(p));
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
    ivec2 cell=c+ivec2(i,j);
    vec4 r=h4(cell,n,seed),e=h4(cell,n,seed+1);
    vec2 d=p-vec2(cell)-r.xy;
    for(int k=0;k<3;k++){
      float a=6.2831853*(r.z+float(k)*(.23+.2*e.x)),len=.35+.65*fract(e.y+float(k)*.38);
      float x=d.x*cos(a)+d.y*sin(a),side=abs(d.y*cos(a)-d.x*sin(a));
      float wide=(.085+.05*e.w)*(1.-.75*x/len);
      if(x<0.||x>len||side>wide)continue;
      float h=(.45+.55*e.z)*(1.-.55*side/wide)*(.7+.3*x/len);
      if(h>high){high=h;first=min(first,late+.9*r.w+.35*x);}
    }
  }
}
vec2 frost(vec2 u){
  float first=9.,high=0.;
  needles(u,38,11,.35,first,high);
  needles(u,57,23,.2,first,high);
  needles(u,96,41,0.,first,high);
  needles(u,150,59,0.,first,high);
  return vec2(high,first);
}
void main(){
  vec2 e=vec2(1./1024.,0.);
  vec2 f=frost(vUV);
  vec2 g=vec2(frost(vUV+e.xy).x-f.x,frost(vUV+e.yx).x-f.x)*1.2;
  outColor=vec4(clamp(g*.5+.5,0.,1.),f.x,clamp(1.-f.y/2.4,0.,1.));
}`

/** Drift meshes use only the terrain sheets and grain. Every declared
 * resource needs a binding even if the shader compiler drops its reads. */
export const driftRead =
  depositGLSL +
  String.raw`
uniform highp sampler2D nearBed,wideBed;
uniform sampler2D snowGrain;
vec4 grainAt(vec2 p,float px){
  // The sampler cannot know the size of a pixel here.
  float a=log2(max(1.,px*512./.61)),b=log2(max(1.,px*512./2.27));
  vec4 one=textureLod(snowGrain,p/.61,a);
  vec2 q=vec2(.819*p.x+.574*p.y,.819*p.y-.574*p.x);
  vec4 two=textureLod(snowGrain,q/2.27+.37,b);
  vec2 g=(two.rg*2.-1.);
  return vec4((one.rg*2.-1.)*.62+vec2(.819*g.x-.574*g.y,.574*g.x+.819*g.y),one.b*.45+two.b*.55,one.a);
}
// Clods from a fist to a boulder, without the finest grain, so that an edge
// breaks in lumps and not in flakes.
float clodAt(vec2 p,float px){
  vec2 q=vec2(.819*p.x+.574*p.y,.819*p.y-.574*p.x);
  return textureLod(snowGrain,p/3.81,max(2.6,log2(max(1.,px*134.)))).b*.45+textureLod(snowGrain,q/14.2+.37,max(1.2,log2(max(1.,px*36.)))).b*.55;
}
`

/** Specialize each reader at the shader source. WebGPU binds separate
 * textures and samplers and cannot pass a combined sampler to a function. */
export const snowRead =
  driftRead +
  cleared +
  holds +
  String.raw`
uniform highp sampler2D wideHeights,nearHeights,shipHeights,coatHeights;
uniform highp sampler2D shipBed,coatBed;
uniform sampler2D frostFern;
// A round lip: 0 where it lets go, 1 where it holds in full.
float tear(float x){float u=clamp(x/.13+.25,0.,1.);return sqrt(u*(2.-u));}
struct Snow{float cover;float deep;float crust;vec3 n;float sun;float ao;vec2 at;};
` +
  ['shipBed', 'coatBed', 'nearBed', 'wideBed'].map((bed) => String.raw`
// p, g, v, l: place, normal, way to the lens and to the sun, in the sheet's
// axes. from, span: its low corner and width in metres. px: metres per pixel.
// pick: which thickness of the sheet, on top or at ground level.
// hang: how much a clod shifts the edge, in units of slope, and how steep the
// surface is over some metres. On a broad roof the slope hardly changes, so there
// a little has to be enough. The facets of a mesh must not draw the edge.
void ${bed}Layer(vec4 pick,vec2 hang,float share,vec2 from,float span,vec3 p,vec3 g,vec3 v,vec3 l,float px,float most,inout Snow o){
  vec2 slope=g.xz/max(g.y,.25);
  // Where the ground gets too steep it tears off, and single clods stay behind
  // further down. How much more it could hold here, in units of slope:
  float ragged=hang.x,spare=limit(p.xz)-hang.y;
  if(spare<-.52*ragged-.04)return;
  float step_=span/float(textureSize(${bed},0).x);
  // A shift within a texel, or a rim across the grid would show its steps.
  vec2 stray=grainAt(p.xz*.23,px*.23).rg*step_*1.6;
  // Close by the tear is part of the relief: it has a wall, a shadow and hides
  // what is behind it. From afar one value per pixel does.
  float fine=1.-smoothstep(.014,.03,px),still=clodAt(p.xz,px);
  #define CLOD(q) (fine>0.?mix(still,clodAt(q,px),fine):still)
  #define BED(q) (share*dot(textureLod(${bed},((q)+stray-from)/span,0.),pick))
  #define SHAPE(b) (tear(spare+ragged*((b)-.5))*max(.2,1.+1.5*((b)-.5)))
  #define THICK(q) (BED(q)*SHAPE(CLOD(q)))
  vec2 q=p.xz;
  float up=0.,s=THICK(q),show=1.-smoothstep(.25*most,1.2*most,px);
  if(show>0.){
    float rise=max(.06,v.y+dot(slope,v.xz));
    float far=min(most/rise,2.4),before=far,hit=-1.;
    for(int i=1;i<=9;i++){
      float t=far*(1.-float(i)/9.);t*=.4+.6*t/far;
      if(THICK(p.xz+v.xz*t)>rise*t+.0015){hit=t;break;}
      before=t;
    }
    if(hit>=0.){
      for(int i=0;i<4;i++){float m=.5*(hit+before);if(THICK(p.xz+v.xz*m)>rise*m+.0015)hit=m;else before=m;}
      q=p.xz+v.xz*hit;up=rise*hit;s=max(up,THICK(q));
    }
  }
  // The sheet gives the broad shape, the clods the lip and the lumps.
  float e=max(step_*.75,px*.6),here=CLOD(q),deep=BED(q);
  float sx=BED(q+vec2(e,0.)),sX=BED(q-vec2(e,0.)),sz=BED(q+vec2(0.,e)),sZ=BED(q-vec2(0.,e));
  float k=SHAPE(here);
  vec2 dip=vec2(sx-sX,sz-sZ)/(2.*e)*k;
  float f=max(.012,px*1.2);
  float kx=SHAPE(clodAt(q+vec2(f,0.),px)),kX=SHAPE(clodAt(q-vec2(f,0.),px)),kz=SHAPE(clodAt(q+vec2(0.,f),px)),kZ=SHAPE(clodAt(q-vec2(0.,f),px));
  float lumps=1.-smoothstep(.03,.25,px);
  vec2 lump=vec2(kx-kX,kz-kZ)/(2.*f)*deep*lumps;
  lump*=1./max(1.,length(lump)/1.8);
  vec4 grit=grainAt(q,px);
  o.crust=textureLod(${bed},(q-from)/span,0.).g;
  // Grain eats into thin snow first, so an edge ends in crumbs, not a blur.
  float thin=s-.009*(1.-grit.b)-.0015,soft=.0016+.10*min(px,.25)+.006*o.crust;
  o.cover=smoothstep(-soft,soft,thin);
  o.deep=s;o.at=q;
  float rough=(1.-smoothstep(.012,.09,px))*deposit[2].z;
  o.n=normalize(vec3(slope-dip*(.35+.65*show)-lump-grit.rg*rough,1.).xzy);
  // Hollows and the foot of a torn edge see less sky.
  float dent=clamp((.25*(sx+sX+sz+sZ)-deep)/(e*1.2),0.,1.)*show;
  float foot=clamp((.25*(kx+kX+kz+kZ)-k)*deep/(f*1.1),0.,1.)*lumps;
  o.ao=(1.-.55*dent)*(1.-.5*foot)*mix(1.,clamp(.55+.9*here,.6,1.),lumps*o.cover);
  // Its own shadow, also on the bare surface beside it.
  if(show>0.&&l.y>.02){
    float rise=max(.03,l.y+dot(slope,l.xz)),far=min((most-up)/rise,1.6),dark=0.;
    for(int i=1;i<=6;i++){
      float t=far*float(i*i)/36.;
      dark=max(dark,(THICK(q+l.xz*t)-up-rise*t-.002)/(.012+.05*t));
    }
    // A coarse sheet would throw steps instead of a shadow on what lies beside.
    o.sun=1.-clamp(dark,0.,1.)*show*max(o.cover,1.-smoothstep(.065,.08,step_));
  }
  #undef THICK
  #undef SHAPE
  #undef BED
  #undef CLOD
}
`).join('')

/** One solid that carries its own snow. */
export type Coat = { roots: [number, number]; low: [number, number]; span: number }
export type Placed = { coat: Coat; id: string }

type Settlement = {
  sweep: Sweep
  bed: number
  depth: number
  yard: number
  wind: number[]
  material: number[]
  scars: number[]
}
type GroundSheet = {
  h?: RenderTargetWrapper
  bed?: RenderTargetWrapper
  scratch?: RenderTargetWrapper
  working?: Piece & Settlement
  ledger: Ledger
}
type Fitted = {
  coat: Coat
  h: RenderTargetWrapper
  outline: Sweep
  bed?: RenderTargetWrapper
  bedKey: number
  working?: Settlement & { image: RenderTargetWrapper }
}
function releaseCoat(c: Fitted) {
  c.h.dispose()
  c.bed?.dispose()
  c.working?.image.dispose()
}

const CLAMP = false,
  REPEAT = true
export class SnowSheets {
  private readonly engine: WebGPUEngine
  private readonly pairs: Record<'near' | 'wide', GroundSheet>
  private readonly coats = new Map<string, Fitted>()
  private readonly survey: SurveyWriter
  private readonly budget: SurveyBudget
  private grain?: RenderTargetWrapper
  private fern?: RenderTargetWrapper
  private root = -1
  private sourceId?: number
  private revision?: number
  private readonly detach: () => void
  private bed = 0
  private restarting = false
  private dormant = false
  private depth = 0
  private scarred = ''
  private blow = [0.917, 0.399]
  private readonly share = { near: 0, wide: 0 }
  private matter?: Deposit
  readonly scars: number[] = new Array(24).fill(0)
  constructor(engine: WebGPUEngine, survey: SurveyWriter, budget: SurveyBudget) {
    this.engine = engine
    this.survey = survey
    this.budget = budget
    const pair = (s: Sheet) => ({ ledger: new Ledger(s) })
    this.pairs = { near: pair(sheets.near), wide: pair(sheets.wide) }
    const restored = engine.onContextRestoredObservable.add(() => {
      this.sourceId = undefined
      this.clearBeds()
      this.grain?.dispose()
      this.fern?.dispose()
      this.grain = this.fern = undefined
    })
    this.detach = () => engine.onContextRestoredObservable.remove(restored)
  }
  /** An append may reuse both texture and root. Conversely, changing
   * only the movers can relocate a completely unchanged static tree. */
  matches(root: number, texture?: InternalTexture | null, revision?: number) {
    if (revision !== undefined) return this.sourceId !== undefined && this.revision === revision && !!texture
    if (this.revision !== undefined) return false
    return this.sourceId !== undefined && this.root === root && this.sourceId === texture?.uniqueId
  }
  private clearBeds() {
    this.dormant = false
    this.share.near = this.share.wide = 0
    this.pairs.near.ledger.clear()
    this.pairs.wide.ledger.clear()
    this.pairs.near.working = this.pairs.wide.working = undefined
    this.coats.forEach(releaseCoat)
    this.coats.clear()
  }
  /** No exhaust or half-settled snow from another launch. Retain the
   * expensive roof heights and any beds that exactly match the new air. */
  restart() {
    this.restarting = true
    this.scars.fill(0)
    this.pairs.near.working = this.pairs.wide.working = undefined
    for (const c of this.coats.values()) {
      c.working?.image.dispose()
      c.working = undefined
    }
    this.pairs.near.ledger.hide()
    this.pairs.wide.ledger.hide()
  }
  private target(size: number, type: number, format: number, samplingMode: number, repeat: boolean, label: string, mips = false) {
    const t = this.engine.createRenderTargetTexture(
      { width: size, height: size },
      { label, type, format, samplingMode, generateDepthBuffer: false, generateMipMaps: mips },
    )
    const wrap = repeat ? Constants.TEXTURE_WRAP_ADDRESSMODE : Constants.TEXTURE_CLAMP_ADDRESSMODE
    this.engine.updateTextureWrappingMode(t.texture!, wrap, wrap)
    return t
  }
  /** The hull can collect airborne ice over dry ground. Its grain
   * has no dependence on a port, traced roofs or standing snow. */
  textures(
    stage: (name: 'grain' | 'fern', target: RenderTargetWrapper) => Effect,
    draw: () => void,
  ) {
    const { engine } = this
    if (!this.grain) {
      this.grain = this.target(512, Constants.TEXTURETYPE_UNSIGNED_BYTE, Constants.TEXTUREFORMAT_RGBA, 3, REPEAT, 'snow grain', true)
      this.fern = this.target(1024, Constants.TEXTURETYPE_UNSIGNED_BYTE, Constants.TEXTUREFORMAT_RGBA, 3, REPEAT, 'frost feathers', true)
      for (const [name, tile] of [['grain', this.grain], ['fern', this.fern]] as const) {
        stage(name, tile)
        draw()
        // Closing the render pass generates the requested mip chain once.
        engine.unBindFramebuffer(tile)
      }
    }
  }
  /** Do a little of the outstanding work. `stage` starts a full-screen pass. */
  advance(
    stage: (name: 'grain' | 'fern' | 'settle', target: RenderTargetWrapper) => Effect,
    draw: () => void,
    web: { root: number; texture: InternalTexture; revision?: number },
    eye: { x: number; y: number; z: number },
    depth: number,
    yard: number,
    matter: Deposit,
    ship: Coat | undefined,
    parked: Placed | undefined,
    blow: readonly [number, number] = [0.917, 0.399],
    snowMargin = -Infinity,
  ) {
    const { engine } = this
    this.textures(stage, draw)
    if (!this.matches(web.root, web.texture, web.revision)) {
      this.revision = web.revision
      this.sourceId = web.texture.uniqueId
      this.root = web.root
      this.clearBeds()
    }
    // A new depth makes new beds, but not for every flake.
    const scarred = this.scars.map((v) => v.toFixed(1)).join()
    const depthStep = this.restarting ? 0 : 0.12 * this.depth + 0.001
    if (Math.abs(depth - this.depth) > depthStep || scarred !== this.scarred || matter !== this.matter || Math.hypot(blow[0] - this.blow[0], blow[1] - this.blow[1]) > (this.restarting ? 0 : 0.02)) {
      this.blow = [...blow]
      this.matter = matter
      this.depth = depth
      this.scarred = scarred
      this.bed++
    }
    // Wake with the usual prefetch margin. Require another 128 m to
    // sleep again so a change of lens does not churn the survey.
    const dormant = snowMargin > (this.dormant ? 0 : 128)
    if (this.restarting || (this.dormant && !dormant)) {
      this.restarting = false
      for (const name of ['near', 'wide'] as const) {
        const { beds } = this.pairs[name].ledger
        for (const [id, held] of beds) if (held.bed !== this.bed) beds.delete(id)
        if (!beds.size) this.share[name] = 0
      }
    }
    const { budget, survey } = this
    // Freeze the inputs for one unfinished piece. A new gust can supersede
    // queued pieces but must never change half a bank under the pilot.
    const start = (size: number, object: boolean): Settlement => ({
      sweep: new Sweep(size, size), bed: this.bed, depth: this.depth, yard,
      wind: this.blow, material: packDeposit(matter), scars: object ? new Array(24).fill(0) : this.scars.slice(),
    })
    const settle = (job: Settlement, from: RenderTargetWrapper, to: RenderTargetWrapper,
      box: number[], texel: number, object: boolean, grant: number) => {
      // drifted casts 16 rays, plus at most 12 obstruction checks, on
      // the exposed surface and potentially once more beneath a shelter.
      const cost = !object && job.material[11] > 0 ? 56 : 1
      return budget.advance(object ? 'coat' : 'settle', job.sweep, cost, (row, rows) => {
        const effect = stage('settle', to)
        effect.setFloat4('piece', box[0], box[1], box[2], box[3])
        effect.setFloat('texel', texel)
        effect._bindTexture('heights', from.texture!)
        effect.setFloat4('bed', job.depth, job.yard, object ? 1 : 0, 0)
        effect.setFloat2('WIND', job.wind[0], job.wind[1])
        effect.setFloat4('roots', web.root, 0, 0, 1)
        effect._bindTexture('web', web.texture)
        effect.setFloatArray4('deposit', job.material)
        effect.setFloatArray4('scars', job.scars)
        engine.enableScissor(0, row, job.sweep.width, rows)
        try { draw() } finally { engine.disableScissor() }
      }, grant)
    }
    let pending = false
    const reserved = ship || parked ? budget.remaining / 3 : 0
    const clearance = bedClearance(eye, yard)
    for (const name of ['near', 'wide'] as const) {
      const pair = this.pairs[name]
      const { ledger } = pair
      const { texel, piece, size } = ledger.sheet
      // No site survey for wilderness snow, airborne ice or a dry apron.
      if (yard < -.5 || web.root < 0 || !depth || clearance > bankReach(name) * 1.2) {
        this.share[name] = 0
        pair.working = undefined
        ledger.hide()
        continue
      }
      // The seasonal pack can still be visible on high mountains. Here
      // every surface close enough to read a rolling sheet is dry. Hide
      // its addresses but keep valid heights and deposits for a return.
      if (dormant) {
        if (!this.dormant) ledger.hide()
        continue
      }
      const h = pair.h ??= this.target(size, Constants.TEXTURETYPE_FLOAT, Constants.TEXTUREFORMAT_R, 1, REPEAT, 'skyline')
      const bed = pair.bed ??= this.target(size, Constants.TEXTURETYPE_HALF_FLOAT, Constants.TEXTUREFORMAT_RGBA, 2, REPEAT, 'snow bed')
      const grant = (budget.remaining - reserved) * (name === 'near' ? 2 / 3 : 1)
      const stop = budget.used + grant, area = piece * piece
      // Keep the first supported neighbourhood moving even during a camera
      // cut. Once a deposit is ready to run it gets priority over the fringe.
      const traces = Math.min(6, Math.floor(grant * (ledger.waiting ? .33 : 1) / area))
      let interrupted = false
      ledger.next(eye.x, eye.z, this.bed, traces, name === 'near' ? 2 : 3, {
        working: pair.working,
        trace: p => {
          const { i, j } = slotOf(ledger.sheet, p)
          const box = [p.x * piece * texel, p.z * piece * texel, i * piece, j * piece]
          budget.advance('skyline', new Sweep(piece, piece), 1, (row, rows) => {
            survey.write(web.texture, h.texture!, { kind: 'skyline', root: web.root, piece: box, texel },
              i * piece, j * piece + row, piece, rows)
          })
        },
        settle: p => {
          const { i, j } = slotOf(ledger.sheet, p)
          const box = [p.x * piece * texel, p.z * piece * texel, i * piece, j * piece]
          if (pair.working?.x !== p.x || pair.working.z !== p.z ||
              (pair.working.bed !== this.bed && pair.working.sweep.pending === area))
            pair.working = { ...p, ...start(piece, false) }
          const scratch = pair.scratch ??= this.target(piece, Constants.TEXTURETYPE_HALF_FLOAT,
            Constants.TEXTUREFORMAT_RGBA, 1, CLAMP, 'snow piece')
          const job = pair.working
          if (!settle(job, h, scratch, box, texel, false, stop - budget.used)) {
            interrupted = true
            return
          }
          survey.publish(scratch.texture!, bed.texture!, i * piece, j * piece)
          pair.working = undefined
          return job.bed
        },
      })
      if (!interrupted) pair.working = undefined
      budget.defer('skyline', ledger.missing, ledger.missing * area)
      const waiting = ledger.waiting - Number(interrupted)
      budget.defer('settle', waiting, waiting * area)
      this.share[name] = ledger.active ? Math.min(1, this.share[name] + .125) : 0
      // The launch fence waits only for the initial visible blend. Distant
      // prefetch and the outer pieces keep progressing after exposure.
      if (clearance < bankReach(name) && this.share[name] < 1) pending = true
    }
    this.dormant = dormant
    const own = (id: string, coat: Coat, grant: number) => {
      let c = this.coats.get(id)
      if (c && (c.coat.roots[0] !== coat.roots[0] || c.coat.roots[1] !== coat.roots[1] ||
          c.coat.span !== coat.span || c.coat.low[0] !== coat.low[0] || c.coat.low[1] !== coat.low[1])) {
        releaseCoat(c)
        this.coats.delete(id)
        c = undefined
      }
      const size = coat.span > 70 ? 2048 : 1024, texel = coat.span / size
      if (!c) {
        c = {
          h: this.target(size, Constants.TEXTURETYPE_FLOAT, Constants.TEXTUREFORMAT_R, 1, CLAMP, 'outline'),
          outline: new Sweep(size, size), coat, bedKey: -1,
        }
        this.coats.set(id, c)
      }
      if (c.bedKey === this.bed) return
      const stop = budget.used + grant
      const { h, outline } = c
      if (!outline.complete && !budget.advance('outline', outline, coat.roots[1] ? 2 : 1, (row, rows) => {
        survey.write(web.texture, h.texture!, { kind: 'outline', roots: coat.roots, low: coat.low, texel },
          0, row, size, rows)
      }, grant)) {
        pending = true
        return
      }
      if (!c.working && stop - budget.used < size) {
        budget.defer('coat', 1, size * size)
        if (!c.bed) pending = true
        return
      }
      const job = c.working ??= {
        ...start(size, true),
        image: this.target(size, Constants.TEXTURETYPE_HALF_FLOAT, Constants.TEXTUREFORMAT_RGBA, 2, CLAMP, 'coat bed'),
      }
      if (!settle(job, h, job.image, [...coat.low, 0, 0], texel, true, stop - budget.used)) {
        if (!c.bed) pending = true
        return
      }
      c.bed?.dispose()
      c.bed = job.image
      c.bedKey = job.bed
      c.working = undefined
    }
    if (ship) own('ship', ship, budget.remaining / (parked ? 2 : 1))
    if (parked) own(parked.id, parked.coat, budget.remaining)
    // The cache holds complete coats only. A vehicle out of range does
    // not retain a large staging surface or continue a partial outline.
    for (const [id, c] of this.coats) {
      if ((ship && id === 'ship') || id === parked?.id) continue
      if (!c.bed || this.coats.size > 4) {
        releaseCoat(c)
        this.coats.delete(id)
      } else {
        c.working?.image.dispose()
        c.working = undefined
      }
    }
    return pending
  }
  /** What the mesh of deep snow reads. */
  lend(effect: Effect) {
    effect.setFloat('detailGrain', grain())
    effect.setFloat2('snowShare', this.dormant ? 0 : this.share.near, this.dormant ? 0 : this.share.wide)
    effect.setFloat4('nearTiles', ...this.pairs.near.ledger.tiles)
    effect.setFloat4('wideTiles', ...this.pairs.wide.ledger.tiles)
    effect._bindTexture('nearBed', this.pairs.near.bed?.texture ?? this.engine.emptyTexture)
    effect._bindTexture('wideBed', this.pairs.wide.bed?.texture ?? this.engine.emptyTexture)
    effect._bindTexture('snowGrain', this.grain?.texture ?? this.engine.emptyTexture)
  }
  bind(effect: Effect, parked: Placed | undefined) {
    const none = this.engine.emptyTexture
    const ship = this.coats.get('ship'),
      coat = parked && this.coats.get(parked.id)
    this.lend(effect)
    effect._bindTexture('nearHeights', this.pairs.near.h?.texture ?? this.engine.emptyTexture)
    effect._bindTexture('wideHeights', this.pairs.wide.h?.texture ?? this.engine.emptyTexture)
    effect._bindTexture('shipHeights', ship?.bed ? ship.h.texture! : none)
    effect._bindTexture('shipBed', ship?.bed?.texture ?? none)
    effect._bindTexture('coatHeights', coat?.bed ? coat.h.texture! : none)
    effect._bindTexture('coatBed', coat?.bed?.texture ?? none)
    effect._bindTexture('frostFern', this.fern?.texture ?? none)
    const box = (c?: { coat: Coat; bedKey: number }): [number, number, number, number] =>
      c && c.bedKey >= 0 ? [c.coat.low[0], c.coat.low[1], c.coat.span, 1] : [0, 0, 1, 0]
    effect.setFloat4('shipSheet', ...box(ship))
    effect.setFloat4('coatSheet', ...box(coat))
    if (this.matter) effect.setFloatArray4('deposit', packDeposit(this.matter))
    effect.setFloat('most', Math.min(0.7, Math.max(0.05, this.depth * bankLimit)))
  }
  dispose() {
    this.detach()
    for (const p of Object.values(this.pairs)) {
      p.h?.dispose()
      p.bed?.dispose()
      p.scratch?.dispose()
    }
    this.clearBeds()
    this.grain?.dispose()
    this.fern?.dispose()
  }
}
