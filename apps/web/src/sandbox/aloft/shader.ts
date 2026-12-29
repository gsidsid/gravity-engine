import {settlementShader} from './settlementShader.ts'
import {clouds} from '../sky/cloudscape.ts'
import {chartShift,cloudBank} from '../sky/approach.ts'
import {terrainClip} from '../sky/handoff.ts'
import {cloudsAloft} from './clouds.ts'
import {layers,span} from './tiles.ts'

/** Sunlight through the air, for the planet and for its clouds. */
const sunlight=`
// Air above a place at height \`h\` in its own scale heights, along a ray that
// climbs with the cosine c, in units of the air straight above the sea
// (Schueler, GPU Gems 3). \`x\` is the radius in scale heights.
float column(float x,float h,float c){
  float k=sqrt(1.5707963*(x+h));
  float up=k/((k-1.)*abs(c)+1.)*exp(-h);
  if(c>=0.)return up;
  float low=sqrt(max(0.,1.-c*c))*(x+h);
  return 2.*sqrt(1.5707963*low)*exp(min(x-low,18.))-up;
}
// Clear dry air, a little thinner than over an Earth.
const vec3 airy=rayleigh*.8,blueing=airy*8.;
// Haze softens what lies far below. Close to the ground it is that of the place.
float hazing=.085;
// Sunlight that reaches a height in km, with the sun at the cosine c.
vec3 sunAt(float km,float c){
  float air=column(planetKm*.125,km*.125,c);
  // Ozone takes orange light on long ways.
  return exp(-air*(blueing+vec3(.004,.012,.001))-column(planetKm*.7,km*.7,c)*hazing);
}
`
/** The planet and its air as seen from any height above the low clouds. Lengths
 * are radii of the planet and directions are those of the picture, unless a
 * name says otherwise. `globe.ts` provides the maps.
 *
 * Light is worked out in one unit, that of the sun above the air, and turned
 * into what a screen shows at the very end by `film`. */
export const heightView=`
uniform vec3 globeAxes[3],faceAxes[3];
uniform vec4 charts[${layers}];
uniform highp sampler2DArray tileRelief,tileShare;
uniform highp sampler2D baseRelief;
#ifdef REFINING_CHART
uniform highp sampler2D priorRelief;
uniform float chartMix;
#endif

// The highest land, in radii. Nothing but cloud stands above it.
#define TALL (4.2/planetKm)
vec2 faceAt(vec3 n){
  float u=dot(n,faceAxes[0]);
  return u>.3?vec2(dot(n,faceAxes[1]),dot(n,faceAxes[2]))/u:vec2(99.);
}
vec3 onGlobe(vec3 n){return vec3(dot(n,globeAxes[0]),dot(n,globeAxes[1]),dot(n,globeAxes[2]));}
vec2 wholeAt(vec3 n){
  vec3 g=onGlobe(n);
  return vec2(atan(g.y,g.x)*.159154943+.5,asin(clamp(g.z,-1.,1.))*.318309886+.5);
}
// How much a finer map shows of a place, for pixels that are \`wide\` there.
float shareOf(vec2 q,vec4 chart,float wide){
  if(chart.x<=0.)return 0.;
  vec2 off=abs(q-chart.yz);
  float tile=chart.x*128.;
  if(max(off.x,off.y)>=${span/2}.*tile)return 0.;
  float fine=1.-sat(log2(wide/chart.x)-.8);
  return fine<=0.?0.:fine*textureLod(tileShare,vec3((q/tile+.5)/${span}.,chart.w),0.).r;
}
float baseLod(float wide,float size){return max(0.,log2(wide*size*.159154943));}
float landAt(vec3 n,float wide){
  vec2 q=faceAt(n);
  float open=1.,h=0.;
  for(int i=0;i<${layers};i++){
    float w=open*shareOf(q,charts[i],wide);
    if(w<=0.)continue;
    h+=w*textureLod(tileRelief,vec3(q/(charts[i].x*${span*128}.),charts[i].w),0.).r;
    open-=w;
    if(open<.01)return h;
  }
  vec2 at=wholeAt(n);
  float z=textureLod(baseRelief,at,baseLod(wide,float(textureSize(baseRelief,0).x))).r;
  #ifdef REFINING_CHART
  // The accelerated ray and the individual pixels must see the same ridges.
  if(chartMix<1.){
    float old=baseLod(wide,float(textureSize(priorRelief,0).x));
    z=mix(textureLod(priorRelief,at,old).r,z,chartMix);
  }
  #endif
  return h+open*z;
}
`

export const film=`vec3 film(vec3 light){
  // Catmull-Rom can undershoot beside a bright edge. Keep the signed
  // history for reconstruction, but never send negative light to pow.
  vec3 v=pow(1.-exp(-5.6*max(light,vec3(0.))),vec3(1./2.2));
  return mix(v,v*v*(3.-2.*v),.8);
}`

