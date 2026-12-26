import { canopyGLSL, plantSnowGLSL } from '../light/canopy.ts'
import { splice, before } from '../light/splice.ts'
import { airflowGLSL } from '../particles/airflow.ts'
import { bent, levels, sides, tallest, widest } from './far.ts'
import { natives } from './natives.ts'

// How distant trees are drawn. `limbs` changes the shader of the grown near
// trees so that it draws sprays from the table of branches: same wind, light
// and colour, because it is the same shader. `crowns` changes the shader of
// the distant cards so that one quad finds the crown of its own tree.

export type Source = { vertexSource: string; fragmentSource: string }
/** Metres. Grown trees give way to branches, and those to bodies. */
export const handover = { near: [38, 47], far: [92, 118] } as const
const range = (r: readonly [number, number]) => `${r[0].toFixed(1)},${r[1].toFixed(1)}`
/** Bodies stand side by side in one picture, with a column more to wrap. */
export const tile = { wide: sides + 2, high: levels + 1, across: 56, down: 81 } as const
/** Trees in a row of the table of all records. */
export const across = 1024
export const bodyRoom = tile.across * tile.down

/** Share of the branches that is drawn at a distance. */
const kept = { from: 62, power: 0.75 } as const
/** The second spray of a branch, which fills it out, is given up sooner. */
const doubled = { from: 60, power: 1.9 } as const
export const share = (d: number, second = false) => Math.min(1, ((second ? doubled : kept).from / Math.max(1, d)) ** (second ? doubled : kept).power)

/** Lean of a tree in exhaust and wakes, as a share of its height at the top.
 * One value for the whole tree, so that every form of it leans alike. The
 * steady wind is already in the shaders. */
const pushed =
  airflowGLSL +
  String.raw`
vec2 airPush(vec3 foot,float tall,float seed){
  if(airJets[0].w<=0.&&airWake[0].w<=0.)return vec2(0.);
  // The wash of a landing runs along the ground, below the middle.
  vec3 p=foot+vec3(0.,.25*tall,0.);
  vec3 lean=airBend(airAt(p).xyz-airWind.xyz-airPlace.w*airGust(p),10.+.5*tall);
  // It whips at its own pace, faster when it is small.
  float beat=airWind.w*(26./sqrt(tall))+seed*40.;
  return lean.xz*.24*(1.+.3*sin(beat)+.14*sin(beat*2.3+1.));
}
`

/** Grown trees that lean in exhaust and carry snow or dust. Goes around the
 * shader of the near trees, and so also reaches those made of branches. */
export function burden({ vertexSource, fragmentSource }: Source): Source {
  return {
    vertexSource: splice(vertexSource, [
      before('void main(){', pushed + 'varying vec3 ladenAt,ladenEye;\n'),
      ['h*h*direction*bend;', 'h*h*(direction*bend+airPush((world*vec4(p,1.)).xyz,origin.w,seed));'],
      ['  pLocal=p;', '  pLocal=p;ladenAt=(world*vec4(p,1.)).xyz;ladenEye=eye;'],
    ]),
    fragmentSource: splice(fragmentSource, [
      before('\nvarying vec4 organ;', '\n' + canopyGLSL + plantSnowGLSL + 'varying vec3 ladenAt,ladenEye;'),
      [
        'gSun=illumination.r*bough.x;',
        `{
  bool leafy=scale.x>.5;
  vec3 up=leafy?normalize(n*(dot(n,ladenEye)<0.?-1.:1.)*vec3(1.,.7,1.)+vec3(0.,.12,0.)):n;
  float hold=leafy?(scale.y<2.5?.62:.4):.3;
  if(laden.x+laden.y>.002&&snowPlant(ladenAt,up,leafy?.4+.6*scale.w:0.,hold,.6*sat(1.-bough.y),gTone,gRough,gN)>.6)gKind=1.;
 }
 gSun=illumination.r*bough.x;`,
      ],
    ]),
  }
}

