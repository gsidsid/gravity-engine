import { contactWaterGLSL } from '../renderer/contactWater'
import { arcticGLSL } from './arctic'
import { crevasseGLSL } from './crevasse'
import { streets } from '../districts/streets'
import { chartGLSL } from '../genesis/lawn'
import { traceDuff } from './duff'
import { detailGLSL } from '../view/detail'
import { curve } from './curve'
import { lighting, air } from './atmosphere'
import { palette } from './palette'
import { quads } from './tile'
import { footing, surveyAddress } from './footing'
import { rimWidth } from './morph'
import { crag } from './crag'
import { mereGLSL } from './mere'
import { desertGLSL } from './desert'
import { volcanicGLSL } from './volcanic'
import { heathGLSL } from './heath'
import { coldSeasonGLSL } from '../genesis/fall'
import { sereGLSL } from './sere'
import { forestGLSL } from '../genesis/forest'
import { gravelShader } from './gravel'
import { siteNoise, yardOutline } from '../port/weathering'

/** Material of the ground tiles. Where rock, scree, snow and soil lie comes
 * from the vertices: slope, crest or hollow, climate and eight covers. The
 * pixel breaks up the borders with noise that belongs to the place, at every
 * scale it can show, and adds the scanned grain of one small texture nearby.
 * Far woods come from a relief of crowns, see genesis/forest.ts. */
export const vertexSource =
  lighting +
  curve +
  `
attribute vec3 position;
attribute vec4 normal;
#ifndef SURVEY_AXIS
attribute vec2 uv;
#endif
attribute vec4 climate,pasture,arid,earth,state,burnt;
#ifdef TILED
attribute vec4 shape;
attribute vec4 farNormal,farPasture,farArid,farState;
uniform vec3 tileAt;uniform vec4 eased,aperture;
uniform highp sampler2D terrain;
uniform vec2 surfaceAt;
#ifdef SURVEY_AXIS
${surveyAddress}
#endif
#elif defined(CONTACT_GROUND)
${footing}
uniform vec4 contactBounds;
uniform float contactShare;
#endif
varying vec3 landPoint,eye;
varying vec4 side,biome,green,dry;
// Iron, paleness, grain, depth. Dried clay, glacier ice, blown sand, yearly mean.
varying vec4 soil,lasting;
varying float tilePool;
// Young lava, how blocky it is, loose cinders, warm ground.
varying vec4 fired;
void main(){
  vec3 vertex=position;
#ifdef TILED
  // Reuse the exact elevations already sent for plants. The regular grid
  // needs no second position upload. Excavated vertices use the CPU path.
  if(surfaceAt.x>=0.){
    vertex.xz=tileAt.xy+position.xz*(tileAt.z/${quads}.0);
    vertex.y=texelFetch(terrain,ivec2(surfaceAt+position.xz),0).r+position.y*(tileAt.z/${quads}.0);
  }
#elif defined(CONTACT_GROUND)
  // Collapse any coarser strips onto the shared boundary. The coincident
  // vertices read the same drawn height, leaving zero-area triangles.
  vertex.xz=clamp(position.xz,contactBounds.xy,contactBounds.zw);
  // Keep the 25 cm landing footprint untouched, even when the outer edge
  // follows a base tile that is still moving towards its survey.
  vec2 rim=min(vertex.xz-contactBounds.xy,contactBounds.zw-vertex.xz)/(contactBounds.zw-contactBounds.xy);
  float share=contactShare*smoothstep(0.,${rimWidth},min(rim.x,rim.y));
  if(share<1.)vertex.y=mix(drawnGround(vertex.xz,position.y),position.y,share);
#endif
#ifdef SURVEY_AXIS
  vec2 localGrid=vertex.xz-surveyGrid.xy;
  illuminate(vertex,vec2(surveyCoordinate(localGrid.x),surveyCoordinate(localGrid.y)));
#else
  illuminate(vertex,uv);
#endif
  // Far ground sinks with the planet. Its texture and light stay in place.
  vec3 sunk=vertex;
  sunk.y-=fall((world*vec4(vertex,1.)).xyz);
#ifdef TILED
  // Around the craft lies a finer piece, whose rim has the heights of the tile.
  // The tile sinks away below it, from its first corner inside that rim on. To
  // cut it out in the pixels would cost far more: a graphics chip can't tell
  // what hides what while a shader may still drop a pixel.
  vec2 inside=min(vertex.xz-aperture.xy,aperture.zw-vertex.xz);
  sunk.y-=clamp(2.*(min(inside.x,inside.y)-tileAt.z/${quads.toFixed(1)}),0.,40.);
#endif
#ifdef SHORE
  // Many kilometres away the depth buffer can't tell the bed of a shallow sea
  // from its surface. There the bed moves off along the line of sight, which
  // changes nothing in the picture but what lies in front.
  vec3 sight=(world*vec4(sunk,1.)).xyz-cameraPosition;
  vec3 set=sunk+sight*smoothstep(0.,1.5,SHORE-vertex.y)*max(0.,length(sight)-1500.)*6e-6;
  gl_Position=worldViewProjection*vec4(set,1.);
#else
  gl_Position=worldViewProjection*vec4(sunk,1.);
#endif
  landPoint=vertex;
#ifdef TILED
  side=normal;
  biome=vec4(climate.xy,200.+127.5*climate.z,climate.w);
  // Depth of still water in metres, -0.5 where none is near.
  tilePool=2.*shape.w-.5;
#else
  tilePool=-.5;
  side=vec4(normal.xyz,0.);
  biome=climate;
#endif
  green=pasture;dry=arid;soil=earth;lasting=state;fired=burnt;
  eye=cameraPosition-(world*vec4(sunk,1.)).xyz;
#ifdef TILED
  // Shared corner weights follow both edges and the pending mesh change.
  // A separate distance fade can put the incoming parent one level ahead
  // of the outgoing children when a retreat is still settling.
  vec2 across=clamp((vertex.xz-tileAt.xy)/max(1.,tileAt.z),0.,1.);
  float far_=mix(mix(eased.x,eased.y,across.x),mix(eased.z,eased.w,across.x),across.y);
  side=mix(side,farNormal,far_);green=mix(green,farPasture,far_);dry=mix(dry,farArid,far_);
  biome.x=mix(biome.x,farState.x,far_);lasting.yz=mix(lasting.yz,farState.yz,far_);
#endif
}
`

