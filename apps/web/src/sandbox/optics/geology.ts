import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import type { Scene } from '@babylonjs/core/scene'
import { streets } from '../districts/streets'
import { air, front, lighting } from '../land/atmosphere'
import { traceDuff } from '../land/duff'
import { fragmentSource as surveyedGround } from '../land/slopes'

// Use the existing survey, illumination and material bindings. Instead of
// warping three overlapping cells on *each* axis in every octave, shear two
// continuous charts down the cliff. The very large warp is common to both
// so scree, bedding and the normals of the exposed rock follow the same fold.
// In the last few metres the measured leaf bed still has self-shadowed relief.
const field = air + traceDuff + streets + front + `
varying vec3 landPoint,side,eye;
varying vec4 biome,green,dry;
uniform sampler2D relief,cover,shadows,reliefNormal;
uniform vec4 focus,prevailing,aperture;
uniform float extent;
#ifdef GRADED_SITE
uniform vec4 apronBounds;
uniform float apronCorner;
#endif

void main(){
  vec3 p=landPoint;
  if(all(greaterThan(p.xz,aperture.xy))&&all(lessThan(p.xz,aperture.zw)))discard;

  float range=max(.01,length(eye));
  vec3 v=eye/range;
  vec3 n=normalize(side);
  float grade=1.-n.y;
  float wet=climateAir.y;
  float daylight=smoothstep(-.19,.06,sun.y);
  vec2 basin=mat2(.848,.53,-.53,.848)*p.xz;
  vec4 region=texture2D(relief,basin*.000137);
  vec2 fold=basin+386.*(region.ga-.5);
  vec4 shelf=texture2D(relief,fold*.000519+.00031*p.y);
  float dip=p.y+.134*basin.x-.064*basin.y+78.*(shelf.r-.5);
  vec2 fault=vec2(.0029*fold.x+.0012*fold.y,dip*.0064);
  vec2 runoff=vec2(.0059*fold.y-.0021*fold.x,.0014*dip+.00052*fold.x);
  vec4 seam=texture2D(relief,fault);
  vec4 chute=texture2D(relief,runoff);
  vec2 ledge=(p.xz+vec2(.37,-.56)*p.y)*.0117+.28*seam.ga;
  vec4 bed=texture2D(relief,ledge);
  vec2 talus=mat2(.76,-.65,.65,.76)*p.xz+p.y*vec2(.58,.69);
  vec2 gravel=talus*.068+.157*bed.ag+.267*chute.ra;
  vec4 fleck=texture2D(relief,gravel);
  vec2 footprint=max(abs(dFdx(p.xz)),abs(dFdy(p.xz)));
  float texel=max(footprint.x,footprint.y);
  float near=1.-smoothstep(.065,.61,texel);
  float valley=smoothstep(.17,.81,.44*shelf.g+.38*bed.a+.18*region.r);
  float scale=.55*region.a+.29*shelf.g+.16*chute.r;
  float worn=.42*seam.g+.34*chute.r+.24*bed.g;
  float cut=smoothstep(.36,.72,.54*chute.g+.29*seam.r+.17*shelf.g);
  float vein=1.-smoothstep(.009,.051,abs(.524-seam.r+.11*(bed.g-.5)));
  float fracture=.71+.48*worn+.28*(bed.r-.5)+.23*(fleck.g-.5)+.19*vein;
  float rock=smoothstep(.082,.43,grade+.132*biome.y+.083*(chute.r-.5));
  float snow=smoothstep(1730.,2440.,p.y+385.*(shelf.a-.5)+56.*max(0.,275.-biome.z));
  vec3 stone=mix(vec3(.114,.118,.124),vec3(.429,.382,.319),valley);
  vec3 field=mix(vec3(.353,.281,.153),vec3(.124,.191,.086),biome.x);
#ifdef DESERT
  field=mix(vec3(.542,.27,.128),vec3(.831,.644,.43),scale);
  stone=mix(vec3(.296,.117,.063),vec3(.713,.449,.273),worn);
  rock=smoothstep(.065,.34,grade+.152*biome.y+.063*(bed.g-.5));
  snow=0.;
#elif defined(GLACIAL)
  snow=smoothstep(.03,.69,n.y-.28*cut-.38*biome.y);
  field=mix(vec3(.167,.324,.409),vec3(.543,.687,.767),valley);
#endif
  float vegetation=biome.w;
#ifdef ECOTONE
  // Weight mixtures are continuous across climate boundaries and the
  // detailed contact patch. No theme lookup substitutes for the survey.
  vec3 heath=mix(vec3(.417,.349,.174),vec3(.146,.232,.092),sat(.77*biome.x+.58*scale));
  vec3 forest=mix(vec3(.07,.104,.062),vec3(.235,.264,.137),valley);
  vec3 scrub=mix(vec3(.207,.133,.075),vec3(.591,.407,.235),scale);
  vec3 sand=mix(vec3(.52,.307,.161),vec3(.823,.65,.408),valley);
#ifdef BADLANDS
  sand*=vec3(.91,.64,.516);
  scrub*=vec3(1.,.69,.52);
#elif defined(MEADOW)
  heath*=vec3(1.09,1.19,1.);
#endif
  float sum=dot(green,vec4(1.))+dry.x+dry.y;
  vec3 soil=green.x*heath+(green.y+.8*green.z)*forest+
      green.w*mix(scrub,heath,.45)+dry.x*scrub+dry.y*sand;
  field=mix(field,soil/max(.001,sum),smoothstep(.0,.42,sum));
  vegetation=sat(.87*green.x+green.y+green.z+.64*biome.w);
  rock=sat(max(rock*(1.-.65*vegetation),dry.w+.23*(seam.g-.5)));
  snow=sat(max(snow*.36,dry.z)+dry.z*(chute.r-.5)*.46-.127*dry.w);
#endif
  snow*=smoothstep(.27,.89,n.y+.19*(shelf.a-.5)-.18*cut);
  vec3 ice=mix(vec3(.518,.646,.718),vec3(.929,.917,.868),.36+.44*valley+.24*fleck.g);
#ifdef GLACIAL
  // A cold wind abrades the crest and leaves softer, darker ridges
  // downwind. Keep blue crevasses below the lens shoulder on bright ice.
  vec2 drift=mat2(.884,-.468,.468,.884)*p.xz;
  vec2 ridges=drift*vec2(.0037,.0172)+.424*shelf.ra+.147*bed.ga+.262*region.gr;
  vec4 crust=texture2D(relief,ridges);
  float groove=smoothstep(.23,.75,.67*crust.r+.33*bed.g);
  vec2 windswept=drift*vec2(.041,.119)+.27*seam.ag+.36*crust.rg+.16*bed.ga;
  vec4 dust=texture2D(relief,windswept);
  float bank=.44*groove+.32*valley+.24*worn;
  ice=mix(vec3(.272,.385,.498),vec3(.556,.637,.683),bank);
  ice*=.782+.22*crust.g+.15*fleck.a+.32*(dust.r-.5)+.21*(bed.g-.5);
#endif
  vec3 diffuse=mix(field*(.77+.35*scale+.19*(bed.g-.5)),stone*fracture*(1.13-.38*cut),rock);
  diffuse=mix(diffuse,ice,snow);
#ifdef MARSH
  float tide=1.-smoothstep(119.88,121.66,p.y+fleck.g-.5);
  diffuse=mix(diffuse,vec3(.153,.119,.07)*(.6+.66*bed.r),tide);
  wet=max(wet,tide);
#endif
#ifdef GRADED_SITE
  vec2 rim=abs(p.xz-apronBounds.xy)-apronBounds.zw;
#ifdef ROUNDED_APRON
  vec2 arc=rim+apronCorner;
  float verge=length(max(arc,vec2(0.)))+min(max(arc.x,arc.y),0.)-apronCorner;
#else
  float verge=max(max(rim.x,rim.y),.707107*(rim.x+rim.y+apronCorner));
#endif
  float debris=(1.-smoothstep(-28.,43.+62.*bed.r,verge+17.*(fleck.g-.5)))*
     (.19+.81*smoothstep(-179.,-26.,verge));
  vec3 soilEdge=mix(vec3(.247,.199,.148),ice*.68,snow);
  diffuse=mix(diffuse,soilEdge*(.673+.69*worn),debris*.79);
#endif
  // Differentiate the texture before mip filtering. Convert the two chart
  // gradients to site metres, and attenuate detail below a pixel footprint.
  vec2 flow=texture2D(reliefNormal,runoff).rg*2.-1.;
  vec2 stria=texture2D(reliefNormal,fault).rg*2.-1.;
  vec2 slab=texture2D(reliefNormal,ledge).rg*2.-1.;
  vec2 grit=texture2D(reliefNormal,gravel).rg*2.-1.;
  vec3 slope=vec3(.16*flow.x+.13*stria.x,.31*stria.y,.23*flow.x+.09*stria.x);
  slope+=vec3(slab.x,0.,slab.y)*.26+vec3(grit.x,0.,grit.y)*near*.34;
  slope+=vec3(-n.z,0.,n.x)*(.84*cut-.39);
  slope*=(.53+.89*rock)*(1.-.58*snow);
#ifdef GLACIAL
  vec2 scoured=texture2D(reliefNormal,ridges).rg*2.-1.;
  slope.xz+=snow*(vec2(scoured.x*.085,scoured.y*.172)+.122*grit);
#endif
  float detail=near*(fleck.g*.31+fleck.b*.44-.375);
#ifdef GLACIAL
  detail*=.53;
#endif
  diffuse*=1.+detail;
  vec3 soilLight=vec3(1.,1.,0.);
#ifdef FOREST_FLOOR
  float live=vegetation*(1.-rock)*(1.-snow);
  forestLight(p.xz,v,n,range,live,snow,.094*(bed.ag-.5),diffuse,slope,soilLight);
  diffuse*=hummocks(p.xz,v,n,range,live,slope,soilLight);
#endif
  vec2 grove=crownShade(p.xz,texture2D(cover,p.xz/extent+.5,smoothstep(390.,2400.,range)).rg);
  grove*=1.-smoothstep(.45,.5,max(abs(p.x),abs(p.z))/extent);
  vec2 roots=texture2D(shadows,(p.xz-focus.xy)/focus.z+.5).rg*focus.w;
  roots*=1.-smoothstep(27.,48.,range);
  float leaf=sat(grove.r+grove.g*.69)*(1.-smoothstep(2150.,5460.,range));
  float beam=illumination.r*daylight*(1.-.91*leaf)*(1.-.92*roots.x)*soilLight.x;
  float ao=illumination.g*(1.-.47*leaf)*(1.-.58*roots.g)*soilLight.y;
  n=normalize(n+slope-n*dot(slope,n));
  float mu=dot(sun,n);
  float view=sat(dot(v,n));
  float gloss=sat(wet*.79+soilLight.z)*smoothstep(.68,.974,n.y);
  float fresnel=pow(1.-view,5.);
  float iceWrap=snow*sat((mu+.36)/1.36);
  vec3 dome=mix(vec3(.057,.072,.101),vec3(.417,.531,.662),daylight);
  vec3 ambient=(dome*(.57+.43*n.y)+daylight*vec3(.12,.098,.068))*ao;
  vec3 direct=beamTint()*beam*(1.43*max(0.,mu)+.061);
  vec3 bounce=vec3(.071,.143,.208)*beam*iceWrap;
  vec3 color=diffuse*(1.-.27*gloss)*(ambient+direct+bounce);
  float halfCos=sat(dot(n,normalize(v+sun)));
  float spec=pow(halfCos,mix(34.,156.,gloss));
  color+=beamTint()*beam*spec*(.021+.17*gloss+.08*snow);
  color+=dome*gloss*ao*(.064+.51*fresnel)*smoothstep(-.16,.57,reflect(-v,n).y);
#if defined(STREETS) && defined(WEBGL2)
  vec4 road=roadAt(p.xz);
  float pixel=max(.047,.58*texel);
  float paved=1.-smoothstep(-pixel,2.2+4.83*fleck.r+2.41*fleck.a+pixel,road.x);
  color=pave(color,road,paved,pixel,fleck.ga,wet,illumination.g*(.13+.87*daylight),
    beam*sat(dot(sun,normalize(side))),prevailing.z);
#endif
  gl_FragColor=vec4(haze(color),1.);
}
`

