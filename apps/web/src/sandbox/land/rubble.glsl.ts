import { rock_patch_glsl } from '../genesis/rockcache.glsl.ts'
import { lighting, air } from './atmosphere.ts'
import { palette } from './palette.ts'
import { curve } from './curve.ts'
import { footing } from './footing.ts'
import { detailGLSL, detailMask, fading } from '../view/detail.ts'
import { forms } from '../view/forms.ts'

const stoneOf = `${curve}${detailGLSL}
#ifdef DRAWN_GROUND
${footing}
#endif
attribute vec4 position,normal;
float stone,sideCode;
vec3 pointInStone,stoneNormal;
vec3 signedLanes(vec3 bits,float signBit){
  return max((bits-step(vec3(signBit),bits)*(2.*signBit))/(signBit-1.),vec3(-1.));
}
uniform float twoForms;
flat varying vec2 stoneShare;
uniform highp sampler2D stones;
uniform vec4 origin; // tile origin, first stone row on the shared page
uniform vec4 aperture;
uniform float smallest;
uniform vec2 entering;
vec3 turned(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
struct Stone{vec4 box,turn,name,rest,air;vec3 sides,up,foot,sunk;float size;};
Stone read(){
  Stone s;
  vec4 xyzRow=round(position*65535.),xyzSide=round(normal*255.);
  pointInStone=signedLanes(xyzRow.xyz,32768.);
  stoneNormal=signedLanes(xyzSide.xyz,128.);
  stone=origin.w+xyzRow.w;sideCode=xyzSide.w;
  int k=int(stone);
  s.box=texelFetch(stones,ivec2(0,k),0);
  s.turn=texelFetch(stones,ivec2(1,k),0);
  s.name=texelFetch(stones,ivec2(2,k),0);
  s.rest=texelFetch(stones,ivec2(3,k),0);
  s.air=texelFetch(stones,ivec2(4,k),0);
  s.sides=texelFetch(stones,ivec2(5,k),0).xyz;
  s.up=vec3(s.rest.x,sqrt(max(0.,1.-dot(s.rest.xy,s.rest.xy))),s.rest.y);
  // Ships touch a finer ground than the one drawn away from them.
  vec2 at=origin.xz+s.box.xz;
  bool close=at.x>aperture.x&&at.x<aperture.z&&at.y>aperture.y&&at.y<aperture.w;
  float down=close?0.:s.rest.w;
#ifdef DRAWN_GROUND
  // Until the contact patch takes over, the stone and its cast shadow
  // have the same footing as a plant on this exact moving triangle.
  if(!close){
    float rest=origin.y+s.rest.z;
    down=rest-drawnGround(at,rest-down);
  }
#endif
  s.box.y-=down;
  s.foot=origin.xyz+vec3(s.box.x,s.rest.z-down,s.box.z);
  // Far from the ship the ground is drawn lower, bent with the planet. A stone
  // goes down with the ground at its foot. Its texture and light stay in place.
  s.sunk=vec3(0.,fall((world*vec4(s.foot,1.)).xyz),0.);
  // Both forms measure the same diameter from the same moving foot.
  float far=length(cameraPosition-(world*vec4(s.foot-s.sunk,1.)).xyz);
  float show=stays(s.name.w,far);
  if(smallest>detailGrain*${fading.to.toFixed(1)}*1.001)
    show=min(show,smoothstep(smallest,1.4*smallest,s.name.w/max(far,.01)));
  float full=twoForms>.5?holds(s.name.w,far,${forms.stone.forms[0].until.toFixed(1)}):1.;
  stoneShare=sideCode>127.?vec2(full,show):vec2(0.,min(full,show));
  // Keep inherited stones still while late arrivals emerge at their feet.
  s.size=stoneShare.y>stoneShare.x?max(step(entering.x,s.name.w),smoothstep(0.,1.,entering.y)):0.;
  return s;
}
`
const mask = `${detailMask}
flat varying vec2 stoneShare;
void retainStone(){
  float q=detailThreshold(gl_FragCoord.xy);
  if(q<stoneShare.x||q>=stoneShare.y)discard;
}
`
/** Every stone in one draw a tile. Its colour is in its corners. */
export const rubbleShader = {
  vertexSource: `${lighting}${stoneOf}
attribute vec4 paint;
uniform float faced;
flat varying vec4 sheet,turnOf;
flat varying vec3 sides;
flat varying float face;
varying vec3 inBox,own;
varying vec3 facing,local,seenFrom;
varying vec4 skin;
varying vec2 side;
flat varying vec3 along,across;
varying vec4 rest;
flat varying float lava,frozen;
void main(){
  Stone s=read();
  vec3 inside=pointInStone*s.sides,p=s.foot+(origin.xyz+s.box.xyz+turned(s.turn,inside)-s.foot)*s.size;
  facing=turned(s.turn,stoneNormal);
  local=p;skin=paint;frozen=step(3.5,s.name.z);lava=step(2.5,s.name.z)-frozen;
  // The flat picture of the side that this triangle belongs to.
  int axis=(int(sideCode+.5)&127)>>1,u=(axis+1)%3,v=(axis+2)%3;
  vec3 a=vec3(0.),b=vec3(0.);a[u]=1.;b[v]=1.;
  along=turned(s.turn,a);across=turned(s.turn,b);
  side=vec2(inside[u],inside[v])+fract(s.name.xy*vec2(.7548777,.5698403)+sideCode*.381966)*7.;
  // The stone's own picture in the shared texture, if it has one.
  if(sideCode>127.)side=p.xz+p.y*vec2(.49,-.37);
  sheet=faced>.5&&sideCode<128.?texelFetch(stones,ivec2(6,int(stone)),0):vec4(0.);
  inBox=pointInStone;own=stoneNormal;turnOf=s.turn;sides=s.sides;face=sideCode;
  // Height over the ground in widths, snow around, the width, water around.
  rest=vec4(dot(p-s.foot,s.up)/s.name.w,s.air.x,s.name.w,s.air.y);
  // No water wets a tower of ice. How level it stands takes that place.
  if(frozen>.5)rest.w=s.up.y;
  seenFrom=cameraPosition-(world*vec4(p-s.sunk,1.)).xyz;
  illuminate(p,s.air.zw);
  gl_Position=s.size<=0.?vec4(2.,2.,2.,1.):worldViewProjection*vec4(p-s.sunk,1.);
}
`,
  fragmentSource: `${air}${palette}${mask}
uniform sampler2D cover,grit;
#ifdef GLOBE
uniform vec4 soil;
uniform float arid;
#endif
uniform highp sampler2D rock_tone,rock_form;
flat varying vec4 sheet,turnOf;
flat varying vec3 sides;
flat varying float face;
varying vec3 inBox,own;
${rock_patch_glsl}
// Round hollows side by side: the way their walls lean and the height.
vec3 cups(vec2 p){
  vec2 i=floor(p),f=p-i,way=vec2(0.);float a=9.,b=9.;
  for(int k=0;k<9;k++){
    vec2 o=vec2(k%3-1,k/3-1),c=i+o;
    vec2 r=fract(sin(vec2(dot(c,vec2(127.1,311.7)),dot(c,vec2(269.5,183.3))))*43758.5453);
    vec2 d=o+.15+.7*r-f;float l=dot(d,d);
    if(l<a){b=a;a=l;way=d;}else b=min(b,l);
  }
  return vec3(way*smoothstep(0.,.25,sqrt(b)-sqrt(a)+.1)*1.6,sqrt(a));
}
float coarseOf(vec2 s){return .6*texture2D(grit,s*.047+.2).b+.4*texture2D(grit,s*.17+.6).b;}
vec3 turned(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
uniform vec3 extent;
varying vec3 facing,local,seenFrom;
varying vec4 skin;
varying vec2 side;
flat varying vec3 along,across;
varying vec4 rest;
flat varying float lava,frozen;
void main(){
  retainStone();
#ifdef GLOBE
  settle(soil,arid);
#endif
  float range=length(seenFrom);
  vec3 v=seenFrom/max(range,.01),round=normalize(facing),n=round;
  vec3 tone;float relief,rough,hollow=0.;
  if(face>127.){
    // The same painted corners carry the stone's mineral colour and
    // roughness. One filtered layer replaces the close face cache.
    relief=texture2D(grit,side*.21+.37).b;
    tone=skin.rgb*(.68+.64*relief);rough=skin.a;
  }else if(rock_has(sheet,int(face+.5))){
    RockPatch r=rock_patch(inBox,normalize(own),int(face+.5),sides,sheet);
    // The land is painted in display values, rock in linear ones.
    tone=.86*pow(max(r.tone,vec3(0.)),vec3(.75));
    rough=r.rough;hollow=r.pit;relief=clamp(.5+12.*r.height,0.,1.);
    n=normalize(turned(turnOf,r.normal));
  }else{
  // Grit between the corners. It is flat where a pixel holds all of it.
  vec4 fine=texture2D(grit,side*.83),coarse=texture2D(grit,side.yx*.21+.37);
  vec2 lean=(fine.rg-.5)*.9+(coarse.rg-.5)*1.1;
  n=normalize(n+along*lean.x+across*lean.y);
  relief=.55*fine.b+.45*coarse.b;
  tone=skin.rgb*(.62+.76*relief);rough=skin.a;
  }

  // The faces of a wide stone are not plain: broken steps, stains and lichen.
  float wide=face>127.?0.:smoothstep(.35,1.6,rest.z);
  if(wide>0.){
    vec4 step_=texture2D(grit,side.yx*.17+.6),stain=texture2D(grit,side*.047+.2);
    n=normalize(n+wide*(along*((step_.r-.5)*1.1+(stain.r-.5)*1.2)+across*((step_.g-.5)*1.1+(stain.g-.5)*1.2)));
    tone*=1.+wide*(.9*(step_.b-.5)+1.1*(stain.b-.5));
    tone*=1.-.42*wide*smoothstep(.54,.66,.6*stain.b+.4*step_.b);
    // Grain and small chips, which the stone's own picture is too coarse for.
    vec4 grain=texture2D(grit,side*1.3),chip=texture2D(grit,side.yx*.47+.13);
    n=normalize(n+wide*(along*((grain.r-.5)*1.1+(chip.r-.5)*1.3)+across*((grain.g-.5)*1.1+(chip.g-.5)*1.3)));
    tone*=1.+wide*(.75*(grain.b-.5)+.8*(chip.b-.5));
    relief=mix(relief,step_.b,.35*wide);
  }
  // Towers of a glacier are white: the sun has loosened their grains. Blue shows
  // deep in the furrows only. The snow of every year is a layer of about two
  // metres that runs on from tower to tower, with the dust of its summer on top.
  if(frozen>.5){
    float up=rest.x*rest.z,wave=texture2D(grit,local.xz*.0021).b+.25*texture2D(grit,local.zx*.011).b;
    float at=(up+4.*wave)/1.9,year=floor(at),in_=at-year,much=fract(sin(year*12.9898)*43758.5453);
    float steep=1.-smoothstep(.45,.8,n.y),thin=fwidth(at);
    float width=max(.02+.09*much*much,1.2*thin),line=(1.-smoothstep(width*.3,width,in_))*min(1.,(.02+.09*much*much)/width);
    // Between the summers lie thinner sheets, some clear and some white.
    float sheet_=texture2D(grit,vec2(at*.37,.31+.01*side.x)).b-.5;
    sheet_*=1.-smoothstep(.05,.2,thin);
    float deep_=1.-smoothstep(.0,.5,rest.x+.2*(relief-.5));
    float fresh=smoothstep(.5,.62,coarseOf(side*.7+3.));
    float blue=sat(.75*deep_*(1.-.5*max(n.y,0.))+steep*(.32*fresh+.8*sheet_));
    tone=mix(vec3(.69,.72,.735),mix(vec3(.56,.65,.69),vec3(.25,.42,.49),blue),blue);
    tone*=(.74+.4*relief);
    tone=mix(tone,vec3(.30,.29,.27),steep*line*(.12+.6*much*much)*(.5+relief));
    n=normalize(n+vec3(0.,1.4*steep*sheet_,0.));
    rough=mix(.75,.35,max(deep_,.7*fresh*steep));
    // Close by, the sun has melted hollows as wide as a hand into some of it.
    float near_=(1.-smoothstep(12.,55.,range))*smoothstep(.48,.6,coarseOf(side.yx*.6+.4));
    if(near_>0.){
      vec3 cup=cups(side/(.17+.0*relief)+1.3*vec2(relief,-relief));
      n=normalize(n+near_*.45*(along*cup.x+across*cup.y));
      tone*=1.+near_*.16*(cup.z-.5);
    }
  }else
  // Lava keeps its black. Its rough skin holds light in countless pits.
  tone=lava>.5?tone*.8:belong(tone);
  // Wet land bleaches the rust out of a stone and lets moss grow on its top.
  float damp=smoothstep(.45,.85,rest.w)*(1.-frozen);
  tone=mix(tone,dot(tone,vec3(.3,.59,.11))*vec3(.98,1.,.86),.7*damp);
  tone=mix(tone,vec3(.13,.17,.07)*(.6+.7*relief),.75*damp*smoothstep(.35,.9,n.y+.5*(relief-.5)));

  // Earth of the place: washed against the foot, dry dust on top and in pits.
  float dry=sat(1.3-1.6*rest.w)*(1.-.8*lava);
  vec3 earth=mix(mix(soilLow,soilHigh,sat(.8-.6*rest.w)),vec3(.22,.21,.2),lava)*(.68+.24*relief);
  // In snow the foot is drifted in, higher around a wide stone.
  float drift=max(frozen,smoothstep(.15,.5,rest.y));
  earth=mix(earth,vec3(.86,.89,.92),drift);
  float high=(1.-frozen)*min(.16+.3*drift,.02+(.2+.14*drift)*rest.z)*(.35+1.1*relief);
  float dust=(1.-drift)*(.5*dry*smoothstep(.25,.95,n.y)*(1.3-relief)+.2*dry);
  tone=mix(tone,earth,sat(max(dust,(1.-frozen)*(1.-smoothstep(0.,high+.001,rest.x*rest.z)))));

  // Towers stand so close that little light falls between them.
  float clear=smoothstep(-.02,mix(.5,.75,frozen),rest.x);
  float hold=smoothstep(.55,.85,n.y+.5*(relief-.5))*drift*smoothstep(.02,.2,rest.x);
  tone=mix(tone*(1.-.22*climateAir.y),vec3(.86,.89,.92),hold);
  if(frozen>.5){
    // Snow lies thick on the tops and has drifted into the furrows.
    float lies=smoothstep(.52,.74,round.y+.22*(relief-.5)),fill=1.-smoothstep(.2,1.5,rest.x*rest.z+1.2*(coarseOf(local.xz*.6)-.5));
    // A wide block juts out over falling ground, and its side shows there.
    fill*=smoothstep(-.35,-.05,rest.x*rest.z)*smoothstep(.955,.99,rest.w);lies=max(lies,fill);
    tone=mix(tone,vec3(.86,.89,.92),lies);n=normalize(mix(n,round,.75*lies));rough=mix(rough,.8,lies);
    hold=1.;
  }
  vec2 g=(local.xz-extent.xy)/extent.z+.5;
  vec2 trees=crownShade(local.xz,textureLod(cover,g,log2(1.+range*.0011)).rg);
  float shaded=step(max(abs(g.x-.5),abs(g.y-.5)),.5)*sat(trees.g*.72+trees.r)*(1.-smoothstep(2370.,5390.,range));
  float beam=illumination.r*(1.-.91*shaded);
  float ao=illumination.g*(1.-.5*shaded)*mix(.4,1.,clear)*(.7+.6*relief)*(1.-.6*hollow);
  float direct=max(0.,dot(n,sun))*smoothstep(-.1,.12,dot(round,sun)+.1);
  vec3 ambient=vec3(.367,.429,.5)*ao*(.5+.5*n.y)+mix(vec3(.17,.14,.09),vec3(.24,.29,.33),frozen)*(.5-.5*n.y)*illumination.g*(1.+beam);
  // A low sun is drawn redder than it is, for the sake of level ground that it
  // barely grazes. A stone meets it face on and would glow like an ember.
  vec3 ray=mix(beamTint(),vec3(dot(beamTint(),vec3(.3,.59,.11))),.6);
  vec3 color=tone*(ambient+ray*beam*1.2*direct);
  float gloss=max(1.-rough,.5*climateAir.y);
  color+=ray*beam*direct*.25*gloss*gloss*pow(sat(dot(n,normalize(sun+v))),mix(6.,160.,gloss*gloss));
  gl_FragColor=vec4(haze(color),1.);
}
`,
}