export const planetView=`
${terrainClip}
uniform highp sampler2DArray tileColour;
uniform highp sampler2D baseColour;
#ifdef REFINING_CHART
uniform highp sampler2D priorColour;
#endif
// How far a small picture has already gone along this ray, see \`way.ts\`.
uniform highp sampler2D wayMap;
uniform mat4 wayView;
uniform float wayDrawn;
${heightView}
${film}

// A map between its samples, smooth to the second order (Sigg and Hadwiger, GPU
// Gems 2). Straight lines between samples would show their grid. \`on\` counts samples.
void smoothly(vec2 on,out vec4 at,out vec2 part){
  vec2 f=fract(on-.5),i=floor(on-.5)+.5,o=1.-f;
  vec2 w0=o*o*o/6.,w1=2./3.-.5*f*f*(2.-f),w3=f*f*f/6.,w2=1.-w0-w1-w3;
  part=w2+w3;
  at=vec4(i-1.+w1/(w0+w1),i+1.+w3/part);
}
vec4 smoothTile(texture2DArray tileTex,sampler tileFilter,vec4 at,vec2 part,float layer){
  return mix(mix(textureLod(sampler2DArray(tileTex,tileFilter),vec3(at.xy,layer),0.),textureLod(sampler2DArray(tileTex,tileFilter),vec3(at.zy,layer),0.),part.x),
    mix(textureLod(sampler2DArray(tileTex,tileFilter),vec3(at.xw,layer),0.),textureLod(sampler2DArray(tileTex,tileFilter),vec3(at.zw,layer),0.),part.x),part.y);
}
vec4 smoothBase(texture2D fieldTex,sampler fieldFilter,vec2 at,float lod){
  vec2 size=vec2(textureSize(sampler2D(fieldTex,fieldFilter),0))*exp2(-floor(lod));
  vec4 to;vec2 part;smoothly(at*size,to,part);to/=size.xyxy;
  float level=floor(lod);
  vec4 near=mix(mix(textureLod(sampler2D(fieldTex,fieldFilter),to.xy,level),textureLod(sampler2D(fieldTex,fieldFilter),to.zy,level),part.x),
    mix(textureLod(sampler2D(fieldTex,fieldFilter),to.xw,level),textureLod(sampler2D(fieldTex,fieldFilter),to.zw,level),part.x),part.y);
  if(lod==level)return near;
  return mix(near,textureLod(sampler2D(fieldTex,fieldFilter),at,level+1.),lod-level);
}
// Colour as light, with ice, and in \`lie\` height in km with the share of land. \`lean\`
// is the slope as a vector along the ground.
vec4 landOf(vec3 n,float wide,out vec2 lie,out vec3 lean,out float grain,out vec4 coasts){
  vec2 q=faceAt(n);
  float open=1.;
  vec4 colour=vec4(0.);
  lie=vec2(0.);lean=vec3(0.);grain=0.;coasts=vec4(0.);
  vec3 east=normalize(faceAxes[1]-n*dot(n,faceAxes[1])),south=normalize(faceAxes[2]-n*dot(n,faceAxes[2]));
  for(int i=0;i<${layers};i++){
    float w=open*shareOf(q,charts[i],wide);
    if(w<=0.)continue;
    vec4 at;vec2 part;smoothly(q/charts[i].x,at,part);at/=${span*128}.;
    vec4 r=smoothTile(tileReliefTexture,tileReliefSampler,at,part,charts[i].w);
    // The open sea has no colour of its own, only ice.
    vec4 c=r.w>.001?smoothTile(tileColourTexture,tileColourSampler,at,part,charts[i].w):textureLod(tileColour,vec3(at.xy,charts[i].w),0.);
    c.rgb/=max(.02,r.w);
    colour+=w*vec4(c.rgb*c.rgb,c.a);
    lie+=w*r.xw;lean+=w*(r.y*east+r.z*south);grain+=w*charts[i].x;
    open-=w;
    if(open<.01)break;
  }
  if(open>.0){
    vec2 at=wholeAt(n);
    float size=float(textureSize(baseRelief,0).x),lod=baseLod(wide,size);
    vec4 c=smoothBase(baseColourTexture,baseColourSampler,at,lod),r=smoothBase(baseReliefTexture,baseReliefSampler,at,lod);
    float spacing=6.2831853/size;
    #ifdef REFINING_CHART
    if(chartMix<1.){
      float before=float(textureSize(priorRelief,0).x),old=baseLod(wide,before);
      vec4 a=smoothBase(priorColourTexture,priorColourSampler,at,old),b=smoothBase(priorReliefTexture,priorReliefSampler,at,old);
      // Each end keeps its own footprint and land fraction, including the
      // part already drawn from the same, finer local tiles.
      coasts=vec4(grain,lie.y,grain,lie.y)+open*vec4(6.2831853/before,b.w,spacing,r.w);
      c=mix(a,c,chartMix);
      r=mix(b,r,chartMix);
      spacing=mix(6.2831853/before,spacing,chartMix);
    }
    #endif
    vec3 e=normalize(cross(globeAxes[2],n)+1e-5*globeAxes[0]);
    c.rgb/=max(.02,r.w);
    colour+=open*vec4(c.rgb*c.rgb,c.a);
    lie+=open*r.xw;lean+=open*(r.y*e+r.z*cross(n,e));
    grain+=open*spacing;
  }
  return colour;
}
// Smooth noise around a planet, with waves of \`km\`.
// \`seen\` is the width of a pixel there, for the mean of what is smaller.
float around(vec3 g,float km,float seen){
  return textureLod(cloudVolume,g*(planetKm/(9.*km)),log2(max(1.,seen*10.7/km))).g;
}

${sunlight}
// Light that the air between two places on a ray adds, and how much passes.
// \`turn\` is where the ray comes closest to the ground: the air is thickest there.
// Few steps do for a ray that ends on the ground, not for one along the horizon.
// The same for the part in front of a cloud at \`split\` is left in \`nearer\`.
float airSteps=10.;
vec3 nearer=vec3(0.),nearPasses=vec3(1.);
vec3 airlight(vec3 d,float start,float end,float turn,float split,out vec3 passes){
  float count=airSteps;
  turn=clamp(turn,start,end);
  float before=turn-start,after=end-turn,all=before+after;
  passes=vec3(1.);
  if(all<=0.)return vec3(0.);
  float a=-sqrt(before/all),b=sqrt(after/all),step=(b-a)/count;
  float c=dot(d,sun);
  float even=.0596831*(1.+c*c),ahead=.0795775*(1.-.5776)*pow(1.5776-1.52*c,-1.5);
  vec3 light=vec3(0.);
  float v=a+.5*step,from=start;
  for(int i=0;i<10&&float(i)<airSteps;i++){
    float t=turn+sign(v)*v*v*all,part=2.*abs(v)*all*step*planetKm;
    vec3 p=t*d-center;
    float r=length(p),km=max(0.,(r-1.)*planetKm),up=dot(p,sun)/r;
    vec3 thin=airy*exp(-km*.125)*part;
    // Fine haze scatters blue light best, and some of it straight back.
    vec3 mist=vec3(.76,1.,1.26)*hazing*.7*exp(-km*.7)*part;
    vec3 stops=thin+mist+vec3(.0005,.0012,.00006)*exp(-abs(km-22.)*.12)*part,loss=exp(-stops);
    vec3 beam=sunAt(km,up);
    // Light that has been scattered before comes from all sides, most of it
    // through thick air.
    vec3 glow=vec3(.007,.0118,.0142)*(1.+2.4*(1.-passes))*smoothstep(-.16,.35,up);
    vec3 more=(thin*(even*beam+glow)+mist*((ahead+.04)*beam+glow))/(stops+1e-9);
    if(split>from){
      float rim=v+.5*step,to=turn+sign(rim)*rim*rim*all;
      vec3 part_=exp(-stops*sat((split-from)/max(1e-9,to-from)));
      nearer=light+passes*(1.-part_)*more;nearPasses=passes*part_;
      from=to;
    }
    light+=passes*(1.-loss)*more;
    passes*=loss;
    v+=step;
  }
  return light;
}

// The clouds were drawn beforehand, at half size, and are found by direction.
uniform sampler2D bankLight,bankPlace;
uniform mat4 bankView;
uniform float banksDrawn;
vec4 bankHere=vec4(0.,0.,0.,1.),bankSeat=vec4(0.,0.,1.,0.);
void lookUpBanks(vec3 d){
  if(banksDrawn<.5)return;
  vec4 there=bankView*vec4(d,0.);
  vec2 seat=there.xy/max(1e-5,there.w);
  if(there.w<=0.||max(abs(seat.x),abs(seat.y))>=1.02)return;
  bankHere=textureLod(bankLight,seat*.5+.5,0.);bankSeat=textureLod(bankPlace,seat*.5+.5,0.);
}
vec3 seaLight(vec3 n,vec3 ray,float deepKm,vec3 bed,vec3 beam,vec3 sky,float wide){
  vec3 g=onGlobe(n);
  float seen=wide*planetKm;
  // The plain of the recipe sinks fast under the sea. Rivers and reefs fill its
  // edge to a shelf, broad along some coasts and narrow along others.
  if(deepKm<1.5){
    float broad=around(g.zxy,190.,seen)+.5*around(g.yzx,37.,seen)+.25*around(g,8.,seen)-.86;
    broad=smoothstep(-.26,.2,broad);
    deepKm*=mix(mix(.16,.022,broad),1.,smoothstep(.6,1.5,deepKm));
  }
  // Water keeps the red first. Two ways through it to the bed and back.
  vec3 through=exp(-deepKm*vec3(420.,95.,62.));
  // Currents carry water of other colours around in wide eddies, and near the
  // land there is more life and mud in it.
  vec3 bend=vec3(around(g,210.,seen),around(g.yzx,210.,seen),around(g.zxy,210.,seen))-.49;
  vec3 at=g+bend*(110./planetKm);
  float eddy=around(at,120.,seen)+.5*around(at.yzx,31.,seen)-.735;
  vec3 body=mix(vec3(.0028,.0125,.031),vec3(.0045,.026,.04),sat(.5*exp(-deepKm*1.4)+.9*eddy+.08));
  body=mix(body,vec3(.009,.06,.066),exp(-deepKm*16.)*sat(.75+.8*eddy));
  float up=max(0.,dot(n,sun));
  vec3 light=(beam*up+sky)*(body*(1.-through)+bed*through*.55)*.318;
  vec3 view=-ray,h=normalize(view+sun);
  float c=max(.02,dot(n,h)),c2=c*c;
  float slant=sat(dot(n,view));
  // Waves of a fresh wind, all in one pixel (Cox and Munk, 1954).
  // Even the roughest sea gives an exponent below -116 outside this
  // cone. The highlight rounds to zero without reading the wind field.
  vec3 shine=vec3(0.);
  if(up>0.&&c>.4){
    float gust=.4*around(at,60.,seen)+.3*around(at.zxy,17.,seen)+.18*around(at,5.,seen)+.12*around(at.yzx,1.3,seen);
    float rough=.011+.034*smoothstep(.36,.64,gust);
    float spread=exp((c2-1.)/(c2*rough))/(3.14159*rough*c2*c2);
    float bounce=.02+.98*pow(1.-sat(dot(view,h)),5.);
    shine=beam*spread*bounce/(4.*max(.12,slant))*smoothstep(0.,.06,up);
  }
  light+=shine;
  // The sky lies on the water at a flat angle.
  return light+sky*.32*(.02+.6*pow(1.-slant,5.));
}

// The eye gets used to dark ground. Land shows the light of the sky from close by
// as the drawn ground does (light/passes.ts), and less of it from high above.
vec3 shaded=vec3(1.);
// Between the samples of a map the shore and the soil go on. Keep the
// detail fixed in world space while a finer map takes its place. Scaling
// the noise period itself would move every speck with each frame.
vec2 coast(vec3 g,float wide,float grain,float land){
  float close=1.-smoothstep(.35,1.4,wide/grain);
  float km=grain*planetKm;
  float crumb=close>0.?around(g,2.2*km,wide*planetKm)*.6+around(g.yzx,.8*km,wide*planetKm)*.4-.49:0.;
  float side=2.*land-1.+crumb*close*.9*(1.-abs(2.*land-1.));
  float rim=clamp(.9*wide/grain,.02,1.);
  return vec2(crumb*close,smoothstep(-rim,rim,side));
}
/** What shows along a ray that meets the planet, from the eye at \`height\` radii.
 * \`pixel\` is the angle of one. \`reach\` comes back as the way to the ground. */
vec3 groundLight(vec3 d,vec3 p,float t,float pixel,out vec3 n){
  n=normalize(p);
  float slant=max(.08,-dot(d,n));
  float wide=t*pixel*inversesqrt(slant);
  vec2 lie;vec3 lean;float grain;vec4 coasts;
  vec4 look=landOf(n,wide,lie,lean,grain,coasts);
  vec3 g=onGlobe(n);
  vec2 edge;
  // No coastline, no slope, beyond the last 60 m of shore relief and
  // no ice. Neither channel of the detail field can affect this water.
  if(lie.y==0.&&lie.x<=-.06&&look.a<=.02&&all(equal(lean,vec3(0.))))edge=vec2(0.);
  else
  #ifdef REFINING_CHART
  if(coasts.x>0.)edge=mix(coast(g,wide,coasts.x,coasts.y),coast(g,wide,coasts.z,coasts.w),chartMix);
  else
  #endif
  edge=coast(g,wide,grain,lie.y);
  float km=grain*planetKm,crumb=edge.x,dry=edge.y;
  float h=lie.x+crumb*(length(lean)*km*1.6+.004*smoothstep(.06,.0,abs(lie.x)));
  float side=2.*lie.y-1.+crumb*.9*(1.-abs(2.*lie.y-1.));
  // Sea ice breaks into floes, with open leads between them and a ragged edge.
  float ice=0.;
  if(dry<1.&&look.a>.02){
    float seen=wide*planetKm,sheet=around(g,34.,seen)-.49,floe=around(g.zxy,7.,seen)-.49;
    float lead=smoothstep(.0,.035+.004*seen,abs(sheet+.35*floe));
    ice=(1.-dry)*smoothstep(.3,.7,look.a+.9*sheet+.5*floe)*mix(1.,lead,.75*smoothstep(1.,.75,look.a)+.18);
  }
  vec3 albedo=look.rgb*(1.+.5*crumb);
  // Small slopes vanish between far samples. The land keeps its look.
  lean*=1.15+.32*max(0.,log2(km/.12));
  float steep=length(lean);
  lean*=1./(1.+.35*steep);
  // Snow of the season, by the same rules as on the ground (light/rain.ts): it
  // begins at a height that the weather gives, and slides off steep slopes,
  // but for that on their ledges.
  if(dry>0.){
    float share=smoothstep(0.,.77,h-snowFrom(g));
    float white=smoothstep(.0,.25,share-(.125+.25*crumb)*(1.-share))*(1.-.76*smoothstep(.72,1.15,steep+.5*crumb));
    albedo=mix(albedo,vec3(.72,.745,.78),white*snowFade);
  }
  #ifdef ORBITAL_SETTLEMENTS
  // Linear coverage from the actual leases. At orbital scale their roofs
  // and streets survive the ground handoff. Keep the climate, cloud and
  // mountain shadows of the same place, including a seasonal snow coat.
  vec3 city=dry>0.?streetsAt(g,onGlobe(sun),wide*planetKm)*dry:vec3(0.);
  if(city.x>0.){
    float density=clamp(city.y/max(city.x,.001),0.,1.);
    float winter=snowFade*smoothstep(.0,.54,h-snowFrom(g));
    // Corridors and unroofed yards stay darker than the exposed
    // roof sheet. Keep some dust or snow from the same surface.
    float roofs=smoothstep(.06,.88,density);
    vec3 stone=mix(vec3(.067,.058,.054),vec3(.26,.217,.192),roofs);
    vec3 yard=mix(stone,albedo,.26);
    yard=mix(yard,vec3(.56,.59,.63),winter*(.78-.43*density));
    // A single shaded road does not darken a whole desert pixel.
    albedo=mix(albedo,yard,city.x*(1.+.42*(1.-city.x)));
    lean*=1.-.72*city.x;
  }
  #endif
  vec3 facing=normalize(n-lean*max(dry,.0));
  float up=dot(n,sun),face=dot(facing,sun);
  vec3 beam=sunAt(max(0.,h),up);
  float day=smoothstep(-.2,.3,up);
  vec3 sky=(vec3(.05,.082,.135)*day+vec3(.0006,.0009,.0016))*(1.-.25*sat(dot(lean,lean)));
  // Ridges stand between the sun and the ground behind them.
  float lit=smoothstep(-.02,.05,up);
  if(up>-.03&&up<.75&&wide<.0016&&dry>0.&&bankSeat.z>.02){
    float away=max(1.5*wide,1.2*grain),open=1.;
    // The same map as for the ridges. The smoother one lies lower on a crest.
    float start=max(max(0.,h),landAt(n,wide));
    for(int i=0;i<4;i++){
      vec3 q=n+sun*away;
      float ray=start+(length(q)-1.)*planetKm;
      if(ray>TALL*planetKm)break;
      open=min(open,1.-smoothstep(-.1,.42,(landAt(normalize(q),max(wide,.4*away))-ray)/(away*planetKm)*2.2));
      away*=2.4;
    }
    // Light from the slopes around reaches into it.
    lit*=mix(1.,.08+.92*open,dry);
  }
  // Land and sea under a cloud keep the light of the sky.
  lit*=bankSeat.z;
  #ifdef ORBITAL_SETTLEMENTS
  lit*=1.-.89*city.z;
  // Street canyons see less of the sky than surrounding soil.
  sky*=1.-.32*city.x-.33*city.z;
  #endif
  // Loose and leafy ground is rough: it stays bright towards the edge.
  float soft=max(0.,face)*(.82+.18*sqrt(slant));
  vec3 land=albedo*(beam*soft*lit+sky*shaded)*.318;
  #ifdef ORBITAL_SETTLEMENTS
  // Add windows and road lights before atmospheric attenuation, on the
  // dark side only. Mip levels conserve their energy across altitude.
  if(up<.07&&city.x>0.){
    // Only a small fraction of the walls project above the roof plan.
    // Tall business centres stay brighter than widely spaced low roofs.
    // Vary occupancy on stable world patches. Filter lights and their
    // warm/cool balance to the same mean as they approach a pixel.
    float kmSeen=wide*planetKm;
    float district=around(g,.76,kmSeen);
    float quarter=around(g.yzx,.175,kmSeen);
    float mixed=.65*district+.35*quarter;
    float windows=city.y*(.10+1.45*smoothstep(.09,.64,city.y));
    float streets=max(0.,city.x-1.42*city.y);
    vec3 lightColour=mix(vec3(.017,.029,.043),vec3(.053,.037,.023),smoothstep(.37,.64,mixed));
    vec3 lamps=vec3(.003,.004,.005)*streets;
    land+=(lightColour*windows*(.21+1.21*smoothstep(.37,.64,quarter))+lamps)
      *(1.-smoothstep(-.14,.07,up));
  }
  #endif
  if(dry>=1.)return land;
  vec3 water=ice>=1.?vec3(0.):seaLight(n,d,max(0.,max(-h,-.02*side))+.02*wide*planetKm,vec3(.42,.37,.25),beam*lit,sky,wide);
  if(ice>0.)water=mix(water,vec3(.62,.69,.74)*(.9+.35*crumb+.3*around(g.yzx,19.,wide*planetKm))*(beam*max(0.,up)*lit+sky*shaded)*.318,ice);
  return mix(water,land,dry);
}

// Ray from the eye to the land. Steps are as long as no slope could reach the
// ray, so ridges stand up against the sky and hide what is behind them. What lies
// beyond \`limit\` doesn't matter.
float toLand(vec3 d,float b,float c,float pixel,float sea,float limit,out bool met){
  // Roots for spheres of the sea and of the highest land share the first terms.
  float k=TALL*(2.+TALL),disc=b*b-(c-k);
  met=sea>0.;
  if(disc<=0.||b<=0.&&c>k)return sea;
  float root=sqrt(disc),t=max(0.,c>k?(c-k)/(b+root):0.),end=min(limit,met?sea:b+root);
  vec4 there=wayView*vec4(d,0.);
  vec2 seat=there.xy/there.w*.5+.5;
  if(wayDrawn>.5&&there.w>0.&&max(abs(seat.x-.5),abs(seat.y-.5))<.5)
    t=max(t,texelFetch(wayMap,ivec2(seat*vec2(textureSize(wayMap,0))),0).r);
  if(t>=end)return sea;
  float past=t,gapPast=1.;
  for(int i=0;i<36;i++){
    vec3 p=t*d-center;
    float r=length(p),wide=max(1e-6,t*pixel);
    float gap=(r-1.)*planetKm-max(0.,landAt(p/r,wide*1.6));
    if(gap<.35*wide*planetKm){
      met=true;
      return gap<0.?mix(past,t,sat(gapPast/max(1e-6,gapPast-gap))):t;
    }
    past=t;gapPast=gap;
    t+=max(.7*wide,gap/(planetKm*(.42+max(0.,-dot(d,p)/r))));
    if(t>=end)return met?sea:-1.;
  }
  met=met||gapPast<.4;
  return met?t:-1.;
}

// One over the way to what shows along a ray, in radii, and 0 for the open sky.
float nearness=0.,groundRange=0.;
/** The planet, its clouds and its air, over what lies behind them. */
vec3 planetLight(vec3 d,float b,float c,float h,float pixel,out vec3 behind,out bool ground){
  // A ray outside the atmosphere cannot meet a cloud, peak or surface.
  float top=75./planetKm,k=top*(2.+top),wideAir=b*b-(c-k);
  behind=vec3(1.);ground=false;
  if(wideAir<=0.||b<0.&&c>k)return vec3(0.);
  float disc=b*b-c;
  float sea=b>0.&&disc>=0.?c/max(1e-9,b+sqrt(disc)):-1.;
  bool met=sea>0.;
  float t=sea;
  // Closed cloud hides the ground, the air below it and all but a peak before it.
  lookUpBanks(d);
  float thick=c>0.?1.-bankHere.a:0.,at=bankSeat.x/max(1e-4,thick);
  bool closed=thick>.99;
  // Ease the ray from terrain to the reference sphere. Even in orbit a
  // mountain can displace a coast by several pixels on an oblique ray.
  float relief=1.-smoothstep(.55,.78,h);
  if(relief>0.){
    t=toLand(d,b,c,pixel,sea,closed?at:1e9,met);
    if(sea>0.)t=mix(sea,t,relief);
  }
  // A peak may stand in front of the clouds. The distance of those comes from a
  // coarser picture, and changes the faster the flatter the ray meets the ground.
  float loose=.0006+4.*pixel*t/max(.03,sqrt(max(0.,disc)));
  float before=mix(sea>0.?0.:1.,met?smoothstep(loose,3.*loose,at-t):0.,relief);
  if(thick<=.004||before>=1.){thick=0.;closed=false;}
  else if(before>0.){thick*=1.-before;closed=false;}
  ground=met;
  groundRange=t*planetKm;
  // Seen from far away the edges of land and cloud share their pixel with the sky.
  float past=sqrt(max(0.,1.+c-b*b)),blur=1./max(1e-7,b*pixel);
  float cover=mix(sat((1.-past)*blur),1.,relief);
  hazing=mix(.04,.075,smoothstep(7.,60.,h*planetKm));
  float far=b+sqrt(wideAir),near=c>k?(c-k)/far:0.;
  // The air at the edge is thickest where the ray comes closest to the ground.
  nearness=thick>.5?1./max(1e-5,at):met?1./max(1e-5,t):b>0.?b/(b*b+.001):0.;
  vec3 light=vec3(0.),passes;
  float end=closed?at:met?t:far;
  // Beyond the sea horizon a fading peak reveals the entire air column.
  // Keep the range for reprojection continuous as the silhouette vanishes.
  if(met&&sea<=0.){
    end=mix(far,end,relief);
    nearness=mix(b/(b*b+.001),nearness,relief);
  }
  if(met&&disc>.02)airSteps=6.;
  vec3 haze=airlight(d,near,end,b,thick>0.?at:-1.,passes);
  behind=met?passes*(1.-cover):passes;
  if(met&&!closed){
    vec3 n;
    shaded=mix(vec3(1.25,1.9,2.4),vec3(1.),smoothstep(9.,40.,h*planetKm));
    light=groundLight(d,t*d-center,t,pixel,n)*cover;
  }
  if(c>0.){
    if(thick>0.){
      // Only the air in front of a cloud lies over it.
      light=(light*passes+haze)*(1.-thick)+bankHere.rgb*(1.-before)*nearPasses+nearer*thick;
      passes=vec3(1.);haze=vec3(0.);
      behind*=1.-thick;
    }
    float high=9.5/planetKm,kh=high*(2.+high),dh=b*b-(c-kh);
    if(c>kh&&b>0.&&dh>0.){
      vec3 n=normalize((c-kh)/(b+sqrt(dh))*d-center);
      float up=dot(n,sun),veil=bankSeat.y;
      if(sea<=0.)veil*=met?.5+.5*relief:.5;
      light=mix(light,(sunAt(9.5,up)*smoothstep(-.08,.06,up)*sat(up*.8+.2)*.75+vec3(.05,.07,.1)*smoothstep(-.2,.3,up))*.27,veil);
      behind*=1.-veil;
    }
  }
  // The eye opens a little on the way down, to that of someone on the ground.
  return (light*passes+haze)*mix(vec3(1.36,1.33,1.35),vec3(1.1),smoothstep(7.,40.,h*planetKm));
}
`