const table = String.raw`
uniform highp usampler2D limbs;
float part(uint w,int at,int bits,float low,float high){return low+(high-low)*float((w>>uint(at))&((1u<<uint(bits))-1u))/float((1<<bits)-1);}
attribute float plot;varying vec2 turns;
vec3 position,treeNormal;vec4 trait,own;
// corner: branch, card, row, side.
void limb(int row,float height,vec3 toEye,float d,float leaf,bool broad){
  int i=int(corner.x);
  uvec4 first=texelFetch(limbs,ivec2(0,row),0);
  int count=int(first.w);
  position=vec3(0.);treeNormal=vec3(0.,1.,0.);trait=vec4(0.);own=vec4(0.);
  // Fewer and wider sprays further off. Each closes before it is dropped.
  float keep=float(count)*min(1.,pow(${kept.from.toFixed(1)}/d,${kept.power.toFixed(2)}));
  if(i==0){
    if(corner.y>.5)return;
    vec2 mid=vec2(part(first.x,0,10,-.25,.25),part(first.x,10,10,-.25,.25)),top=vec2(part(first.y,0,10,-.25,.25),part(first.y,10,10,-.25,.25));
    float h=part(first.y,20,10,.5,1.2),t=corner.z,r=part(first.z,0,16,0.,.05);
    vec2 bow=2.*mid-.5*top;
    vec3 side=normalize(vec3(toEye.z,0.,-toEye.x)+vec3(1e-5,0.,0.));
    r*=pow(1.-t*.97,.85)*(1.+.5*max(0.,1.-t*11.));
    position=vec3(2.*t*(1.-t)*bow+t*t*top,h*t).xzy+side*r*corner.w;
    treeNormal=normalize(side*corner.w*1.4+toEye);
    trait=vec4(0.,.5,corner.w*.25+.5,t);
    return;
  }
  if(corner.y>.5)keep=float(count)*min(1.,pow(${doubled.from.toFixed(1)}/d,${doubled.power.toFixed(2)}));
  float open=clamp(keep-float(i),0.,1.);
  if(i>=count||open<=0.)return;
  uvec4 w=texelFetch(limbs,ivec2(i,row),0);
  vec3 foot=vec3(part(w.x,0,8,-.125,.125),part(w.x,16,11,0.,1.1),part(w.x,8,8,-.125,.125));
  vec3 span=vec3(part(w.y,0,10,-.75,.75),part(w.y,10,10,-.75,.75),part(w.y,20,10,-.75,.75));
  vec3 bow=vec3(part(w.z,0,7,-.12,.12),part(w.z,7,7,-.12,.12),part(w.z,14,7,-.12,.12));
  float tone=part(w.z,21,6,.3,1.3),t=corner.z,l=length(span);
  bool other=corner.y>.5;
  float roll=other?part(w.z,27,5,.45,2.25):part(w.x,27,5,-1.05,1.05);
  float wide=broad?(other?.85:.95):(other?.42:.72);
  vec3 way=span/max(l,1e-5),flat_=normalize(cross(way,abs(way.y)>.95?vec3(1.,0.,0.):vec3(0.,1.,0.)));
  vec3 across=cos(roll)*flat_+sin(roll)*cross(way,flat_);
  // One spray must do the work of many further off, so it turns to the eye.
  vec3 facing=cross(way,toEye);
  float sine=length(facing);
  facing*=(dot(facing,across)<0.?-1.:1.)/max(sine,1e-4);
  across=normalize(mix(across,facing,.62*smoothstep(48.,125.,d)*sine));
  treeNormal=cross(across,way);
  if(treeNormal.y<0.)treeNormal=-treeNormal;
  float grown=min(1.5,sqrt(float(count)/max(1.,keep)));
  position=foot+span*t+bow*4.*t*(1.-t)+across*corner.w*.5*wide*l*open*grown;
  trait=vec4(1.,tone*(.84+.28*t)/1.604,corner.w*.5+.5,t);
  float organ=broad?leaf*2.:max(leaf*2.6,l*height*.055);
  own.x=float(other?w.w>>16u:w.w&0xFFFFu)/65535.;
  own.z=min(1.,l*height/organ/1023.98);own.w=wide/8.;
}
`

