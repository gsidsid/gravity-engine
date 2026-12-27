import { palette } from '../land/palette'
import { air } from '../land/atmosphere'
import { sereGLSL } from '../land/sere'
import { vertexSource } from '../land/ground'
import { forestGLSL } from '../genesis/forest'
import { glimpsed } from './ground'
import { leafGLSL } from './leaf'
import { tones } from './splice'

// The ground as the small picture of the surroundings shows it. A pixel there
// covers metres to hundreds of metres, so only the mean colour of a place
// counts. The shader of land/ground.ts would give the same after minutes of
// noise, and a graphics driver needs seconds to prepare it for that picture.
// The shares of rock, snow and plants follow the rules there, with every noise
// at its mean and the borders as wide as the noise makes them.

export const afar = {
  vertexSource,
  fragmentSource:
    air +
    palette +
    sereGLSL +
    forestGLSL +
    `
varying vec3 landPoint,eye;
varying vec4 side,biome,green,dry,soil,lasting,fired;
uniform mat4 world;
uniform sampler2D cover;
uniform vec3 extent;
vec3 gN,gTone;
float gSun,gAo;
` +
    tones +
    glimpsed +
    leafGLSL +
    `
void main(){
  vec3 p=landPoint;
#ifdef GLOBE
  settle(soil,sat(dry.y));
  float heaped=smoothstep(.12,.45,lasting.z);
#else
  const float heaped=0.;
#endif
  vec3 n=normalize(side.xyz);
  float range=length(eye),grade=1.-n.y,crest=side.w,wet=climateAir.y;
  float yearly=200.+127.5*lasting.w;

  // Rock, and what fell off it.
  float loosened=1.-.55*sat(1.4*biome.w)*smoothstep(.5,.85,wet)*(1.-smoothstep(.3,.42,grade));
  float rock=smoothstep(.15,.29,grade*loosened+.16*crest+.09*(dry.w-.45));
  rock=max(rock,smoothstep(.45,1.,dry.w)*smoothstep(.05,.16,grade*loosened));
  float scree=smoothstep(.07,.165,grade*loosened)*smoothstep(.05,.6,dry.w-.5*crest);
  scree=max(scree,smoothstep(.12,.17,grade*loosened)*(1.-smoothstep(-.3,.2,crest)));
  scree*=(1.-rock)*(1.-heaped);rock*=1.-heaped;
  vec3 stone=mix(rockLow,rockHigh,.53),gravel=.96*screeTint;

  // Soil and what grows on it.
  float parched=sat(.5+.7*(.5-biome.x)+.8*crest);
  parched=mix(parched,smoothstep(.3,.7,parched),.3);
#ifdef GLOBE
  float straw=sereAt(biome.z,biome.x,soil.w,yearly,.12*crest);
#else
  const float straw=0.;
#endif
  vec3 earth=mix(soilLow,soilHigh,mix(parched,.62+.3*parched,sat(1.4*dry.y)));
  float watered=smoothstep(.3,.62,biome.x);
  vec3 dark=mix(mix(turfLow,vec3(.105,.165,.07),watered),vec3(.39,.3,.15),straw);
  vec3 pale=mix(mix(turfHigh,vec3(.36,.36,.17),watered),vec3(.65,.52,.3),straw);
  vec3 turf=mix(dark,pale*vec3(.9,.88,.86),parched);
  float living=sat(green.x+green.y+green.z+.6*green.w+.35*dry.x);
  living*=mix(1.,smoothstep(-.45,.55,living-.55),max(smoothstep(.08,.35,dry.y),.9*smoothstep(.1,.6,straw)*(1.-smoothstep(.3,.62,soil.w))));
  turf=mix(turf,mix(vec3(.255,.22,.135),vec3(.19,.24,.11),sat(.5+.9*(biome.x-.5))),sat(.6*biome.w+.25*green.y));
  turf=mix(turf,vec3(.3,.31,.14),.15*sat(green.z)*(1.-.7*biome.w));
  vec3 ground=mix(earth,turf,sat(living*1.35));
  float polar=(1.-smoothstep(262.,272.,yearly))*sat(1.5*dry.y)*(1.-sat(2.*lasting.z));
  ground=mix(ground,vec3(.42,.385,.35),polar);

  // Lava, dried clay, floors of stone, dunes.
#ifdef GLOBE
  float raw=smoothstep(.3,.7,fired.x),pan=smoothstep(.2,.65,lasting.x),blown=smoothstep(.15,.65,lasting.z);
  float gritty=smoothstep(.1,.6,soil.z);
#else
  const float raw=0.,pan=0.,blown=0.,gritty=1.;
#endif
  float parting=dry.y*(1.-sat(living))*(1.-raw);
  float paving=smoothstep(.1,.6,parting)*(1.-pan)*(1.-blown)*(1.-smoothstep(.03,.12,grade))*gritty*(1.-heaped);
  ground=mix(ground,mix(rockLow,rockHigh,.62),.8*paving);
  float sand=smoothstep(.08,.45,dry.y)*(1.-raw)*blown*(1.-pan)*(1.-polar)*(1.-.6*sat(living))*(1.-(1.-.9*heaped)*smoothstep(.16,.32,grade));
  ground=mix(ground,mix(soilLow,soilHigh,.8),.8*sand);
#ifdef GLOBE
  if(raw>0.){
    float old=smoothstep(.03,.2,soil.y),rusty=smoothstep(.3,.8,soil.x),ashy=smoothstep(.3,.7,fired.z);
    vec3 lava=mix(mix(vec3(.026,.0265,.029),vec3(.058,.054,.049),old),mix(vec3(.037,.031,.028),vec3(.082,.066,.053),old),smoothstep(.38,.6,fired.y));
    lava=mix(lava,mix(vec3(.034,.033,.034),vec3(.075,.064,.055),old),ashy);
    lava=mix(lava,dot(lava,vec3(.33))*vec3(4.2,1.4,.77),rusty*(.55+.45*ashy));
    ground=mix(ground,1.054*sqrt(lava),raw);
    float steep=smoothstep(.16,.3,grade)*(1.-ashy);
    stone=mix(stone,.8*sqrt(mix(vec3(.05,.047,.045),vec3(.1,.09,.078),old)),raw);
    scree*=1.-raw;rock*=1.-raw*(1.-steep);living*=1.-raw;
  }
#endif
  float cold=1.-smoothstep(270.,277.,yearly);
  ground=mix(ground,1.054*sqrt(mix(vec3(.155,.128,.082),vec3(.11,.107,.056),smoothstep(.2,.85,biome.x))),cold*sat(living*1.3)*.9);
#ifdef SHORE
  float rise=p.y-SHORE,sandy=smoothstep(.2,.7,dry.y)*(1.-smoothstep(9.,14.,rise));
  ground=mix(ground,vec3(.17,.14,.1),.8*(1.-smoothstep(-.6,2.3,rise))*(1.-sandy));
  vec3 beach=vec3(.46,.41,.338);
#ifdef GLOBE
  beach*=mix(vec3(1.),vec3(.27,.28,.3),1.-smoothstep(.08,.2,soil.y));
#endif
  ground=mix(ground,beach,sandy);living*=1.-sandy;scree*=1.-sandy;rock*=1.-.9*sandy;
#endif
  ground=mix(mix(ground,gravel,scree),stone,rock);

  // Snow fills hollows and leaves crests and steep faces. Old ice lies bare
  // where the wind has swept it.
  float supply=dry.z/(1.-.65*dry.w),snow=0.;
  if(supply>.02){
    float kept=.9*sat(-crest*1.5)-.75*sat(crest*1.5);
    float limit=.31+.2*sat(kept)-.17*sat(-kept);
    snow=(1.-smoothstep(limit-.07,limit+.07,grade))*smoothstep(-.2,.2,supply*1.25+.34*kept-.42);
  }
  ground=mix(ground,vec3(.888,.915,.933),snow);
  float woods=biome.w*smoothstep(320.,1150.,range),roof=0.;
  if(woods>.015){
    roof=sat(1.3*woods-.05);
    vec3 crowns=.86*mix(forestKind(biome.xz,0.).rgb,forestKind(biome.xz,1.).rgb,.5);
    crowns*=1.+.7*leafThin(crowns);
    ground=mix(ground,ground*vec3(.85,.95,.7),sat(1.3*woods)*(1.-snow));
    ground=mix(ground,mix(crowns,vec3(.8,.86,.91),.25*snow),roof);
    rock*=1.-roof;scree*=1.-roof;snow*=1.-roof;living*=1.-roof;
  }
  ground*=(1.-.247*wet)*(1.-.3*wet*sat(1.4*biome.w));

  // Shade of trees that stand one by one.
  vec2 g=(p.xz-extent.xy)/extent.z+.5;
  vec2 leaves=textureLod(cover,g,log2(1.+range*.0011)).rg;
  float shade=(1.-smoothstep(.455,.5,max(abs(g.x-.5),abs(g.y-.5))))*(1.-smoothstep(2370.,5390.,range))*sat(leaves.g*.718+leaves.r)*(1.-.6*smoothstep(.04,.31,grade));
  shade*=1.-.7*roof;
  gN=n;
  float mingled=smoothstep(60.,450.,range);
  gSun=illumination.r*(1.-mix(.91,.66,mingled)*shade);
  gAo=sat(illumination.g*(1.-mix(.5,.22,mingled)*shade))*(1.-mix(.55,.15,mingled)*sat(1.3*biome.w));
  gTone=natural(ground);
  gTone=mix(gTone,weathered(gTone),max(rock,scree)*(1.-snow));
  gTone=mix(gTone,vec3(.62,.647,.683),snow);
  gTone+=.032*vec3(.8,1.,.42)*living*(1.-rock)*(1.-snow)*(1.-sat(dot(gTone,vec3(6.))));
  gTone*=1.-.3*wet;
  gl_FragColor=seenAround();
}
`,
}