/** The planet with its clouds and air as a picture of its own. The first output
 * is its light and `nearness`, the second how much passes from behind and
 * whether there is ground (1 plus its range in km in the overlap). */
export const planetOnly=`
precision highp float;precision highp int;
layout(location=0) out vec4 light;
layout(location=1) out vec4 rest;
varying vec2 vUV;
uniform mat4 fromScreen;
uniform vec3 center,sun;
// Up to \`covered\`, in radii of the planet, drawn ground hides all of it.
uniform float height,planetKm,covered;
uniform highp sampler3D cloudVolume;
uniform highp sampler2D skyMap;
uniform float snowFade;
const vec3 rayleigh=vec3(.005802,.013558,.0331);
float sat(float x){return clamp(x,0.,1.);}
// Height in km above the sea where snow begins, from the chart of the weather.
float snowFrom(vec3 g){
  return 6.-8.*textureLod(skyMap,vec2(atan(g.y,g.x)*.159154943+.5,asin(clamp(g.z,-1.,1.))*.318309886+.5),0.).a;
}
${settlementShader}
#define REFINING_CHART
${planetView}
void main(){
  vec4 p=fromScreen*vec4(vUV*2.-1.,0.,1.);
  vec3 d=normalize(p.xyz/p.w),behind;
  float h=height*.001/planetKm;
  bool ground;
  float b=dot(center,d),c=h*(2.+h),disc=b*b-c,pixel=max(.000001,.5*length(dFdy(d)));
  // No land is farther off than the sea below it.
  if(covered>0.&&b>0.&&disc>0.&&c<covered*(b+sqrt(disc))){light=vec4(0.);rest=vec4(-1.);return;}
  // One of these is two pixels of the screen wide.
  vec3 seen=planetLight(d,b,c,h,pixel,behind,ground);
  light=vec4(seen,nearness);
  rest=vec4(behind,groundSeat(ground,h*planetKm,b,groundRange));
}`
/** What of it to set, beside what `lend` of the globe does. */
export const planetOnlyUniforms=['districtShare','center','sun','height','planetKm','snowFade','covered','globeAxes','faceAxes','charts','wayView','wayDrawn','bankView','banksDrawn','chartMix']

