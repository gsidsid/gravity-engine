import { streets } from '../districts/streets'
import { chartGLSL } from '../genesis/lawn'
import { landingGLSL } from '../optics/landing'
import { traceDuff } from './duff'
import { curve } from './curve'
import { lighting, air } from './atmosphere'
import { palette } from './palette'
import { gravelShader } from './gravel'
import { siteNoise, yardOutline } from '../port/weathering'

/** Material of the ground tiles. Where rock, scree, snow and soil lie comes
 * from the vertices: slope, crest or hollow, climate and eight covers. The
 * pixel breaks up the borders with noise that belongs to the place, at every
 * scale it can show, and adds the scanned grain of one small texture nearby. */
export const vertexSource =
  lighting +
  curve +
  `
attribute vec3 position;
attribute vec4 normal;
attribute vec2 uv;
attribute vec4 climate,pasture,arid;
varying vec3 landPoint,eye;
varying vec4 side,biome,green,dry;
void main(){
  illuminate(position,uv);
  // Far ground sinks with the planet. Its texture and light stay in place.
  vec3 sunk=position;
  sunk.y-=fall((world*vec4(position,1.)).xyz);
  gl_Position=worldViewProjection*vec4(sunk,1.);
  landPoint=position;
#ifdef TILED
  side=normal;
  biome=vec4(climate.xy,200.+127.5*climate.z,climate.w);
#else
  side=vec4(normal.xyz,0.);
  biome=climate;
#endif
  green=pasture;dry=arid;
  eye=cameraPosition-(world*vec4(sunk,1.)).xyz;
}
`

