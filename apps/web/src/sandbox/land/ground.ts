import { streets } from '../districts/streets'
import { traceDuff } from './duff'
import { curve } from './curve'
import { lighting, air } from './atmosphere'
import { palette } from './palette'

/** Material of the ground tiles. Where rock, scree, snow and soil lie comes
 * from the vertices: slope, crest or hollow, climate and eight covers. The
 * pixel only breaks up the borders and adds grain, with ten to
 * twenty lookups of one small texture. */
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
  `
varying vec3 landPoint,eye;
varying vec4 side,biome,green,dry;
// skin: slope x and z, height, slow variation. One lookup serves all four.
uniform sampler2D skin,cover,shadows;
uniform vec4 focus,prevailing,aperture;
uniform float extent;
uniform vec2 lay;           // where the wind that lays the snow blows to
#ifdef GRADED_SITE
uniform vec4 apronBounds;
uniform float apronCorner;
#endif
vec4 layer(vec2 uv,vec2 dx,vec2 dy){return textureGrad(skin,uv,dx,dy);}
// The same layer without its repeat. Slow noise k picks between shifted
// copies, and the change follows the higher grain, so no seam shows.
vec4 varied(vec2 uv,vec2 dx,vec2 dy,float k){
  k*=9.;
  float i=floor(k),f=k-i;
  vec4 a=layer(uv+sin(vec2(3.,7.)*i),dx,dy),b=layer(uv+sin(vec2(3.,7.)*(i+1.)),dx,dy);
  return mix(a,b,smoothstep(.2,.8,f-.35*(a.z-b.z)));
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

struct Wall{vec4 crag;vec4 chip;vec2 steep;};
// Rock from one side: f runs along the wall and up it. Buttresses, joints and
// chips are stretched differently, since joints run across the beds.
Wall wallOf(vec2 f,vec2 fx,vec2 fy,vec2 bend,vec4 broad,vec4 mid,float close){
  Wall o;
  vec2 s=vec2(.0067,.0053);
  o.crag=varied(f*s+bend*.31,fx*s,fy*s,broad.w+mid.z);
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
  if(p.x>aperture.x&&p.x<aperture.z&&p.z>aperture.y&&p.z<aperture.w)discard;
  vec3 n=normalize(side.xyz);
  float range=length(eye);
  vec3 v=eye/max(.01,range);
  float close=1.-smoothstep(110.,420.,range);
  float near=1.-smoothstep(900.,2800.,range);
  vec2 px=dFdx(p.xz),py=dFdy(p.xz);

  // Level ground is seen from above, walls from the side they face.
  vec4 broad=scattered(p.xz*.00071,px*.00071,py*.00071);
  vec2 bend=(broad.zw-.5);
  vec2 q=oblique*p.xz;vec2 qx=oblique*px,qy=oblique*py;
  vec4 mid=scattered(q*.0113+bend*.6,qx*.0113,qy*.0113);
  // Some country is patchy and some is even. One mottling all over reads as a print.
  mid.zw=.5+(mid.zw-.5)*mix(.35,1.15,smoothstep(.3,.7,broad.w))*mix(1.,.65,smoothstep(1500.,6000.,range));
  float wall=smoothstep(.2,.55,1.-n.y);
  vec3 grad=vec3(broad.x-.5,0.,broad.y-.5)*.35;
  vec2 level=((mid.xy*2.-1.)*oblique);
  vec4 fine=vec4(.5);
  if(near>0.){
    fine=scattered(p.xz*.117+mid.zw*.13,px*.117,py*.117);
    level+=(fine.xy*2.-1.)*near;
    if(close>0.&&wall<1.){
      // Grain of a few millimetres, as fine as the gear of a ship.
      vec4 grit=scattered(q*.61+fine.zw*.1,qx*.61,qy*.61);
      level+=(grit.xy*2.-1.)*.8*close;
      fine.zw=mix(fine.zw,grit.zw,.4*close);
    }
  }

  // A wall is seen from the sides it faces. Between two sides both are drawn
  // and the rougher grain wins, so that no straight edge shows.
  vec4 crag=vec4(.5),chip=vec4(.5);
  if(wall>0.){
    vec2 turn2=n.xz*n.xz;turn2*=turn2;
    float east=smoothstep(.12,.88,turn2.x/max(1e-6,turn2.x+turn2.y)+.7*(mid.z-.5));
    float dx=dFdx(p.y),dy=dFdy(p.y);
    Wall a=Wall(vec4(.5),vec4(.5),vec2(0.)),b=a;
    if(east>.01)a=wallOf(vec2(p.z,p.y),vec2(px.y,dx),vec2(py.y,dy),bend,broad,mid,close);
    if(east<.99)b=wallOf(vec2(p.x+371.,p.y),vec2(px.x,dx),vec2(py.x,dy),bend,broad,mid,close);
    crag=mix(b.crag,a.crag,east);
    chip=mix(b.chip,a.chip,east);
    vec2 u=a.steep*east,w=b.steep*(1.-east);
    grad+=vec3(w.x,u.y+w.y,u.x)*wall;
  }
  grad.xz+=level*(1.-wall)*.62;

  float grade=1.-n.y;
  float crest=side.w;
  float jitter=(mix(mid.z,chip.z,wall)-.5)+.45*(fine.z-.5)*near;
  // Rock stands where nothing loose can rest. Below it, in the hollows and
  // near the angle of repose, lies what fell off.
  float rock=smoothstep(.17,.3,grade+.13*jitter+.16*crest+.09*(dry.w-.45));
  rock=max(rock,smoothstep(.55,.95,dry.w+.5*jitter)*smoothstep(.05,.16,grade));
  float scree=smoothstep(.075,.16,grade+.07*jitter)*smoothstep(.12,.55,dry.w+.5*jitter-.5*crest);
  scree*=1.-rock;

  // Beds of the rock, a little folded, seen on walls only.
  float bed=p.y*.0108+.9*broad.z+.22*mid.w;
#ifdef DESERT
  bed=p.y*.021+.4*broad.z+.05*mid.w;
#endif
  float beds=layer(vec2(bed,.37),vec2(dFdx(bed),0.),vec2(dFdy(bed),0.)).z;
  float tone=sat(.5+1.05*(crag.z-.5)*wall+.8*(chip.z-.5)*wall+.55*(mid.z-.5)+.9*(beds-.5));
  vec3 stone=mix(rockLow,rockHigh,tone);
  stone*=.86+.28*broad.w;

  vec3 gravel=screeTint*(.72+.34*mid.z+.24*fine.z);
  float parched=sat(.5+1.1*(mid.w-.5)+.7*(broad.w-.5)+.6*(.5-biome.x));
  vec3 soil=mix(soilLow,soilHigh,sat(parched+.5*(fine.z-.5)));
  vec3 turf=mix(turfLow,turfHigh,parched*parched*(3.-2.*parched));
  float living=sat(green.x+green.y+green.z+.6*green.w+.35*dry.x);
  turf=mix(turf,vec3(.07,.115,.062),sat(.5*biome.w+.25*green.y));
  vec3 ground=mix(soil,turf,sat(living*1.25+.5*(mid.w-.5)));
  ground*=.86+.28*mid.z+.2*(fine.z-.5);
#ifdef MARSH
  float strand=1.-smoothstep(119.9,121.8,p.y+1.1*(fine.z-.5)+.7*(mid.z-.5));
  ground=mix(ground,vec3(.17,.14,.1),.8*strand);
#endif
  ground=mix(ground,gravel,sat(scree));
  ground=mix(ground,stone,rock);

  // The climate says how much snow falls, the land where it stays. It fills
  // hollows and the chutes that run down a face, lies on ledges, on the lee
  // and on the side that sees little sun. Crests are blown bare and steep
  // faces shed it. So the snow line reaches far down a gully and ends high up
  // on a rib.
  float supply=max(dry.z,smoothstep(280.5,270.5,biome.z)*(.35+.65*smoothstep(0.,.39,biome.x)));
  float snow=0.,lip=0.;
  if(supply>.02){
    float gully=sat(-crest*1.5),rib=sat(crest*1.5),lean=smoothstep(.02,.2,grade);
    float chute=.5;
    if(lean>0.){
      vec2 s=vec2(.0093,.0019),w=vec2(p.y,p.y)*s.y+bend*.4;
      float east=smoothstep(.3,.7,n.x*n.x/max(1e-6,1.-n.y*n.y));
      float ex=dFdx(p.y)*s.y,ey=dFdy(p.y)*s.y;
      float a=east>.01?varied(vec2(p.z*s.x,w.x),vec2(px.y*s.x,ex),vec2(py.y*s.x,ey),broad.w+mid.z).z:.5;
      float b=east<.99?varied(vec2(p.x*s.x+.37,w.x),vec2(px.x*s.x,ex),vec2(py.x*s.x,ey),broad.w+mid.z).z:.5;
      chute=mix(.5,mix(b,a,east),lean);
    }
    vec2 faces=n.xz/max(.05,length(n.xz));
    float lee=dot(faces,lay)*lean,cold=-faces.y*lean;
    // A ledge is where the grain of a wall tilts to the sky.
    float ledge=sat(grad.y*1.4)*wall+(chip.z-.5)*.5*wall;
    float kept=gully*.9+(.5-chute)*1.7+.22*lee+.17*cold-.75*rib+.35*ledge;
    float broken=.10*(mid.z-.5)+.12*(fine.z-.5)*near+.05*(broad.w-.5);
    float limit=.25+.16*sat(kept)-.07*sat(-kept)+.05*lee;
    float sheds=smoothstep(limit+.035,limit-.035,grade+broken*.5);
    float edge=supply*1.25+.34*kept+broken-.42;
    // Sharp nearby. Far away a pixel holds snow and rock side by side.
    float soft=.025+.05*smoothstep(500.,9000.,range);
    snow=sheds*smoothstep(-soft,soft,edge);
    // At its rim the snow is thin, and rock and grit show through.
    lip=snow*(1.-smoothstep(0.,.22,edge));
  }
#ifdef GLACIAL
  float ice=smoothstep(.25,.7,dry.z+.3*(mid.z-.5))*(1.-snow)*(1.-.7*rock);
  ground=mix(ground,mix(vec3(.2,.39,.48),vec3(.62,.79,.85),tone),ice*.8);
#endif
  ground=mix(ground,mix(vec3(.8,.86,.91),vec3(.975,.97,.955),sat(.5+mid.z-.5+.5*(broad.w-.5))),snow*(1.-.35*lip));
  float strength=mix(mix(.5,.95,rock),.2,snow);

#ifdef GRADED_SITE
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
  ground=mix(ground,gravel*.86,.7*verge);
#endif

  // Everything above is the surface. Below is its light.
  vec3 soilLight=vec3(1.,1.,0.);
  float wet=climateAir.y;
#ifdef FOREST_FLOOR
  float duff=clamp(.29+.54*living+.3*biome.w,0.,1.)*(1.-rock)*(1.-snow)*(1.-scree)*smoothstep(.415,.88,n.y);
  if(range<77.)forestLight(p.xz,v,n,range,duff,snow,bend*.4,ground,grad,soilLight);
#endif
  n=normalize(n+(grad-dot(n,grad)*n)*strength);
  float hollow=1.-.32*sat(-crest*1.6)*(1.-.5*snow);
  float cavity=mix(1.,.66+.68*mix(mid.z,.5*(crag.z+chip.z),wall),mix(.55,.95,rock)*(1.-.7*snow));

  vec2 g=p.xz/extent+.5;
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
  vec3 color=ground*(ambient+beamTint()*beam*(1.36*direct+.05)*mix(1.,cavity,.5));
  float slick=smoothstep(.22,.72,wet)*smoothstep(.76,.965,n.y)*smoothstep(.14,.53,biome.x);
#ifdef MARSH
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
  gl_FragColor=vec4(haze(color),1.);
}
`
