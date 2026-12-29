import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import type { Scene } from '@babylonjs/core/scene'
import { streets } from '../districts/streets'
import { air, front, lighting } from '../land/atmosphere'
import { traceDuff } from '../land/duff'
import { detailGLSL } from '../view/detail'
import { fragmentSource as surveyedGround, vertexSource as surveyedVertex } from '../land/slopes'

// In the camera-only ridge mesh w-1 holds the height of the relief
// above the surveyed triangles. Ordinary 3-component buffers supply w=1,
// including contact meshes, probe faces and unrefined surveys.
const ridgeVertex = lighting + `
attribute vec4 position;
attribute vec3 normal;
attribute vec2 uv;
attribute vec4 climate,pasture,arid;
varying vec3 landPoint,side,eye;
varying vec4 biome,green,dry;
void main(){
  vec3 p=position.xyz;
  vec2 gap=(world*vec4(p,1.)).xz-cameraPosition.xz;
  p.y+=(position.w-1.)*smoothstep(3950.,5600.,length(gap));
  illuminate(p,uv);
  gl_Position=worldViewProjection*vec4(p,1.);
  landPoint=p;
  side=normal;
  biome=climate;green=pasture;dry=arid;
  eye=cameraPosition-(world*vec4(p,1.)).xyz;
}
`