export const fragmentSource =
  air +
  traceDuff +
  streets +
  palette +
  gravelShader +
  landingGLSL +
  `
uniform vec3 cameraPosition;
#ifdef FORWARD_CHART
${chartGLSL}
#endif
varying vec3 landPoint,eye;
varying vec4 side,biome,green,dry;
// skin: slope x and z, height, slow variation. One lookup serves all four.
uniform sampler2D skin,cover,shadows;
uniform vec4 focus,prevailing,aperture;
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
// The same layer without its repeat. Slow noise k picks between shifted
// copies, and the change follows the higher grain, so no seam shows.
vec4 varied(vec2 uv,vec2 dx,vec2 dy,float k){
  k*=9.;
  float i=floor(k),f=k-i;
  vec4 a=layer(uv+sin(vec2(3.,7.)*i),dx,dy),b=layer(uv+sin(vec2(3.,7.)*(i+1.)),dx,dy);
  // The height bias must vanish at either end. The next pair shares
  // just one of these samples when k crosses an integer.
  return mix(a,b,smoothstep(.2,.8,f-1.4*f*(1.-f)*(a.z-b.z)));
}
// For level ground, which is seen from far above: copies at the corners of a
// grid of triangles, each shifted and turned by a number of its own, and the
// highest grain wins. So no distance shows a grid. Copies that hardly count
// are not read.
float lot(ivec2 c){
  uvec2 q=uvec2(c)*uvec2(1597334673u,3812015801u);
  uint h=(q.x^q.y)*1597334673u;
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
  // Split the rhombus on its short diagonal. Both triangles are
  // equilateral in the ground plane, regardless of slope or zoom.
  vec2 g=vec2(uv.x-uv.y*.57735,uv.y*1.1547)*1.3,c=floor(g),f=g-c;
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
  uint h=(q.x^q.y)*1597334673u;
  h^=h>>15;h*=2246822519u;h^=h>>13;
  return vec2(h&65535u,h>>16)/65535.-.5;
}
// Two fields at once, and the slope of the first.
vec4 swell(vec2 q){
  vec2 i=floor(q),f=q-i,u=f*f*f*(f*(f*6.-15.)+10.),d=30.*f*f*(f*(f-2.)+1.);
  ivec2 c=ivec2(i);
  vec2 a=lots(c),b=lots(c+ivec2(1,0)),g=lots(c+ivec2(0,1)),h=lots(c+1);
  vec2 v=mix(mix(a,b,u.x),mix(g,h,u.x),u.y);
  return vec4(v,d.x*mix(b.x-a.x,h.x-g.x,u.y),d.y*mix(g.x-a.x,h.x-b.x,u.x));
}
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
    float r=.3+.36*fract(h.x*7.9);
    vec2 d=(f-vec2(o)-.5-h*.9)/r+ragged;
    float rise=1.-dot(d,d);
    if(rise<=0.)continue;
    rise=sqrt(rise)*r;
    if(rise>top.x)top=vec4(rise,-d/max(.35,rise/r),fract(h.y*13.7));
  }
  return top;
}

struct Wall{vec4 crag;vec4 chip;vec2 steep;};
// Rock from one side: f runs along the wall and up it. Buttresses, joints and
// chips are stretched differently, since joints run across the beds.
Wall wallOf(vec2 f,vec2 fx,vec2 fy,vec2 bend,vec4 broad,float phase,float close){
  Wall o;
  vec2 s=vec2(.0067,.0053);
  o.crag=varied(f*s+bend*.31,fx*s,fy*s,phase);
  s=vec2(.041,.033);
  o.chip=varied(f*s+o.crag.zw*.17,fx*s,fy*s,o.crag.w+broad.z);
  // Sound slabs lie beside broken belts, never one roughness all over.
  float broken=.55+.9*smoothstep(.3,.7,.6*o.crag.w+.4*broad.z);
  o.steep=(o.crag.xy*2.-1.)*1.35+(o.chip.xy*2.-1.)*1.3*broken;
  if(close>0.){
    s=vec2(.23,.21);
    vec4 grit=varied(oblique*f*s+o.chip.zw*.2,oblique*fx*s,oblique*fy*s,o.chip.w+o.crag.z);
    o.steep+=((grit.xy*2.-1.)*oblique)*1.15*broken*close;
    s=vec2(1.31,1.17);
    vec4 grain=layer(f*s+grit.zw*.3,fx*s,fy*s);
    o.steep+=(grain.xy*2.-1.)*.75*close*close;
    o.chip.zw=mix(o.chip.zw,.7*grit.zw+.3*grain.zw,.5*close);
  }
  return o;
}

void main(){
  vec3 p=landPoint;
  // Derivatives need a complete 2x2 pixel quad, even across the contact
  // cutout and where only one fragment sees the wall projection.
  vec3 dx=dFdx(p),dy=dFdy(p);
  vec2 px=dx.xz,py=dy.xz;
  if(p.x>aperture.x&&p.x<aperture.z&&p.z>aperture.y&&p.z<aperture.w)discard;
  vec3 n=normalize(side.xyz);
  float range=length(eye);
  vec3 v=eye/max(.01,range);
  float close=1.-smoothstep(110.,420.,range);
  float near=1.-smoothstep(900.,2800.,range);

  // Level ground is seen from above, walls from the side they face.
  // Footing is the width of a pixel on the ground, a little short on the
  // long side, where the picture is steadied over time.
  float footing=max(min(length(px),length(py)),.4*max(length(px),length(py)));
  vec2 lie=vec2(0.),bulk=vec2(0.),grain=vec2(0.),fleck=vec2(0.),ragged=vec2(0.);
  // Lumps with sharp dark seams, as grass that grows in tufts has.
  float tufted=0.;
  vec2 q=p.xz;
  // Fine grain fades with pixel size. Never use it to choose or move
  // a much larger formation as the camera zooms. Keep the two bands
  // spanning the 25 and 70 m cells for folds and joints.
  vec2 strata=vec2(0.);
  // How patchy the cover is, and how wide its patches are, belongs to the land:
  // even swards on gentle dry ground, wide drifts in moist hollows, a fine
  // broken mix on spurs and steep ground.
  float uneven=0.,wide=.5;
  mat2 turned=mat2(1.);
  float cell=540.,share=1.;
  for(int k=0;k<12;k++){
    float seen=1.-smoothstep(.3,.75,footing/cell);
    if(seen<=0.&&k>=4)break;
    vec4 s=swell(q/cell+float(k)*17.31);
    // Turn the slope back from the turned lattice.
    vec2 back=s.zw*turned;
    if(k<2)bulk+=s.xy*(k==0?.75:.6);
    else{
      if(k<4)strata+=s.xy*(k==2?.8:.35);
      if(k==2){
        float relief=smoothstep(.01,.12,1.-n.y);
        uneven=smoothstep(-.12,.42,bulk.x+.25*relief-.5*side.w+.3*(biome.x-.5));
        wide=smoothstep(-.3,.3,bulk.y*1.2-.4*side.w-.3*relief+.4*(biome.x-.5));
      }
      float part=k<4?mix(.25,1.7,wide):k<6?mix(1.05,.22,wide):1.;
      grain+=seen*share*part*s.xy;share*=.8;if(k>4&&k<9)ragged+=seen*s.xy;if(k>3){fleck+=seen*s.xy;tufted+=seen*(k==4?.35:k==5?.7:k<9?1.25:.6)*(5.2*abs(s.x)-.8);}}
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
    vec2 at=p.xz+7.*bulk+5.*strata;
    float s=1.-smoothstep(.1,.3,footing/38.);
    if(s>0.)cut+=s*.6*furrows(at/38.,across);
    s=1.-smoothstep(.1,.3,footing/11.);
    if(s>0.){
      vec3 w=furrows(oblique*at/11.,oblique*across);
      cut+=s*.4*vec3(w.x,w.yz*oblique);
    }
    cut*=tilt*deep;
    lie+=.12*cut.yz;
  }
  float wall=smoothstep(.2,.55,1.-n.y);
  vec3 grad=vec3(0.);
  vec2 level=-lie;
  vec4 fine=vec4(.5);
  if(near>0.){
    fine=scattered(p.xz*.117+bend*.6,px*.117,py*.117);
    level+=(fine.xy*2.-1.)*near;
    if(close>0.&&wall<1.){
      // Grain of a few millimetres, as fine as the gear of a ship.
      vec4 grit=scattered(oblique*p.xz*.61+fine.zw*.1,oblique*px*.61,oblique*py*.61);
      level+=((grit.xy*2.-1.)*oblique)*.8*close;
      fine.zw=mix(fine.zw,grit.zw,.4*close);
    }
  }

  // A wall is seen from the sides it faces. Between two sides both are drawn
  // and the rougher grain wins, so that no straight edge shows.
  vec4 crag=vec4(.5),chip=vec4(.5);
  if(wall>0.){
    vec2 turn2=n.xz*n.xz;turn2*=turn2;
    float east=smoothstep(.12,.88,turn2.x/max(1e-6,turn2.x+turn2.y)+.32*strata.x);
    float phase=broad.w+.5+.42*strata.x;
    Wall a=Wall(vec4(.5),vec4(.5),vec2(0.)),b=a;
    if(east>0.)a=wallOf(p.zy,dx.zy,dy.zy,bend,broad,phase,close);
    if(east<1.)b=wallOf(vec2(p.x+371.,p.y),dx.xy,dy.xy,bend,broad,phase,close);
    crag=mix(b.crag,a.crag,east);
    chip=mix(b.chip,a.chip,east);
    vec2 u=a.steep*east,w=b.steep*(1.-east);
    grad+=vec3(w.x,u.y+w.y,u.x)*wall;
  }
  grad.xz+=level*(1.-wall)*.62;

  float grade=1.-n.y;
  float crest=side.w;
  // Filter the grain colour as well as its normal, without moving the
  // coordinates of the rock joints underneath the camera.
  fine.zw=mix(vec2(.5),fine.zw,near);
  float jitter=(mix(mid.z+.12*cut.x,chip.z,wall)-.5)+.45*(fine.z-.5);
  // Rock stands where nothing loose can rest. Below it, in the hollows and
  // near the angle of repose, lies what fell off.
  float rock=smoothstep(.17,.3,grade+.13*jitter+.16*crest+.09*(dry.w-.45));
  rock=max(rock,smoothstep(.55,.95,dry.w+.5*jitter)*smoothstep(.05,.16,grade));
  float scree=smoothstep(.075,.16,grade+.07*jitter)*smoothstep(.12,.55,dry.w+.5*jitter-.5*crest);
  // Loose edges break up at every scale, so none is a blur.
  float torn=1.6*fleck.x+.9*ragged.y;
  rock=smoothstep(.3,.7,rock+torn*rock*(1.-rock)*(1.-wall));
  scree=smoothstep(.25,.75,scree+torn*scree*(1.-scree))*(1.-rock);

  // Beds of the rock, a little folded, seen on walls only.
  float bed=p.y*.0108+.9*broad.z+.11+.14*strata.y;
#ifdef DESERT
  bed=p.y*.021+.4*broad.z+.025+.032*strata.y;
#endif
  float beds=layer(vec2(bed,.37),vec2(dFdx(bed),0.),vec2(dFdy(bed),0.)).z;
  float tone=sat(.5+1.05*(crag.z-.5)*wall+.8*(chip.z-.5)*wall+.55*(mid.z-.5)+.9*(beds-.5));
  vec3 stone=mix(rockLow,rockHigh,tone);
  stone*=.86+.28*broad.w;

  vec3 gravel=screeTint*(.72+.34*mid.z+.24*fine.z);
#if defined(FORWARD_DAYLIGHT) && !defined(BADLANDS) && !defined(DESERT)
  // Granite, slate and scree are specified as linear reflectances.
  // Bring them into the same space as the authored vegetation and soil.
  stone=sqrt(max(stone,vec3(0.)));
  gravel=sqrt(max(gravel,vec3(0.)));
#endif
  // Dry crowns and spurs, moist hollows. Every scale has a say in the border
  // between them, so it stays ragged from any height.
  float parched=.5+.9*(broad.w-.5)+.7*(.5-biome.x)+.8*crest+mix(.22,1.2,uneven)*(1.5*(mid.w-.5)-.55*cut.x+mix(.45,.15,wide)*fleck.y);
  parched=mix(sat(parched),smoothstep(.3,.7,parched),.3);
  vec3 soil=mix(soilLow,soilHigh,sat(parched+.5*(fine.z-.5)));
  vec3 turf=mix(turfLow,turfHigh*vec3(.9,.88,.86),parched);
  float living=sat(green.x+green.y+green.z+.6*green.w+.35*dry.x);
  // Wheels and feet keep the ground bare at the edge of a paved yard. Grass
  // wins it back in patches.
  float trodden=0.;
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
  turf=mix(turf,vec3(.07,.115,.062),sat(.5*biome.w+.25*green.y));
  vec3 ground=mix(soil,turf,sat(living*1.35+.3*(mid.w-.5)+.2*fleck.x));
  ground*=.86+.28*mid.z+.2*(fine.z-.5);
  // Tussocks and low shrubs, too many to stand as plants of their own. Where
  // real ones are drawn, theirs make way. The cover's chart takes the same.
  float rich=sat(living*1.2)*(1.-smoothstep(.2,.4,grade));
  float weave=1.+.3*(fine.z-.5)+rich*mix(.14,.32,uneven)*tufted;
  vec4 brush=vec4(0.);
  float seen=(1.-smoothstep(.12,.4,footing/1.4))*rich*smoothstep(12.,50.,range);
  if(seen>0.){
    vec4 t=clumps(p.xz/1.4,.9,ragged*.8);
    weave*=mix(1.,(.66+.8*t.x)*(.88+.24*t.w),seen);
    ground=mix(ground,ground*vec3(1.12,1.04,.8),seen*smoothstep(.62,.95,t.w)*step(.001,t.x));
    grad.xz-=t.yz*.22*seen;
  }
  seen=(1.-smoothstep(.12,.4,footing/7.3))*rich*smoothstep(50.,150.,range);
  if(seen>0.){
    vec4 t=clumps(oblique*p.xz/7.3,.5*uneven*smoothstep(.45,.7,mid.z+.4*(.5-parched)-.5*crest),ragged*1.1);
    float on=seen*smoothstep(.0,.16,t.x);
    brush=vec4(mix(vec3(.075,.105,.055),vec3(.16,.17,.08),t.w)*(.75+.8*t.x+.7*fleck.x),on*.85);
    grad.xz-=(t.yz*oblique)*.4*on;
  }
  weave=clamp(weave,.35,1.4);
  ground=mix(ground*weave,brush.rgb,brush.a);
#ifdef SHORE
  float strand=1.-smoothstep(-.1,1.8,p.y-SHORE+1.1*(fine.z-.5)+.7*(mid.z-.5));
  ground=mix(ground,vec3(.17,.14,.1),.8*strand);
#endif
  ground=mix(ground,gravel,sat(scree));
  ground=mix(ground,mix(gravel,soil,.4*smoothstep(.45,.7,mid.w)*smoothstep(.2,.9,1.-trodden)),trodden);
  ground=mix(ground,stone,rock);
  // Stones too small for triangles, thicker around the large ones.
  float joint=0.,pebbles=0.;
  if(range<290.&&pebbledFrame.w>0.){
    vec4 bed=pebbledAt(p.xz);
    vec2 chips=strewnAt(p.xz);
    float settled=smoothstep(0.,1.,pebbledFrame.w);
    joint=chips.y*settled;
    // Wind and water sort it into drifts, with sand or soil between.
    float drift=smoothstep(.28,.74,.45*mid.w+.3*broad.w+.25*fine.w);
    float share=bed.a*(.1+.5*bed.a)*(.35+1.3*drift)+(.4+.5*bed.a)*chips.x*step(.004,bed.a);
    // Turf grows over all but the thick heaps. Bare walls keep none.
    share*=(1.-.7*sat(living)*(1.-sat(2.*share)))*smoothstep(.62,.74,n.y)*(1.-smoothstep(200.,280.,range))*(1.-trodden);
    if(share>.01){
      Gravel g=gravelAt(p.xz,px,py,min(share,.95),range,sun);
      vec3 chip=belong(bed.rgb)*(.5+1.*g.tone);
      pebbles=g.cover*settled;
      ground=mix(ground,mix(chip,soil,.12),pebbles)*(1.-.5*g.shade*settled);
      grad*=1.-.7*pebbles;
      grad.xz+=g.lean*1.2*settled;
    }
  }

  // Snow keeps to what is nearly level or hollow. Wind sweeps the crests.
  float hold=1.-smoothstep(.16,.36,grade+.1*jitter+.14*crest);
  float snow=hold*smoothstep(.12,.42,dry.z+.34*(mid.w-.5)+.18*(broad.w-.5)-.12*crest);
  snow=smoothstep(.2,.8,snow+torn*snow*(1.-snow));
#ifdef GLACIAL
  float ice=smoothstep(.25,.7,dry.z+.3*(mid.z-.5))*(1.-snow)*(1.-.7*rock);
  ground=mix(ground,mix(vec3(.2,.39,.48),vec3(.62,.79,.85),tone),ice*.8);
#endif
  ground=mix(ground,mix(vec3(.8,.86,.91),vec3(.975,.97,.955),sat(.5+mid.z-.5+.5*(broad.w-.5))),snow);
  float strength=mix(mix(.5,.95,rock),.2,snow);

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

  // Everything above is the surface. Below is its light.
  vec3 soilLight=vec3(1.,1.,0.);
  float wet=climateAir.y;
#ifdef FOREST_FLOOR
  float duff=clamp(.29+.54*living+.3*biome.w,0.,1.)*(1.-rock)*(1.-snow)*(1.-scree)*smoothstep(.415,.88,n.y);
  if(range<77.)forestLight(p.xz,v,n,range,duff,snow,bend*.4,ground,grad,soilLight);
#endif
#ifdef FORWARD_CHART
  // Draw the same plants at subpixel scales. The chart stores linear
  // albedo. This forward path lights display colours, as for the blades.
  if(chartAt.z>0. && rock<1. && snow<1. && scree<1.){
    vec4 low=chartOf(p.xz);
    float coverWeight=low.a*(1.-rock)*(1.-snow)*(1.-scree);
    if(coverWeight>0.){
      float clumps=(.62+.3*mid.z+.46*fine.z)*tufts(p.xz,max(length(px),length(py)));
      ground=mix(ground,.75*sqrt(max(vec3(0.),low.rgb*clumps)),coverWeight);
      strength*=1.-.6*coverWeight;
    }
  }
#endif
  n=normalize(n+(grad-dot(n,grad)*n)*strength);
  float hollow=1.-.32*sat(-crest*1.6)*(1.-.5*snow);
  hollow*=1.-.5*joint;
  float cavity=mix(1.,.66+.68*mix(mid.z,.5*(crag.z+chip.z),wall),mix(.55,.95,rock)*(1.-.7*snow));

  vec2 g=(p.xz-extent.xy)/extent.z+.5;
  float inside=1.-smoothstep(.455,.5,max(abs(g.x-.5),abs(g.y-.5)));
  float shade=0.;
  if(inside>0.){
    vec2 c=crownShade(p.xz,textureLod(cover,g,log2(1.+range*.0011)).rg);
    shade=inside*(1.-smoothstep(2370.,5390.,range))*sat(c.g*.718+c.r)*(1.-.6*smoothstep(.04,.31,grade));
  }
  vec2 roots=range<48.?texture2D(shadows,(p.xz-focus.xy)/focus.z+.5).rg*focus.w*(1.-smoothstep(27.,48.,range)):vec2(0.);
  float direct=max(0.,dot(n,sun));
  float beam=illumination.r*(1.-.91*shade)*(1.-.92*roots.x)*soilLight.x;
  float ao=illumination.g*(1.-.5*shade)*(1.-.58*roots.y)*soilLight.y*hollow*cavity;
  vec3 ambient=vec3(.367,.429,.5)*ao*(.45+.55*n.y)+vec3(.088,.077,.046)*(.5+.5*n.x)*ao;
  ground*=1.-.247*wet;
#ifdef FORWARD_DAYLIGHT
  // Soil and rock swatches are display colours. Light their squared
  // reflectance with sky, warm ground bounce and sun before returning to
  // display space. A ridge blocks the solar beam, not the rest of the sky.
  float skyView=sat(.5+.5*n.y);
  vec3 bounce=vec3(.086,.079,.063)*(1.-.72*skyView)*ao;
  vec3 irradiance=ambient*vec3(.73,.81,.89)+bounce+beamTint()*beam*(2.16*direct+.056)*mix(1.,cavity,.5);
  vec3 color=ground*sqrt(max(irradiance,vec3(0.)));
#else
  vec3 color=ground*(ambient+beamTint()*beam*(1.36*direct+.05)*mix(1.,cavity,.5));
#endif
  float slick=smoothstep(.22,.72,wet)*smoothstep(.76,.965,n.y)*smoothstep(.14,.53,biome.x);
#ifdef SHORE
  slick=max(slick,strand);
#endif
  slick=max(slick,.6*soilLight.z);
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
  // The site is translated around the ship. Project straight onto the
  // fragment so a pool cannot end abruptly where a plane cuts a hill.
  vec4 landing=vec4(0.);
  vec3 receiver=cameraPosition-eye;
  if(hullReveal>0.&&dot(receiver.xz,receiver.xz)<49.*49.){
    landing=landingWash((vehicle*vec4(receiver,1.)).xyz,mat3(vehicle)*n,receiver.xz);
    color=color*(1.-landing.a)+landing.rgb;
  }
  gl_FragColor=vec4(haze(color),1.);
}
`