// The spray of spray.ts when its leaves are smaller than a pixel: the share of
// a pixel that each twig covers, from the same draws, so nothing moves when
// one takes over from the other.
const sprayFar = String.raw`
varying vec4 organ;varying vec2 turns;
vec3 leafHue=vec3(1.),leafLean=vec3(0.);
vec4 fate(uint a,uint b){
  uint h=a*0x9E3779B1u^(b+0x7F4A7C15u)*0x85EBCA77u;
  h^=h>>15;h*=0x2C1B3C6Du;h^=h>>12;h*=0x297A2D39u;h^=h>>15;
  uint k=h*0x9E3779B1u;k^=k>>14;
  return vec4(h&0xFFFFu,h>>16,k&0xFFFFu,k>>16)/65535.;
}
void leavesOn(float a,float c,float L,uint key,float N,bool broad,float foot,inout vec4 best){
  float len=1./N,ac=abs(c),half_=len*(broad?.95:.72);
  float soft=max(.1*half_,.5*foot);
  if(a<-.3*len-foot||a>L+len+foot||ac>1.25*len+foot)return;
  vec4 r=fate(key,77u);
  float rag=.16*sin(a*N*2.7+6.*r.y)+.1*sin(a*N*6.1+6.*r.z+c*N*2.);
  rag*=1.-smoothstep(.5,1.6,foot*N);
  float edge=(.8-rag)*half_;
  // Broad leaves hang in bunches with gaps, not in an even strip.
  if(broad){
    float u=a*N*.23+r.w*3.,i=floor(u);
    vec4 one=fate(key,300u+uint(int(i)+9)),two=fate(key,301u+uint(int(i)+9));
    edge*=mix(one.x,two.x,smoothstep(0.,1.,u-i))*1.5+.3;
  }
  // A twig thinner than a pixel covers a part of it.
  float in_=clamp((edge+soft-ac)/(2.*soft),0.,1.)*min(1.,2.*edge/(edge+soft))*smoothstep(-.1*len-soft,.1*len+soft,a)*(1.-smoothstep(L+.2*len-soft,L+.5*len+soft,a));
  // Leaves that lean each their own way are darker on the whole than flat ones.
  if(in_>best.a)best=vec4((broad?.42:.34)+.24*(r.x-.5)+.5*rag,1.,0.,in_);
}
vec4 twigAt(vec2 uv,float species){
  uint key=uint(organ.x*65535.+.5);
  float N=max(2.,organ.z*1023.98),W=organ.w*8.;
  bool broad=species>2.5;
  vec4 r=fate(key,1u);
  vec2 p=vec2((uv.x-.5)*W,uv.y);
  p.x+=.035*sin(uv.y*(4.+3.*r.x)+6.28*r.y)*uv.y;
  float foot=max(length(dFdx(uv*vec2(W,1.))),length(dFdy(uv*vec2(W,1.))));
  vec4 best=vec4(0.);
  float T=broad?5.+floor(3.*r.z):8.+floor(5.*r.z),phi=broad?.85:.92;
  leavesOn(p.y,p.x,.97,key,N,broad,foot,best);
  float x=abs(p.x),i0=floor((p.y-x/tan(phi))*T);
  int s=p.x>0.?1:0;
  float sum=0.;
  for(int k=-1;k<=1;k++){
    float i=i0+float(k);
    if(i<0.||i>=T)continue;
    vec4 h=fate(key,uint(int(i)*2+s+16));
    if(h.w<.07)continue;
    float y0=(i+.15+.7*h.x)/T,ph=phi*(1.15-.35*y0)+.35*(h.y-.5);
    float L=.47*W/sin(phi)*pow(1.-y0,.55)*smoothstep(-.25,.3,y0)*(.62+.5*h.z);
    vec2 o=vec2(p.y-y0,x),d=vec2(cos(ph),sin(ph));
    float a=dot(o,d),c=o.x*d.y-o.y*d.x;
    c+=.05*L*sin(a/L*3.+6.*h.w);
    vec4 one=vec4(0.);
    leavesOn(a,c,L,key+uint(int(i)*2+s+1)*7919u,N,broad,foot,one);
    sum+=one.a;
    if(one.a>best.a)best=one;
  }
  best.a=max(best.a,min(1.,sum));
  return best;
}
`