// One pixel of four is new in a frame. The others are where the last picture had
// that place, unless something else covered it there.
export const planetKept=`
precision highp float;precision highp int;
layout(location=0) out vec4 light;
layout(location=1) out vec4 beside;
varying vec2 vUV;
uniform highp sampler2D newLight,newBeside,oldLight,oldBeside;
uniform mat4 fromScreen,before;
uniform mat3 turned;
uniform vec3 went;
uniform ivec2 turn;
uniform float known;
// Without its corners, this filter of Catmull and Rom takes five looks. It keeps
// the picture sharp where a plain one would blur it a little in every frame.
vec3 sharply(vec2 seat){
  vec2 size=vec2(textureSize(oldLight,0)),on=seat*size,i=floor(on-.5)+.5,f=on-i;
  vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f);
  vec2 w=w1+w2,mid=(i+w2/w)/size,low=(i-1.)/size,high=(i+2.)/size;
  vec4 sum=vec4(textureLod(oldLight,mid,0.).rgb,1.)*w.x*w.y;
  sum+=vec4(textureLod(oldLight,vec2(low.x,mid.y),0.).rgb,1.)*w0.x*w.y;
  sum+=vec4(textureLod(oldLight,vec2(high.x,mid.y),0.).rgb,1.)*w3.x*w.y;
  sum+=vec4(textureLod(oldLight,vec2(mid.x,low.y),0.).rgb,1.)*w.x*w0.y;
  sum+=vec4(textureLod(oldLight,vec2(mid.x,high.y),0.).rgb,1.)*w.x*w3.y;
  return sum.rgb/sum.a;
}
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy),size=textureSize(newLight,0),s=clamp(p/2,ivec2(0),size-1);
  bool fresh=p-2*s==turn;
  vec2 at=(.5*vec2(p-turn)+.5)/vec2(size);
  light=fresh?texelFetch(newLight,s,0):textureLod(newLight,at,0.);
  beside=fresh?texelFetch(newBeside,s,0):textureLod(newBeside,at,0.);
  // Hidden by drawn ground, or without a last picture.
  if(known<.5||beside.a<-.5)return;
  // A ray clear of the atmosphere has no distance to reproject. Borrowing
  // its neighbour's history leaves a ring as the globe recedes. Allow for
  // bilinear roundoff below the first half-float light value.
  if(all(lessThan(light,vec4(1e-8,1e-8,1e-8,1e-4)))&&all(equal(beside,vec4(1.,1.,1.,0.))))return;
  vec4 low=light,high=light;
  ivec2 middle=ivec2(floor(at*vec2(size)));
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    vec4 v=texelFetch(newLight,clamp(middle+ivec2(x,y),ivec2(0),size-1),0);
    low=min(low,v);high=max(high,v);
  }
  vec4 far=fromScreen*vec4(vUV*2.-1.,0.,1.);
  vec3 way=turned*normalize(far.xyz/far.w)+went*light.a;
  vec4 was=before*vec4(way,0.);
  vec2 seat=was.xy/max(1e-6,was.w);
  if(was.w<=0.||max(abs(seat.x),abs(seat.y))>=1.)return;
  seat=seat*.5+.5;
  // How near the last picture had what it shows there, told as of now.
  float near=texelFetch(oldLight,ivec2(seat*vec2(textureSize(oldLight,0))),0).a*length(way);
  if(near<.93*low.a-.01||near>1.07*high.a+.01)return;
  // Fine things lie between the new pixels, so the old may go beyond those.
  vec3 room=high.rgb-low.rgb+.004;
  vec3 old=clamp(sharply(seat),low.rgb-room,high.rgb+room);
  // At one projected row per frame the four phases can follow a
  // stale stripe indefinitely. Let the new samples win on disagreement
  // when translating. A still lens keeps its subpixel detail even with
  // projection jitter, which does not move the eye on the globe.
  float rush=length(went)*light.a*float(textureSize(oldLight,0).y);
  vec3 miss=abs(old-light.rgb)/(high.rgb-low.rgb+.0008);
  float fault=smoothstep(.14,.65,max(max(miss.r,miss.g),miss.b));
  float share=(fresh?.5:known)*(1.-smoothstep(.1,.8,rush)*(.04+.80*fault));
  light.rgb=mix(light.rgb,old,share);
  // A depth for clipping belongs to this instant. Never carry it from
  // a previous camera, even in the first frame outside the overlap.
  vec4 then=textureLod(oldBeside,seat,0.);
  float ground=beside.a;
  beside=mix(beside,then,share);
  if(ground>1.||then.a>1.)beside.a=ground;
}`