export const fragmentSource =
  air +
  detailGLSL +
  traceDuff +
  streets +
  palette +
  forestGLSL +
  gravelShader +
  crag +
  `
#ifdef FORWARD_CHART
${chartGLSL}
#endif
varying vec3 landPoint,eye;
varying vec4 side,biome,green,dry,soil,lasting,fired;
varying float tilePool;
#ifdef CONTACT_GROUND
${contactWaterGLSL}
#endif
// skin: slope x and z, height, slow variation. One lookup serves all four.
uniform sampler2D skin,cover,shadows;
uniform vec4 focus,prevailing,aperture;
uniform vec2 lay;           // where the wind that lays the snow blows to
uniform int landed;         // a number for every chart, or all places would look alike
uniform vec3 extent;
#ifdef GRADED_SITE
uniform vec4 apronBounds;
uniform float apronCorner;
#endif
#ifdef YARD_EDGE
` +
  siteNoise +
  yardOutline +
  `
#endif
vec4 layer(vec2 uv,vec2 dx,vec2 dy){return textureGrad(skin,uv,dx,dy);}
// For level ground, which is seen from far above: copies at the corners of a
// grid of triangles, each shifted and turned by a number of its own, and the
// highest grain wins. So no distance shows a grid. Copies that hardly count
// are not read.
uint sown;
float lot(ivec2 c){
  uvec2 q=uvec2(c)*uvec2(1597334673u,3812015801u);
  uint h=(q.x^q.y^sown)*1597334673u;
  return float((h^(h>>16))&65535u)/65535.;
}
void copy(vec2 uv,vec2 dx,vec2 dy,ivec2 corner,float weight,inout vec4 sum,inout float all){
  weight*=weight;weight*=weight;
  if(weight<.004)return;
  weight*=smoothstep(.004,.012,weight);
  float h=lot(corner),c=cos(h*6.2831853),s=sin(h*6.2831853);
  mat2 turn=mat2(c,-s,s,c);
  vec4 t=layer(turn*uv+fract(h*vec2(37.,91.)),turn*dx,turn*dy);
  t.xy=(t.xy-.5)*turn+.5;
  weight*=.15+t.z;
  sum+=weight*t;all+=weight;
}
vec4 scattered(vec2 uv,vec2 dx,vec2 dy){
  vec2 g=vec2(uv.x+uv.y*.57735,uv.y*1.1547)*1.3,c=floor(g),f=g-c;
  ivec2 n=ivec2(c);
  vec4 sum=vec4(0.);float all=0.;
  bool upper=f.x+f.y>1.;
  copy(uv,dx,dy,upper?n+1:n,abs(f.x+f.y-1.),sum,all);
  copy(uv,dx,dy,n+ivec2(1,0),upper?1.-f.y:f.x,sum,all);
  copy(uv,dx,dy,n+ivec2(0,1),upper?1.-f.x:f.y,sum,all);
  return sum/all;
}
const mat2 oblique=mat2(.8,.6,-.6,.8);

// What the ground looks like past the reach of the scanned grain comes from
// the place itself, never from a picture: noise on a lattice of world cells,
// at every scale from half a kilometre down to what a pixel can show.
vec2 lots(ivec2 c){
  uvec2 q=uvec2(c)*uvec2(1597334673u,3812015801u);
  uint h=(q.x^q.y^sown)*1597334673u;
  h^=h>>15;h*=2246822519u;h^=h>>13;
  return vec2(h&65535u,h>>16)/65535.-.5;
}
// Two fields at once, and the slope of the first.
vec4 swell(vec2 q){
  // Every corner tilts its surroundings one way. Corners that lift them instead
  // leave flat squares, which show wherever a patch ends at a sharp edge.
  q*=.663;
  vec2 i=floor(q),f=q-i,u=f*f*f*(f*(f*6.-15.)+10.),d=30.*f*f*(f*(f-2.)+1.);
  ivec2 c=ivec2(i);
  vec2 a=lots(c),b=lots(c+ivec2(1,0)),g=lots(c+ivec2(0,1)),h=lots(c+1);
  vec4 x=vec4(f.x,f.x-1.,f.x,f.x-1.),y=vec4(f.y,f.y,f.y-1.,f.y-1.),gx=vec4(a.x,b.x,g.x,h.x),gy=vec4(a.y,b.y,g.y,h.y);
  vec4 w=vec4((1.-u.x)*(1.-u.y),u.x*(1.-u.y),(1.-u.x)*u.y,u.x*u.y),t=gx*x+gy*y;
  vec2 lean=vec2(dot(w,gx)+d.x*mix(t.y-t.x,t.w-t.z,u.y),dot(w,gy)+d.y*mix(t.z-t.x,t.w-t.y,u.x));
  // As high and as steep as it is wide: about .23 up and down.
  return vec4(2.56*dot(w,t),2.56*dot(w,gx*y-gy*x),1.697*lean);
}
` +
  desertGLSL +
  sereGLSL +
  coldSeasonGLSL +
  volcanicGLSL +
  `
// Water cuts lines down a slope. Each cell of the lattice has furrows of its
// own width and place that run downhill, and neighbours blend.
vec3 furrows(vec2 q,vec2 across){
  vec2 i=floor(q),f=q-i,u=f*f*(3.-2.*f);
  ivec2 c=ivec2(i);
  vec3 sum=vec3(0.);
  for(int k=0;k<4;k++){
    ivec2 o=ivec2(k&1,k>>1);
    vec2 h=lots(c+o),w=mix(1.-u,u,vec2(o));
    float turns=4.4+4.*h.y,a=dot(f-vec2(o),across)*turns+6.2831853*h.x;
    sum+=w.x*w.y*vec3(cos(a),-sin(a)*turns*across);
  }
  return sum;
}

// Round growths, each at a place, of a size and a shade of its own: height,
// its slope, and the shade of the one on top. Few of them stand where rich is low.
vec4 clumps(vec2 q,float rich,vec2 ragged){
  vec2 i=floor(q),f=q-i;
  ivec2 c=ivec2(i);
  vec4 top=vec4(0.);
  for(int k=0;k<12;k++){
    ivec2 o=ivec2(k%3-1,k/3-1);
    vec2 h=lots(c+o);
    float lives=fract(h.x*61.7+h.y*17.3);
    if(lives>rich)continue;
    float r=fract(h.x*7.9);r=.2+.5*r*r;
    vec2 d=(f-vec2(o)-.5-h*.9)/r+ragged;
    float rise=1.-dot(d,d);
    if(rise<=0.)continue;
    rise=sqrt(rise)*r;
    if(rise>top.x)top=vec4(rise,-d/max(.35,rise/r),fract(h.y*13.7));
  }
  return top;
}

// How hard the bed of rock at p is, and the one above it, both 0 to 1. Beds are
// tilted a little and a few metres thick, and die out where they are too thin
// to see. fold: metres by which they bend.
float bedAt(float q,float soft){
  float i=floor(q),f=q-i;
  return .5+mix(lots(ivec2(i,7)).x,lots(ivec2(i+1.,7)).x,smoothstep(.5-soft,.5+soft,f));
}
vec2 bedsAt(vec3 p,vec3 dx,vec3 dy,float fold){
  const vec3 tilt=vec3(.11,1.,-.07);
  const float thick=9.;
  float q=(dot(p,tilt)+fold)/thick,wide=length(vec2(dot(dx,tilt),dot(dy,tilt)))/thick,soft=clamp(wide,.12,.5);
  return mix(vec2(bedAt(q,soft),bedAt(q+.9,soft)),vec2(.5),smoothstep(.5,2.,wide));
}

// Wind combs loose sand into ridges, gentle on the side it comes from and
// steep behind. They wander, fork and die out: height, then its slope.
vec3 ripples(vec2 p,float wave,vec2 wind){
  vec4 a=swell(p/(wave*31.)+3.1),b=swell(oblique*p/(wave*6.)+9.7);
  float f=fract(dot(p,wind)/wave+8.*a.x+1.7*b.x);
  float s=f<.7?f/.7:(1.-f)/.3;
  vec2 along=wind+(8./31.)*a.zw+(1.7/6.)*b.zw*oblique;
  float tall=.075*sat(.75+1.3*a.y+.9*b.y);
  return vec3(s*s*(3.-2.*s),tall*6.*s*(1.-s)*(f<.7?1./.7:-1./.3)*along);
}

// Snow at a place: how much of the ground it covers, how far that is inside its
// rim, and how much of it the slope lets lie. kept: what the shape of the land
// holds, broken: how ragged it is, steep: the slope, firm: glacier under it.
vec3 lying(float supply,float kept,float lee,float broken,float steep,float low,float soft,float firm){
  float limit=.31+.2*sat(kept)-.17*sat(-kept)+.05*lee;
  float sheds=1.-smoothstep(limit-.035,limit+.035,steep+broken*.25);
  float edge=supply*1.25+.34*kept+broken-.42;
  sheds=max(sheds,firm);edge=mix(edge,max(edge,.6),firm);
  float over=edge+low;
  return vec3(sheds*smoothstep(-soft,soft,over),over,sheds);
}

// Bands that run down a slope, seen from the sides it looks to.
float runsAt(vec3 p,vec3 n,vec3 dx,vec3 dy){
  const vec2 s=vec2(.013,.0016);
  vec2 turn=n.xz*n.xz;
  float east=smoothstep(.3,.7,turn.x/max(1e-6,turn.x+turn.y));
  // Only bands a stride wide and more. Finer ones would be hairlines eight
  // times as long as wide, like brush strokes.
  vec2 ax=dx.zy*s,ay=dy.zy*s,bx=dx.xy*s,by=dy.xy*s;
  ax.x+=ax.x<0.?-.016:.016;ay.y+=ay.y<0.?-.016:.016;
  bx.x+=bx.x<0.?-.016:.016;by.y+=by.y<0.?-.016:.016;
  float a=layer(p.zy*s,ax,ay).z,b=layer(p.xy*s,bx,by).z;
  return mix(b,a,east);
}

` +
  mereGLSL +
  arcticGLSL +
  crevasseGLSL +
  heathGLSL +
  `
// Sample the projected crowns while the water and bank still run in
// the same quad. Their mip level comes from neighbouring positions.
vec2 overhead(vec3 p,float range,float grade){
  vec2 g=(p.xz-extent.xy)/extent.z+.5;
  float inside=1.-smoothstep(.455,.5,max(abs(g.x-.5),abs(g.y-.5)));
  if(inside<=0.)return vec2(0.);
  vec4 under=textureLod(cover,g,log2(1.+range*.0011));
  vec2 c=crownShade(p.xz,under.rg);
  float shade=inside*(1.-smoothstep(2370.,5390.,range))*sat(c.g*.718+c.r)*(1.-.6*smoothstep(.04,.31,grade));
  return vec2(shade,under.a*inside);
}
// A distant procedural crown can hide the whole pool until its relief
// recedes on approach. Follow the roots in scatter.ts. Only one in five
// adapted trees survives above -.30 m and none beyond .12 m. Soften the
// banks, and let real crowns reach out over the water from drier ground.
float poolCanopy(vec2 p,float water,vec2 reach,float footing){
  float bank=smoothstep(-.41,-.26,water);
  float sparse=(1.-.8*bank)*(1.-smoothstep(.03,.18,water));
  if(extent.z<=0.||textureSize(cover,0).x<64)return sparse;
  vec2 q=(p-extent.xy)/extent.z,other=q+reach/extent.z;
  vec2 edge=max(abs(q),abs(other));
  float chart=1.-smoothstep(.412,.491,max(edge.x,edge.y));
  if(chart<=0.)return sparse;
  // The green footprint includes reeds (at most .047 at 9100 m / 2048).
  // Alpha marks trunks. Check the bank and the projected crown intercept.
  float lod=log2(1.+min(6.,.16*footing));
  vec2 marks=max(textureLod(cover,q+.5,lod).ga,textureLod(cover,other+.5,lod).ga);
  float live=max(smoothstep(.049,.27,marks.x),smoothstep(.001,.024,marks.y));
  return mix(sparse,mix(sparse,1.,live),chart);
}
float sunshine(float shaded,float mingled,float flecked,float roots,float soilLight){
  return illumination.r*shaded*(1.-mix(.91,.66,mingled)*flecked)*(1.-.92*roots)*soilLight;
}
float salinity(float y){
#ifdef SHORE
  // What stands on the flats is what the tide left.
  return 1.-smoothstep(1.6,2.2,y-SHORE);
#else
  return 0.;
#endif
}
Mere waterAt(vec3 p,float pooled,float footing,float range,float salt){
  return mereAt(p.xz,pooled,footing,range,smoothstep(279.,285.,biome.z),sat(biome.w),clamp(prevailing.w*.12,.05,1.),salt);
}
// Mean shade of submerged timber below a pixel in the same shallow
// freshwater belt as the logs.
float timber(float pooled,float range,float still,float salt,float snow){
  float floodwood=still*(1.-salt)*(1.-snow)*smoothstep(-.36,-.23,pooled)*(1.-smoothstep(.82,1.05,pooled));
  return floodwood*smoothstep(276.,282.,biome.z)*sat(biome.w+.3*green.z)*(1.-floorVisible(.68,range));
}
void main(){
  vec3 p=landPoint;
#ifdef CONTACT_GROUND
  float pooled=contactDepth(p.xz);
#else
  float pooled=tilePool;
#endif
#ifdef CUT
  if(p.x>aperture.x&&p.x<aperture.z&&p.z>aperture.y&&p.z<aperture.w)discard;
#endif
#ifdef GLOBE
  settle(soil,sat(dry.y));
  bedded=.5+.5*sat(soil.x);
#endif
  // Taken before the colour of the soil gets the name.
  float gritty=soil.z;
  // Iron and paleness of what the generator laid here.
  vec2 ore_=soil.xy;
  sown=uint(landed);
  vec3 n=normalize(side.xyz);
  float range=length(eye);
  vec3 v=eye/max(.01,range);
  float close=1.-smoothstep(110.,420.,range);
  float near=1.-smoothstep(900.,2800.,range);
  vec3 ddx=dFdx(p),ddy=dFdy(p);
  vec2 px=ddx.xz,py=ddy.xz;

  // Level ground is seen from above, walls from the side they face.
  // Footing is the width of a pixel on the ground, a little short on the
  // long side, where the picture is steadied over time.
  float footing=max(min(length(px),length(py)),.4*max(length(px),length(py)));
  // Packed snow and frozen ground have forms of their own, lower than a triangle.
  Hewn form=Hewn(0.,frozen(1.-n.y),0.,1.,p.xz,Wedge(99.,0.,1.,vec2(0.)),0.,Home(p.xz,vec2(1.,0.),1e9,vec2(0.),0u));
  float oldIce=glacial(),clear=-1.;
  if(oldIce>.01)clear=swept(p.xz,dot(n.xz,lay)*3.,side.w)-.12-.5*(1.-oldIce)+.8*(1.-smoothstep(.2,.8,dry.z));
#if defined(WARM_TILE) || defined(NO_GROUND_SNOW)
  const float packedSnow=0.;
#else
  float packedSnow=(1.-.7*smoothstep(-.05,.2,clear))*smoothstep(.45,.9,dry.z)*(1.-smoothstep(276.,281.,biome.z))*(1.-smoothstep(.10,.24,1.-n.y));
#endif
  form.snow=packedSnow;form.cracked*=1.-smoothstep(1.5,6.,footing);
  form.cracked*=1.-.85*packedSnow;
  if(form.cracked>0.)form.dry=smoothstep(-.12,.16,swell(p.xz/90.+1.).x+.6*(.5-biome.x)+.3*side.w);
  Home home=Home(p.xz,vec2(1.,0.),1e9,vec2(0.),sown);
  // Frozen ground looks for its station and for the low places of the land. Both
  // are dear, so a slope or a snow field leaves that until something needs them.
  vec2 spot=p.xz;
  float marshy=0.,knolls=yearly()<277.?(1.-packedSnow)*(1.-smoothstep(.03,.12,1.-n.y)):0.;
  bool found=form.cracked>0.||knolls>0.&&mounded(biome.x,0.)>0.,placed=found||dry.y>.05||oldIce>.01||yearly()<277.&&max(fired.x,lasting.x)>0.;
  if(placed)home=homeAt(spot);
#ifndef TEMPERATE_TILE
  if(form.cracked>.01)form.crack=wedgeAt(home);
  if(found&&yearly()<272.)marshy=lowland(spot,biome.x,1.-side.y/length(side.xyz));
  if(form.cracked>0.){
    form.dry*=1.-smoothstep(-.1,.2,marshy-.68);
    form.cracked*=1.-smoothstep(-.8,.8,lake(home.p,marshy));
  }
#endif
  // The 272.5 K floor rules out ice wedges. Keep the original annual
  // temperature for the heath and the last few degrees of frost heave.
  form.home=home;
  if(knolls>0.)form.mound=mounded(biome.x,marshy)*knolls;
  float shaded=1.;
  if(form.snow+form.cracked+form.mound>.01){
    // Use the measured width of this trough. Wind crust and hummocks
    // keep their own spacing. Only retire the intersection search, leaving
    // the same grain, heave, illumination and shadow on the surface.
    float width_=max(form.snow>.01?.38:0.,form.mound>.01?.64:0.);
    if(form.cracked>.01)width_=max(width_,form.crack.wide);
    form.full=stays(width_,range);
    if(form.full>0.){
      p.xz=meet(p.xz,v,n,form,footing);
      shaded=past(p.xz,n,form,footing);
    }
  }
  form.full=1.;
  Rift rift=Rift(0.,vec3(0.),vec2(0.),1.,1.,0.);
  vec2 downhill=vec2(dot(n.xz,home.turn),dot(n.xz,vec2(-home.turn.y,home.turn.x)))/n.y;
  // Ice that thins out over rock has no depth to crack.
  float thick_=smoothstep(.5,.92,oldIce);
  if(thick_>.02&&footing<4.)rift=riftAt(home,downhill,v,n,thick_*strained(home.p,length(downhill),side.w)*(1.-smoothstep(.8,1.4,length(downhill))),footing);
  vec2 lie=vec2(0.),bulk=vec2(0.),grain=vec2(0.),fleck=vec2(0.),ragged=vec2(0.);
  // Lumps with sharp dark seams, as grass that grows in tufts has.
  float tufted=0.;
  // Crumbs and grains, a hand wide and less.
  vec2 crumbs=vec2(0.);
  vec2 q=p.xz;
  // How patchy the cover is, and how wide its patches are, belongs to the land:
  // even swards on gentle dry ground, wide drifts in moist hollows, a fine
  // broken mix on spurs and steep ground.
  float uneven=0.,wide=.5;
  mat2 turned=mat2(1.);
  float cell=540.,share=1.;
  // On a steep face the pattern passes faster than on the map below it, see aside.
  vec2 pass=vec2(length(vec3(px,.95*ddx.y)),length(vec3(py,.95*ddy.y)));
  float tread=max(min(pass.x,pass.y),.4*max(pass.x,pass.y));
  for(int k=0;k<12;k++){
    float seen=1.-smoothstep(.3,.75,tread/cell);
    if(seen<=0.)break;
    // A steep slope would draw every patch out downhill, seen from above. Height
    // pushes each size of patch another way, so no direction is long in all.
    vec2 aside=p.y*.95*(k%3==0?vec2(.94,.34):k%3==1?vec2(-.77,.64):vec2(-.17,-.98));
    vec4 s=swell((q+aside)/cell+float(k)*17.31);
    // Turn the slope back from the turned lattice.
    vec2 back=s.zw*turned;
    if(k<2)bulk+=s.xy*(k==0?.75:.6);
    else{
      if(k==2){
        float relief=smoothstep(.01,.12,1.-n.y);
        uneven=smoothstep(-.12,.42,bulk.x+.25*relief-.5*side.w+.3*(biome.x-.5));
        wide=smoothstep(-.3,.3,bulk.y*1.2-.4*side.w-.3*relief+.4*(biome.x-.5));
      }
      float part=k<4?mix(.25,1.7,wide):k<6?mix(1.05,.22,wide):1.;
      grain+=seen*share*part*s.xy;share*=.8;if(k>4&&k<9)ragged+=seen*s.xy;if(k>3){fleck+=seen*s.xy;tufted+=seen*(k==4?.35:k==5?.7:k<9?1.25:.6)*(5.2*abs(s.x)-.8);}}
    if(k>7)crumbs+=seen*s.xy;
    lie+=seen*back*(k<2?.1:.2);
    q=oblique*q;turned=oblique*turned;cell*=.36;
  }
  vec4 broad=vec4(.5,.5,.5+bulk);
  vec4 mid=vec4(.5,.5,.5+.42*grain);
  vec2 bend=broad.zw-.5;
  vec2 fall=n.xz/max(.001,length(n.xz));
  float tilt=smoothstep(.02,.2,1.-n.y);
  vec3 cut=vec3(0.);
  if(tilt>0.){
    vec2 across=vec2(-fall.y,fall.x);
    float deep=.4+1.2*smoothstep(.35,.65,broad.w);
    vec2 at=p.xz+14.*grain;
    float s=1.-smoothstep(.1,.3,footing/38.);
    if(s>0.)cut+=s*.6*furrows(at/38.,across);
    s=1.-smoothstep(.1,.3,footing/11.);
    if(s>0.){
      vec3 w=furrows(oblique*at/11.,oblique*across);
      cut+=s*.4*vec3(w.x,w.yz*oblique);
    }
    // Soil keeps the lines that water cuts. Loose blocks let it sink away.
    cut*=tilt*deep*(1.-.85*smoothstep(.09,.2,1.-n.y));
    lie+=.12*cut.yz;
  }
  float wall=smoothstep(.2,.55,1.-n.y);
  vec3 grad=vec3(0.);
  vec2 plain_=-lie;
  vec4 fine=vec4(.5);
  if(near>0.){
    fine=scattered(p.xz*.117+bend*.6,px*.117,py*.117);
    plain_+=(fine.xy*2.-1.)*near;
    if(close>0.&&wall<1.){
      // Grain of a few millimetres, as fine as the gear of a ship.
      vec4 grit=scattered(oblique*p.xz*.61+fine.zw*.1,oblique*px*.61,oblique*py*.61);
      plain_+=(grit.xy*2.-1.)*.8*close;
      fine.zw=mix(fine.zw,grit.zw,.4*close);
    }
  }

  float grade=1.-n.y;
  // Rock begins well below the slope where it is bare everywhere, since its
  // ledges and steps decide where anything can lie.
  float bare=smoothstep(.09,.2,grade+.05*(mid.w-.5));
#ifdef GLOBE
  // The steep back of a dune is sand at rest, however much it looks like a face.
  float heaped=smoothstep(.12,.45,lasting.z);
  bare*=1.-heaped;
#else
  const float heaped=0.;
#endif
  Rock face=Rock(vec3(0.),0.,0.,.5,0.);
  if(bare>0.){
    face=rockAt(p,n,v,ddx,ddy,range,bare,broad,mid);
    // Flat pictures of blocks turn into streaks where the eye skims over them.
    // Real ones hide the gaps behind each other there and look even.
    // At the feet of the viewer every block is large enough to be seen.
    float clear_=mix(max(mix(.22,.85,stays(.26,range)),.7*face.deep),1.,smoothstep(.04,.42,dot(n,v)));
    face.lean*=bare*clear_;face.high*=bare*clear_;face.tone*=bare*clear_;
    plain_*=mix(1.,clear_,bare);
  }
  grad.xz+=plain_*(1.-.7*wall)*(1.-.6*bare)*.62;

  float crest=side.w;
  float jitter=mid.z-.5+.12*cut.x+.45*(fine.z-.5)*near;
  // The grade of the ledge or step itself, not of the whole mountain side.
  vec3 stepped=normalize(n+(face.lean-dot(n,face.lean)*n)*.8);
  float ledge=mix(grade,1.-stepped.y,.6*bare);
#ifdef GLOBE
  // On a slope of soil the hard beds come through as ledges, side by side, and
  // what broke off them lies below. Whole blocks decide on cliffs only.
  vec2 beds=vec2(.5);
  float gentle=1.-smoothstep(.26,.4,grade);
  if(bare>0.&&gentle>0.){
    beds=bedsAt(p,ddx,ddy,18.*(broad.w-.5)+5.*(mid.w-.5));
    ledge=mix(ledge,mix(grade,ledge,.35),gentle);
  }
  float block=mix(.1,.03,gentle),strata=gentle*(.5*(beds.x-.7)+.07*(mid.w-.5)+.05*fleck.y);
#else
  const float block=.1,strata=0.;
#endif
  // Rock stands where nothing loose can rest. Below it, in the hollows and
  // near the angle of repose, lies what fell off.
  // Rain makes deep soil in a wet wood, and its roots hold it on steep slopes.
  // A real cliff stays bare.
  float loosened=1.-.55*sat(1.4*biome.w)*smoothstep(.5,.85,climateAir.y)*(1.-smoothstep(.3,.42,grade));
  float rock=smoothstep(.17,.27,mix(ledge,grade,.35)*loosened+.06*jitter+.16*crest+block*face.high+strata+.09*(dry.w-.45));
  rock=max(rock,smoothstep(.55,.95,dry.w+.5*jitter+.3*face.high)*smoothstep(.05,.16,grade*loosened));
  float scree=smoothstep(.075,.16,grade*loosened+.07*jitter*loosened)*smoothstep(.12,.55,dry.w+.5*jitter-.5*crest);
  // Below a face the stones lie as steep as they can, and little grows there.
  scree=max(scree,smoothstep(.12,.17,grade*loosened+.05*jitter)*(1.-smoothstep(-.25,.15,crest+.5*(broad.w-.5)+.3*jitter)));
#ifdef GLOBE
  // Rubble lies below a ledge and all around the edge of bare rock.
  scree=max(scree,bare*gentle*max(3.2*rock*(1.-rock),.8*smoothstep(.6,.8,beds.y)*smoothstep(.05,.12,grade))*smoothstep(.3,.7,mid.z+.5*fleck.x+.4*ragged.x));
#endif
  // Loose edges break up at every scale, so none is a blur.
  float torn=1.6*fleck.x+.9*ragged.y;
  rock=smoothstep(.3,.7,rock+torn*rock*(1.-rock)*(1.-wall));
  scree=smoothstep(.25,.75,scree+torn*scree*(1.-scree))*(1.-rock);
  rock*=1.-heaped;scree*=1.-heaped;

  // Grass that a dry season turned to straw, first on crowns and thin soil.
  float depth_=soil.w;
#ifdef GLOBE
  float sere_=sereAt(biome.z,biome.x,depth_,200.+127.5*lasting.w,.25*(broad.w-.5)+.4*(mid.w-.5)+.12*crest+.1*fleck.y);
#else
  const float sere_=0.;
#endif
  float tone=sat(.53+.85*face.tone+.55*face.high+.25*(mid.z-.5)*(1.-bare));
  vec3 stone=mix(rockLow,rockHigh,tone);
  // Iron and lichen tint whole beds and belts, never a single stone.
  float rust=.75*smoothstep(.52,.85,broad.z+.35*(face.hard-.5)+.2*face.tone);
  stone*=mix(vec3(.94,.98,1.04),vec3(1.06,.99,.9),rust);
  stone*=.86+.28*broad.w;
#ifdef GLOBE
  // Ledges in a slope are low and old: sun and lichen have bleached them, and dust
  // from the plain below keeps them near its colour.
  stone=mix(stone,mix(rockHigh,vec3(.47,.42,.35),.55)*(.5+.5*tone),.75*max(gentle,sere_)*(1.-.6*sat(1.4*biome.w)));
#endif

  // Loose stones run down the slope in bands, coarse beside fine.
  float runs=scree>0.?runsAt(p,n,ddx,ddy):.5;
  // Between the stones that are drawn one by one lies broken rock.
  vec3 gravel=screeTint*(.62+.34*mid.z+.24*fine.z+.36*(runs-.3)+.5*face.tone+.35*face.high);
#ifdef GLOBE
  // What broke off a ledge has its colour, with earth and dead grass between.
  gravel=mix(gravel,mix(stone,mix(soilLow,soilHigh,.4),.3+.4*mid.z)*(.6+.5*fine.z),.8*max(gentle,sere_));
#endif
  // Dry crowns and spurs, moist hollows. Every scale has a say in the border
  // between them, so it stays ragged from any height.
  float parched=.5+.9*(broad.w-.5)+.7*(.5-biome.x)+.8*crest+mix(.22,1.2,uneven)*(1.5*(mid.w-.5)-.55*cut.x+mix(.45,.15,wide)*mix(.45,1.,smoothstep(.18,.46,biome.x))*fleck.y);
  parched=mix(sat(parched),smoothstep(.3,.7,parched),.3);
  // Wind sorts loose sand until one grain looks much like the next.
  float dryness=sat(parched+.5*(fine.z-.5));
  vec3 soil=mix(soilLow,soilHigh,mix(dryness,.62+.3*dryness,sat(1.4*dry.y)));
  // Roots and litter darken it wherever grass stands.
  soil*=1.-.3*sere_;
  // Dry country is tan only where water is short.
  float watered=smoothstep(.3,.62,biome.x);
  vec3 turfDark=mix(turfLow,vec3(.105,.165,.07),watered),turfPale=mix(turfHigh,vec3(.36,.36,.17),watered);
  turfDark=mix(turfDark,vec3(.4,.33,.2),sere_);turfPale=mix(turfPale,vec3(.56,.49,.31),sere_);
  vec3 turf=mix(turfDark,turfPale*vec3(.9,.88,.86),parched);
#ifdef GLOBE
  // Dry grass grows in tussocks: straw on top, last year's brown between them,
  // and here and there one that is still green.
  if(sere_>.03&&footing<1.2){
    vec4 drifts=swell(p.xz*.31),tussock=swell(oblique*p.xz*1.7+2.6*drifts.xy);
    float w=sere_*(1.-smoothstep(.2,1.1,footing)),thick=sat(.6+2.*drifts.x);
    turf*=1.+w*(.7*tussock.x*thick+.6*drifts.x);
    turf=mix(turf,vec3(.42,.41,.23),w*.6*smoothstep(-.05,.25,drifts.y+.3*tussock.y+.4*(mid.z-.5)));
    grad.xz+=w*thick*.16*tussock.zw;
  }
#endif
  float living=sat(green.x+green.y+green.z+.6*green.w+.35*dry.x);
  // At the rim of a desert there is water for a part of the ground only, and on
  // thin soil for as much as its cracks hold. Plants stand in patches there,
  // with bare soil and stones between them.
  living*=mix(1.,smoothstep(-.25,.35,living-.35+1.5*(mid.w-.5)+.45*fleck.x),max(smoothstep(.08,.35,dry.y),.9*smoothstep(.1,.6,sere_)*(1.-smoothstep(.3,.62,depth_))));
  // A trough between fields of frozen ground, by its share of a pixel.
  float trough=0.;
#ifndef TEMPERATE_TILE
  if(form.cracked>.01){
    form.crack.off=abs(form.crack.off+dot(p.xz-form.at,form.crack.inward));
    trough=form.cracked*exp(-pow(max(0.,form.crack.off-.3*footing)/(form.crack.wide+.5*footing),2.))*min(1.,1.6*form.crack.wide/max(.01,footing));
  }
#endif
  // The climate says how much snow falls, the land where it stays. It fills
  // hollows and the chutes that run down a face, lies on ledges, on the lee
  // and on the side that sees little sun. Crests are blown bare and steep
  // faces shed it. So the snow line reaches far down a gully and ends high up
  // on a rib.
#if defined(WARM_TILE) || defined(NO_GROUND_SNOW)
  const float supply=0.;
#else
  float supply=dry.z;
  // Bare stone takes its share of a steep place. What counts for the snow is how
  // much of the rest is white.
  supply/=1.-.65*dry.w;
#endif
  float snow=0.,lip=0.,kept=0.,lee=0.,broken=0.,soft=0.,relief=0.;vec3 drift=vec3(0.);
  if(supply>.02){
    float gully=sat(-crest*1.5),rib=sat(crest*1.5),lean=smoothstep(.02,.2,grade);
    float chute=.5;
    if(lean>0.){
      vec2 s=vec2(.0093,.0019),w=vec2(p.y,p.y)*s.y+bend*.4;
      float east=smoothstep(.3,.7,n.x*n.x/max(1e-6,1.-n.y*n.y));
      float ex=dFdx(p.y)*s.y,ey=dFdy(p.y)*s.y;
      float a=east>.01?scattered(vec2(p.z*s.x,w.x),vec2(px.y*s.x,ex),vec2(py.y*s.x,ey)).z:.5;
      float b=east<.99?scattered(vec2(p.x*s.x+.37,w.x),vec2(px.x*s.x,ex),vec2(py.x*s.x,ey)).z:.5;
      chute=mix(.5,mix(b,a,east),lean);
    }
    vec2 faces=n.xz/max(.05,length(n.xz));
    lee=dot(faces,lay)*lean;float north=-faces.y*lean;
    // A ledge holds more than the whole side of the mountain would.
    float shelf=clamp((grade-ledge)*2.4,-.6,.8)*bare;
    kept=gully*.9+(.5-chute)*1.7+.22*lee+.17*north-.75*rib+.5*shelf;
    // The land knows its snow only every few metres. This breaks up the straight
    // lines between those places.
    broken=.55*(mid.z-.5)+.05*(fine.z-.5)*near+.2*(broad.w-.5)+.3*fleck.x;
    // Sharp nearby. Far away a pixel holds snow and rock side by side.
    soft=.025+.12*smoothstep(400.,6000.,range);
    // It fills the low parts of the rock first. So a field ends in a dusting
    // between stones, and near its rim the high ones still stand out.
    relief=.5-mix(.5+.6*(fine.z-.5)*near+.7*(mid.z-.5),tone,bare);
  }
  // What is left on turf in spring melted from the rim, to round outlines.
  float worn=supply>.02?sat(living)*(1.-smoothstep(.25,.6,supply))*(1.-smoothstep(.05,.3,footing)):0.;
#ifdef GLOBE
  // Under the snow of a glacier is more ice, however steep it is.
  float firm=smoothstep(.45,.85,lasting.y)*(1.-smoothstep(.3,.5,grade+.12*(mid.z-.5)));
#else
  const float firm=0.;
#endif
  // How much of the ground it covers, how far a place is from the rim, and how
  // much of it a slope as steep as this lets lie.
  vec3 lain=vec3(0.);
  if(supply>.02&&worn<=0.)lain=lying(supply,kept+1.1*trough,lee,broken,mix(grade,ledge,.6),relief*mix(.22,.5,bare),soft,firm);
  // Deep snow and bare walls hide everything that lies or grows on the soil. It
  // is dear to work out, so they come first. Neither may let any of it through:
  // not a pond in the trough of a crack, nor a shore, which shines when it is wet.
  bool snowed=lain.x>=1.&&lain.y>=.3,walled=rock>=1.&&grade>.4,hidden=pooled<=-.45;
#ifdef GLOBE
  walled=walled&&fired.x<=.02;
#endif
#ifdef SHORE
  float rise=p.y-SHORE;
  hidden=hidden&&rise>14.;
#endif
  // Grown ground that is cold, and thawing snow, may hold a pond after all.
  if(!found&&yearly()<277.&&living>0.&&!(hidden&&(walled||snowed&&biome.z<271.))){
    if(!placed)home=homeAt(spot);
#ifndef TEMPERATE_TILE
    if(yearly()<272.)marshy=lowland(spot,biome.x,1.-side.y/length(side.xyz));
#endif
  }
  hidden=hidden&&(walled||snowed&&(marshy<=.5||biome.z<271.&&trough<.01));
  // What lies on the soil: how much of each, and what it does to the light.
  vec3 ground=stone,matted=vec3(1.);
  vec4 brush=vec4(0.);
  // What the closest look adds to the plants that the chart has colours of.
  vec2 dryLight=vec2(1.),mattedLight=vec2(1.);
  float trodden=0.,rich=0.,weave=1.,raw=0.,pan=0.,floor_=0.,coarse_=.95,stones=0.,joint=0.,pebbles=0.;
  float pond=0.,shoal=0.,claimed=0.,sandy=0.,strand=0.,soaked=0.;
  if(!hidden){
  // Wheels and feet keep the ground bare at the edge of a paved yard. Grass
  // wins it back in patches.
#ifdef YARD_EDGE
  vec2 yard=abs(p.xz-apronBounds.xy)-apronBounds.zw;
  if(max(yard.x,yard.y)<240.){
    vec4 outline;
    float away=-yardReach(p.xz,length(px)+length(py),outline);
    trodden=1.-smoothstep(.3,.7,(away-10.)/100.+.9*(mid.w-.5)+.6*(fine.z-.5)*near+.35*fleck.x);
    trodden=max(trodden,1.-smoothstep(4.,24.,away+14.*(mid.z-.5)));
    living*=1.-trodden;
  }
#endif
  // Under trees lie drifts of leaves and cushions of moss, and in wet hollows
  // sedge stands in pale beds.
  vec3 floored=mix(vec3(.255,.22,.135),vec3(.19,.24,.11),sat(.5+.9*(mid.z-.5)+.8*(broad.w-.5)+.3*fleck.y+.9*(biome.x-.5)));
  turf=mix(turf,floored,sat(.6*biome.w+.25*green.y));
  turf=mix(turf,vec3(.3,.31,.14),.6*sat(green.z)*(1.-.7*biome.w)*smoothstep(.5,.66,.5+1.3*(mid.w-.5)+.3*fleck.x));
  ground=mix(soil,turf,sat(living*1.35+.3*(mid.w-.5)+.2*fleck.x));
  ground*=.86+.28*mid.z+.2*(fine.z-.5);
  // Tussocks and low shrubs, too many to stand as plants of their own. Where
  // real ones are drawn, theirs make way. The cover's chart takes the same.
  rich=sat(living*1.2)*(1.-smoothstep(.2,.4,grade));
  // Where water is short they stand apart, on bare soil.
  float lush=smoothstep(.18,.46,biome.x);
  // In the shade of trees no turf closes, and leaves and moss lie in soft drifts.
  float sunny=1.-.9*smoothstep(.1,.6,biome.w);
  weave=1.+.3*(fine.z-.5)+rich*(lush*mix(.14,.32,uneven)*tufted*sunny+.3*(1.-sunny)*fleck.x);
  float seen=(1.-smoothstep(.12,.4,footing/1.4))*rich*sunny*smoothstep(12.,50.,range);
  if(seen>0.){
    vec4 t=clumps(p.xz/1.4,mix(.06+.8*biome.x*smoothstep(.3,.7,mid.w),mix(.35,.95,smoothstep(.36,.6,mid.z+.25*fleck.x)),lush),ragged*.8);
    // On even ground they are much alike, on broken ground each is its own.
    float apart=mix(.4,1.,uneven);
    weave*=mix(1.,(.66+.8*t.x)*(.88+.24*t.w),seen*lush*apart);
    float tuft_=seen*(1.-lush)*smoothstep(0.,.1,t.x);
    ground*=1.+apart*tuft_*(.3*t.w+.5*t.x-.3);
    ground=mix(ground,mix(turfDark,turfPale,.25+.45*t.w)*(.62+.8*t.x),.8*tuft_*(1.-sat(living)));
    ground=mix(ground,ground*vec3(1.12,1.04,.8),apart*seen*smoothstep(.62,.95,t.w)*step(.001,t.x));
    grad.xz-=t.yz*.22*seen;
  }
  seen=(1.-smoothstep(.12,.4,footing/7.3))*rich*sunny*smoothstep(50.,150.,range);
  if(seen>0.){
    vec4 t=clumps(oblique*p.xz/7.3,.5*uneven*smoothstep(.45,.7,mid.z+.4*(.5-parched)-.5*crest),ragged*1.1);
    float on=seen*smoothstep(.0,.16,t.x);
    brush=vec4(mix(vec3(.075,.105,.055),vec3(.16,.17,.08),t.w)*(.75+.8*t.x+.7*fleck.x),on*.85);
    grad.xz-=(t.yz*oblique)*.4*on;
  }
  weave=clamp(weave,.35,1.4);
  ground=mix(ground*weave,brush.rgb,brush.a);
  // Bare ground keeps the stones that wind and rain couldn't carry off.
  // In dry cold the wind leaves a floor of dark gravel, where no sand has blown in.
  float polar=(1.-smoothstep(262.,272.,yearly()))*sat(1.5*dry.y)*(1.-sat(2.*lasting.z));
  float stony=sat(1.-1.4*living)*(1.-lush)*(1.-sat(dry.y)*(1.-polar))*(1.-smoothstep(.2,.4,grade));
  ground=mix(ground,mix(vec3(.31,.285,.262),vec3(.53,.485,.435),sat(.5+fleck.x+.7*(mid.z-.5)+.6*(broad.w-.5))),polar);
  ground*=1.+.75*crumbs.x*sat(1.-living);
  float lag=smoothstep(.3,.8,.5+1.6*(mid.w-.5)+.5*fleck.y-.8*crest);
  for(int k=0;k<2&&stony>.01;k++){
    float size=k==0?.21:.062;
    float s=stony*(1.-smoothstep(.1,.35,footing/size));
    if(s<=0.)break;
    vec4 t=clumps((k==0?p.xz:oblique*p.xz)/size,k==0?.02+.16*lag:.05+.5*lag,(k==0?.3:.2)*fine.zw-.12);
    s*=smoothstep(0.,.1,t.x);
    ground=mix(ground,mix(rockLow,rockHigh,t.w)*(.6+.9*t.x),.9*s);
    grad.xz-=t.yz*.5*s;
  }
  // Lava and cinders that no soil covers yet. A flow ends in a front, so the
  // border is sharp, however smoothly the numbers of its corners change.
#if defined(GLOBE) && !defined(NO_DESERT_TILE) && !defined(NO_LAVA)
  raw=fired.x>.02?smoothstep(.36,.64,fired.x+(.42*(1.-.6*fired.z)*fleck.x+.3*(mid.w-.5))*4.*fired.x*(1.-fired.x)):0.;
#endif
  // Clay that dried on level ground, and floors of stone where the wind took
  // the sand away.
#ifdef NO_DESERT_TILE
  uint chart_=sown;
  const float dune=0.,parting=0.;
#else
  float parting=dry.y*(1.-sat(living))*(1.-raw);
#ifdef GLOBE
  // From far off only the largest flecks are left, and would lie there as spots.
  float ragged_=(.5*fleck.x*(.3+sat(.5+3.*bulk.y))+.4*(mid.w-.5))*(1.-.85*smoothstep(.04,.35,footing));
#ifndef NO_CLAY
  pan=lasting.x>.02?smoothstep(.25,.6,lasting.x+ragged_*4.*lasting.x*(1.-lasting.x)):0.;
#endif
  // Even a thin sand deposit can lie on a slope. Let the rock show
  // through until the same sand share buries it in planet/stones.rs.
  float blown=smoothstep(.2,.6,lasting.z+.5*(broad.w-.5)+ragged_+3.*lasting.z*smoothstep(.004,.02,grade))*smoothstep(0.,.35,lasting.z);
#else
  float blown;pan=panned(parting,grade,crest,broad.z);blown=drifted(parting,pan,broad.w);
#endif
  // Laid out from the closest station, so it stays in place when a flight
  // changes its chart.
  uint chart_=sown;sown=home.key;
  mat2 facing=mat2(home.turn,vec2(-home.turn.y,home.turn.x));
  vec3 sunHome=vec3(sun.xz*facing,sun.y).xzy,vHome=vec3(v.xz*facing,v.y).xzy;
  // The clay of two stations doesn't match. Sand has drifted over the seam.
  pan*=smoothstep(0.,1.,(home.edge-1.5)/(7.+22.*broad.w)+.5*fleck.x+.7*(mid.w-.5));
  if(pan>.02){
    Bed o=driedAt(home.p,pan,footing,vHome,sunHome);
    ground=mix(ground,clayOf(soil)*o.tone,o.whole);
    grad.xz=mix(grad.xz,2.*(facing*o.lean),o.whole);
    dryLight=mix(dryLight,vec2(o.lit,o.open),o.whole);
    coarse_=mix(coarse_,o.rough,o.whole);
    blown*=1.-o.whole;pan=o.whole;
  }else pan=0.;
  living*=1.-raw;
  floor_=smoothstep(.1,.6,parting)*(1.-raw)*(1.-pan)*(1.-blown)*(1.-smoothstep(.03,.12,grade));
#ifdef GLOBE
  // Wait for a heap before stripping the remaining pavement from a
  // slope. Otherwise a thin deposit hides the same stones twice.
  floor_*=smoothstep(.1,.6,gritty)*(1.-heaped)*(1.-smoothstep(.12,.35,lasting.z)*smoothstep(.004,.02,grade));
#endif
  if(floor_>.02){
    vec2 left_;
    Bed o=pavedAt(home.p,floor_*1.15,footing,vHome,sunHome,left_);
    ground=mix(ground,mix(rockLow,rockHigh,.62)*o.tone,o.whole);
    grad.xz=mix(grad.xz,2.*(facing*o.lean),o.whole);
    dryLight*=mix(left_,vec2(o.lit,o.open),o.whole);
    stones=o.whole;
    coarse_=mix(coarse_,o.rough,o.whole);
  }
  // Loose sand lies in ripples a hand wide, on ridges of a stride, on swells
  // of a few steps.
  float sand=smoothstep(.08,.45,dry.y)*(1.-raw)*(.12+.88*blown)*(1.-pan)*(1.-polar)*(1.-.6*sat(living))*(1.-(1.-.9*heaped)*smoothstep(.16,.32,grade));
#ifdef GLOBE
  // Grains roll until a dune is smooth. It has none of the lumps that soil has.
  float dune=sand*blown;
  grad.xz*=1.-.8*dune;
  ground=mix(ground,mix(soilLow,soilHigh,sat(.8+.5*(broad.w-.5)+.3*(mid.w-.5)+.25*(fine.z-.5)*near)),.8*dune);
#else
  const float dune=0.;
#endif
  for(int k=0;k<3&&sand>.01;k++){
    float wave=k==0?.14:k==1?1.3:11.;
    float s=sand*(1.-smoothstep(.12,.45,footing/wave))*(k==0?1.:k==1?.6*smoothstep(.5,.85,mid.w+.35*fleck.x+.5*(broad.z-.5)):.22*smoothstep(.35,.7,broad.w));
    if(s<=0.)continue;
    vec3 t=ripples(p.xz,wave,lay);
    grad.xz-=t.yz*s*3.2;
    // Coarse pale grains gather on the crests.
    ground*=1.+s*.3*(t.x-.5);
  }
  // For an eye that stands on it. Beyond that a pixel holds many grains.
  float grains=max(sand,floor_)*(1.-smoothstep(.003,.0045,footing));
  if(grains>.02){
    Bed o=sandAt(home.p,footing,vHome,sunHome);
    float w=grains*(1.-stones);
    ground*=mix(vec3(1.),o.tone,w);grad.xz+=2.*(facing*o.lean)*w;
    dryLight*=mix(vec2(1.),vec2(o.lit,o.open),w);
  }
#ifdef GLOBE
  if(raw>.01){
    // Linear colours. Fresh glass is black and bluish, clinker brown, and hot
    // cinders rusted red. With the years all of it goes grey, then green.
    float old=smoothstep(.03,.2,ore_.y),rusty=smoothstep(.25,.85,ore_.x+(.3*(broad.w-.5)+.35*(mid.w-.5)+.22*fleck.x)*sat(4.*ore_.x*(1.-ore_.x)));
    float ashy=smoothstep(.3,.7,fired.z+.5*(mid.w-.5)*step(.01,fired.z)),block=smoothstep(.38,.6,fired.y+.25*(broad.w-.5)+.2*fleck.x);
    vec3 rills=vec3(0.);
    if(ashy>.01)rills=ashy*rillsAt(home.p,downhill,footing);
    // Red cinders slid down among the black ones.
    rusty=sat(rusty+(.12+1.6*rusty*(1.-rusty)+.3*rusty)*rills.x);
    vec3 skin_=mix(vec3(.026,.0265,.029),vec3(.058,.054,.049),old);
    vec3 clinker=mix(vec3(.037,.031,.028),vec3(.082,.066,.053),old);
    // Glass in old cinders turns to yellow and brown clay, more in some places.
    vec3 cinder=mix(vec3(.025,.0245,.026),mix(vec3(.082,.07,.058),vec3(.15,.1,.052),sat(.25+7.*(ore_.y-.11)+.25*fleck.y+.5*(broad.z-.5)+.5*(mid.y-.5)+.6*(fine.y-.5))),old);
    Bed o=level();o.whole=1.;vec3 tone_=vec3(0.);
    if(ashy<.99){
      Bed a=level(),b=level();
      if(block<.99)a=ropyAt(home.p,footing,vHome,sunHome);
      if(block>.01)b=blockyAt(home.p,footing,vHome,sunHome);
      b.whole=block;a.tone*=skin_;b.tone*=clinker;o=laid(a,b);
    }
    if(ashy>.01){
      Bed c=cinderAt(home.p,.5+.6*(broad.w-.5)+.5*(mid.w-.5),footing,vHome,sunHome);
      c.tone*=cinder*max(.3,1.+.6*rills.x);c.lean-=.42*rills.yz;c.open*=1.+.4*min(0.,rills.x);c.whole=ashy;o=laid(o,c);
    }
    // Washed furrows and the backs between them keep their own shade.
    tone_=o.tone*mix(1.,mix(1.3,.72,smoothstep(.05,.2,ore_.y)),ashy*old);
    // Where cinders lie thin on a slope, the layers of the pile show.
    float beds_=smoothstep(.02,.12,fired.z)*(1.-smoothstep(.86,.97,fired.z+.14*(mid.w-.5)))*smoothstep(.1,.24,grade);
    // Fans of loose cinders bury them in places.
    beds_*=.25+.75*smoothstep(-.12,.16,fleck.y+.5*(mid.w-.5)+1.2*(grade-.3));
    vec4 beds=vec4(0.);
    if(beds_>.01){
      beds=bedsAt(p,footing,rusty);
      tone_=mix(tone_,beds.rgb*(.2+1.1*dot(o.tone,vec3(.33))/max(.02,dot(mix(clinker,cinder,ashy),vec3(.33)))),beds_);
      o.open*=1.+.45*beds_*min(0.,beds.w);
    }
    float bright=dot(tone_,vec3(.33));
    tone_=mix(tone_,bright*mix(vec3(2.2,1.02,.76),vec3(2.9,1.05,.6),sat(.5+.9*(broad.z-.5)+1.1*(mid.y-.5)+.6*rills.x)),rusty*(.5+.35*ashy)*(1.-.6*beds_));
    tone_=mix(tone_,vec3(.19,.165,.125)*(.4+1.1*fine.z),.7*smoothstep(.26,.5,ore_.y+.2*(mid.z-.5)));
    // Lichen takes the first hold, in pale crusts on the high parts.
    float crust_=0.;
    if(old>0.){
      vec2 spots=vec2(0.);
      if(footing<.3)spots=swell(home.p/.47+6.1).xy*(1.-smoothstep(.12,.3,footing));
      if(footing<.05)spots+=.6*swell(home.p/.12+2.3).xy*(1.-smoothstep(.02,.05,footing));
      crust_=old*smoothstep(.05,.24,.8*spots.x+.35*spots.y+.6*(mid.z-.5)+.4*(biome.x-.4))*(1.-ashy);
    }
    tone_=mix(tone_,vec3(.17,.175,.14)*(.6+.6*sat(o.open)),.55*crust_);
    // Steam leaves sulfur and bleaches the rock
    // around cracks, in thin crusts that no line bounds.
    float warm=0.;
    if(fired.w>.01){
      vec4 vent=swell(home.p/5.3+4.1),pore=footing<.5?swell(home.p/.71+8.3):vec4(0.);
      warm=smoothstep(.25,1.05,fired.w+.9*vent.x+.45*pore.x+.35*(mid.z-.5));
      vec3 salt=mix(vec3(.2,.18,.155),vec3(.42,.34,.09),smoothstep(.0,.3,vent.y+.6*pore.y));
      tone_=mix(tone_,salt*(.6+.6*fine.z),.8*warm);
    }
    tone_*=.82+.36*broad.w;
    ground=mix(ground,1.054*sqrt(max(vec3(0.),tone_)),raw);
    grad.xz=mix(grad.xz,.25*grad.xz+2.*(facing*o.lean),raw);
    dryLight=mix(dryLight,vec2(o.lit,o.open),raw);
    coarse_=mix(coarse_,o.rough,raw);
    // It is the rock itself, so nothing else lies on it but at the foot of walls.
    scree*=1.-raw;
    // Rock that cinders welded into has layers and no columns.
    float steep_=smoothstep(.16,.3,grade)*(1.-ashy),welded=smoothstep(.02,.12,fired.z);
    rock*=1.-raw*(1.-steep_);
    if(raw*steep_>.01){
      Wall w=columnsAt(p,max(length(ddx),length(ddy)),v);
      float on=raw*steep_*w.whole*(1.-welded);
      face.lean*=1.-.85*on;face.lean.xz+=w.lean*on;
      stone=mix(stone,1.054*sqrt(mix(vec3(.05,.047,.045),vec3(.1,.09,.078),old))*(.75+.5*tone)*mix(w.tone,1.,welded),raw);
      stone=mix(stone,1.054*sqrt(max(vec3(0.),beds.rgb))*(.7+.6*tone),raw*welded*beds_);
      dryLight.y*=mix(1.,w.open,on);
    }
  }
#endif
  sown=chart_;
#endif
  // Fields with cracks of ice between them, and what grows on them.
#ifndef TEMPERATE_TILE
  if(form.cracked>.01){
    Wedge w=form.crack;
    float e=max(.12,footing);
    vec2 heave=form.cracked*w.inward*(wedged(w.off+e,w.wide,form.dry)-wedged(max(0.,w.off-e),w.wide,form.dry))/(2.*e);
    float middle=form.cracked*smoothstep(2.6,5.2,w.off)*(1.-form.dry);
    ground*=1.-.45*trough-.2*middle;
    grad.xz-=heave*1.6;
  }
#endif
  float sunk=0.;
  if(form.mound>.01&&footing<1.5){
    vec2 d=p.xz-form.at,at=home.p+vec2(dot(d,home.turn),dot(d,vec2(-home.turn.y,home.turn.x)));
    float e=max(.08,footing),here=hummocks(at),seen=form.mound*(1.-smoothstep(.4,1.5,footing));
    vec2 up=seen*vec2(hummocks(at+vec2(e,0.))-here,hummocks(at+vec2(0.,e))-here)/e;
    // Tops dry out and turn pale, water and sedge keep to the hollows.
    sunk=seen*(here/.3-.45);
    grad.xz+=1.8*(up.x*home.turn+up.y*vec2(-home.turn.y,home.turn.x));
  }
#ifndef WARM_TILE
  // Every vertex in a warm tile has an annual mean of at least 277.5 K.
  // Exclude the heath and frost-heave searches explicitly. Some drivers
  // keep both even when the cold fraction is always zero.
  float cold=1.-smoothstep(270.,277.,yearly());
  if(cold*living>.01){
    float shore=-9.,most=1.-smoothstep(268.,271.5,yearly());
#ifndef TEMPERATE_TILE
    if(marshy>.5&&most>0.){
      shore=lake(home.p,marshy);
      if(form.cracked>.01)shore=max(shore,pool(home.p,form.crack,form.crack.off,marshy)-9.*(1.-sat(form.cracked*1.5)));
      shore-=12.*(1.-most);
    }
#endif
    float soft=.05+.5*footing;
    pond=smoothstep(-soft,soft,shore);shoal=smoothstep(.0,2.6,shore);
    vec3 low_=tundra(p.xz,biome.x+.5*sunk+.5*trough+.4*smoothstep(-2.5,-.1,shore),form.dry,footing);
    // Peat moss along the water, green and wine red.
    low_=mix(low_,mix(vec3(.105,.115,.03),vec3(.15,.045,.03),smoothstep(-.1,.2,fleck.x+.5*(fine.z-.5))),.7*smoothstep(-1.6,-.2,shore));
    float bare=smoothstep(-.03,.05,boils(home.p)+(footing<.2?.16*swell(home.p/.29).x+.09*swell(home.p/.083).x:0.))*(1.-smoothstep(.5,2.,footing))*(1.-pond)*(1.-trough)*cold*(1.-smoothstep(.02,.1,1.-n.y))*(1.-smoothstep(-2.5,-1.,shore));
    low_=mix(low_,vec3(.215,.19,.15)*(.8+.45*fine.z)*(1.-.25*biome.x),bare);
    if(footing<.35){
      sown=home.key;
      mat2 turn_=mat2(home.turn,vec2(-home.turn.y,home.turn.x));
      vec3 sun_=vec3(sun.xz*turn_,sun.y).xzy,v_=vec3(v.xz*turn_,v.y).xzy;
      float grown=cold*sat(living*1.3)*(1.-pond)*(1.-bare);
      if(grown>.02){
        Bed o=heathAt(home.p,sat(biome.x+.7*sunk+.5*trough+.5*smoothstep(-2.5,-.1,shore)-.3*form.dry-.2),.85*(1.-smoothstep(272.,284.,biome.z)),footing,sun_);
        matted=mix(vec3(1.),o.tone,grown);mattedLight=mix(vec2(1.),vec2(o.lit,o.open),grown);
        low_*=o.tone;
        grad.xz=mix(grad.xz,.3*grad.xz+2.*(turn_*o.lean),grown);
        dryLight*=mattedLight;
      }
      if(bare>.02){
        float inside=boils(home.p);
        Bed o=heavedAt(home.p,inside,biome.x,footing,v_,sun_);
        // Frost has pushed the stones out to the rim.
        vec2 left_;
        Bed w=pavedAt(home.p,.1+.75*exp(-pow((inside-.05)/.09,2.)),footing,v_,sun_,left_);
        o.lit*=left_.x;o.open*=left_.y;
        o.lean=mix(o.lean,w.lean,w.whole);o.tone=mix(o.tone,w.tone*vec3(.86,.92,1.05),w.whole);
        o.open=mix(o.open,w.open,w.whole);o.lit=mix(o.lit,w.lit,w.whole);
        low_*=mix(vec3(1.),o.tone,bare);
        grad.xz=mix(grad.xz,.3*grad.xz+2.*(turn_*o.lean),bare);
        dryLight*=mix(vec2(1.),vec2(o.lit,o.open),bare);
      }
      sown=chart_;
    }
    ground=mix(ground,1.054*sqrt(low_),cold*max(bare,sat(living*1.3)*.9));
    ground=mix(ground,1.054*sqrt(mix(vec3(.05,.038,.02),vec3(.012,.015,.013),shoal)),pond);
    claimed=max(pond,bare);living*=1.-max(pond,bare);
    trough*=1.-pond;grad*=1.-pond;
  }
#endif
#ifdef SHORE
  sandy=smoothstep(.3,.62,dry.y+.5*(mid.w-.5)+.35*(fine.z-.5)+.25*fleck.x)*(1.-smoothstep(9.,14.,rise));
  strand=(1.-smoothstep(-.1,1.8,rise+1.1*(fine.z-.5)+.7*(mid.z-.5)))*(1.-sandy);
#ifdef GLOBE
  ground=mix(ground,mix(vec3(.075,.075,.077),vec3(.17,.14,.1),smoothstep(.08,.2,ore_.y)),.8*strand);
#else
  ground=mix(ground,vec3(.17,.14,.1),.8*strand);
#endif
  if(sandy>.001){
    // Grains sorted by the waves: pale and dry above their reach, coarser and
    // darker in bands where the last ones let it fall.
    float reach=rise+.22*(mid.z-.5)+.1*(fine.z-.5)+.3*(broad.w-.5);
    // How far the last waves ran. The light stage darkens what is wet.
    soaked=1.-smoothstep(.18,.52,reach);
    // A flat has no time to dry between two tides.
    soaked=max(soaked,.85*smoothstep(-.48,-.36,pooled));
    // Hollows as wide as a step down to single grains, for an eye that stands
    // on it. The scanned grain is of soil with roots in it and won't do.
    vec4 dent=vec4(0.),speck=vec4(0.);
    float size=.62,share=1.;
    vec2 q=p.xz+.3*bend;
    for(int k=0;k<6;k++){
      float seen=1.-smoothstep(.2,.6,footing/size);
      if(seen<=0.)break;
      vec4 one=swell(q/size+float(k)*9.7);
      if(k<3)dent+=seen*share*one;else speck+=seen*one;
      q=oblique*q;size*=.37;share*=.7;
    }
    vec3 grains=mix(vec3(.42,.37,.305),vec3(.5,.448,.372),sat(.5+.8*(mid.z-.5)+.5*(broad.w-.5)));
    grains*=(1.+.12*dent.x)*(1.+.2*speck.x);
    // Broken shell and grit in patches, dark weed along the last high water.
    float loose=.5+.4*dent.y+.4*(fine.w-.5)+.16*speck.y;
    float grit=smoothstep(.62,.8,.5+.5*speck.y+.5*(loose-.5)+.3*(mid.w-.5)-.1*abs(reach-.7));
    grains=mix(grains,mix(vec3(.3,.275,.25),vec3(.56,.53,.47),sat(.5+speck.x)),.6*grit);
    float wrack=exp(-pow((reach-.82)*7.,2.))+.6*exp(-pow((reach-1.35-.3*(mid.w-.5))*6.,2.));
    grains=mix(grains,vec3(.15,.115,.075),.75*sat(wrack)*smoothstep(.55,.68,loose+.35*(mid.z-.5)));
#ifdef GLOBE
    // Lava ground by the waves makes black sand, with a few pale shells in it.
    float black=1.-smoothstep(.08,.2,ore_.y+.05*(mid.z-.5));
    grains*=mix(vec3(1.),vec3(.3,.31,.33)*(.9+.35*speck.y),black);
#endif
    ground=mix(ground,grains,sandy);living*=1.-sandy;
    scree*=1.-sandy;rock*=1.-.9*sandy;
    // Sand lies smooth where waves pass over it. Wind and feet dent the rest.
    grad.xz=mix(grad.xz,grad.xz*.08-dent.zw*mix(.16,.02,soaked)-speck.zw*.07,sandy);
  }
#endif
  ground=mix(ground,gravel,sat(scree));
  ground=mix(ground,mix(gravel,soil,.4*smoothstep(.45,.7,mid.w)*smoothstep(.2,.9,1.-trodden)),trodden);
  ground=mix(ground,stone,rock);
#ifdef SHORE
  if(rise<5.&&sandy<1.){
    // Life sorts itself by how long the tide leaves it dry: weed at the water,
    // pale barnacles above it, then a black film as far up as the spray keeps
    // the rock damp. Each band climbs where the waves strike harder.
    float up=rise+1.3*(broad.w-.5)+.9*(mid.z-.5)+.5*(fine.z-.5),hold=max(rock,scree)*(1.-sandy);
    float spray=1.-smoothstep(1.4,3.2,up);
    ground=mix(ground,ground*vec3(.5,.51,.54),hold*spray);
    float shells=smoothstep(.2,.6,up)*(1.-smoothstep(.9,1.5,up))*smoothstep(.45,.75,fine.w+.6*(mid.w-.5)+.3*fleck.x);
    ground=mix(ground,vec3(.5,.48,.43)*(.8+.4*fine.z),.55*hold*shells);
    float weed=(1.-smoothstep(.15,.65,up))*smoothstep(.3,.6,mid.w+.5*(fine.w-.5));
    ground=mix(ground,mix(vec3(.12,.1,.045),vec3(.2,.21,.07),fine.z),.8*hold*weed);
  }
#endif
  // Stones too small for triangles, thicker around the large ones.
  if(range<290.&&pebbledFrame.w>0.){
    vec4 bed=pebbledAt(p.xz);
    vec2 chips=strewnAt(p.xz);
    joint=chips.y;
    // Wind and water sort it into drifts, with sand or soil between.
    float drift=smoothstep(.28,.74,.45*mid.w+.3*broad.w+.25*fine.w);
    // Hollows gather it and crests lose it.
    drift=sat(drift-.45*crest+.35*(.5-mid.z));
    float share=bed.a*(.3+.7*bed.a)*(.45+1.3*drift)+(.45+.5*bed.a)*chips.x*step(.004,bed.a);
    // Wind takes the sand from between the stones and leaves a thin pavement.
    share=max(share,.5*smoothstep(.2,.9,drift)*(.35+.65*sat(parched))*step(.002,bed.a));
    // Level desert has its own stones, sand and clay.
    float swept=max(heaped,smoothstep(.1,.5,parting)*(1.-smoothstep(.05,.16,grade)));
    // Turf grows over all but the thick heaps. Bare walls keep none.
    share*=(1.-.7*sat(living)*(1.-sat(2.*share)))*smoothstep(.62,.74,n.y)*(1.-smoothstep(200.,280.,range))*(1.-trodden)*(1.-max(max(pan,dune),max(floor_,swept)));
#ifdef SHORE
    // Waves bury stones in the sand of a beach and leave a few patches of them.
    share*=1.-sandy*(1.-.6*smoothstep(.6,.85,drift));
#endif
    if(share>.01){
      Gravel g=gravelAt(p.xz,px,py,min(share,.95),range,sun);
      // Pieces of one rock differ in light and in rust.
      vec3 chip=belong(bed.rgb)*(.22+1.35*g.tone);
      chip=mix(chip,chip.r*vec3(.98,.96,.95),.55*smoothstep(.45,.75,fract(g.tone*7.3)));
      pebbles=g.cover;
      ground=mix(ground,mix(chip,soil,.12),pebbles)*(1.-.5*g.shade);
      grad*=1.-.7*pebbles;
      grad.xz+=g.lean*1.5;
    }
  }
  }
  if(supply>.02){
    // Turf and ponds are known only now.
    if(worn>0.||pond>0.){
      worn=sat(living)*(1.-smoothstep(.25,.6,supply))*(1.-smoothstep(.05,.3,footing));
      if(worn>0.)broken=mix(broken,.2*(broad.w-.5)+.42*swell(p.xz/3.1+5.3).x+.2*swell(oblique*p.xz/.83+1.9).x+.05*swell(p.xz/.21).x,worn);
      lain=lying(supply,kept+1.1*trough,lee,broken,mix(grade,ledge,.6),relief*mix(.22*(1.-worn),.5,bare),soft,firm);
    }
    float over=lain.y;
    snow=lain.x*(1.-pond*smoothstep(271.,274.,biome.z));
    lip=snow*(1.-smoothstep(0.,.3,over));
    // Rock beside it is wet and dark, unless it is too cold to melt.
    ground*=1.-.4*smoothstep(262.,273.,biome.z)*lain.z*(1.-snow)*smoothstep(-.16,0.,over);
    // Deep snow hides the rock and has a form of its own: swells, and on them
    // the ridges that the wind has cut.
    float e=max(.03,footing),h=sastrugi(p.xz,footing);
    vec2 ridge=vec2(sastrugi(p.xz+vec2(e,0.),footing)-h,sastrugi(p.xz+vec2(0.,e),footing)-h)/e;
    drift.xz=-lie*.7-ridge*mix(.5,1.6,packedSnow);
    if(footing<.12&&snow>0.){
      Bed o=crustAt(p.xz,footing,sun);
      drift.xz+=1.33*o.lean;
      // What is left of a field ends in a rounded rim, a few fingers high.
      vec2 step_=vec2(dFdx(over),dFdy(over));
      float area=px.x*py.y-px.y*py.x;
      if(abs(area)>1e-9){
        vec2 up=vec2(py.y*step_.x-px.y*step_.y,px.x*step_.y-py.x*step_.x)/area;
        up/=max(1.,length(up)*.12);
        drift.xz-=up*.16*(1.-smoothstep(0.,.3,over))*(1.-smoothstep(.02,.1,footing));
      }
      dryLight=mix(dryLight,vec2(o.lit,o.open),snow);
    }
  }
  // Melt water freezes where it seeps from a cold wall, in long sheets.
  float seep=(1.-smoothstep(268.,276.,biome.z))*(1.-snow)*smoothstep(.02,.4,dry.z);
  if(seep>.01){
    float ice=seep*smoothstep(.2,.55,sat(-crest)*.8+1.3*(broad.w-.5)+.8*(mid.z-.5));
    ground=mix(ground,mix(vec3(.27,.36,.41),vec3(.62,.72,.76),tone),ice*.5);
  }
  ground=mix(ground,mix(vec3(.8,.86,.91),vec3(.975,.97,.955),sat(.5+mid.z-.5+.5*(broad.w-.5))),snow*(1.-.35*lip));
  // A glacier that breaks off shows its inside: old snow in layers of about two
  // metres, each with the dust of its summer on top.
  float cliff=thick_*smoothstep(.12,.3,grade)*(1.-snow);
  vec3 split_=vec3(0.);
  if(cliff>.01){
    float at=(p.y+2.5*swell(home.p/170.).x+.35*swell(home.p/9.).y)/1.9,year=floor(at),in_=at-year,much=fract(sin(year*12.9898)*43758.5453);
    float thin=max(footing/1.9,1e-3)*max(.3,sqrt(1.-n.y*n.y)),width=max(.03+.09*much*much,1.2*thin);
    float line=(1.-smoothstep(width*.3,width,in_))*min(1.,(.03+.09*much*much)/width);
    float sheet_=(scattered(vec2(at*.37,.31+.004*(p.x+p.z)),vec2(thin*.37,0.),vec2(0.,thin*.1)).z-.5)*(1.-smoothstep(.05,.2,thin));
    float fresh=sat(.35+1.6*(broad.w-.5)+1.2*(mid.z-.5)+.9*sheet_);
    vec3 wall_=mix(vec3(.72,.76,.78),vec3(.33,.52,.59),fresh)*(.86+.28*mid.z)*mix(1.,.8+.4*fine.z,near);
    // It splits along upright cracks, and the slabs between them have weathered
    // round. Deep in the cracks the ice is blue.
    float steep_=smoothstep(.35,.62,grade),blue_=0.;vec2 face_=n.xz*n.xz/max(1e-4,dot(n.xz,n.xz));
    for(int k=0;k<4&&steep_>0.;k++){
      float size=k==0?19.:k==1?7.3:k==2?2.6:.8,seen=1.-smoothstep(.12,.45,footing/size);
      if(seen<=0.)break;
      float tall=k==0?3.4:k==1?2.5:k==2?1.5:1.;
      for(int a=0;a<2;a++){
        float own=a==0?face_.y:face_.x;if(own<.04)continue;
        vec4 o=swell(vec2(a==0?p.x:p.z,p.y/tall)/size+vec2(3.7,8.3)*float(k+4*a));
        float side_=o.x<0.?1.:-1.,gash=1.-smoothstep(.0,.075,abs(o.x));
        vec2 l=o.zw*side_*own*seen*(k==0?1.5:k==1?1.3:k==2?.8:.55);
        split_+=a==0?vec3(l.x,l.y/tall,0.):vec3(0.,l.y/tall,l.x);
        blue_+=own*seen*gash*(k==0?.75:k==1?.6:k==2?.3:.12);
      }
    }
    split_*=steep_*cliff;blue_=sat(blue_)*steep_;
    wall_=mix(mix(wall_,vec3(.74,.78,.8),.35*steep_),vec3(.16,.42,.56),.75*blue_);
    ground=mix(ground,mix(wall_,vec3(.36,.35,.33),line*(.15+.6*much*much)*(1.-.7*steep_)),cliff);
    rock*=1.-cliff;living*=1.-cliff;scree*=1.-cliff;
  }
  // Where the wind has swept old ice bare, thin tongues of snow still lie on it.
  float blue=0.,iceRough=.3;vec2 iceLean=vec2(0.);vec3 iceTone=vec3(0.);
  if(clear>-.12){
    float tongue=sastrugi(p.xz,footing)-.3;
    blue=smoothstep(-.012-.1*footing,.012+.1*footing,clear-.35*tongue+.04*(fine.z-.5)*near)*(1.-smoothstep(.25,.6,grade));
    if(blue>0.){
      iceTone=blueIce(p.xz,v,footing,iceRough,iceLean);
      // Stones that fall on an icefall are gone down its cracks.
      float dusty=smoothstep(.03,.34,grime(home.p,flowing(home.p,downhill),footing)+.9*smoothstep(.02,.4,dry.w)*(1.-.85*smoothstep(.02,.06,grade)))*(.6+.4*smoothstep(262.,272.,biome.z));
      iceTone=mix(iceTone,mix(vec3(.17,.15,.125),vec3(.075,.064,.052),dusty),.85*dusty);
      iceRough=mix(iceRough,.8,dusty);
      // The sun has turned the rims to a crust of white grains.
      iceTone=mix(iceTone,vec3(.66,.74,.78),.8*rift.rim);iceRough=mix(iceRough,.7,rift.rim);
    }
    ground=mix(ground,1.3*sqrt(iceTone),blue);
    snow*=1.-blue;rock*=1.-blue;living*=1.-blue;
  }
  ground=mix(ground,1.3*sqrt(rift.tone),rift.share);
  snow*=1.-rift.share;rock*=1.-rift.share;living*=1.-rift.share;
  dryLight=mix(dryLight,vec2(rift.lit,1.),rift.share);dryLight.y*=rift.open;
  float strength=mix(.5,.75,snow);
  grad=mix(grad,drift+grad*.2*(1.+2.*lip),snow);
  grad=mix(grad,vec3(iceLean.x,0.,iceLean.y),blue);
  grad=mix(grad,vec3(0.),rift.share)+vec3(rift.lean.x,0.,rift.lean.y)+split_;strength=mix(strength,1.,rift.share);

  // Wide triangles interpolate the depth across both banks. Find the
  // actual open water (including the peat and sedge) before hiding any
  // part of the distant canopy. Reuse it below for the material itself.
  Mere mere=Mere(0.,0.,0.,0.,vec3(0.),vec2(0.),.05);
  if(pooled>-.45)mere=waterAt(p,pooled,footing,range,salinity(p.y));

  // Beyond the plants near the eye the woods close to a roof of crowns. They
  // come one by one, in the order in which each stands in thinner woods.
  float woods=biome.w*smoothstep(320.,1150.,range);
  Roof wood=Roof(0.,vec3(0.),vec3(0.),1.,0.,vec2(0.));
  if(woods>.015){
    // As mild() in genesis/settle.ts, which chose the single trees.
    float mild_=biome.z-.5*max(0.,biome.z-max(200.+127.5*lasting.w,lasting.w<.004?biome.z:0.)-8.);
    vec3 even=normalize(side.xyz);
    wood=forestRoof(p.xz,px,py,even,v,sun,woods,vec3(broad.zw,mid.z),vec2(biome.x,mild_),lasting.w<.004?0.:coldSeason(biome.z,200.+127.5*lasting.w,season.y));
    if(pooled>-.41){
      // As the individual crowns in overhead() recede, wet soil alone
      // stops ruling out trees. Keep open water visible at every scale.
      float roots=1.-smoothstep(2370.,5390.,range);
      float water=smoothstep(.03,.92,mere.water);
      float live=mix(1.,poolCanopy(p.xz,pooled,wood.reach,footing),mix(water,1.,roots));
      wood.cover*=live;
      wood.shade*=live;
    }
    // Woods of dry country are open and pale.
    vec3 crowns=wood.hue*(1.+.8*sere_)*(.3+.85*smoothstep(.08,.85,wood.depth));
    crowns=mix(crowns,vec3(.8,.86,.91),.45*snow*smoothstep(.4,.9,wood.depth));
    // Litter and shrubs under the trees.
    ground=mix(ground,ground*vec3(.85,.95,.7),sat(1.3*woods)*(1.-snow));
    ground=mix(ground,crowns,wood.cover);
    grad=mix(grad,-wood.slope*.8,wood.cover);
    strength=mix(strength,1.,wood.cover);
    float bare=1.-wood.cover;
    rock*=bare;snow*=bare;living*=bare;
  }

#if defined(GRADED_SITE)&&!defined(YARD_EDGE)
  // Grit spreads over the rim of the graded terminal.
  vec2 apron=abs(p.xz-apronBounds.xy)-apronBounds.zw;
#ifdef ROUNDED_APRON
  vec2 arc=apron+apronCorner;
  float rim=length(max(arc,vec2(0.)))+min(max(arc.x,arc.y),0.)-apronCorner;
#else
  float rim=max(max(apron.x,apron.y),.7071*(apron.x+apron.y+apronCorner));
#endif
  float verge=1.-smoothstep(-34.,46.+68.*mid.z,rim+30.*jitter);
  verge*=.24+.76*smoothstep(-181.,-28.,rim);
  // It lies in patches among the soil, or it would draw an even ring.
  verge*=smoothstep(.25,.75,broad.w+.7*(mid.w-.5)+.4*(mid.z-.5));
  ground=mix(ground,mix(soil,gravel*.86,.5),.6*verge);
#endif

  float woodShade=0.;
  if(pooled>-.45){
    float still=1.-wood.cover,salt=salinity(p.y);
    mere.water*=still;mere.mud*=still*(1.-snow)*(1.-salt);mere.mound*=still;
    // Peat, black where water stands in it.
    ground=mix(ground,vec3(.17,.135,.095)*(.8+.4*mid.z+.4*fleck.x),.9*mere.mud);
    ground=mix(ground,mix(vec3(.17,.22,.08),vec3(.33,.36,.15),sat(.5+fleck.x+.6*(fine.z-.5))),.85*mere.mound);
    ground=mix(ground,sqrt(mere.tone)*.8,mere.water);
    woodShade=timber(pooled,range,still,salt,snow);
    ground=mix(ground,vec3(.21,.18,.12),.017*woodShade);
    grad.xz=mix(grad.xz,grad.xz*.5,mere.mud);
    grad.xz+=mere.lean*mere.mound;
    living*=1.-max(mere.water,.8*mere.mud);
    snow*=1.-mere.water;rock*=1.-mere.water;scree*=1.-mere.water;pebbles*=1.-max(mere.water,mere.mud);
  }

  // Everything above is the surface. Below is its light.
  vec3 soilLight=vec3(dryLight,0.);
  soilLight.xy*=1.-vec2(.042,.024)*woodShade;
  float wet=climateAir.y;
// The chart brings leaves of its own.
#if defined(FOREST_FLOOR)&&!defined(CHARTED)
  float duff=clamp(.29+.54*living+.3*biome.w,0.,1.)*(1.-rock)*(1.-snow)*(1.-scree)*smoothstep(.415,.88,n.y);
#ifdef SHORE
  duff*=1.-sandy;
#endif
  forestLight(p.xz,v,n,range,duff,snow,bend*.4,ground,grad,soilLight);
#endif
#ifdef FORWARD_CHART
  // Draw the same plants at subpixel scales. The chart stores linear
  // albedo. This forward path lights display colours, as for the blades.
  if(chartAt.z>0. && rock<1. && snow<1. && scree<1.){
    vec4 low=chartOf(p.xz);
    float coverWeight=low.a*(1.-pan)*(1.-rock)*(1.-snow)*(1.-scree);
    if(coverWeight>0.){
      float clumps=(.62+.3*mid.z+.46*fine.z)*tufts(p.xz,max(length(px),length(py)));
      ground=mix(ground,.75*sqrt(max(vec3(0.),low.rgb*clumps)),coverWeight);
      strength*=1.-.6*coverWeight;
    }
  }
#endif
  // Gravel covers the ledges under it.
  grad=grad*strength+face.lean*mix(mix(mix(.2,.75,scree),1.1,rock),.15,snow)*(1.-.7*pebbles);
  n=normalize(n+grad-dot(n,grad)*n);
  float hollow=1.-.32*sat(-crest*1.6)*(1.-.5*snow);
  hollow*=1.-.5*joint;
  float cavity=mix(1.,mix(.66+.68*mid.z,sat(.92+1.1*face.high),bare),mix(.55,.95,rock)*(1.-.7*snow));

#ifndef READ_CROWNS
  vec2 canopy=overhead(p,range,grade);
#endif
  float shade=max(canopy.x*(1.-.7*wood.cover),.86*wood.shade);
  float footMean=canopy.y*(1.-wood.cover);
  vec2 roots=rootShade(shadows,focus,p.xz,range,footMean)*(1.-trodden)*(1.-claimed);
  float direct=max(0.,dot(n,sun));
  float flecked=dapple(p,sun,shade);
  // Far off a pixel holds the lit gaps and the glow between the trunks as well.
  float mingled=smoothstep(60.,450.,range);
  float beam=sunshine(shaded,mingled,flecked,roots.x,soilLight.x);
  float ao=illumination.g*(1.-mix(.5,.22,mingled)*shade)*(1.-.58*roots.y)*soilLight.y*hollow*cavity;
  vec3 ambient=vec3(.367,.429,.5)*ao*(.45+.55*n.y)+vec3(.088,.077,.046)*(.5+.5*n.x)*ao;
  // The floor of a wet wood is dark.
  ground*=(1.-.247*wet)*(1.-.3*wet*sat(1.4*biome.w));
  vec3 color=ground*(ambient+beamTint()*beam*(1.36*direct+.05)*mix(1.,cavity,.5));
  float slick=smoothstep(.22,.72,wet)*smoothstep(.76,.965,n.y)*smoothstep(.14,.53,biome.x);
  // Below trees leaves cover the soil and drink the rain, and crowns hide the
  // sky that a puddle would mirror.
  slick*=1.-.93*sat(1.4*biome.w);
#ifdef SHORE
  slick=max(slick*(1.-sandy),max(strand,.75*sandy*soaked));
#endif
  slick=max(slick,.6*soilLight.z);
  slick=max(slick,max(mere.water*(1.-mere.raft),.7*mere.mud));
  float glint=pow(sat(dot(n,normalize(sun+v))),mix(31.,118.,wet));
  color+=beamTint()*beam*(.024*rock+.155*slick+.07*snow)*glint;
  color+=vec3(.062,.117,.163)*slick*pow(1.-sat(dot(n,v)),2.);
#ifdef STREETS
  vec4 guide=roadAt(p.xz);
  float footprint=max(.047,.58*max(length(px),length(py)));
  float paved=1.-smoothstep(-footprint,3.1+4.*mid.z+footprint,guide.x);
  color=pave(color,guide,paved,footprint,fine.zw,wet,illumination.g,
          beam*sat(dot(sun,normalize(side.xyz))),prevailing.z);
#endif
  gl_FragColor=vec4(haze(color),1.);
}
`