/** Shader of the grown near trees in, shader of trees made of branches out. */
export function limbs({ vertexSource, fragmentSource }: Source): Source {
  const from = fragmentSource.indexOf('\nvarying vec4 organ;'),
    to = fragmentSource.indexOf('void main(){', from)
  if (from < 0 || to < 0) throw Error('Shader of the grown trees changed')
  return {
    vertexSource: splice(vertexSource, [
      ['attribute vec3 position,treeNormal;', 'attribute vec4 corner;' + table],
      ['attribute vec4 trait;', ''],
      ['attribute vec4 own;', ''],
      ['int slot=int(own.y*65535.+.5);', 'int slot=int(plot+.5);'],
      [
        'organ=own;',
        `vec3 stood=cameraPosition-(world*vec4(landPoint(origin.xyz),1.)).xyz;
  limb(slot,origin.w,normalize(stood),length(stood),form.y,detail.w>2.5);
  organ=own;`,
      ],
      ['shown=species<3.5&&origin.w>=4.5?1.-smoothstep(38.,47.,d):grow;', `turns=vec2(1.-smoothstep(${range(handover.near)},d),1.-smoothstep(${range(handover.far)},d));grow=shown=turns.x<1.&&turns.y>0.?1.:0.;`],
    ]),
    fragmentSource: splice(fragmentSource.slice(0, from) + sprayFar + fragmentSource.slice(to), [
      // The other side of the same grain as in the grown tree and in the body,
      // so that each pixel shows exactly one of them.
      ['if(grainAt(gl_FragCoord.xy,prevailing.z)>=shown)discard;', 'float grain_=grainAt(gl_FragCoord.xy,prevailing.z);if(grain_<turns.x||grain_>=turns.y)discard;'],
    ]),
  }
}