// Sample folded rock and drainage charts at the survey scale. Use
// rotated patches where repeated texels are visible on a mountainside,
// retain the measured leaf bed and its shadows at walking distance.
const field = air + detailGLSL + traceDuff + streets + front + `
varying vec3 landPoint,side,eye;
varying vec4 biome,green,dry;
uniform sampler2D relief,cover,shadows,reliefNormal;
uniform vec4 focus,prevailing,aperture;
uniform vec3 extent;
#ifdef GRADED_SITE
uniform vec4 apronBounds;
uniform float apronCorner;
#endif


// Triangular cells are in metres of the rock, never in screen space.
// A random rotation, offset and scale belong to the vertex shared by
// neighbouring patches. The derivatives come from the unwarped chart,
// so contrast and mip level don't jump across a seam or a survey cell.
vec3 patchKey(vec2 id){
  vec3 h=fract(vec3(id.xyx)*vec3(.1031,.1030,.0973));
  h+=dot(h,h.yxz+33.33);
  return fract((h.xxy+h.yxx)*h.zyx);
}
vec4 patchRock(vec2 uv,vec2 dx,vec2 dy,vec2 id,inout vec2 slope,float weight){
  vec3 r=patchKey(id);
  vec2 a=normalize(r.xy-.5001);
  mat2 m=mat2(a.x,a.y,-a.y,a.x);
  float zoom=.774+.49*r.z;
  vec2 q=m*(uv*zoom)+r.zy;
  vec2 x=m*(dx*zoom),y=m*(dy*zoom);
  vec4 ore=textureGrad(relief,q,x,y);
  vec2 bump=textureGrad(reliefNormal,q,x,y).rg*2.-1.;
  slope+=(bump*m)*weight;
  return ore*weight;
}
vec4 brokenRock(vec2 mapped,vec2 uv,out vec2 slope){
  vec2 dx=dFdx(mapped),dy=dFdy(mapped);
  vec2 p=mat2(1.,0.,-.577350269,1.154700538)*uv*1.63;
  vec2 i=floor(p),j=fract(p);
  float k=step(1.,j.x+j.y);
  vec3 w=vec3(abs(1.-j.x-j.y),mix(j,1.-j.yx,k));
  w=w*w*(3.-2.*w);
  w*=inversesqrt(max(dot(w,w),1.e-6));
  slope=vec2(0.);
  vec4 ore=patchRock(uv,dx,dy,i+k,slope,w.x);
  ore+=patchRock(uv,dx,dy,i+vec2(1.,0.),slope,w.y);
  ore+=patchRock(uv,dx,dy,i+vec2(0.,1.),slope,w.z);
  return clamp(ore+.5*(1.-w.x-w.y-w.z),0.,1.);
}


// Locally oriented ridges. Each wave is measured in metres from the
// same anchor on both sides of a survey cell boundary. Interpolate
// phase as a pair to let the gullies merge and split without a seam.
vec2 ripple(vec2 p,vec2 k,vec2 anchor){
  vec3 h=patchKey(anchor);
  vec2 delta=p-anchor-.38*(h.yz-.5);
  vec2 offset=delta*(.69+.71*h.y)+vec2(delta.y,-delta.x)*(.946*h.z-.473);
  float phase=dot(offset,k)+6.28318*h.x;
  return vec2(cos(phase),sin(phase));
}
vec3 drainage(vec2 p,vec2 axis){
  vec2 base=floor(p);
  vec2 f=fract(p);
  f=f*f*(3.-2.*f);
  vec2 k=axis*6.859;
  vec2 q=mix(mix(ripple(p,k,base),ripple(p,k,base+vec2(1,0)),f.x),
             mix(ripple(p,k,base+vec2(0,1)),ripple(p,k,base+vec2(1)),f.x),f.y);
  // Steepen exposed lips on one side of a wash, soften the sediment below.
  float face=smoothstep(-.62,.34,q.x);
  return vec3(q.x,axis*q.y*(.44+face))*inversesqrt(.384+dot(q,q));
}
vec2 acrossSlope(vec2 d){
  return vec2(d.y,-d.x)*inversesqrt(.003+dot(d,d));
}
void main(){
  vec3 p=landPoint;
  if(all(greaterThan(p.xz,aperture.xy))&&all(lessThan(p.xz,aperture.zw)))discard;

  float range=max(.01,length(eye));
  vec3 v=eye/range;
  vec3 n=normalize(side);
  float grade=1.-n.y;
  float wet=climateAir.y;
  float daylight=smoothstep(-.19,.06,sun.y);

  // Long folds are shared between bedding, drainage, the large-scale
  // albedo and the direction in which the exposed layers catch light.
  vec2 basin=mat2(.848,.53,-.53,.848)*p.xz;
  vec4 region=texture2D(relief,basin*.000071);
  vec2 fold=basin+264.*(region.ga-.5);
  vec4 shelf=texture2D(relief,fold*.000317+.000134*p.y);
  float dip=p.y+.114*basin.x-.064*basin.y+45.*(shelf.r-.5);
  vec2 unbent=vec2(.00133*basin.x+.00091*basin.y,(p.y+.1*basin.x-.06*basin.y)*.00371);
  vec2 fault=vec2(.00133*fold.x+.00091*fold.y,dip*.00371)+.089*shelf.ag;
  vec2 stria,flow,slab,grit;
  vec4 seam=textureGrad(relief,fault,dFdx(unbent),dFdy(unbent));
  stria=textureGrad(reliefNormal,fault,dFdx(unbent),dFdy(unbent)).rg*2.-1.;
  // Intersecting sets of joints. One breaks along the bedding, the
  // other follows run-off almost vertically through the rock face.
  vec2 fall=vec2(.00372*basin.y-.00137*basin.x,.00084*p.y+.00058*basin.x);
  vec2 runoff=fall+.37*shelf.gr+.17*region.ra+.11*seam.ra;
  vec4 chute=brokenRock(fall,runoff,flow);
  vec2 ledge=(p.xz+vec2(.37,-.56)*p.y)*.0097;
  vec4 bed=brokenRock(ledge,ledge+.24*seam.ga+.28*chute.gr,slab);
  vec2 talus=mat2(.76,-.65,.65,.76)*p.xz+p.y*vec2(.58,.69);
  vec2 gravel=talus*.057;
  vec2 grain=gravel+.27*bed.ag+.18*chute.ra;
  vec4 fleck=textureGrad(relief,grain,dFdx(gravel),dFdy(gravel));
  grit=textureGrad(reliefNormal,grain,dFdx(gravel),dFdy(gravel)).rg*2.-1.;
  vec2 footprint=max(abs(dFdx(p.xz)),abs(dFdy(p.xz)));
  float texel=max(footprint.x,footprint.y);
  float near=1.-smoothstep(.09,1.77,texel);
  float valley=smoothstep(.18,.83,.34*shelf.g+.32*bed.a+.19*region.r+.15*chute.g);
  float scale=.41*region.a+.29*shelf.g+.3*chute.r;
  float worn=.42*seam.g+.34*chute.r+.24*bed.g;
  float cut=smoothstep(.28,.77,.56*chute.g+.19*seam.r+.25*shelf.g);
  float vein=1.-smoothstep(.009,.051,abs(.524-seam.r+.11*(bed.g-.5)));
  float debrisFlow=smoothstep(.283,.749,.41*chute.r+.34*shelf.g+.25*bed.a);
  float fracture=.68+.58*worn+.358*(bed.r-.5)+.31*(fleck.g-.5)+.16*vein;
  float abrasion=smoothstep(.017,.162,grade)*(1.-smoothstep(37.,101.,texel));
  abrasion*=.07+1.08*smoothstep(.303,.8,.31*chute.r+.43*shelf.g+.26*seam.r);
  vec3 veinBed=vec3(0.);
  if(abrasion>.002){
    vec2 land=p.xz+43.*(shelf.rg-.5)+84.*(region.gr-.5);
    vec2 run=n.xz+.41*(shelf.ga-.5)+.19*(region.rg-.5);
    vec3 ravine=drainage(land*.00263,acrossSlope(run));
    vec2 fallLine=run+.302*ravine.yz;
    vec3 washes=drainage(land*.0097+7.51,acrossSlope(fallLine));
    vec3 cuts=drainage(land*.0269+14.44,acrossSlope(fallLine+.193*washes.yz));
    veinBed=abrasion*(.68*ravine+.54*(1.-smoothstep(8.,39.,texel))*washes+.46*(1.-smoothstep(3.,14.,texel))*cuts);
    fracture*=1.+.136*veinBed.x;
    cut=clamp(cut-.27*veinBed.x,0.,1.);
  }
  float rock=smoothstep(.081,.369,grade+.086*biome.y+.13*(chute.r-.5)+.05*(bed.g-.5));
  float snow=smoothstep(1730.,2440.,p.y+385.*(shelf.a-.5)+56.*max(0.,275.-biome.z));
  vec3 stone=mix(vec3(.142,.145,.145),vec3(.413,.392,.357),valley);
  stone*=.821+.38*smoothstep(.161,.799,.74*seam.r+.26*bed.g);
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
  rock=sat(max(rock*(1.-.51*vegetation),dry.w+.13*(seam.g-.5)));
  snow=sat(max(snow*.36,dry.z)+dry.z*(chute.r-.5)*.46-.127*dry.w);
#endif
  snow*=smoothstep(.27,.89,n.y+.19*(shelf.a-.5)-.18*cut);
  vec3 ice=mix(vec3(.518,.646,.718),vec3(.929,.917,.868),.36+.44*valley+.24*fleck.g);
#ifdef GLACIAL
  // A cold wind abrades the crest and leaves softer, darker ridges
  // downwind. Keep blue crevasses below the lens shoulder on bright ice.
  vec2 drift=mat2(.884,-.468,.468,.884)*p.xz;
  vec2 ridges=drift*vec2(.0024,.0084);
  vec2 scoured,dustBump;
  vec2 ridge=ridges+.316*chute.ra+.234*shelf.ga+.184*region.gr;
  vec4 crust=textureGrad(relief,ridge,dFdx(ridges),dFdy(ridges));
  scoured=textureGrad(reliefNormal,ridge,dFdx(ridges),dFdy(ridges)).rg*2.-1.;
  float groove=smoothstep(.19,.79,.56*crust.r+.17*bed.g+.27*seam.a);
  vec2 windswept=drift*vec2(.032,.081);
  vec2 blown=windswept+.34*seam.ag+.43*crust.rg+.213*bed.ga;
  vec4 dust=textureGrad(relief,blown,dFdx(windswept),dFdy(windswept));
  dustBump=textureGrad(reliefNormal,blown,dFdx(windswept),dFdy(windswept)).rg*2.-1.;
  float bank=.27*groove+.383*valley+.347*worn;
  ice=mix(vec3(.357,.493,.581),vec3(.579,.693,.739),bank);
  float driftCut=.5*crust.g+.5*chute.r;
  ice*=.87+.159*driftCut+.09*fleck.a+.26*(dust.r-.5)+.14*(bed.g-.5);
  // Thin windblown snow can expose rock in the steepest cuts.
  snow*=1.-smoothstep(.232,.57,grade+.256*(chute.r-.5)+.089*(bed.r-.5));

#endif
  vec3 diffuse=mix(field*(.77+.35*scale+.19*(bed.g-.5)),stone*fracture*(1.13-.38*cut),rock);
  diffuse=mix(diffuse,ice,snow);
#ifdef SHORE
  float tide=1.-smoothstep(-.12,1.66,p.y-SHORE+fleck.g-.5);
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
  vec3 slope=vec3(.28*flow.x+.21*stria.x,.57*stria.y+.17*flow.y,.39*flow.x+.123*stria.x);
  slope+=vec3(slab.x,.37*slab.x-.56*slab.y,slab.y)*.39+vec3(grit.x,0.,grit.y)*near*.42;
  slope+=vec3(-n.z,0.,n.x)*(.94*cut-.45);
  slope*=(.64+.95*rock)*(1.-.63*snow);
#ifdef GLACIAL
  slope.xz+=snow*(vec2(scoured.x*.084,scoured.y*.138)+.113*grit+.104*dustBump);
#endif
  slope.xz+=veinBed.yz*(.47-.154*snow);
  diffuse*=1.+.051*veinBed.x;
  slope+=abrasion*vec3(.213*slab.x,.614*stria.y,.348*slab.y);
  diffuse*=1.-.24*abrasion*(1.-debrisFlow);
  // Broken rock catches the sun on narrow ledges, but receives less sky
  // in an incised cleft. The sunward face is determined by the normal.
  float shelfLight=clamp(.96+.21*veinBed.x+.23*(bed.g-.5),.62,1.2);
  diffuse*=mix(1.,shelfLight,abrasion);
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
  vec4 under=texture2D(cover,(p.xz-extent.xy)/extent.z+.5,smoothstep(390.,2400.,range));
  float inside=1.-smoothstep(.45,.5,max(abs(p.x-extent.x),abs(p.z-extent.y))/extent.z);
  vec2 grove=inside*crownShade(p.xz,under.rg);
  vec2 roots=rootShade(shadowsTexture,shadowsSampler,focus,p.xz,range,inside*under.a);
  float leaf=sat(grove.r+grove.g*.69)*(1.-smoothstep(1380.,4120.,range))*(1.-.82*smoothstep(.04,.26,grade));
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
#if defined(STREETS)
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
    const vertex = ground && path.vertexSource === surveyedVertex ? ridgeVertex : path.vertexSource
    if (ground) material.setDefine('FILTERED_GROUND', true)
    material.shaderPath = {
      ...path,
      vertexSource: vertex.replace(lighting, twilight),
      fragmentSource: ground ? field : path.fragmentSource,
    }
  }
}