/** The clouds of the planet alone. The first output is their light and the share
 * that passes, the second how far they are in radii times the share they cover,
 * the veil of ice, and the share of the sun on the sea below. */
export const banksOnly=`
precision highp float;precision highp int;
layout(location=0) out vec4 light;
layout(location=1) out vec4 seat;
varying vec2 vUV;
uniform mat4 fromScreen;
uniform vec3 center,sun,advection,climate;
uniform vec3 globeAxes[3];
uniform float height,planetKm,closeBy,finest,bankFade,cloudReady;
uniform highp sampler2D skyMap;
const vec3 rayleigh=vec3(.005802,.013558,.0331);
float sat(float x){return clamp(x,0.,1.);}
#define ORBITAL_BANK
${clouds}
${cloudBank}
${chartShift}
${sunlight}
${cloudsAloft}
void main(){
  vec4 p=fromScreen*vec4(vUV*2.-1.,0.,1.);
  vec3 d=normalize(p.xyz/p.w);
  float b=dot(center,d),h=height*.001/planetKm,c=h*(2.+h),disc=b*b-c;
  float sea=b>0.&&disc>=0.?c/max(1e-9,b+sqrt(disc)):-1.,at;
  hazing=mix(.04,.075,smoothstep(7.,60.,h*planetKm));
  float localDeck=columnShare(d,sea);
  light=skyBanks(d,b,c,sea,finest,localDeck,at);
  light=mix(vec4(0.,0.,0.,1.),light,bankFade);
  seat=vec4(at*(1.-light.a),0.,1.,0.);
  float high=9.5/planetKm,kh=high*(2.+high),dh=b*b-(c-kh);
  if(c>kh&&b>0.&&dh>0.){
    float t=(c-kh)/(b+sqrt(dh));
    // Close to the lens the sky draws this ice with depth.
    float local=handed(t*planetKm*d);
    if(local<1.&&bankFade>0.){
      vec3 n=normalize(t*d-center),g=fixedOn(n)*planetKm;
      float slant=max(.05,-dot(d,n)),seen=t*finest*inversesqrt(slant)*planetKm;
      float veil=.8*(1.-pow(1.-.55*iceAt(g,weatherAt(g,seen),seen),1./max(.3,slant)));
      // Its edge is thinner than a pixel, so it comes in softly.
      seat.y=bankFade*veil*smoothstep(0.,.003+3.*t*finest,.5*dh)*(1.-local);
    }
  }
  if(sea>0.){
    vec3 n=normalize(sea*d-center);
    seat.z=sunUnder(n,sea*finest*inversesqrt(max(.08,-dot(d,n)))*planetKm,sea*planetKm*d,localDeck);
  }
}`
/** What of it to set. */
export const bankOnlyUniforms=['center','sun','advection','globeAxes','cloudOrigin','height','planetKm','closeBy','finest','bankFade','cloudReport',
  'cloudReady','climate','groundHaze','cloudDeck']