// Terrain, trunk, blade and crown programs import the same air column.
// Apply the solar term to that vertex calculation once. This keeps distant
// foliage silhouettes in the same night haze as the surface they stand on.
const twilight = lighting + `
void underSky(vec3 local,vec2 grid) {
  illuminate(local,grid);
  float day=smoothstep(-.19,.06,sun.y);
  veil*=mix(vec3(.074,.094,.142),vec3(1.),day);
#ifndef FILTERED_GROUND
  illumination.r*=day;
  illumination.g*=mix(.141,1.,day);
#endif
}
#define illuminate underSky
`

// Keep the original survey, material and texture bindings. This runs before
// the first surface draw, including when a different world is loaded.
export function shadeGround(scene: Scene) {
  for (const material of scene.materials) {
    if (!(material instanceof ShaderMaterial)) continue
    const path = material.shaderPath
    if (typeof path !== 'object' || !path.vertexSource?.includes(lighting) || path.vertexSource.includes(twilight)) continue
    const ground = path.fragmentSource === surveyedGround
    if (ground) material.setDefine('FILTERED_GROUND', true)
    material.shaderPath = {
      ...path,
      vertexSource: path.vertexSource.replace(lighting, twilight),
      fragmentSource: ground ? field : path.fragmentSource,
    }
  }
}