const crown =
  canopyGLSL +
  plantSnowGLSL +
  String.raw`
uniform sampler2D bodies,habits;
varying vec4 crownOwn,crownAxis;varying float underneath,crownTrunk,crownTall;varying vec3 ladenAt;
vec2 axisAt(float h){return 2.*h*(1.-h)*crownAxis.xy+h*h*(crownAxis.zw+crownOwn.zw);}
// Smooth noise from integers, -1 to 1.
float seedAt(ivec2 p,uint k){
  uint h=uint(p.x)*0x9E3779B1u^uint(p.y)*0x85EBCA77u^k*0xC2B2AE3Du;
  h^=h>>15;h*=0x2C1B3C6Du;h^=h>>12;h*=0x297A2D39u;h^=h>>15;
  return float(h>>8)/8388607.5-1.;
}
float lumps(vec2 p,int turnAt,uint k){
  vec2 i=floor(p),f=p-i;f*=f*(3.-2.*f);
  ivec2 a=ivec2(i),b=a+1;
  a.x=(a.x%turnAt+turnAt)%turnAt;b.x=(b.x%turnAt+turnAt)%turnAt;
  return mix(mix(seedAt(a,k),seedAt(ivec2(b.x,a.y),k),f.x),mix(seedAt(ivec2(a.x,b.y),k),seedAt(b,k),f.x),f.y);
}
float lumps3(vec3 p,uint k){
  vec3 i=floor(p),f=p-i;f*=f*(3.-2.*f);
  ivec2 a=ivec2(i.xz);
  uint low=k+uint(int(i.y))*0x6C8E9CF5u,high=low+0x6C8E9CF5u;
  vec4 u=vec4(seedAt(a,low),seedAt(a+ivec2(1,0),low),seedAt(a+ivec2(0,1),low),seedAt(a+1,low));
  vec4 v=vec4(seedAt(a,high),seedAt(a+ivec2(1,0),high),seedAt(a+ivec2(0,1),high),seedAt(a+1,high));
  u=mix(u,v,f.y);
  return mix(mix(u.x,u.y,f.x),mix(u.z,u.w,f.x),f.z);
}
uint crownKey;float crownFoot,crownFine;
// How far the crown reaches at a height on one side, and how full it is.
vec2 crownAtSide(float turn_,float h){
  float own=crownOwn.x,foot_=smoothstep(.0,.05,h)*(1.-smoothstep(${(tallest - 0.09).toFixed(3)},${tallest.toFixed(3)},h));
  if(own>.5){
    // Interpolation may leave a whole number just below itself.
    float slot=floor(own-.5);
    vec2 cell=vec2(mod(slot,${tile.across}.),floor(slot/${tile.across}.))*vec2(${tile.wide}.,${tile.high}.);
    vec2 at=vec2(1.+fract(turn_)*${sides}.,clamp(h*${(levels / tallest).toFixed(4)},.5,${levels}.-.5));
    vec2 r=textureLod(bodies,(cell+at)/vec2(${tile.across * tile.wide}.,${tile.down * tile.high}.),0.).rg;
    return vec2(r.x*${widest}*foot_,r.y);
  }
  vec3 mean=textureLod(habits,vec2((floor(crownForm.y+.5)+.5)/${natives.length}.,h*${(1 / tallest).toFixed(5)}),0.).rgb;
  float whorl=lumps(vec2(turn_*3.,h*5.),3,crownKey+9u)*.5;
  if(crownFoot<.07)whorl+=lumps(vec2(turn_*8.,h*17.),8,crownKey)*.95;
  return vec2(mean.x*${widest}*crownForm.x*max(.15,1.+min(1.,mean.y)*whorl)*foot_,mean.z);
}
// Boughs lie over each other as shelves: each reaches furthest at its lower
// edge and leaves a gap below it. Broad crowns are heaps of leaves instead.
float crownRag(float turn_,float h){
  if(crownForm.y<2.5){
    float tier=h*(15.+4.*crownForm.x)+2.3*lumps(vec2(turn_*9.,h*9.),9,crownKey+5u),f=fract(tier);
    float drop=smoothstep(0.,.18,f)*(1.-f);
    return crownFine*(1.5*drop-.62+.55*lumps(vec2(turn_*13.,floor(tier)*5.3+.5),13,crownKey+31u));
  }
  return crownFine*.75*lumps(vec2(turn_*13.,h*15.),13,crownKey+31u);
}
// Sprays and twigs that stand out of the crown or leave a gap, -1 to 1. Solid
// in space, so that they look alike from every side. Each size is left out
// before it is smaller than a pixel.
float tufts(vec3 p){
  float flat_=crownForm.y<2.5?1.7:1.1,sum=.62*lumps3(p*vec3(27.,27.*flat_,27.),crownKey+77u);
  float close_=1.-smoothstep(.006,.016,crownFoot);
  if(close_>0.)sum+=close_*.55*lumps3(p*vec3(71.,71.*flat_,71.),crownKey+151u);
  return crownFine*sum;
}
vec3 crownSpot(vec3 q,vec3 dir,float t){vec3 p=q+dir*t;p.xz-=axisAt(p.y);return p;}
float turnOf(vec3 p){return atan(p.z,p.x)*.159154943;}
void pose(){
  float grain=grainAt(gl_FragCoord.xy,prevailing.z),other=fract(grain*7.31+.37),third=fract(grain*13.7+.71);
  // A tree made of branches stands here nearer by.
  if(grain<1.-(crownOwn.y>.5?smoothstep(${range(handover.far)},crownAt.z):smoothstep(${range(handover.near)},crownAt.z)))discard;
  vec3 right=normalize(vec3(lookAt.z,0.,-lookAt.x)+vec3(1e-5,0.,0.)),up=cross(lookAt,right),dir=-lookAt;
  vec3 q=vec3(0.,.5,0.)+right*crownAt.x+up*crownAt.y;
  crownKey=uint(crownForm.w+.5)*40503u;
  crownFoot=max(length(dFdx(crownAt.xy)),length(dFdy(crownAt.xy)));
  crownFine=1.-smoothstep(.012,.04,crownFoot);
  bool conifer=crownForm.y<2.5;
  // Most pixels of a card miss the crown or lie well inside it, and thousands
  // of cards overlap. So one look decides, where the line of sight lies deepest
  // in a plain cone (conifers) or a plain ellipsoid (broad crowns). Seen from
  // the side that is where it passes closest to the stem.
  float t0=-3.,t1=3.;
  if(abs(dir.y)>1e-3){float u=(.02-q.y)/dir.y,v=(${tallest.toFixed(2)}-q.y)/dir.y;t0=min(u,v);t1=max(u,v);}
  float level_=max(dot(dir.xz,dir.xz),1e-3);
  vec2 aside=q.xz-axisAt(clamp(q.y,0.,1.));
  float near_=-dot(aside,dir.xz)/level_,t=near_;
  float bare_=length(aside+dir.xz*near_),bareAt=q.y+dir.y*near_;
  if(conifer){
    float k=-.21*crownForm.x*dir.y;
    t+=k*bare_/sqrt(level_*max(level_-k*k,1e-4));
  }else{
    vec2 a=1./vec2(.27*crownForm.x,.36);a*=a;
    t=-(dot(aside,dir.xz)*a.x+(q.y-.64)*dir.y*a.y)/(level_*a.x+dir.y*dir.y*a.y);
  }
  t=clamp(t,t0,t1);
  vec3 here=crownSpot(q,dir,t);
  float least=length(here.xz),side_=turnOf(here),rag=0.,knot=0.;
  vec2 found=crownAtSide(side_,here.y);
  float best=found.x-least;
  if(crownFine>0.&&abs(best)<.3*found.x+.06){
    // Near the outline its twigs and gaps count.
    rag=crownRag(side_,here.y);knot=tufts(here);
    found.x*=max(.12,1.+.27*rag);
    best=found.x-least+(knot-.12*crownFine)*min(.06,.5*found.x);
  }
  bool in_=best>0.;
  if(in_){
    // Where the line of sight enters: first as if the crown were a cylinder,
    // then along a straight line between outside and inside.
    float along=dot(here.xz,dir.xz)/level_;
    float from=max(t0,t-along-sqrt(max(0.,along*along+(found.x*found.x-least*least)/level_))),f=best;
    for(int i=0;i<2;i++){
      vec3 p=crownSpot(q,dir,from);
      vec2 k=crownAtSide(turnOf(p),p.y);
      float g=k.x-length(p.xz);
      here=p;found=k;
      if(g>=0.||crownFoot>.03)break;
      from=mix(from,t,clamp(-g/(f-g),0.,1.));
    }
    if(crownFine>0.){rag=crownRag(turnOf(here),here.y);knot=tufts(here);}
  }
  // The bare stem shows below and between the branches.
  float trunk=crownTrunk*pow(max(0.,1.-bareAt),.85);
  bool stem=!in_&&bareAt>-.01&&bare_<trunk+.5*crownFoot&&third<clamp((trunk+.5*crownFoot-bare_)/crownFoot,0.,1.)*min(1.,2.*trunk/crownFoot);
  if(!stem){
    float cover=smoothstep(-.6*crownFoot,.6*crownFoot,best)*mix(.72,1.,min(1.,found.y*2.));
    if(cover<=third*.98+.01)discard;
  }
  float r=length(here.xz),h=clamp(here.y,0.,1.);
  float out_=clamp(r/max(.02,conifer?crownForm.x*.165:crownForm.x*.27),0.,1.);
  vec3 bulge=normalize(vec3(here.x,(conifer?.16*r+.004:.9*(h-.45)),here.z)+vec3(0.,.001,0.));
  // Shelves: the upper side of a branch faces the sky, and between two it is dark.
  float shelf=clamp(.55*rag+1.2*knot,-1.,1.),deep=clamp(-1.5*knot,0.,1.)*min(1.,found.y*2.);
  gN=stem?lookAt:normalize(bulge+vec3(0.,.34+.5*shelf,0.)+.5*vec3(fract(grain*31.7)-.5,fract(grain*57.3)-.5,fract(grain*83.1)-.5));
  float tone=(.62+.36*out_)*(.98+.34*shelf)*(.72+.42*h)*.9;
  gTone=stem?natural(wood*(.72+.42*h)*(conifer?1.05:.85)):natural(hue*(conifer?.98:1.04)*tone);
  gKind=stem?1.:3.;gRough=stem?.9:.55;
  vec2 body=crownLightAt(here/vec3(1.),sun,reachOf(crownForm.y)*crownForm.x,conifer?1.:0.);
  float shade=underneath*(1.-smoothstep(.08,.72,h));
  if(laden.x+laden.y>.002&&snowPlant(ladenAt+here*crownTall,stem?gN:normalize(vec3(bulge.x,(conifer?-.12:-.2)+.62*shelf+.5*max(0.,lookAt.y),bulge.z)),stem?0.:.7,stem?.3:conifer?.62:.4,.6*sat(1.-body.y),gTone,gRough,gN)>.6)gKind=1.;
  gSun=illumination.r*body.x*(1.-.57*shade)*(1.+.8*shelf);gAo=illumination.g*body.y*(1.-.18*shade)*(1.-.45*deep)*(1.+.45*shelf);
}
`

