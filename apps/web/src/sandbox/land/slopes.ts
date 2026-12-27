import { streets } from '../districts/streets'
import { traceDuff } from './duff'
import { detailGLSL } from '../view/detail'
import { lighting, air, front } from './atmosphere'

export const vertexSource =
  lighting +
  `
attribute vec3 position,normal;
attribute vec2 uv;
attribute vec4 climate,pasture,arid;
varying vec3 landPoint,side,eye;
varying vec4 biome,green,dry;
void main(){
  illuminate(position,uv);
  gl_Position=worldViewProjection*vec4(position,1.);
  landPoint=position;
  side=normal;
  biome=climate;green=pasture;dry=arid;
  eye=cameraPosition-(world*vec4(position,1.)).xyz;
}
`

export const fragmentSource =
  air +
  detailGLSL +
  traceDuff +
  streets +
  `
varying vec3 landPoint,side,eye;
varying vec4 biome,green,dry;
uniform sampler2D relief,cover,shadows,reliefNormal;
uniform vec4 focus,prevailing;
${front}
uniform vec3 extent;
uniform vec4 aperture;
#ifdef GRADED_SITE
uniform vec4 apronBounds;
uniform float apronCorner;
#endif

// Compose an aperiodic field over a skew lattice. Each point belongs to
// three overlapping elliptical patches with independent rotations, scales
// and offsets. Transform the pixel footprint with the patch, so a change
// of triangle cannot leave mip or derivative seams on a receding slope.
vec3 scramble(vec2 id){
  vec3 h=fract(vec3(id.xyx)*vec3(.1031,.1030,.0973));
  h+=dot(h,h.yxz+33.33);
  return fract((h.xxy+h.yxx)*h.zyx);
}
vec4 deposit(vec2 uv,vec2 id,vec2 dx,vec2 dy){
  vec3 r=scramble(id);
  vec2 a=normalize(r.xy-.4991);
  mat2 m=mat2(a.x,a.y,-a.y,a.x)*(.722+.582*r.z);
  vec2 offset=vec2(.754877666,.569840291)*r.z;
#ifdef WEBGL2
  return textureGrad(relief,m*uv+offset,m*dx,m*dy);
#else
  return texture2D(relief,m*uv+offset);
#endif
}
vec4 mosaic(vec2 uv,vec2 dx,vec2 dy){
  vec2 d=mat2(1.18,0.,-.68127,1.36255)*uv;
  vec2 a=floor(d);
  vec2 b=fract(d);
  float top=step(1.,b.x+b.y);
  vec3 k=vec3(abs(1.-b.x-b.y),mix(b,1.-b.yx,top));
  k=k*k;

  vec4 value=k.x*deposit(uv,a+top,dx,dy)+k.y*deposit(uv,a+vec2(1.,0.),dx,dy)+k.z*deposit(uv,a+vec2(0.,1.),dx,dy);
  // Preserve the variance of uncorrelated detail in the overlap.
  return clamp((value-.5*dot(k,vec3(1.)))*inversesqrt(dot(k,k))+.5,0.,1.);
}
vec4 mosaic(vec2 uv){return mosaic(uv,dFdx(uv),dFdy(uv));}
vec4 stratum(vec3 p,vec3 w) {
  vec3 dx=dFdx(p),dy=dFdy(p);
  vec4 sum=vec4(0.);
  if(w.x>.0)sum+=mosaic(p.zy,dx.zy,dy.zy)*w.x;
  if(w.y>.0)sum+=mosaic(p.xz,dx.xz,dy.xz)*w.y;
  if(w.z>.0)sum+=mosaic(p.xy,dx.xy,dy.xy)*w.z;
  return sum;
}
vec3 tilt(vec3 p,vec3 w){
  vec2 x=texture2D(reliefNormal,p.zy).rg*2.-1.;
  vec2 y=texture2D(reliefNormal,p.xz).rg*2.-1.;
  vec2 z=texture2D(reliefNormal,p.xy).rg*2.-1.;
  return vec3(0.,x.y,x.x)*w.x + vec3(y.x,0.,y.y)*w.y + vec3(z,0.)*w.z;
}
float floorShade(vec2 p,float range,float grade,float woods,out float mulch,out float footMean){
  vec2 q=(p-extent.xy)/extent.z+.5;
  float fade=1.-smoothstep(.455,.5,max(abs(q.x-.5),abs(q.y-.5)));
  // These are projected silhouettes. A distant rock must not cast a dark
  // impression when its geometry is gone. Filter the short axis too as a
  // shadow stretches up a slope, leaving resolved nearby contacts intact.
  float distant=smoothstep(370.,2410.,range);
  float face=smoothstep(.041,.31,grade);
  vec4 under=texture2D(cover,q,distant*(1.03+1.07*face));
  vec2 ground=crownShade(p,under.rg);
  footMean=fade*under.a;
  mulch=fade*ground.g;
  float rocks=1.-smoothstep(840.,3380.,range);
  float trees=1.-smoothstep(2370.,5390.,range);
  float reach=mix(rocks,trees,sat(1.17*woods)*(1.-.69*face));
  return fade*reach*sat(ground.g*.718+ground.r);
}
void main(){
  vec3 p=landPoint;
  if(p.x>aperture.x&&p.x<aperture.z&&p.z>aperture.y&&p.z<aperture.w)discard;
  vec3 n=normalize(side);
  vec3 w=n*n;w=max(vec3(0.),w*w-.021);w/=dot(w,vec3(1.));
  float range=length(eye);
  vec3 v=eye/max(.01,range);
  float wet=climateAir.y;
  vec3 q=vec3(.873*p.x+.486*p.z,p.y+.13*p.x,.873*p.z-.486*p.x);
  vec4 region=mosaic(q.xz*.0001093);
  vec4 patches=mosaic(p.xz*.000617+region.ga*.344);
  vec3 fold=p+vec3(166.,87.,113.)*(region.gar-.5)+vec3(19.,27.,32.)*(patches.gra-.5);
  vec4 fissure=stratum(fold*.001847,w);
  vec4 ledge=stratum((q+7.2*fissure.gar)*.009431,w);
  vec4 chips=stratum((p+.687*ledge.gar)*.07167,w);
  vec4 grain=stratum(q*.61137,w);
  vec4 pebbles=mosaic((p.xz+p.y*vec2(.713,-.394))*.142+grain.ra*.019);
  float crevice=smoothstep(.29,.71,.344*chips.g+.481*pebbles.g+.27*grain.r);
  float scatter=smoothstep(.195,.849,.37*pebbles.a+.42*chips.r+.29*grain.b);
  float coarse=smoothstep(.37,.79,.66*ledge.r+.48*chips.a-.067);
  float fractured=.384*fissure.r+.314*ledge.r+.21*chips.r+.092*grain.r;
  float altitude=p.y+338.*(patches.a-.48)+99.*(ledge.g-.48);
  float grade=1.-n.y;
  float soil=biome.x;
  float stone=biome.y;
  float scrub=.51*patches.a+.21*fissure.a+.18*ledge.a+.1*chips.a;
  vec2 erosion=vec2((fold.x+.147*fold.z)*.0071,(fold.z-.519*fold.y)*.001947);
  vec4 runnel=mosaic(erosion+.083*fissure.ga+.018*ledge.ar);
  // Bedding follows a tilted, folded height coordinate. Use the actual
  // exposed-stone fraction to place rock. Noise cuts fine fissures without
  // turning a forest floor into disconnected islands of grey material.
  float fault=.042*(patches.g-.5)+.057*(runnel.r-.53);
  // Beds dip into the mountain. Vary dip and strike with the regional
  // fold, so a distant face does not resolve into parallel contour lines.
  float stratumHeight=fold.y+.159*p.x-.121*p.z+81.*(region.g-.5)+35.*(patches.r-.5)+11.*(fissure.r-.51);
  vec2 layerPlane=vec2((fold.x+.69*fold.z-.26*p.y)*.00273,stratumHeight*.00711);
  vec4 bedding=mosaic(layerPlane+.031*ledge.ga);
  float joint=smoothstep(.536,.826,bedding.g*.57+ledge.r*.24+chips.r*.091+.09*fissure.g);
  float faultFace=.65*runnel.g+.35*fissure.r;
  float grainSeam=smoothstep(.356,.65,faultFace+.137*(bedding.r-.49));
  float veinCut=(1.-smoothstep(.012,.043,abs(.533-bedding.r-.14*(ledge.g-.5))));
  float plate=.726+.201*bedding.r+.117*joint+.057*veinCut+.151*grainSeam;
  float cleft=abs(fissure.r+.16*ledge.g-.64+fault);
  float flint=max(.0,.61-.86*cleft-.36*abs(ledge.g-.48));
  float rock=smoothstep(.145,.398,grade+.092*stone+fault+.039*(ledge.r-.5));
  float accumulation=smoothstep(.49,.98,n.y+.21*(ledge.a-.53)+.11*(chips.r-.5));
  float snow=accumulation*smoothstep(1800.,2430.,altitude+.47*max(.0,276.-biome.z)*79.) ;
  float vein=smoothstep(.33,.716,.638*ledge.g+.215*chips.r+.147*patches.g);
  float rough=.246*ledge.g+.263*fissure.r+.17*chips.r+.321*bedding.r;
  float grit=grain.b-.5;
  vec3 slab=mix(vec3(.077,.07,.064),vec3(.399,.383,.345),smoothstep(.19,.8,rough));
  slab*=plate*(.786+.226*fractured+.113*vein+.106*grit);
  slab*=.798+.204*region.r+.168*runnel.g;
  slab*=.739+.424*smoothstep(.124,.77,flint+.167*(ledge.r-.5)+.132*(chips.g-.5));
  vec3 ground;
  float reliefStrength;
  float fresh=.0;
#ifdef DESERT
  // Bedding planes are cut into the stone. Aeolian ripples follow the
  // exposed floodplain, fading before they become subpixel bands.
  vec2 shelf=vec2(q.x*.156,.028*q.z+.016*fold.y);
  float ripple=(mosaic(shelf+.061*chips.ra).a-.5)*(1.-smoothstep(.4,2.41,length(fwidth(shelf))));
  vec3 sand=mix(vec3(.593,.346,.179),vec3(.898,.726,.472),sat(.91*scrub+.37*soil));
  sand*=.933+.09*chips.b+.033*ripple+.09*grit;
  float stripe=mosaic(vec2(.00094*q.x,.0081*fold.y)+.037*ledge.ga).r-.5;
  slab=mix(vec3(.352,.166,.103),vec3(.752,.501,.331),rough+.159*stripe)*(.806+.283*vein);
  rock=smoothstep(.096,.364,grade+.161*stone+.043*(fissure.g-.52)+.057*(ledge.r-.5));
  slab*=plate;
  ground=mix(sand,slab,rock);
  reliefStrength=mix(.361,1.297,rock);
  snow=.0;
#elif defined(GLACIAL)
  // Dark moraine, blue compressed ice in crevasses, and a bright layer
  // on upward-facing surfaces. Exposed bedrock follows the source cliffs.
  float fracture=smoothstep(.56,.92,.64*fissure.g+.32*ledge.g+.15*chips.a);
  vec3 blue=mix(vec3(.144,.327,.43),vec3(.648,.836,.891),sat(.66+rough*.5-.9*fracture));
  rock=smoothstep(.293,.724,grade+.17*stone+.065*(fissure.g-.52));
  snow=smoothstep(.15,.99,accumulation+.11*soil-.41*fracture+.25*(scrub-.5));
  ground=mix(blue,slab*vec3(.83,.934,1.04),rock);
  reliefStrength=mix(.81,.29,snow);
  fresh=.62;
#else
  vec3 meadow=mix(vec3(.422,.337,.194),vec3(.128,.227,.108),sat(.138+.94*soil-.054*scrub));
  meadow=mix(meadow,vec3(.318,.324,.157),smoothstep(.41,.73,scrub)*.76);
  meadow*=.724+.319*patches.r+.192*ledge.a+.089*chips.b+.149*grit;
  meadow=mix(meadow,vec3(.073,.122,.079),biome.w*.537);
  float gravel=smoothstep(.61,.855,.34*patches.g+.21*fissure.r+.29*stone+.123*ledge.r);
  meadow=mix(meadow,vec3(.346,.29,.234)*(.52+rough),gravel);
  ground=mix(meadow,slab,rock);
  ground*=.878+.216*smoothstep(.24,.625,.547*region.r+.453*patches.a);
  reliefStrength=mix(.436,1.674,rock);
#endif
#ifdef ECOTONE
  // Eight physical coverage fractions overlap at each vertex. Fine-scale
  // gravel and moisture move their boundaries independently of the preset.
  float living=sat(green.x+green.y+green.z);
  float river=sat(green.z*1.5);
  float peat=sat(river+.23*smoothstep(.6,.98,soil));
  vec3 heath=mix(vec3(.457,.372,.173),vec3(.176,.242,.102),sat(.394*green.x+.48*green.y+.39*soil+.49*(scrub-.51)));
  heath=mix(heath,vec3(.081,.121,.071),sat(.45*green.y+.53*peat+.23*biome.w));
  vec3 steppe=mix(vec3(.342,.221,.147),vec3(.596,.498,.283),sat(scrub+.183*chips.g));
  vec3 rust=mix(vec3(.281,.136,.07),vec3(.625,.401,.211),sat(rough+.179*patches.a));
  vec3 sandbed=mix(vec3(.518,.293,.153),vec3(.868,.643,.379),scrub);
#ifdef MEADOW
  heath*=vec3(1.19,1.34,1.);
  steppe*=vec3(1.031,1.085,1.);
#endif
#ifdef BADLANDS
  steppe*=vec3(.938,.58,.61);
  rust*=vec3(1.08,.759,.687);
  sandbed*=vec3(.889,.534,.45);
#endif
#ifdef MARSH
  heath*=vec3(.961,1.017,.827);
#endif
#if defined(MARSH)&&defined(SHORE)
  peat=max(peat,1.-smoothstep(0.,5.,p.y-SHORE));
#endif
  vec3 humus=heath*living+steppe*green.w+rust*dry.x+sandbed*dry.y;
  float coverage=living+green.w+dry.x+dry.y;
  humus/=max(.001,coverage);
  humus*=.714+.21*patches.r+.234*ledge.a+.134*chips.b+.149*grit;
  float stony=smoothstep(.071,.936,dry.w+fault*.53);
  float exposedRock=rock*(1.-.736*living);
  float bedrock=sat(max(exposedRock,stony));
  ground=mix(ground,humus,smoothstep(.0,.58,coverage)*(1.-bedrock));
  ground=mix(ground,slab,sat(stony*.779+exposedRock*.361));
  ground*=1.-.136*peat;
  reliefStrength=mix(reliefStrength,.484,living*.74);

  float thermal=1.-smoothstep(268.,279.,biome.z+.54*grain.r);
  snow=accumulation*sat(max(snow*.4,dry.z*(.81+.25*thermal))+.32*dry.z*(runnel.r-.51)-.113*dry.w);
#endif
  vec3 powder=mix(vec3(.545,.692,.761),vec3(.975,.967,.94),sat(.44+.497*scrub+.18*chips.a+.127*grain.b));
  ground=mix(ground,powder,snow);
#ifdef SHORE
  float margin=p.y-SHORE+.91*(chips.g-.5)+.415*(pebbles.a-.5)+.72*(ledge.g-.5);
  float strand=1.-smoothstep(-.11,1.64,margin);
  float sedge=1.-smoothstep(1.05,5.2,margin);
  vec3 loam=mix(vec3(.084,.077,.067),vec3(.324,.257,.163),.684*chips.r+.316*pebbles.g);
  ground=mix(ground,vec3(.193,.192,.093)*(.679+.49*grain.g+.224*bedding.r),sedge*.51);
  ground=mix(ground,loam,strand);
#endif
#ifdef GRADED_SITE
  // Follow each terminal's graded boundary and erode the verge inwards
  // and outwards with the local deposits. Distances are in metres.
  vec2 apron=abs(p.xz-apronBounds.xy)-apronBounds.zw;
#ifdef ROUNDED_APRON
  vec2 arc=apron+apronCorner;
  float marginToApron=length(max(arc,vec2(0.)))+min(max(arc.x,arc.y),0.)-apronCorner;
#else
  float marginToApron=max(max(apron.x,apron.y),.7071*(apron.x+apron.y+apronCorner));
#endif
  float deposited=smoothstep(.224,.813,.37*ledge.g+.31*chips.a+.32*fissure.r);
  float vergeWidth=46.+68.*deposited;
  float verge=1.-smoothstep(-34.,vergeWidth,marginToApron+21.*(chips.r-.5)+11.*(grain.r-.5));
  verge*=.24+.76*smoothstep(-181.,-28.,marginToApron);
  float debris=sat(.26*pebbles.g+.46*ledge.r+.28*patches.a);
  vec3 gritBed=mix(vec3(.18,.154,.129),vec3(.376,.333,.254),debris);
#ifdef GLACIAL
  gritBed=mix(vec3(.183,.21,.227),vec3(.544,.608,.661),debris);
#elif defined(DESERT)
  gritBed*=vec3(1.17,.877,.726);
#endif
  ground=mix(ground,gritBed*(.74+.46*deposited),verge*(.523+.361*deposited));
  reliefStrength+=verge*.196;
#endif
  float nearby=1.-smoothstep(40.,257.,range);
  float broken=nearby*(.182*(crevice-.53)+.258*(scatter-.53)+.121*(coarse-.5));
  ground*=1.+broken;
  ground*=1.-.109*(1.-crevice)*nearby;
  ground+=vec3(.046,.038,.022)*nearby*pow(scatter,4.);
#ifdef MEADOW
  ground*=mix(vec3(1.),vec3(.823,1.059,.845),sat(.39+nearby*.71));
#elif defined(GLACIAL)
  ground=mix(ground,vec3(.299,.424,.509),.36*sat(.59-1.36*broken+.207*coarse));
  ground*=vec3(.891,.971,1.025);
  reliefStrength*=1.31;
#elif defined(DESERT)
  ground*=vec3(.798,.901,.945);
#endif
  vec3 grad=tilt(p*.00331+.218*patches.gra,w)*.293+
            tilt(p*.01743+.081*fissure.agr,w)*.32+
            tilt(p*.08811+.095*ledge.gga,w)*.318+
            tilt(p*.46347+.29*chips.aar,w)*.242;
  grad+=(vec3(ledge.r-fissure.r,grain.b-chips.b,runnel.a-ledge.a))*.278;
  float farField=smoothstep(180.,1740.,range);
  // Surface runoff cuts down the steep faces. Project along gravity rather
  // than across height contours. Folded rock and local climate determine
  // where the cut exposes stone or traps frost on its sheltered side.
  vec3 wall=n*n;
  wall.y=0.;wall/=max(.001,wall.x+wall.z);
  vec3 shear=vec3(.00386*fold.x-.00063*p.z,.000704*fold.y,.00353*fold.z+.00046*p.x);
  vec4 drainage=stratum(shear+.049*fissure.gar,wall);
  float chute=smoothstep(.42,.798,.613*drainage.g+.27*drainage.r+.117*ledge.r);
  float cut=smoothstep(.064,.291,grade)*smoothstep(136.,1295.,range);
  float crest=smoothstep(.28,.721,.68*drainage.a+.32*fissure.g);
  vec3 tangent=vec3(-n.z,0.,n.x);
  grad+=tangent*cut*((crest-.5)*.483+(chute-.47)*.432);
  grad+=(tilt(fold*.000431+.12*patches.gra,w)*.291+
         tilt(p*.00184+.037*ledge.agr,w)*.277)*farField;
  grad+=vec3(.092,.112,.099)*(joint-.449)*rock*(1.-.57*farField);
  vec3 soilLight=vec3(1.,1.,.0);
#ifdef FOREST_FLOOR
  // Transfer the sub-metre structure to longer-range fields as its
  // individual blades and pebbles become smaller than one pixel.
  float livingSlope=(1.-rock)*(1.-snow)*smoothstep(.415,.88,n.y);
  float canopy=sat(.74*green.y+.39*biome.w);
  float growth=sat(.85*green.x+.97*green.y+.48*green.z+.51*green.w);
#ifndef ECOTONE
  growth=.89;
#endif
  float duff=clamp(.29+.54*growth+.31*canopy,.0,1.)*livingSlope;
  vec2 flow=p.xz+1.21*(chips.ga-.5)+3.7*(ledge.gr-.5);
  vec4 tussock=mosaic(flow*.0331+fissure.ag*.43);
  vec4 clumps=mosaic((q.xz+13.*ledge.ag)*.00564+patches.rb*.46);
  float shelter=smoothstep(.27,.79,.57*clumps.a+.23*tussock.a+.23*ledge.a);
  float growthMarks=smoothstep(.31,.72,.45*tussock.r+.31*tussock.a+.24*pebbles.g);
  float scuff=smoothstep(.49,.711,.37*pebbles.a+.38*tussock.g+.25*clumps.a);
  float run=dot(tussock.ag+chips.br,vec2(.68,.42));
  float stubble=smoothstep(.64,1.52,run)*(.74+.49*shelter);
  vec3 rootsTint=mix(vec3(.111,.158,.072),vec3(.293,.264,.148),sat(canopy*.72+.26*stubble));
  // Distinguish the dark, damp mounds under cover from the sun-bleached
  // seed heads in the larger breaks. Neither mask is distance-quantised.
  float sod=smoothstep(.31,.709,.47*tussock.b+.21*pebbles.b+.32*ledge.r);
  vec3 turfTint=mix(vec3(.13,.178,.088),vec3(.382,.363,.175),.561*sod+.439*shelter);
  ground=mix(ground,turfTint,duff*(.45-.31*scuff));
  ground=mix(ground,rootsTint*(.77+.69*grain.g),(.103+.514*scuff+.19*growthMarks)*duff);
  ground*=1.+duff*((growthMarks-.48)*.367+(clumps.r-.48)*.47+(shelter-.48)*.26+(tussock.b-.5)*.356);
  vec3 turf=tilt(vec3(p.xz+.4*ledge.gr,p.y).xzy*.0493+chips.gar*.041,w);
  grad+=duff*(.57*turf+vec3(tussock.g-.5,.0,tussock.r-.5)*.89);
  float windField=sin(gustPhase(p.xz,prevailing.xy)+.54*tussock.a);
  float wind=clamp(prevailing.w*.071,0.,1.);
  vec2 bend=vec2(.271,-.068)*(ledge.ra-.5)+vec2(.135,.153)*(chips.ga-.5);
  forestLight(p.xz,v,n,range,duff,snow,bend,ground,grad,soilLight);
  float tuft=hummocks(p.xz,v,n,range,duff,grad,soilLight);
  ground*=1.+.058*windField*wind*duff*(1.-smoothstep(45.,294.,range));
  // Bright, short wet rings break up the broad sky reflection only in
  // wind-sheltered depressions and only during actual precipitation.
  if(wet>.061&&range<28.){
    vec2 rainUv=p.xz*4.52;
    vec3 rainSeed=scramble(floor(rainUv));
    vec2 offset=fract(rainUv)-.25-.5*rainSeed.xy;
    float age=fract(prevailing.z*(1.7+.84*rainSeed.x)+rainSeed.z);
    float ring=length(offset)-age*.31;
    float rain=exp(-abs(ring)*61.)*(1.-age)*(1.-smoothstep(6.,28.,range));
    grad.xz+=offset*rain*wet*duff*.99;
    soilLight.z+=.71*rain*wet*duff;
  }
#endif
  n=normalize(n+(grad-dot(n,grad)*n)*reliefStrength);
  float direct=max(.0,dot(n,sun));
  float mulch,footMean;
  float coverLight=floorShade(p.xz,range,grade,biome.w,mulch,footMean);
  vec2 roots=rootShade(shadows,focus,p.xz,range,footMean);
#ifdef FOREST_FLOOR
  // Small openings in the woodland canopy admit mottled moving light.
  // Accumulate loose needles and woody fragments below actual crowns.
  // A warmer, irregular apron gives way to sun-bleached grassy breaks.
  float collar=smoothstep(.033,.46,mulch+.142*(tussock.r-.5)+.16*(grain.a-.5));
  vec3 litterTint=mix(vec3(.138,.123,.072),vec3(.329,.213,.119),.59*pebbles.g+.41*tussock.r);
  vec3 grasses=mix(vec3(.124,.198,.084),vec3(.435,.372,.151),shelter);
  ground=mix(ground,litterTint,.68*duff*collar);
  float grassSeed=smoothstep(.36,.708,.57*tussock.b+.25*clumps.g+.22*ledge.r);
  float sprout=smoothstep(.16,.91,.46*chips.g+.32*pebbles.a+.22*grain.a);
  ground=mix(ground,grasses,duff*(1.-collar)*(.125+.45*grassSeed*sprout));
  ground*=tuft*(1.+duff*(.19*(grassSeed-.44)+.31*(sprout-.52)));
  float dappling=smoothstep(.32,.71,.43*tussock.g+.41*pebbles.a+.186*chips.a+.029*windField);
  coverLight*=.86+.22*dappling;
#endif
  float beam=illumination.r*(1.-.91*coverLight)*(1.-.92*roots.x)*soilLight.x;
  float diffuseCover=coverLight;
#ifdef FOREST_FLOOR
  // Overcast skylight still darkens a root collar without projecting
  // a direct-beam shadow where the sun is obscured by a cloud.
  diffuseCover=mix(sat(.13*coverLight+.92*mulch),coverLight,sat(illumination.r*1.15));
#endif
  float ao=illumination.g*(1.-.51*diffuseCover)*(.799+.294*fractured);
  ao*=(1.-.58*roots.g)*soilLight.y;
  vec3 ambient=vec3(.367,.429,.5)*ao*(.45+.55*n.y);
  ambient+=vec3(.088,.077,.046)*(.5+.5*n.x);
#ifdef FOREST_FLOOR
  // Diffuse sky and sunlit grass both illuminate the shaded soil.
  ambient+=vec3(.237,.261,.227)*ao*duff;
  ambient+=vec3(.138,.126,.067)*duff*illumination.g*(1.-.57*roots.g)*(1.-.64*beam);
#endif
  vec3 lit=ambient+beamTint()*beam*(1.31*direct+.097);
  vec3 h=normalize(sun+v);
  float glint=pow(sat(dot(n,h)),mix(31.,118.,wet));
  float slick=smoothstep(.22,.72,wet)*smoothstep(.76,.965,n.y)*smoothstep(.14,.53,soil+.21*chips.g);
#ifdef ECOTONE
  slick=max(slick,peat*soil*smoothstep(.93,.995,n.y));
#endif
#ifdef SHORE
  slick=max(slick,strand);
#endif
  float micro=clamp(.75*chips.b+.3*ledge.r+.22*grain.a+.31*runnel.g-.23,.015,.98);
  ground*=.916+.161*micro;
  ground*=1.-.247*wet;
  vec3 color=ground*lit;
  float coarseDetail=farField*smoothstep(.048,.259,grade);
  // Give the same exposure different colour and depth across a whole
  // watershed, without returning to independent speckles of bright stone.
  float mineralBand=smoothstep(.337,.698,.48*patches.g+.35*runnel.r+.17*fissure.r);
  float weathered=smoothstep(.301,.696,.57*fissure.g+.27*region.g+.16*ledge.r);
  vec3 strata=mix(vec3(.736,.814,.896),vec3(1.098,1.04,.932),mineralBand);
  color*=mix(vec3(1.),strata*(.906+.177*weathered),coarseDetail*(1.-.81*snow));
  float hoarfrost=(1.-smoothstep(272.,280.,biome.z))*sat((.37+snow)*2.);
  float seam=smoothstep(.233,.798,.521*chute+.274*crest+.205*bedding.r);
  float ledgeShade=1.-.317*seam+.14*crest;
  vec3 chilled=mix(vec3(1.),vec3(1.11,1.214,1.303),hoarfrost*(1.-chute));
  color*=mix(vec3(1.),chilled*ledgeShade,cut);
  color*=1.+coarseDetail*(.298*(grainSeam-.5)+.244*(bedding.g-.49));
  float stoneVariation=.27*runnel.g+.37*fissure.r+.21*ledge.g+.15*bedding.r;
  color*=1.+farField*.441*(stoneVariation-.5);
#ifdef GLACIAL
  color=mix(color,color*vec3(.812,1.,1.117),snow*.723);
#endif
#ifdef FOREST_FLOOR
  // Rain collects in the shaded gullies first. Exposed turf keeps
  // smaller isolated highlights as it becomes saturated.
  float runoff=smoothstep(.31,.699,.41*tussock.a+.389*pebbles.r+.201*ledge.g);
  float water=.17+.62*runoff;
  slick=max(slick,soilLight.z*.83)*mix(1.,water,duff);
  float reflectedSky=smoothstep(-.14,.81,reflect(-v,n).y);
  color+=vec3(.119,.163,.197)*reflectedSky*soilLight.z*ao*water;
#endif
  color+=beamTint()*beam*(.024*rock+.155*slick+.098*snow+.025*fresh)*glint;
  color+=vec3(.062,.117,.163)*slick*pow(1.-sat(dot(n,v)),2.);
#if defined(STREETS) && defined(WEBGL2)
  vec4 guide=roadAt(p.xz);
  float footprint=max(.047,.58*max(length(dFdx(p.xz)),length(dFdy(p.xz))));
  float feather=2.21+4.83*chips.r+2.41*pebbles.a;
  float paved=1.-smoothstep(-footprint,feather+footprint,guide.x);
  color=pave(color,guide,paved,footprint,vec2(grain.g,pebbles.a),wet,illumination.g,
          beam*sat(dot(sun,normalize(side))),prevailing.z);
#endif
  gl_FragColor=vec4(haze(color),1.);
}
`
