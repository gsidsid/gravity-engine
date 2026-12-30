import '@babylonjs/core/Engines/Extensions/engine.rawTexture'
import { Constants } from '@babylonjs/core/Engines/constants'
import type { Engine } from '@babylonjs/core/Engines/engine'
import type { Effect } from '@babylonjs/core/Materials/effect'
import type { Scene } from '@babylonjs/core/scene'
import { Buffer, VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { BoundingInfo } from '@babylonjs/core/Culling/boundingInfo'
import { Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector'
import { Geometry } from '@babylonjs/core/Meshes/geometry'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { SubMesh } from '@babylonjs/core/Meshes/subMesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { splice, surface } from '../light/splice'
import { air, lighting } from '../land/atmosphere'
import { planting } from '../land/foliage'
import { inSight, sight } from '../land/footprint'
import { locate } from '../land/detail'
import { fading, reach as projects } from '../view/detail'
import { forms } from '../view/forms'
import { frost as hold, mounds } from '../land/frost'
import { reading } from '../land/reading'
import { grassOrbit } from '../renderer/grassOrbit'
import { grassFlight } from '../renderer/grassFlight'
import { grassSweep, plotIndex, plotWrap as wrap } from '../renderer/grassSweep'
import { parkedCraft, plotCache } from '../renderer/plotCache'
import { sharedSurvey } from '../land/shared'
import { drying } from '../land/sere'
import { beach, clearance, elevation, lush, portSite, sowing, sown, type LandData } from '../land/field'
import { airflowGLSL, airflowOf, airUniforms } from '../particles/airflow'
import {
  across,
  block,
  bladeBytes,
  bladeRange,
  bladeShare,
  channels,
  full,
  lawnReach,
  levels,
  litterReach,
  longest,
  ranges,
  rings,
  shareAt,
  span,
  steps,
  stretchFor,
  tallestTuft,
  texels,
  thinning,
  tuftCell,
  tuftTop,
  vertexBytes,
  widest,
  type Plot,
  type Strewn,
  type survey,
} from './pasture'
import { afar } from './afar'
import { buriedGLSL, canopyGLSL, canopyOf, canopyUniforms } from '../light/canopy'
import { bladesGLSL } from './kinds'
import { grown, natives, organs } from './natives'
import type { Task } from './pasture.worker'

// Grass and litter around the camera. A worker sows square plots, one mesh
// each, so what is behind the camera is not drawn. Blades of a plot are sorted
// by rank: from further off only the first of them are drawn, and wider.

const flying = 6
/** Plots whose heights are looked at again each frame. */
const settling = 6

const f = (v: number) => v.toFixed(6)
const spread = ([low, high]: readonly [number, number]) => `${f(low)}+${f(high - low)}*`
const ground = String.raw`
uniform sampler2D cover;
uniform vec3 extent;
uniform highp sampler2D table;
uniform float plotScale;
varying vec3 lawnEye;
// Height of the drawn ground, and where the site's light map is read there.
#ifdef AFAR
// Side of a plot, where its ring starts and is full, and the width of a pixel
// one metre away. Then the same two distances for the next ring.
uniform vec4 ring;
uniform vec2 ringNext;
uniform float detailGrain,fillLawn;
// First place in the table, and its entries per metre, east and south.
uniform vec4 grid;
vec2 plotAt(vec2 e){return e*(ring.x+1.)-.5;}
vec3 groundAt(vec2 xz,vec2 tile){
  vec3 point=vec3(xz.x,-2e4,xz.y);
  vec2 q=clamp((xz-grid.xy)*grid.zw,0.,float(textureSize(table,0).x)-1.001),i=floor(q);
  q-=i;
  return vec3(rooted(point,point+site).y,
    mix(texelFetch(table,ivec2(i.x,0),0).x,texelFetch(table,ivec2(i.x+1.,0),0).x,q.x),
    mix(texelFetch(table,ivec2(i.y,0),0).y,texelFetch(table,ivec2(i.y+1.,0),0).y,q.y));
}
#else
vec2 plotAt(vec2 e){return e*${f(span + 1)}-.5;}
// The table has the samples of each plot, and wraps round.
vec3 groundAt(vec2 xz,vec2 tile){
  ivec2 first=((ivec2(floor(tile/SPAN+.5))%WRAP)+WRAP)%WRAP*EACH;
  vec2 q=clamp((xz-tile)*STEPS/SPAN,0.,STEPS-.001),i=floor(q);
  q-=i;
  ivec2 c=first+ivec2(i);
  vec3 g=mix(mix(texelFetch(table,c,0).xyz,texelFetch(table,c+ivec2(1,0),0).xyz,q.x),
    mix(texelFetch(table,c+ivec2(0,1),0).xyz,texelFetch(table,c+1,0).xyz,q.x),q.y);
  vec3 point=vec3(xz.x,g.x,xz.y);
  g.x=rooted(point,point+site).y;
  return g;
}
#endif
void lit(vec3 p,vec2 grid){
  lawnEye=cameraPosition-p-site;
  illuminate(p,grid);
  vec2 stamp=crownShade(p.xz,texture2D(cover,(p.xz-extent.xy)/extent.z+.5).rg);
  illumination.r*=1.-.79*dapple(p,sun,sat(stamp.r+.51*stamp.g));
  illumination.g*=1.-.26*stamp.g;
}
`
  .replaceAll('SPAN', f(span))
  .replaceAll('STEPS', f(steps))
  .replaceAll('WRAP', String(wrap))
  .replaceAll('EACH', String(steps + 1))
// The plot's own matrix carries its place, so the light and the bend of far
// ground find a point by `site`.
const shared = splice('#define CLOSE_GROWTH\n' + lighting + planting, [
  ['uniform mat4 world,', 'uniform vec3 site;\nuniform mat4 world,'],
  ['vec3 p=(world*vec4(local,1.)).xyz;', 'vec3 p=local+site;'],
])

const bladesOf = (far: boolean) =>
  (far ? '#define AFAR\n' : '') +
  shared +
  airflowGLSL +
  canopyGLSL +
  buriedGLSL +
  String.raw`
attribute vec3 position;
attribute vec2 place;
attribute vec4 turn,form,rest;
uniform float sown;
varying vec3 bladeN,bladeS,tone;
varying vec3 bladeL;
float profile(float kind,float t,float own){
  if(kind>.25&&kind<.75)return t<.74?.5:.5+1.9*sin(sat((t-.74)/.26)*3.1416)*.65;
  return .5*(.62+.38*smoothstep(0.,.3,t))*sqrt(max(0.,1.-t*t*t))*(1.-.35*t);
}
void main(){
  vec2 foot=plotAt(place.xy),tile=(world[3].xyz-site).xz;
#ifdef AFAR
  // In low turf a record draws a second blade, beside the first and up to half
  // the way to the next record. Behind the point stands how much it is needed.
  float t=position.y,rows=1.,mate=floor(position.z),need=(position.z-mate)/.9,cast_=6.2831853*fract(turn.z*37.+.382);
  foot+=mate*(.3+.2*fract(turn.w*51.+.618))*ring.x/64.*vec2(cos(cast_),sin(cast_));
#else
  float t=position.y,rows=position.z;
#endif
  // The horizontal distance is a lower bound on range. Reject only ranks
  // outside even the unfaded share, with room for rounding in pow().
  vec2 flatEye=cameraPosition.xz-(tile+foot)-site.xz;
  float flatSq=dot(flatEye,flatEye),rank=rest.x*sown;
#ifdef AFAR
  float grown_=turn.x*turn.x*${f(tallestTuft)};
  if(flatSq*rank>ring.y*ring.y*1.01||flatSq>ringNext.y*ringNext.y||flatSq*detailGrain*detailGrain*${f(forms.grass.forms[1].until ** 2)}>grown_*grown_){
    gl_Position=vec4(2.,2.,2.,1.);return;
  }
#else
  flatSq*=plotScale*plotScale;
  if(flatSq*rank>${f(thinning.most * thinning.from ** 2 + 0.001)}||flatSq>${f(thinning.reach ** 2 + 1)}){
    gl_Position=vec4(2.,2.,2.,1.);return;
  }
#endif
  vec3 lie=groundAt(tile+foot,tile);
  vec3 base=vec3(tile.x+foot.x,lie.x,tile.y+foot.y);
  float range=length(cameraPosition-base-site);
  // Blades leave by rank and the others widen, as far as single ones show.
#ifdef AFAR
  if(lie.x<-1e4){gl_Position=vec4(2.,2.,2.,1.);return;}
  float share=min(1.,pow(ring.y/max(range,.001),2.));
  float ramp=smoothstep(ring.y,ring.z,range),fill=0.;
  // Normally this field leaves a hole for the close blades. Until a
  // plot arrives, use the same tufts, rooted on the same drawn ground.
  if(ring.x==${f(rings[0].side)}&&fillLawn>0.&&range<ring.z){
    ivec2 cell=((ivec2(floor((tile+foot)/${f(span)}))%${wrap})+${wrap})%${wrap};
    float ready=texelFetch(table,ivec2(cell.x+${wrap}*cell.y,0),0).z;
    fill=fillLawn*(1.-ready)*smoothstep(3.,10.,range)*(1.-ramp);
  }
  float stays=share*(ramp+fill)*(1.-smoothstep(ringNext.x,ringNext.y,range));
#else
  range-=max(0.,range-${f(full)})*(1.-plotScale);
  float share=${f(thinning.most)}*min(1.,pow(${f(thinning.from)}/max(range,.001),2.));
  float stays=share*(1.-smoothstep(${f(thinning.reach * 0.6)},${f(thinning.reach)},range));
#endif
  float here=sat((stays-rank)/(.25*stays+1e-6));
  if(here<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
#ifdef AFAR
  // As wide as the blades nearby have become, and never less than a pixel. One
  // too low to see is the colour of the ground.
  float grain=ring.w*range;
  float size=grown_*mix(.6,1.,here);
  here*=smoothstep(${f(forms.grass.forms[1].until)},${f(fading.from)},size/(range*detailGrain))*mix(1.,need,mate);
  if(here<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
  float wide=max(turn.y*turn.y*${f(widest)}*12.,1.6*grain)*here;
  // At the inner edge a record represents several missing stems.
  wide*=1.+fill*2.4*(1.-smoothstep(11.,36.,range));
#else
  float swell=min(12.,2.24*pow(${f(thinning.most)}/share,.75));
  float size=turn.x*turn.x*${f(longest)}*mix(.6,1.,here)*pow(swell,.16),wide=turn.y*turn.y*${f(widest)}*swell*here;
#endif
#ifdef AFAR
  size*=1.-.13*mate;
  float way=6.2831853*fract(turn.z+mate*.31);
  float faint=clamp(turn.y*turn.y*${f(widest)}*8./(1.6*grain),.2,1.);
#else
  float way=6.2831853*turn.z,faint=1.;
#endif
  vec2 ahead=vec2(cos(way),sin(way))*size;
#ifdef AFAR
  // From here on nobody sees a drooping blade meet the slope.
  float rise=0.;
#else
  float rise=groundAt(base.xz+ahead,tile).x-base.y;
#endif
  float under=buried(base,size);
  if(under>size){gl_Position=vec4(2.,2.,2.,1.);return;}
  // One bound for every vertex of a blade. Gusts turn equal-length steps,
  // the ground can lift them by |rise| and the folded edge spans <2.5 widths.
  // Use the actual pass matrix, including off-axis projections and jitter.
  vec4 rootClip=worldViewProjection*vec4(base-vec3(tile.x,0.,tile.y),1.);
  mat4 planes=transpose(worldViewProjection);
  vec2 scale=vec2(length(planes[0].xyz),length(planes[1].xyz))+length(planes[3].xyz);
  float radius=size+abs(rise)+2.5*wide+.02;
  if(any(greaterThan(abs(rootClip.xy),rootClip.ww+radius*scale))){
    gl_Position=vec4(2.,2.,2.,1.);return;
  }
  // Bytes that hold two things, and a colour of 5, 6 and 5 bits.
  float two=floor(form.z*255.+.5),marks=floor(form.w*255.+.5),paint=floor(rest.z*255.+.5)+256.*floor(rest.w*255.+.5);
  float snap=floor(two/16.)/15.,drop=mod(two,16.)/15.*${f(ranges.drop[1])};
  float kind=step(128.,marks)*.5,own=mod(marks,128.)/127.;
  vec3 ink=vec3(floor(paint/2048.)/31.,mod(floor(paint/32.),64.)/63.,mod(paint,32.)/31.);
  ink*=ink;
  float lean=${spread(ranges.lean)}turn.w,bend=${spread(ranges.bend)}form.x,twist=${spread(ranges.twist)}form.y;
  float veer=1.6*(fract(own*7.31)-.5),fold=.25+.5*fract(own*3.7),age=rest.y;
  vec3 push=airBend(airAt(base+site+vec3(0.,.6*size,0.)).xyz,6.+10.*sat(size*2.-.2));
  // The same walk as trail() in sward.ts: equal steps, so nothing stretches.
  vec3 p=vec3(0.,lean>1.3?.005*own:-.002,0.),d=vec3(0.,1.,0.),e=d;
  float stride=size/rows,give=1.5*clamp(size/.12,.12,1.2);
  int last=int(position.y*rows+.5);
  for(int i=0;i<4;i++){
    if(float(i)>=rows||i>last)break;
    float s=(float(i)+.5)/rows;
    float down=lean+bend*s*s*(.4+.75*s)+drop*.6*smoothstep(snap-.2,snap+.2,s);
    float w=way+veer*s;
    vec3 n=vec3(cos(w)*sin(down),cos(down),sin(w)*sin(down));
    n+=vec3(push.x,(push.y-.5*length(push.xz))*.6,push.z)*give*(.15+s);
    n=normalize(n);
    e=i==0?n:d;d=n;
    if(i==last)break;
    vec3 q=p+n*stride;
    float bed=rise*dot(q.xz,ahead)/max(1e-6,size*size)+.0006+.004*own*s;
    q.y=max(q.y,bed);
    p=q;
  }
  vec3 along=normalize(d+e);
  float w=way+veer*t;
  vec3 side=vec3(-sin(w),0.,cos(w));
  side=normalize(side-along*dot(side,along));
  vec3 n=cross(along,side);
  if(n.y<0.)n=-n;
  float turned=twist*(.25+t)*(lean>1.3?.35:1.);
  vec3 across=side*cos(turned)+n*sin(turned);
  n=n*cos(turned)-side*sin(turned);
  float broad=max(.00004,wide*profile(kind,t,own));
  p+=across*position.x*broad+n*fold*.55*abs(position.x)*broad;
  bladeN=n;bladeS=across*(.25+.5*fold)*-position.x;
  float dead=sat((t-(1.12-1.25*age))*5.)*sat(age*6.);
  // A stalk thinner than a pixel is drawn wider than it is, so it stands out less.
  if(kind>.25)dead=sat(.45+dead)*faint;
  vec3 straw=vec3(.56,.44,.26)*(.72+.5*fract(own*13.1));
  tone=mix(mix(ink*(.82+.3*t),vec3(.24,.24,.12),.33*(1.-smoothstep(0.,.22,t))),straw,dead);
  if(age>.998)tone=ink;
  float snowy=caught(base+p,p.y-rise*dot(p.xz,ahead)/max(1e-6,size*size)-under,abs(n.y));
  tone=mix(tone,ladenTone.rgb,snowy);
  vec3 local=vec3(base.x+p.x,base.y+p.y-under,base.z+p.z);
  lit(local,lie.yz);
  float open=smoothstep(-.02,.16,p.y-rise*dot(p.xz,ahead)/max(1e-6,size*size));
  bladeL=vec3(illumination.r*mix(.5,1.,open),illumination.g*mix(.45,1.,open),snowy);
  gl_Position=worldViewProjection*vec4(local-vec3(tile.x,0.,tile.y),1.);
}
`.replace('attribute vec3 position;', 'attribute vec3 position;\n' + ground)
export const bladeVertex = bladesOf(false)
/** Blades of the wide plots past the lawn, see `afar.ts`. */
export const farVertex = bladesOf(true)
// The worker stores linear reflectance. Match the display-space pigments
// of bracken and its two-sided sunlight, wet sheen and cooler sky fill.
const forward = String.raw`
varying vec3 lawnEye;
vec4 grassLight(vec3 pigment,vec3 n,vec2 light,float leaf){
  vec3 v=normalize(lawnEye);
  float wet=climateAir.y;
  vec3 color=.75*sqrt(max(pigment,vec3(0.)))*(1.-.17*wet);
  float incidence=dot(n,sun);
  float back=pow(sat(-dot(v,sun)),5.);
  float diffuse=mix(.036+.94*max(0.,incidence),.36+.61*abs(incidence)+.319*back,leaf);
  vec3 fill=vec3(.672,.742,.804)*(.81+.19*n.y)*light.y;
  vec3 direct=beamTint()*light.x;
  float sheen=pow(sat(dot(n,normalize(v+sun))),mix(39.,91.,wet));
  float glancing=pow(1.-sat(abs(dot(n,v))),3.);
  color=color*(fill+direct*diffuse)+(.052+.23*wet)*sheen*direct;
  color+=vec3(.024,.042,.054)*glancing*wet*light.y;
  return vec4(haze(color),1.);
}
`
export const bladeFragment = (traced: boolean) =>
  air +
  (traced ? surface : forward) +
  String.raw`
varying vec3 bladeN,bladeS,tone;
varying vec3 bladeL;
void main(){
  vec3 n=normalize(normalize(bladeN)+bladeS);
  n.y=abs(n.y);
  ${
    traced
      ? `gN=n;gTone=tone;gRough=mix(.5,.82,bladeL.z);gKind=bladeL.z>.6?1.:3.;gSun=bladeL.x;gAo=bladeL.y;
  exposedLeaf=1.-smoothstep(0.,.12,bladeL.z);
  if(moisture.x>0.){
    // At less than a pixel the two sides of the fold share a highlight.
    // Measure the whole quad, even across the edge of the snow.
    float spread=length(fwidth(bladeS))+.32*length(fwidth(bladeN));
    float unresolved=smoothstep(.105,.71,spread)*moisture.x*moisture.y*moisture.z*exposedLeaf;
    if(unresolved>0.){
      vec3 centre=normalize(bladeN);
      centre.y=abs(centre.y);
      vec3 tuft=normalize(.46*centre+vec3(0.,.54,0.));
      gN=normalize(mix(n,tuft,.86*unresolved));
      gTone*=1.-.30*unresolved*smoothstep(.14,.55,max(tone.r,tone.g));
    }
  }
  grow();gl_FragColor=vec4(0.);`
      : 'gl_FragColor=grassLight(tone,n,bladeL.xy,1.-bladeL.z);'
  }
}
`
export const stillVertex =
  shared +
  bladesGLSL +
  canopyGLSL +
  buriedGLSL +
  String.raw`
attribute vec3 place;
attribute vec4 facing,ink;
attribute vec2 trim;
flat varying vec4 leafCut;varying vec3 leafAt;
varying vec3 normalAt,tone;
varying vec4 state;
` +
  ground +
  String.raw`
void main(){
  vec2 foot=plotAt(place.xy),tile=(world[3].xyz-site).xz;
  vec3 lie=groundAt(tile+foot,tile);
  vec3 p=vec3(tile.x+foot.x,lie.x,tile.y+foot.y);
  float up=place.z*.5-.05;
  float under=buried(p,.2);
  p.y+=up-under;
  lit(p,lie.yz);
  normalAt=facing.xyz;
  float snowy=caught(p,up-under,abs(facing.y));
  tone=mix(ink.rgb*ink.rgb,ladenTone.rgb,snowy);
  int whose=int(facing.w*127.+.5);
  leafCut=whose>0?kindBlade[whose-1]:vec4(0.);
  float spot=floor(trim.x*255.+.5),row=floor(spot*.25);
  leafAt=vec3(row/60.,(spot-4.*row-1.)*1.2*leafCut.x,trim.y);
  float open=smoothstep(-.02,.1,up);
  state=vec4(illumination.r*mix(.75,1.,open),illumination.g*mix(.55,1.,open),ink.a*(1.-snowy),plotScale*length(cameraPosition-p-site));
  gl_Position=worldViewProjection*vec4(p-vec3(tile.x,0.,tile.y),1.);
}
`
export const stillFragment = (traced: boolean) =>
  air +
  (traced ? surface : forward) +
  bladesGLSL +
  String.raw`
uniform vec4 prevailing;
flat varying vec4 leafCut;varying vec3 leafAt;
varying vec3 normalAt,tone;
varying vec4 state;
void main(){
  // Only traced views accumulate time-varying coverage.
  vec2 sampleAt=gl_FragCoord.xy${traced ? '+5.588238*floor(mod(prevailing.z*61.,64.))' : ''};
  float grain=fract(52.9829189*fract(dot(sampleAt,vec2(.06711056,.00583715))));
  if(grain<smoothstep(${f(litterReach * 0.75)},${f(litterReach)},state.w))discard;
  vec3 tint=tone;
  if(leafCut.x>0.){
    // Stalk, blade, veins and what beetles have eaten, from its genes.
    vec4 r=fract(leafAt.z*vec4(255.,97.3,43.7,161.9)*.618);
    float w=abs(leafAt.y),side=leafAt.y>0.?1.:-1.,u=(leafAt.x-.13)/.87;
    float fine=max(fwidth(leafAt.y),1e-4),half_=u>0.?max(bladeHalf(u,side,leafCut,r),.012):.012;
    vec2 hole=vec2(u-.2-.6*r.y,leafAt.y-leafCut.x*(r.z-.5));
    float cover=sat(.5+(half_-w)/fine);
    if(r.w>.72)cover=min(cover,sat(.5+(length(hole)-.03-.07*r.x)/fine));
    if(cover<=.04+.92*fract(grain+.37))discard;
    float near=1.-smoothstep(.02,.12,fine);
    float rib=1.-smoothstep(.008,.03,w),vein=.5+.5*cos((u-w*.75)*44.);
    tint*=1.+near*(.35*rib+.16*(vein-.5)-.3*smoothstep(.55,1.,w/half_)*r.x);
  }
  ${
    traced
      ? `gN=normalize(normalAt);
  gTone=tint;gRough=mix(.92,.62,state.z);gKind=state.z>.5?3.:1.;gSun=state.x;gAo=state.y;
  grow();gl_FragColor=vec4(0.);`
      : 'gl_FragColor=grassLight(tint,normalize(normalAt),state.xy,state.z);'
  }
}
`

const chartRows = across * texels.length
const riseAcross = across / tuftCell
const riseSide = block / tuftCell
const riseRows = riseAcross * texels.length

/** For the ground's own shader: colour of the cover that is too small to draw,
 * with its weight. */
export const chartGLSL =
  bladesGLSL +
  String.raw`
uniform highp sampler2D chart;
uniform vec4 chartAt;
// Where single blades are drawn they bring their own light, and the ground
// between them is the dark foot of the grass.
float chartDeep,chartHeight;
vec4 chartTexel(ivec2 c,int l,out float height){
  c=((c%${across})+${across})%${across};
  c.y+=l*${across};
  vec4 t=texelFetch(chart,c,0);
  vec2 turf=texelFetch(chart,c/${tuftCell}+ivec2(0,${chartRows}),0).rg;
  height=turf.r*${f(tuftTop)}*turf.g;
  return vec4(t.rgb*t.rgb*(1.-chartDeep*(t.a*2.-1.)),1.)*turf.g;
}
vec4 chartLevel(vec2 p,int l,float texel,out float height){
  vec2 off=abs(p-chartAt.xy)/(texel*${f(across)});
  float inside=1.-smoothstep(.33,.43,max(off.x,off.y));
  height=0.;
  if(inside<=0.)return vec4(0.);
  vec2 q=p/texel-.5,i=floor(q);
  q-=i;
  ivec2 c=ivec2(i);
  float a,b,d,e;
  vec4 colour=mix(mix(chartTexel(c,l,a),chartTexel(c+ivec2(1,0),l,b),q.x),mix(chartTexel(c+ivec2(0,1),l,d),chartTexel(c+1,l,e),q.x),q.y);
  height=inside*mix(mix(a,b,q.x),mix(d,e,q.x),q.y);
  return inside*colour;
}
// Tufts smaller than a texel, light tips and dark gaps. They come from the
// place itself, so they never repeat, and end where a pixel holds several.
float tuftHash(ivec2 c){
  uvec2 q=uvec2(c)*uvec2(1597334673u,3812015801u);
  uint h=(q.x^q.y)*1597334673u;
  return float((h^(h>>16))&65535u)/65535.;
}
float tuftNoise(vec2 p){
  vec2 i=floor(p),f=p-i;
  f*=f*(3.-2.*f);
  ivec2 c=ivec2(i);
  return mix(mix(tuftHash(c),tuftHash(c+ivec2(1,0)),f.x),mix(tuftHash(c+ivec2(0,1)),tuftHash(c+1),f.x),f.y)-.5;
}
float tufts(vec2 p,float footprint){
  float sum=0.;
  vec2 q=mat2(.8,.6,-.6,.8)*p;
  if(footprint<.6)sum+=.9*tuftNoise(p/.62)*(1.-smoothstep(.2,.6,footprint));
  if(footprint<.17)sum+=1.*tuftNoise(q/.17+7.)*(1.-smoothstep(.06,.17,footprint));
  if(footprint<.05)sum+=.8*tuftNoise(p/.052+3.)*(1.-smoothstep(.018,.05,footprint));
  // Crumbs of soil and scraps, for an eye at walking height.
  if(footprint<.018)sum+=.75*tuftNoise(q/.019+13.)*(1.-smoothstep(.006,.018,footprint));
  if(footprint<.0075)sum+=.6*tuftNoise(p/.0075+17.)*(1.-smoothstep(.0025,.0075,footprint));
  return max(.25,1.+sum);
}
// Grass past the drawn blades still stands up. The line of sight enters it at
// the tips and goes down through a few layers until it meets a leaf.
float upright(vec2 p,vec3 v,float tall,float footprint){
  float small=1.-smoothstep(.02,.055,footprint),large=1.-smoothstep(.06,.16,footprint);
  if(tall<.01||large<=0.)return 1.;
  vec2 lean=v.xz/max(v.y,.07)*tall;
  float seen=.5;
  for(int k=0;k<5;k++){
    float h=.95-.2*float(k);
    vec2 q=p+lean*h;
    float leaf=1.5*tuftNoise(q/.034)*small+1.1*tuftNoise(mat2(.8,.6,-.6,.8)*q/.12+3.)+.9*tuftNoise(q/.7+7.);
    if(leaf>1.15*h-.5){seen=.55+.95*h;break;}
  }
  return mix(1.,seen,large*sat(tall/.06));
}
// What fell from the trees and lies about, each leaf cut as its kind is. Three
// layers lie over each other. Where a pixel holds several leaves, their mean.
const int shedKinds[5]=int[5](${['aspen', 'maple', 'oak', 'birch', 'willow'].map((id) => natives.findIndex((s) => s.id === id)).join()});
vec3 fallen(vec3 below,vec2 p,float shed,float moist,float footprint,vec3 resolved){
  vec2 q=mat2(.8,.6,-.6,.8)*p;
  float cover=sat(shed*(.62+.9*resolved.y*tuftNoise(p/.6)+.5*resolved.z*tuftNoise(q/2.3)));
  float wet=mix(1.,.5,smoothstep(.3,.85,moist));
  float seen=resolved.x;
  vec3 low=vec3(.075,.045,.028)*wet,high=vec3(.36,.225,.13)*wet;
  vec3 far=mix(below,mix(low,high,.35),cover);
  if(seen<=0.||cover<=0.)return far;
  // From the top down, until something hides what lies below.
  vec3 near=vec3(0.);
  float open=1.;
  // One kind of tree stands over a patch, with a few strays from others.
  int own=int(3.99*sat(.5+1.5*tuftNoise(q/9.)));
  if(moist>.6+.4*tuftNoise(p/13.))own=4;
  for(int l=2;l>=0&&open>.02;l--){
    float size=l==0?.075:l==1?.1:.085;
    vec2 u=(l==1?q:p)/size+31.*float(l),base=floor(u-.5);
    for(int k=3;k>=0&&open>.02;k--){
      vec2 cell=base+vec2(k&1,k>>1);
      ivec2 c=ivec2(cell)*4;
      if(tuftHash(c+ivec2(0,1))>1.15*cover)continue;
      vec4 r=vec4(tuftHash(c),tuftHash(c+ivec2(1,0)),0.,0.);
      vec2 d=u-cell-r.xy;
      if(dot(d,d)>.27)continue;
      r.zw=vec2(tuftHash(c+ivec2(2,0)),tuftHash(c+ivec2(3,0)));
      vec2 t=vec2(tuftHash(c+ivec2(1,1)),tuftHash(c+ivec2(2,1)));
      float turn=6.2832*r.z,len=.72+.28*r.w;
      vec2 way=vec2(cos(turn),sin(turn));
      float a=dot(d,way)/len+.5,w=(d.y*way.x-d.x*way.y)/len;
      if(a<=0.||a>=1.)continue;
      vec4 cut=kindBlade[shedKinds[t.x>.8?int(19.99*(t.x-.8)):own]];
      float side=w>0.?1.:-1.,b=(a-.14)/.86;
      w=abs(w);
      float fine=footprint/(size*len)+.01,half_=max(bladeHalf(b,side,cut,r),.014);
      float on=sat(.5+(half_-w)/fine);
      if(on<=0.)continue;
      float shows=1.-smoothstep(.03,.14,fine);
      vec3 dye=mix(low,high,t.y*t.y+.12)*(.7+.15*float(l));
      dye*=1.+shows*(.35*(1.-smoothstep(.008,.03,w))+.12*cos((b-w*.75)*44.)-.25*smoothstep(.6,1.,w/half_));
      near+=open*on*dye;
      open*=1.-on;
    }
  }
  return mix(far,near+open*mix(below,low,.6*cover),seen);
}
vec4 chartOf(vec2 p){
  vec4 sum=vec4(0.);
  chartHeight=0.;
  if(chartAt.z<=0.)return sum;
  // Squares that end nearer than this have nothing to give.
  vec2 off=abs(p-chartAt.xy);
  float away=max(off.x,off.y);
  chartDeep=.5*(1.-smoothstep(${f(thinning.reach * 0.08)},${f(thinning.reach * 0.4)},length(vec3(p-chartAt.xy,chartAt.w))));
${texels.map((v, l) => `  if(away<${f(0.43 * across * v)}&&sum.a<.999){
    float height,w=1.-sum.a;
    sum+=w*chartLevel(p,${l},${f(v)},height);
    chartHeight+=w*height;
  }`).join('\n')}
  chartHeight/=max(sum.a,.001);
  return vec4(sum.rgb/max(sum.a,.001),sum.a);
}
`

const localSide = 128, leafReach = 16
type LocalSquare = { x: number; z: number }
type Stand = { trees: Float32Array; offsets?: number[] }
// A square is queried only within its half-side. Keep every root in
// the surrounding halo, including those exactly on the outer boundary.
function outside(square: LocalSquare, trees: Float32Array, k: number, reach: number) {
  const half = localSide / 2 + reach
  return Math.abs(trees[k] - square.x) > half || Math.abs(trees[k + 2] - square.z) > half
}

/** How close a place is to the foot of a tree: 1 at the trunk, 0 where its
 * roots and most of what it sheds end. */
export function feet(woods: readonly Stand[], square?: LocalSquare) {
  const side = 8,
    cells = new Map<number, number[]>()
  const cell = (i: number, j: number) => (i + 32768) * 65536 + j + 32768
  for (const { trees, offsets } of woods)
    for (let r = 0, n = offsets?.length ?? trees.length / 8; r < n; r++) {
      const k = offsets ? offsets[r] : r * 8
      if (square && outside(square, trees, k, side)) continue
      const kind = trees[k + 7],
        tall = trees[k + 3]
      if (tall < 3 || (kind >= grown ? !natives[kind].tree : kind > 3)) continue
      const key = cell(Math.floor(trees[k] / side), Math.floor(trees[k + 2] / side))
      const held = cells.get(key)
      const radius = Math.min(side, 1.2 + 0.17 * tall)
      if (held) held.push(trees[k], trees[k + 2], radius)
      else cells.set(key, [trees[k], trees[k + 2], radius])
    }
  if (!cells.size) return () => 0
  return (x: number, z: number) => {
    const i = Math.floor(x / side),
      j = Math.floor(z / side)
    let near = 0
    for (let b = j - 1; b <= j + 1; b++)
      for (let a = i - 1; a <= i + 1; a++) {
        const held = cells.get(cell(a, b))
        if (!held) continue
        for (let k = 0; k < held.length; k += 3) {
          const dx = held[k] - x, dz = held[k + 1] - z, radius = held[k + 2]
          if (Math.abs(dx) >= radius || Math.abs(dz) >= radius) continue
          const off = Math.hypot(dx, dz) / radius
          if (off < 1) near = Math.max(near, 1 - off * off * (3 - 2 * off))
        }
      }
    return near
  }
}

/** Trees that drop their leaves on a place, each with how near it is, 0 to 1. */
function above(woods: readonly Stand[], square?: LocalSquare) {
  const side = leafReach,
    cells = new Map<number, number[]>()
  const cell = (i: number, j: number) => (i + 32768) * 65536 + j + 32768
  for (const { trees, offsets } of woods)
    for (let r = 0, n = offsets?.length ?? trees.length / 8; r < n; r++) {
      const k = offsets ? offsets[r] : r * 8
      if (square && outside(square, trees, k, side)) continue
      const kind = trees[k + 7],
        tall = trees[k + 3]
      if (tall < 3) continue
      const { tree, leaf } = natives[kind]
      if (!tree || (leaf !== organs.leaves && leaf !== organs.needles)) continue
      const key = cell(Math.floor(trees[k] / side), Math.floor(trees[k + 2] / side))
      const held = cells.get(key)
      if (held) held.push(trees[k], trees[k + 2], tall, kind)
      else cells.set(key, [trees[k], trees[k + 2], tall, kind])
    }
  if (!cells.size) return () => {}
  return (x: number, z: number, each: (near: number, tall: number, kind: number) => void) => {
    const i = Math.floor(x / side),
      j = Math.floor(z / side)
    for (let b = j - 1; b <= j + 1; b++)
      for (let a = i - 1; a <= i + 1; a++) {
        const held = cells.get(cell(a, b))
        if (!held) continue
        for (let k = 0; k < held.length; k += 4) {
          // The wind carries them about as far as the tree is tall.
          const dx = held[k] - x, dz = held[k + 1] - z, radius = Math.min(side, 3 + held[k + 2])
          if (Math.abs(dx) >= radius || Math.abs(dz) >= radius) continue
          const off = Math.hypot(dx, dz) / radius
          if (off < 1) each((1 - off) ** 2, held[k + 2], held[k + 3])
        }
      }
  }
}
/** Which trees drop their leaves on a place: kind and share, in pairs. */
export function shedders(woods: readonly { trees: Float32Array }[], trees = above(woods)) {
  return (x: number, z: number) => {
    const sum = new Map<number, number>()
    let all = 0
    trees(x, z, (near, tall, kind) => {
      sum.set(kind, (sum.get(kind) ?? 0) + tall * near)
      all += tall * near
    })
    return [...sum].flatMap(([kind, share]) => [kind, share / all])
  }
}
/** How closed the crowns over a place are, 0 to 1. The survey knows a wood
 * only as a share of a wide square, and its glades lie between real trees. */
export function crowns(woods: readonly { trees: Float32Array }[], trees = above(woods)) {
  return (x: number, z: number) => {
    let sum = 0
    trees(x, z, (near) => (sum += near))
    return 1 - Math.exp(-3 * sum)
  }
}

// A 384 m patch crosses several 128 m squares. Split it once, on demand,
// keeping offsets into its immutable survey instead of copying plant records.
// A root can touch four squares. Keep the full leaf halo even for short trees.
type Patch = { trees: Float32Array; squares?: Map<number, number[]> }
const squareKey = (i: number, j: number) => i * 65536 + j
function splitPatch(trees: Float32Array) {
  const squares = new Map<number, number[]>()
  for (let k = 0; k < trees.length; k += 8) {
    if (trees[k + 3] < 3) continue
    const x = trees[k], z = trees[k + 2]
    const left = Math.floor((x - leafReach) / localSide), right = Math.floor((x + leafReach) / localSide)
    const top = Math.floor((z - leafReach) / localSide), bottom = Math.floor((z + leafReach) / localSide)
    for (let j = top; j <= bottom; j++) for (let i = left; i <= right; i++) {
      const key = squareKey(i, j), offsets = squares.get(key)
      if (offsets) offsets.push(k)
      else squares.set(key, [k])
    }
  }
  return squares
}

/** The coarse chart touches 9 × 9 squares, with extra squares on approach.
 * Keep patch order across worker bands. It determines leaf sums at seams. */
export function nearbyTrees(woods: readonly { x?: number; z?: number; trees: Float32Array }[]) {
  const side = localSide
  const patches = new Map<number, Patch[]>()
  // A stand with no bounds can touch any square. In that case build the
  // small global index directly, preserving its place among bounded stands.
  if (woods.some((p) => p.x === undefined || p.z === undefined)) {
    const canopy = above(woods)
    return { feet: feet(woods), crowns: crowns(woods, canopy), shedders: shedders(woods, canopy) }
  }
  let ready = false
  function prepare() {
    const reach = side / 2 + 192 + leafReach
    for (const p of woods) {
      const source: Patch = { trees: p.trees }
      const left = Math.ceil((p.x! - reach) / side - 0.5), right = Math.floor((p.x! + reach) / side - 0.5)
      const top = Math.ceil((p.z! - reach) / side - 0.5), bottom = Math.floor((p.z! + reach) / side - 0.5)
      for (let j = top; j <= bottom; j++) for (let i = left; i <= right; i++) {
        const key = squareKey(i, j), list = patches.get(key)
        if (list) list.push(source)
        else patches.set(key, [source])
      }
    }
    ready = true
  }
  function index(i: number, j: number, key: number) {
    if (!ready) prepare()
    const near: Stand[] = []
    for (const p of patches.get(key) ?? []) {
      p.squares ??= splitPatch(p.trees)
      const offsets = p.squares.get(key)
      if (offsets) near.push({ trees: p.trees, offsets })
    }
    const square = { x: (i + 0.5) * side, z: (j + 0.5) * side }
    const canopy = above(near, square)
    return { foot: feet(near, square), cover: crowns(near, canopy), leaves: shedders(near, canopy) }
  }
  const held = new Map<number, ReturnType<typeof index>>()
  const at = (x: number, z: number) => {
    const i = Math.floor(x / side), j = Math.floor(z / side), key = squareKey(i, j)
    let local = held.get(key)
    if (!local) {
      if (held.size >= 128) held.delete(held.keys().next().value!)
      held.set(key, local = index(i, j, key))
    }
    return local
  }
  return {
    feet: (x: number, z: number) => at(x, z).foot(x, z),
    crowns: (x: number, z: number) => at(x, z).cover(x, z),
    shedders: (x: number, z: number) => at(x, z).leaves(x, z),
  }
}

const eased = (v: number) => {
  const t = Math.min(1, Math.max(0, v))
  return t * t * (3 - 2 * t)
}
/** Share of the year's growth that cold ground takes, by its mean kelvin. */
export const frost = (kelvin: number) => eased((271 - kelvin) / 10)

/** What it is like at a place, from the survey of the land. */
export function habitat(
  data: LandData,
  climate: Float32Array,
  height: (x: number, z: number) => number,
  foot: (x: number, z: number) => number = () => 0,
  crown: (x: number, z: number) => number = () => 1,
) {
  const { axis, south: down = axis, biomes, theme } = data
  const n = axis.length,
    ground = reading(data),
    strawy = drying(data),
    frosted = hold(data)
  const bare = { alpine: 0, meadow: 0, marsh: 0, dune: 1, badlands: 2, ice: 3 }[theme]
  const soils = [
    [0.13, 0.09, 0.055],
    [0.42, 0.28, 0.16],
    [0.3, 0.15, 0.085],
    [0.18, 0.18, 0.18],
  ][bare]
  const c = (v: number) => Math.min(1, Math.max(0, v))
  return (x: number, z: number, out: Float32Array, at: number) => {
    x = Math.min(axis[n - 1], Math.max(axis[0], x))
    z = Math.min(down[n - 1], Math.max(down[0], z))
    ground.go(x, z)
    const share = ground.cover
    const wet = ground.moist(),
      wood = c(ground.trees(climate)),
      kelvin = ground.kelvin()
    const snow = share(6),
      dry = biomes ? c(share(5) + 0.6 * share(4)) : bare === 1 || bare === 2 ? 0.8 : 0
    // Where the survey sees no cover, the ground is drawn bare.
    const living = biomes
      ? c((share(0) + share(1) + share(2) + 0.6 * share(3) + 0.35 * share(4) - 0.05) / 0.4)
      : 1
    // Snow lies where `land/ground.ts` draws it.
    const buried = 0.95 * eased((snow - 0.1) / 0.25)
    const room = clearance(data, x, z, true)
    // The survey calls all graded ground paved. Beside the pavement it is soil,
    // where grass comes back little by little.
    const verge = room > 0 && clearance(data, x, z) <= 0
    const rock = verge ? 0 : c(ground.rock())
    const worn = c(1 - room / (verge ? 25 : 9))
    // Bark, twigs and leaves pile up at a trunk, in shade and among roots.
    const near = room <= 0 ? 0 : foot(x, z)
    // In a glade there is light, and little falls. Wet ground turns what fell
    // to soil within the year, so moss and grass come through.
    const roof = room <= 0 || !wood ? 0 : wood * (0.2 + 0.8 * crown(x, z))
    // The small worlds were surveyed wetter.
    const drunk = data.globe ? 0.02 + 1.1 * c(wet) : 0.3 + 0.85 * c(wet)
    const water = c((drunk + 0.12 * share(2)) * (1 - 0.72 * dry))
    // Needles sour the soil of cold woods, also between the trees. Moss and low
    // heath bear that, grass hardly does.
    const sour = data.globe ? eased((wood - 0.12) / 0.35) * eased((290 - kelvin) / 5) : 0
    const rots = 1 - 0.5 * eased((water - 0.5) / 0.4)
    const top = height(x, z)
    // Waves turn the sand of a beach over and take what falls on it.
    // Turf drowns where water stands all year.
    const settled = (1 - beach(data, top, share(5))) * (1 - eased((ground.pool() + 0.2) / 0.16))
    out.set(
      [
        top,
        water,
        // Under leaves that never fall it is too dark for grass.
        (1 - (0.55 + 0.4 * Math.max(lush(kelvin, wet), sour)) * roof) * (1 - 0.45 * near),
        room <= 0
          ? 0
          : 0.7 *
            settled *
            (1 - frosted(ground, height, x, z)) *
            living *
            sown(data, x, z, share(5), wet, ground.laid()) *
            (1 - buried) *
            (1 - 0.85 * rock) *
            (1 - (data.globe ? 0.85 : 0.6) * dry) *
            (1 - 0.5 * near) *
            (1 - 0.82 * sour) *
            (verge ? 1 - 0.7 * worn : 1),
        c(0.03 + 0.55 * rock + 0.5 * share(7)),
        room <= 0 ? 0 : settled * Math.max(0.85 * rots * roof, 0.95 * near, 0.35 * sour),
        worn,
        c(Math.max(snow * 1.4, frost(kelvin))),
        kelvin,
        c(0.2 + 0.7 * dry),
        0.35,
        ...soils,
        data.globe ? strawy(ground) : eased((kelvin - 285) / 12) * (1 - eased((water - 0.5) / 0.32)),
      ],
      at,
    )
  }
}

type Part = { mesh: Mesh; buffer: Buffer; bytes: number }
type Held = {
  i: number
  j: number
  level: number
  asked: number
  strewn: boolean
  slot?: Float32Array
  reserved?: number
  reserve?: Plot
  /** How far the ground between hummocks lies below the drawn land. */
  sunk?: Float32Array
  near: number
  ranks?: Uint32Array
  /** Share already present before the current sowing and its progress. */
  previous?: number
  arrived?: number
  low: number
  high: number
  blades?: Part
  still?: Part & { tris: number }
}

type Answer = { plot?: Plot; strewn?: Strewn; chart?: ReturnType<typeof survey> }

// A gap between plots releases the last submesh's program even though the
// lawn is still in view. Hold one cache reference per actual shader until
// the last survey on this terrain retires. Meshes, VAOs and all material
// bindings still belong to the individual plots and surveys.
const lawnPrograms = sharedSurvey((scene: Scene) => {
  const held = new Set<Effect>()
  return {
    keep({ effect }: { effect: Effect }) {
      if (held.has(effect) || effect.isDisposed) return
      // Babylon's createEffect acquires a reference on an exact cache hit.
      const acquired = scene.getEngine().createEffect(
        effect.name, effect.getAttributesNames(), effect.getUniformNames(), effect.getSamplers(), effect.defines,
      )
      if (acquired === effect) held.add(effect)
      else acquired.dispose()
    },
    dispose() {
      for (const effect of held) if (!effect.isDisposed) effect.dispose()
      held.clear()
    },
  }
})

export function lawn(
  root: TransformNode,
  data: LandData,
  climate: Float32Array,
  common: { defines: string[]; uniforms: string[]; samplers: string[] },
  cover: RawTexture,
  /** Middle of the map of shade, east and south, and its width. */
  sheet: Vector3,
  /** Heights of the drawn tiles, from `land/footings.ts`. */
  terrain: BaseTexture,
  traced: boolean,
  woods: readonly { trees: Float32Array }[] = [],
) {
  const scene = root.getScene(),
    engine = scene.getEngine()
  // The ground that is drawn, once the caller has given it.
  const drawn: { height?: (x: number, z: number) => number | undefined } = {}
  const soil = reading(data),
    mounded = mounds(data)
  const level = (x: number, z: number) => drawn.height?.(x, z) ?? elevation(data, x, z)
  const local = nearbyTrees(woods)
  const at = habitat(data, climate, level, local.feet, local.crowns)
  const trees = local.shedders
  const world = sowing(data) >>> 0
  const each = steps + 1
  const table = RawTexture.CreateRGBATexture(
    new Float32Array((wrap * each) ** 2 * 4),
    wrap * each,
    wrap * each,
    scene,
    false,
    false,
    Texture.NEAREST_SAMPLINGMODE,
    Constants.TEXTURETYPE_FLOAT,
  )
  table.name = 'Lawn • heights'
  const { axis, south: down = axis } = data
  const chartU = (v: number, axis: Float64Array) => {
    const i = locate(axis, v)
    return (i + (v - axis[i]) / (axis[i + 1] - axis[i]) + 0.5) / axis.length
  }
  const make = (
    name: string,
    vertexSource: string,
    fragmentSource: string,
    attributes: string[],
    air: boolean,
  ) => {
    const m = new ShaderMaterial(
      name,
      scene,
      { vertexSource, fragmentSource },
      {
        ...common,
        attributes,
        uniforms: [
          ...common.uniforms,
          'bounds',
          'nested',
          'extent',
          'site',
          'plotScale',
          ...canopyUniforms,
          ...(air ? ['sown', 'ring', 'ringNext', 'grid', 'detailGrain', 'fillLawn', ...airUniforms] : []),
        ],
        samplers: [...common.samplers, 'heightfield', 'terrain', 'cover', 'table'],
      },
    )
    m.backFaceCulling = false
    m.setTexture('cover', cover)
      .setTexture('table', table)
      .setTexture('terrain', terrain)
      .setVector3('extent', sheet)
    return m
  }
  const blades = bladeFragment(traced)
  const bladed = levels.map((l, k) =>
    make(
      'Lawn ' + k,
      bladeVertex,
      blades,
      ['position', 'place', 'turn', 'form', 'rest'],
      true,
    ).setFloat('sown', shareAt(l.from)),
  )
  const litter = make(
    'Litter',
    stillVertex,
    stillFragment(traced),
    ['place', 'facing', 'ink', 'trim'],
    false,
  )
  const fields = afar({
    root,
    material: (k) =>
      make(
        'Lawn afar ' + k,
        farVertex,
        blades,
        ['position', 'place', 'turn', 'form', 'rest'],
        true,
      ).setFloat('sown', 1),
    world,
    sample: at,
    height: level,
    room: (x, z) => clearance(data, x, z, true),
    grid: [axis, down],
    chart: chartU,
  })
  const nearMaterials = [...bladed, litter]
  const materials = [...nearMaterials, ...fields.materials]
  const programs = lawnPrograms(scene, terrain, data.seed)
  // A pending survey can be cancelled before its plant generator returns.
  const retire = root.onDisposeObservable.addOnce(programs.release)
  for (const m of materials) m.onEffectCreatedObservable.add(programs.value.keep)
  // One strip for each number of steps, which narrows to a point.
  const strips = levels.map(({ rows }) => {
    const positions: number[] = [],
      indices: number[] = []
    for (let r = 0; r < rows; r++) {
      positions.push(-1, r / rows, rows, 1, r / rows, rows)
      const a = r * 2
      if (r + 1 < rows) indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
      else indices.push(a, a + 1, a + 2)
    }
    positions.push(0, 1, rows)
    return { positions, indices }
  })
  const pixels = new Uint8Array(across * (chartRows + riseRows) * 4)
  const chart = RawTexture.CreateRGBATexture(
    pixels,
    across,
    chartRows + riseRows,
    scene,
    false,
    false,
    Texture.NEAREST_SAMPLINGMODE,
  )
  chart.name = 'Lawn • chart'
  const chartAt = new Vector4()
  const squares: (string | undefined)[] = new Array((across / block) ** 2 * texels.length)
  const revisions = new Uint32Array(squares.length)
  // The bottom rows of the same sampler hold mean height and readiness.
  // One small write a frame covers all arrivals and evictions, including a
  // jump across the entire wrapping texture. The colour bytes stay immutable.
  const rises = new Uint8Array(riseAcross * riseRows * 4)
  const arriving = new Map<number, { heights: Float32Array; progress: number }>()
  const riseAt = (slot: number, share: number, heights?: Float32Array) => {
    const row = across / block
    const x = (slot % row) * riseSide,
      y = Math.floor(slot / row) * riseSide
    for (let j = 0; j < riseSide; j++)
      for (let i = 0; i < riseSide; i++) {
        const k = ((y + j) * riseAcross + x + i) * 4
        rises[k] = heights ? Math.round(Math.min(1, heights[j * riseSide + i] / tuftTop) * 255) : 0
        rises[k + 1] = Math.round(255 * share)
      }
  }

  // Skip only when the entire coarsest chart (including its last square)
  // and every nearby plot are inside the uninterrupted apron.
  const port = !traced && data.port ? portSite(data.theme) : undefined
  const margin = Math.max(lawnReach(1.5) + 3 * span, Math.max(...texels) * (across / 2 + block))
  let worker: Worker | undefined
  let helper: Worker | undefined, helping = 0, started = Infinity
  let rest: ReturnType<typeof setTimeout> | undefined
  let canHelp = (globalThis.navigator?.hardwareConcurrency ?? 0) >= 8
  const waiting = new Map<number, (r: Answer) => void>()
  const stats = {
    sown: 0,
    prepared: 0,
    reused: 0,
    spareBytes: 0,
    dormantBytes: 0,
    resumed: 0,
    ms: 0,
    worst: 0,
    blades: 0,
    triangles: 0,
    draws: 0,
    bytes: 0,
    plots: 0,
    waiting: 0,
    whole: false,
  }
  const overlap = { visible: false, ready: false, offer: fields.offer, inherit: fields.inherit }
  let turn = 1,
    gone = false
  function hand() {
    const w = new Worker(new URL('./pasture.worker.ts', import.meta.url), { type: 'module' })
    w.onmessage = complete
    return w
  }
  function ask(task: Task, id: number, done: (r: Answer) => void) {
    if (!worker) {
      started = performance.now()
      worker = hand()
    }
    // The first sweep belongs to the plots under the lens. Only after that
    // head start can a large backlog borrow a second worker. Both share the
    // same six jobs in flight so a turn never waits behind two long queues.
    if (canHelp && !helper && wanted.length >= 24 && performance.now() - started >= 400) {
      try {
        helper = hand()
      } catch {
        // A browser may impose a smaller worker quota than the CPU count.
        canHelp = false
      }
    }
    if (helper && 2 * helping < waiting.size) {
      if (rest !== undefined) clearTimeout(rest)
      rest = undefined
      helping++
      waiting.set(id, (answer) => {
        helping--
        if (!helping)
          rest = setTimeout(() => {
            helper?.terminate()
            helper = rest = undefined
          }, 750)
        done(answer)
      })
      helper.postMessage(task)
    } else {
      waiting.set(id, done)
      worker.postMessage(task)
    }
  }
  function complete({ data }: MessageEvent<Answer & { ms: number }>) {
    if (gone) return
    stats.sown++
    stats.ms += data.ms
    stats.worst = Math.max(stats.worst, data.ms)
    const id = (data.plot ?? data.strewn ?? data.chart)!.id
    const done = waiting.get(id)
    waiting.delete(id)
    done?.(data)
    pump()
  }
  /** What is missing, most wanted first. The worker is kept busy between
   * frames too, so a slow frame does not slow the sowing. */
  let wanted: { rank: number; go: () => void }[] = []
  function pump() {
    while (waiting.size < flying && wanted.length) wanted.shift()!.go()
  }
  const sample = (x0: number, z0: number, side: number, n = steps) => {
    const g = new Float32Array((n + 1) ** 2 * channels)
    for (let j = 0; j <= n; j++)
      for (let i = 0; i <= n; i++)
        at(x0 + (i * side) / n, z0 + (j * side) / n, g, (j * (n + 1) + i) * channels)
    return g
  }

  const plots = new Map<string, Held>()
  const orbit = grassOrbit()
  const flight = grassFlight()
  const sweep = grassSweep(span)
  const parked = parkedCraft()
  const dormant = plotCache<Held>(300, 16 * 1024 * 1024, clear)
  // Outside the active disc the height slot can wrap under another plot.
  // Keep only the identity of its last upload, never a mesh reference.
  const owner = new Array<Float32Array | undefined>(wrap * wrap)
  let preparing = 0, room = true
  function forget(p: Held) {
    if (!p.reserve) return
    stats.spareBytes -= p.reserve.blades.byteLength + p.reserve.ranks.byteLength
    p.reserve = undefined
    if (stats.spareBytes < 6 * 1024 * 1024) room = true
  }
  function reserve(p: Held, key: string, to: number) {
    preparing++
    p.reserved = to
    const { i, j } = p
    const id = turn++
    const ground = sample(i * span, j * span, span)
    ask({ sow: { id, world, i, j, level: to, ground } }, id, ({ plot }) => {
      preparing--
      p.reserved = undefined
      // Only keep the worker buffer. It must not change the visible
      // mesh or add any GPU work before a real request for more blades.
      if (plot && plots.get(key) === p && plot.level < p.level) {
        forget(p)
        p.reserve = plot
        stats.spareBytes += plot.blades.byteLength + plot.ranks.byteLength
        if (stats.spareBytes > 8 * 1024 * 1024) {
          forget(p)
          room = false
        } else stats.prepared++
      }
    })
  }
  /** Puts the heights of a plot into the table. Finer ground may load after
   * the plot was sown, so this is done again from time to time. */
  function settle(p: Held) {
    const slot = p.slot ?? new Float32Array(each * each * 4)
    let moved = !p.slot
    p.sunk ??= Float32Array.from({ length: each * each }, (_, k) => {
      const x = (p.i + (k % each) / steps) * span,
        z = (p.j + Math.floor(k / each) / steps) * span
      soil.go(x, z)
      return mounded(soil, level, x, z)
    })
    let low = Infinity,
      high = -Infinity
    for (let k = 0; k < each * each; k++) {
      const x = (p.i + (k % each) / steps) * span,
        z = (p.j + Math.floor(k / each) / steps) * span,
        y = level(x, z) - p.sunk[k]
      low = Math.min(low, y)
      high = Math.max(high, y)
      if (Math.abs(slot[4 * k] - y) > 0.001) moved = true
      slot[4 * k] = y
      if (!p.slot) {
        slot[4 * k + 1] = chartU(x, axis)
        slot[4 * k + 2] = chartU(z, down)
      }
    }
    // A finer tile can change the height by metres. The frustum and LOD
    // tests must follow the roots even for plots that are already sown.
    if (low !== p.low || high !== p.high) {
      p.low = low
      p.high = high
      if (p.blades) bound(p.blades.mesh, p)
      if (p.still) bound(p.still.mesh, p)
    }
    p.slot = slot
    const texture = table.getInternalTexture()
    const u = ((p.i % wrap) + wrap) % wrap,
      v = ((p.j % wrap) + wrap) % wrap
    const index = v * wrap + u
    if (!texture || (!moved && owner[index] === slot)) return
    owner[index] = slot
    ;(engine as Engine).updateTextureData(texture, slot, u * each, v * each, each, each)
  }
  let next = 0
  const drop = (part?: Part) => {
    part?.mesh.dispose()
    part?.buffer.dispose()
  }
  // Litter drops out well before a whole plot leaves the active disc.
  const debris = plotCache<NonNullable<Held['still']>>(40, 2 * 1024 * 1024, drop)
  function clear(p: Held) {
    forget(p)
    drop(p.blades)
    drop(p.still)
    p.blades = p.still = undefined
  }
  function nearCraft(p: Held) {
    const dx = (p.i + 0.5) * span + root.position.x, dz = (p.j + 0.5) * span + root.position.z
    return dx * dx + dz * dz <= 40 * 40
  }
  function retirePlot(key: string, p: Held, resting: boolean) {
    if (!resting || !p.blades || !p.slot || !nearCraft(p)) {
      clear(p)
      return
    }
    forget(p)
    p.blades.mesh.setEnabled(false)
    p.still?.mesh.setEnabled(false)
    const size = p.blades.bytes + (p.still?.bytes ?? 0) + (p.ranks?.byteLength ?? 0) +
      p.slot.byteLength + (p.sunk?.byteLength ?? 0)
    // Keep a new identity. A late worker answer for the old one must stay
    // invalid even after a round trip to exactly the same plot.
    dormant.keep(key, { ...p, asked: p.level, reserved: undefined, strewn: !!p.still }, size)
  }
  function place(name: string, p: Held, material: ShaderMaterial) {
    const mesh = new Mesh(name, scene)
    mesh.parent = root
    mesh.isPickable = false
    mesh.position.set(p.i * span, 0, p.j * span)
    mesh.material = material
    mesh.metadata = { skipRadiance: true }
    return mesh
  }
  const bound = (mesh: Mesh, p: Held) => {
    mesh.setBoundingInfo(
      new BoundingInfo(
        new Vector3(-0.7, p.low - 0.5, -0.7),
        new Vector3(span + 0.7, p.high + 2, span + 0.7),
      ),
    )
  }
  function receive(p: Held, plot: Plot) {
    // The two workers can finish in either order. A coarse reply is a
    // useful stand-in until a finer one lands. Replacing that finer mesh
    // would leave this plot coarse until eviction, since asked stays fine.
    if (plot.level >= p.level) return
    if (p.reserve && plot.level <= p.reserve.level) forget(p)
    p.previous = p.blades ? shareAt(levels[p.level].from) : 0
    p.arrived = 0
    drop(p.blades)
    p.blades = undefined
    p.level = plot.level
    p.ranks = plot.ranks
    if (plot.count) {
      const mesh = place('Lawn plot', p, bladed[plot.level])
      const { positions, indices } = strips[plot.level]
      mesh.setVerticesData('position', positions)
      mesh.setIndices(indices)
      const buffer = new Buffer(
        engine,
        new Uint8Array(plot.blades),
        false,
        bladeBytes,
        false,
        true,
        true,
      )
      const part = (kind: string, offset: number, count: number, type: number, normal: boolean) =>
        mesh.setVerticesBuffer(
          new VertexBuffer(
            engine,
            buffer,
            kind,
            false,
            false,
            bladeBytes,
            true,
            offset,
            count,
            type,
            normal,
            true,
          ),
        )
      part('place', 0, 2, VertexBuffer.UNSIGNED_SHORT, true)
      for (const [k, kind] of ['turn', 'form', 'rest'].entries())
        part(kind, 4 + 4 * k, 4, VertexBuffer.UNSIGNED_BYTE, true)
      mesh.forcedInstanceCount = plot.count
      bound(mesh, p)
      p.blades = { mesh, buffer, bytes: plot.blades.byteLength }
    }
  }
  function litters(p: Held, strewn: Strewn) {
    drop(p.still)
    p.still = undefined
    if (strewn.indices.length) {
      const mesh = place('Litter plot', p, litter)
      const n = strewn.mesh.byteLength / vertexBytes
      const shape = new Geometry('Litter plot', scene)
      const buffer = new Buffer(
        engine,
        new Uint8Array(strewn.mesh),
        false,
        vertexBytes,
        false,
        false,
        true,
      )
      const part = (kind: string, offset: number, count: number, type: number, normal: boolean) =>
        shape.setVerticesBuffer(
          new VertexBuffer(
            engine,
            buffer,
            kind,
            false,
            false,
            vertexBytes,
            false,
            offset,
            count,
            type,
            normal,
            true,
          ),
          n,
        )
      part('place', 0, 3, VertexBuffer.UNSIGNED_SHORT, true)
      part('facing', 8, 4, VertexBuffer.BYTE, true)
      part('ink', 12, 4, VertexBuffer.UNSIGNED_BYTE, true)
      part('trim', 6, 2, VertexBuffer.UNSIGNED_BYTE, true)
      shape.setIndices(strewn.indices, n)
      shape.applyToMesh(mesh)
      // Babylon only makes this by itself for meshes that have positions.
      mesh.subMeshes = []
      new SubMesh(0, 0, n, 0, strewn.indices.length, mesh, undefined, false)
      bound(mesh, p)
      p.still = {
        mesh,
        buffer,
        tris: strewn.indices.length / 3,
        bytes: strewn.mesh.byteLength + strewn.indices.byteLength,
      }
    }
  }

  const eye = new Vector3(),
    gaze = new Vector3(),
    forward = Vector3.Forward(true)
  /** `x`, `y`, `z`: the camera in site metres. */
  function update(x: number, y: number, z: number, pixel = 0) {
    const paved =
      port &&
      Math.abs(x - port.apron[0]) + margin + port.corner < port.apron[2] &&
      Math.abs(z - port.apron[1]) + margin + port.corner < port.apron[3]
    const above = y - level(x, z)
    eye.set(x, y, z)
    const lens = scene.activeCamera
    lens?.getDirectionToRef(forward, gaze)
    const aspect = lens ? engine.getAspectRatio(lens) : 1
    const cone = lens ? sight(lens.fov, aspect) : undefined
    const line = lens ? flight(root.position, x, z, above, gaze, lens.fov, aspect, engine.getDeltaTime()) : undefined
    wanted = []
    let waitingForReserve = false
    const lowEye = orbit(x, y, z, lens?.globalPosition, engine.getDeltaTime(), level)
    const resting = parked(root.position, engine.getDeltaTime())
    if (!resting && dormant.size) dormant.trim(12)
    if (!resting && debris.size) debris.trim(4)
    const predict = lowEye && engine.getRenderingCanvas()?.dataset.state === 'ready' &&
      room && preparing < 3 ? lowEye : undefined
    const spare: { distance: number; key: string; plot: Held; to: number }[] = []
    const stretch = stretchFor(pixel, projects(tallestTuft, forms.grass.forms[0].until)),
      far = lawnReach(stretch)
    // Start sowing before any blade can be seen on approach. In particular
    // the altitude ceiling must not cut a whole field during its fade.
    const reach = !paved && Math.abs(above) < far + 2 * span ? far : 0
    const movingEye = sweep(x, z, above, gaze, lens?.fov ?? 0, aspect, engine.getDeltaTime(),
      !!reach && resting && !line && root.isEnabled(), stats.whole)
    const litterRange = litterReach * stretch
    stats.blades = stats.triangles = stats.draws = stats.bytes = 0
    if (reach) {
      const air = airflowOf(scene)
      const snow = canopyOf(scene)
      for (const m of nearMaterials) {
        m.setVector3('site', root.position).setFloat('plotScale', 1 / stretch)
        snow.bind(m)
      }
      for (const m of bladed) air.bind(m)
      const apron = reach + span
      const i0 = Math.floor((x - apron) / span),
        i1 = Math.floor((x + apron) / span),
        j0 = Math.floor((z - apron) / span),
        j1 = Math.floor((z + apron) / span)
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) {
          const u = (i + 0.5) * span - x,
            v = (j + 0.5) * span - z
          // Roots can extend half a metre beyond their plot in both axes.
          const dx = Math.max(Math.abs(u) - span / 2 - 0.5, 0),
            dz = Math.max(Math.abs(v) - span / 2 - 0.5, 0)
          if (dx * dx + dz * dz > apron * apron) continue
          const key = i + ' ' + j
          let p = plots.get(key)
          if (!p && dormant.size) {
            p = dormant.take(key)
            if (p) {
              // The contact mesh or a finer tile may have arrived while
              // this was hidden. Refresh heights before culling any roots.
              settle(p)
              plots.set(key, p)
              stats.resumed++
            }
          }
          if (!p) {
            const low = level((i + 0.5) * span, (j + 0.5) * span)
            plots.set(key, (p = { i, j, level: 99, asked: 99, strewn: false, near: 0, low, high: low }))
          }
          p.near = Math.hypot(dx, dz, Math.max(y - p.high - 0.3, p.low - y, 0))
          if (predict && p.reserved === undefined && p.asked >= p.level) {
            const du = Math.max(0, Math.abs(u + x - predict.x) - span / 2 - .5)
            const dv = Math.max(0, Math.abs(v + z - predict.z) - span / 2 - .5)
            const distance = Math.hypot(du, dv, Math.max(predict.y - p.high - .3, p.low - predict.y, 0))
            if (distance < 6 * span && distance < p.near && (u * gaze.x + v * gaze.z > -span || distance < 8)) {
              const at = bladeRange(distance, stretch)
              let next = levels.length - 1
              while (next && levels[next].from > at) next--
              if (next < Math.min(p.level, p.reserve?.level ?? 99))
                spare.push({ distance, key, plot: p, to: next })
            }
          }
          if (p.near > apron) continue
          const h = (p.low + p.high) / 2 - y
          const ahead = u * gaze.x + h * gaze.y + v * gaze.z
          // Keep the close ring ready for a reversal. Outside that ring,
          // sow the visible swath plus a guard around the lens.
          if (
            p.near > 4 * span &&
            !inSight(cone, ahead, u * u + v * v + h * h, 5 + (p.high - p.low) / 2)
          )
            continue
          const d = bladeRange(p.near, stretch)
          let to = levels.length - 1
          while (to && levels[to].from > d) to--
          const held = p
          // Grass first, then what lies between it.
          if (!p.strewn && p.near < litterRange + 0.5 && debris.size) {
            p.still = debris.take(key)
            if (p.still) {
              p.strewn = true
              settle(p)
              bound(p.still.mesh, p)
            }
          }
          if (!p.strewn && p.near < litterRange + 0.5)
            wanted.push({
              rank: p.near + 5 + (ahead < -span ? 8 : 0),
              go() {
                held.strewn = true
                const id = turn++
                const ground = sample(i * span, j * span, span)
                ask(
                  {
                    strew: {
                      id,
                      world,
                      i,
                      j,
                      ground,
                      trees: trees((i + 0.5) * span, (j + 0.5) * span),
                    },
                  },
                  id,
                  ({ strewn }) => plots.get(key) === held && litters(held, strewn!),
                )
              },
            })
          if (to < p.level && p.reserve) {
            const available = p.reserve
            if (available.level < p.level) {
              if (!p.slot) settle(p)
              receive(p, available)
              stats.reused++
            }
          }
          if (to < p.level && p.reserved !== undefined && p.reserved <= to) waitingForReserve = true
          if (to < p.level && to < p.asked && to < (p.reserved ?? 99)) {
            wanted.push({
              rank: (p.level === 99 && movingEye
                ? movingEye.rank(u, v, span, p.near) : p.near) +
                (p.level === 99 ? 0 : 6) + (ahead < -span ? 8 : 0),
              go() {
                held.asked = to
                const ground = sample(i * span, j * span, span)
                settle(held)
                const id = turn++
                ask(
                  { sow: { id, world, i, j, level: to, ground } },
                  id,
                  ({ plot }) => plots.get(key) === held && receive(held, plot!),
                )
              },
            })
          }
        }
    }
    next = (next + settling) % Math.max(1, plots.size)
    let order = 0
    const advance = Math.min(50, Math.max(1, engine.getDeltaTime())) / 180
    for (const [key, p] of plots) {
      const off = Math.hypot((p.i + 0.5) * span - x, (p.j + 0.5) * span - z)
      if (!reach || off > reach + 3 * span) {
        retirePlot(key, p, resting)
        plots.delete(key)
        continue
      }
      if (p.slot && (order++ - next + plots.size) % plots.size < settling) settle(p)
      if (p.still && p.near > litterRange + span) {
        if (resting && nearCraft(p)) {
          p.still.mesh.setEnabled(false)
          debris.keep(key, p.still, p.still.bytes)
        } else drop(p.still)
        p.still = undefined
        p.strewn = false
      }
      stats.bytes += (p.blades?.bytes ?? 0) + (p.still?.bytes ?? 0)
      // Cached plots outside the sowing circle retain their old near distance.
      // Every root lies within 3.54 m of its centre, including the 0.5 m skirt.
      // Keep the mesh ready for a reversal without submitting invisible plots.
      const distant = off > reach + span
      // A confirmed empty plot also retires its temporary field.
      if (movingEye && p.level !== 99 && !p.blades) movingEye.ready[plotIndex(p.i, p.j)] = 1
      if (p.blades && p.ranks) {
        // Only blades that some part of the plot is near enough to show.
        const needed = bladeShare(bladeRange(p.near, stretch))
        let share = needed
        // Late answers add widely scattered ranks over several frames. A
        // denser plot never withdraws the blades of its predecessor.
        if (p.arrived !== undefined && p.arrived < 1) {
          p.arrived = Math.min(1, p.arrived + Math.max(advance, movingEye?.advance ?? 0))
          share -= Math.max(0, share - (p.previous ?? 0)) * (1 - eased(p.arrived))
        }
        const supply = shareAt(levels[p.level].from)
        if (movingEye)
          movingEye.ready[plotIndex(p.i, p.j)] = needed > 0 ? Math.min(share, supply) / needed : 1
        const part = Math.min(1, share / supply)
        const count = distant ? 0 : p.ranks[Math.ceil(part * 32)]
        p.blades.mesh.setEnabled(count > 0)
        if (count) p.blades.mesh.forcedInstanceCount = count
      }
      p.still?.mesh.setEnabled(!distant && p.near < litterRange + 0.5)
      if (p.blades?.mesh.isEnabled() && scene.activeCamera?.isInFrustum(p.blades.mesh)) {
        stats.draws++
        stats.blades += p.blades.mesh.forcedInstanceCount
        stats.triangles += p.blades.mesh.forcedInstanceCount * (2 * levels[p.level].rows - 1)
      }
      if (p.still?.mesh.isEnabled() && scene.activeCamera?.isInFrustum(p.still.mesh)) {
        stats.draws++
        stats.triangles += p.still.tris
      }
    }
    wanted.push(
      ...fields.update(x, y, z, !paved, stretch, advance, gaze, cone, (task, done) => {
        const id = turn++
        ask({ afar: { ...task, id } }, id, ({ plot }) => done(plot!))
      }, resting, line, movingEye),
    )
    stats.draws += fields.stats.draws
    stats.blades += fields.stats.blades
    stats.triangles += fields.stats.blades
    stats.dormantBytes = dormant.bytes + debris.bytes + fields.stats.dormantBytes
    stats.bytes += fields.stats.bytes + stats.dormantBytes
    // The chart follows in whole squares, and wraps round in its texture.
    const surveying = !paved && above < 500
    chartAt.set(x, z, surveying ? 1 : 0, above)
    overlap.visible = fields.stats.blades > 0
    overlap.ready = false
    if (surveying) {
      let changed = false
      const hidden = !root.isEnabled() && !!data.globe && !data.town && !data.port
      let covered = hidden && overlap.visible
      const wide = across / block
      texels.forEach((texel, scale) => {
        const side = texel * block
        const a = Math.floor(x / side) - wide / 2 + (x / side - Math.floor(x / side) > 0.5 ? 1 : 0),
          b = Math.floor(z / side) - wide / 2 + (z / side - Math.floor(z / side) > 0.5 ? 1 : 0)
        for (let j = b; j < b + wide; j++)
          for (let i = a; i < a + wide; i++) {
            const u = ((i % wide) + wide) % wide,
              v = ((j % wide) + wide) % wide
            const slot = (scale * wide + v) * wide + u,
              key = i + ' ' + j
            // Hand off on actual coverage of the broad colour chart, not
            // jobs sent. All cells of a square share the same fade byte.
            let first = false
            if (hidden && scale === texels.length - 1) {
              const dx = (i + .5) * side - x, dz = (j + .5) * side - z
              const visible = line ? line.chart(dx, dz, side, 0) < 0 :
                inSight(cone, dx * gaze.x + dz * gaze.z - above * gaze.y,
                  dx * dx + dz * dz + above * above, side * Math.SQRT1_2)
              if (visible && Math.max(Math.abs(dx), Math.abs(dz)) < 2 * side) {
                // Without a flight forecast the closest, smallest squares
                // could take the whole wait. Serve this footprint first.
                first = !line
                const start = ((scale * wide + v) * riseAcross + u) * riseSide
                if (squares[slot] !== key || rises[4 * start + 1] < 240) covered = false
              }
            }
            if (squares[slot] === key) continue
            if (squares[slot] !== undefined) {
              // Hide expired data now, even if the next owner is still
              // waiting behind closer plots in the worker queue.
              squares[slot] = undefined
              arriving.delete(slot)
              riseAt(slot, 0)
              changed = true
            }
            const dx = (i + 0.5) * side - x, dz = (j + 0.5) * side - z
            const rank = 3 + Math.hypot(dx, dz) * 0.35 - 2 * scale
            wanted.push({
              rank: line ? line.chart(dx, dz, side, rank, hidden) : first ? -1 :
                movingEye?.moving && side <= 2 * span ? rank + 48 : rank,
              go() {
                squares[slot] = key
                const id = turn++
                revisions[slot] = id
                // Samples no more than 16 m apart, or woods would lose their edge.
                const n = Math.max(steps, side / 16)
                ask(
                  {
                    survey: { id, world, scale, i, j, n, ground: sample(i * side, j * side, side, n) },
                  },
                  id,
                  (r) => {
                    if (squares[slot] !== key || revisions[slot] !== id) return
                    draw(u, v + scale * wide, r.chart!.pixels)
                    arriving.set(slot, { heights: r.chart!.heights, progress: 0 })
                  },
                )
              },
            })
          }
      })
      for (const [slot, tile] of arriving) {
        tile.progress = Math.min(1, tile.progress + advance)
        riseAt(slot, eased(tile.progress), tile.heights)
        if (tile.progress === 1) arriving.delete(slot)
        changed = true
      }
      overlap.ready = covered
      const texture = changed && chart.getInternalTexture()
      if (texture)
        (engine as Engine).updateTextureData(texture, rises, 0, chartRows, riseAcross, riseRows)
    }
    wanted.sort((a, b) => a.rank - b.rank)
    // Never submit optional jobs while even one current plot or chart
    // is queued. Keep half the flight slots free for a change of mind.
    if (!waitingForReserve && !wanted.length && waiting.size === preparing && spare.length) {
      spare.sort((a, b) => a.distance - b.distance)
      for (const option of spare) {
        if (preparing >= 3) break
        reserve(option.plot, option.key, option.to)
      }
    }
    pump()
    stats.plots = plots.size
    stats.waiting = wanted.length
    stats.whole = !waitingForReserve && !wanted.length && waiting.size === preparing && fields.stats.whole && (!surveying || !arriving.size)
  }
  function draw(u: number, v: number, square: Uint8Array) {
    const texture = chart.getInternalTexture()
    if (texture)
      (engine as Engine).updateTextureData(texture, square, u * block, v * block, block, block)
  }
  if (import.meta.env?.DEV)
    Object.assign(globalThis, {
      __lawn: { fields, stats, root, height: level, at },
    })
  return {
    materials,
    field: fields.materials[0],
    overlap,
    drawn,
    chart,
    chartAt,
    stats,
    update,
    dispose() {
      gone = true
      if (rest !== undefined) clearTimeout(rest)
      helper?.terminate()
      worker?.terminate()
      waiting.clear()
      wanted.length = 0
      for (const p of plots.values()) clear(p)
      plots.clear()
      dormant.trim()
      debris.trim()
      owner.length = 0
      fields.dispose()
      chart.dispose()
      table.dispose()
      for (const m of nearMaterials) m.dispose()
      root.onDisposeObservable.remove(retire)
      programs.release()
    },
  }
}