/** Shader of the distant cards in, shader of one body for each tree out. */
export function crowns({ vertexSource, fragmentSource }: Source): Source {
  const from = fragmentSource.indexOf('\nuniform sampler2D crownTone,crownShape;'),
    to = fragmentSource.indexOf('void main(){', from)
  if (from < 0 || to < 0) throw Error('Shader of the distant cards changed')
  return {
    vertexSource: splice(vertexSource, [
      before('void main(){', pushed + 'varying vec3 ladenAt;uniform sampler2D bodies;varying vec4 crownOwn,crownAxis;varying float underneath,crownTrunk,crownTall;\n'),
      // Which tree this is comes in, so that the order can change every few steps.
      ['attribute vec4 origin,detail;', 'attribute float pick;uniform highp sampler2D records;uniform highp usampler2D plots;vec4 origin,detail;vec2 plot;'],
      ['void main(){', `void main(){
  int pick_=int(pick+.5);ivec2 at_=ivec2(pick_%${across},pick_/${across});
  origin=texelFetch(records,ivec2(at_.x*2,at_.y),0);detail=texelFetch(records,ivec2(at_.x*2+1,at_.y),0);plot=vec2(texelFetch(plots,at_,0).rg);
  crownOwn=crownAxis=vec4(0.);underneath=crownTrunk=crownTall=0.;ladenAt=vec3(0.);`],
      ['float H=layer<.5&&range>32.?origin.w:0.;', `float H=layer<.5&&range>(plot.y>.5?${handover.far[0].toFixed(1)}:32.)?origin.w:0.;`],
      [
        'p=middle+H*(right*position.x*0.60*full+up*(position.y-.5)*1.20);',
        `float reach=min(${(widest * 1.08).toFixed(3)},reachOf(kind)*full*1.62+.03);
    // Half the width of the card at the foot and at the top.
    vec2 wide_=kind<2.5?vec2(reach,.4*reach):vec2(reach);
    // The same bend as the near trees have at this moment.
    float rhythm=gustPhase(p.xz,prevailing.xy)-.32,h_=.6;
    float wind_=sin(rhythm)+.31*sin(1.26*prevailing.z+h_*9.+seed*13.);
    vec2 bend_=direction*sat(prevailing.w*.091)*(.01+.012*wind_)+airPush((world*vec4(landPoint(origin.xyz),1.)).xyz,origin.w,seed);
    float tall=.5*length(d.xz)+reach*abs(d.y)+(kind<2.5?.03:.11),broad_=reach+length(bend_);
    middle.y=landPoint(origin.xyz).y+.478*origin.w;
    crownOwn=vec4(plot,bend_);ladenAt=(world*vec4(landPoint(origin.xyz),1.)).xyz;crownTall=origin.w;
    if(plot.x>.5){
      int slot_=int(plot.x)-1;
      ivec2 row_=ivec2((slot_%${tile.across})*${tile.wide},(slot_/${tile.across})*${tile.high}+${levels});
      crownAxis=(vec4(texelFetch(bodies,row_,0).rg,texelFetch(bodies,row_+ivec2(1,0),0).rg)*2.-1.)*${bent};
      crownTrunk=texelFetch(bodies,row_+ivec2(2,0),0).r*.05;
      wide_=texelFetch(bodies,row_+ivec2(3,0),0).rg;reach=max(wide_.x,wide_.y);
      tall=.5*length(d.xz)+reach*abs(d.y)+(kind<2.5?.03:.11);
      broad_=reach+length(bend_)+.7*max(length(crownAxis.zw),length(crownAxis.xy));
    }else{crownAxis.zw=.09*vec2(seed-.5,fract(23.21*seed)-.5);crownTrunk=kind<2.5?.014:.018;}
    // Seen from above, a height shows wider parts from below it.
    wide_=min(vec2(reach),wide_+abs(wide_.x-wide_.y)*reach*2.*abs(d.y))+broad_-reach;
    broad_=mix(wide_.x,wide_.y,position.y);
    p=middle+H*(right*position.x*2.*broad_+up*(position.y*2.-1.)*tall);
    vec2 mask_=crownShade(origin.xz,texture2D(cover,origin.xz/extent+.5).rg);
    underneath=sat(mask_.r+.27*mask_.g);`,
      ],
      ['crownAt=vec3(position.x*2.,position.y*2.-1.,range);', 'crownAt=vec3(position.x*2.*broad_,(position.y*2.-1.)*tall,range);'],
      ['crownForm=vec4(full,kind,2.,6.28318*seed);', 'crownForm=vec4(full,kind,1.,floor(seed*65535.+.5));crownTree=1.;'],
      ['varying vec3 lookAt;\n', 'varying vec3 lookAt;varying float crownTree;\n'],
      ['if(crownForm.z>1.5)hue*=lively(kind,seed);', 'if(crownTree>.5)hue*=lively(kind,seed);'],
    ]),
    fragmentSource: splice(fragmentSource.slice(0, from) + crown + fragmentSource.slice(to), [
      ['varying vec3 lookAt;\n', 'varying vec3 lookAt;varying float crownTree;\n'],
      ['if(crownForm.z>1.5){pose();', 'if(crownTree>.5){pose();'],
    ]),
  }
}