/** The shade of a stone on the slope it lies on: its triangles that face the
 * sun, laid flat along the light. Each place is then covered once. */
export const shadeShader = {
  vertexSource: `${lighting}${stoneOf}
varying float depth;
void main(){
  Stone s=read();
  vec3 p=s.foot+(origin.xyz+s.box.xyz+turned(s.turn,pointInStone*s.sides)-s.foot)*s.size;
  vec3 n=turned(s.turn,stoneNormal);
  float low=dot(sun,s.up),h=dot(p-s.foot,s.up);
  p+=s.up*(.012+.02*s.name.w)-sun*(max(h,0.)/max(low,.08));
  illuminate(p,s.air.zw);
  float far=length(cameraPosition-(world*vec4(p-s.sunk,1.)).xyz);
  depth=illumination.r*smoothstep(.05,.2,low)*transmission*smoothstep(1.6*smallest,2.6*smallest,s.name.w/max(far,.01));
  gl_Position=s.size<=0.||depth<=.01?vec4(2.,2.,2.,1.):worldViewProjection*vec4(p-s.sunk,1.);
}
`,
  fragmentSource: `
precision highp float;
${mask}
varying float depth;
uniform vec3 sun;
// Shade takes away the sun and leaves the sky. A low sun gives level ground
// little of its light, so its long shades are pale.
void main(){
  retainStone();
  float beam=1.36*max(sun.y,0.);
  // The picture below holds light with a 2.2 power.
  gl_FragColor=vec4(0.,0.,0.,1.-pow(1.-.92*beam/(beam+.25)*depth,1./2.2));
}
`,
}
