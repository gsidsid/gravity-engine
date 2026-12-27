import { canopyGLSL, plantSnowGLSL } from '../light/canopy.ts'
import { splice, spliced, before } from '../light/splice.ts'
import { airflowGLSL } from '../particles/airflow.ts'
import { bent, highest, levels, loose, sides, tallest, widest } from './far.ts'
import { smooth } from './exact.ts'
import { kindsGLSL } from './kinds.ts'
import { natives, organs } from './natives.ts'
import { cuts, skinned } from './spray.ts'

// How distant trees are drawn. `limbs` changes the shader of the grown near
// trees so that it draws sprays from the table of branches: same wind, light
// and colour, because it is the same shader. `crowns` changes the shader of
// the distant cards so that one quad finds the crown of its own tree.

export type Source = { vertexSource: string; fragmentSource: string }
/** Metres. Grown trees give way to branches, and those to bodies. Plants with
 * few large leaves are open, which a body can't show until they are small. */
export const handover = { near: [38, 47], far: [92, 118], open: [250, 330] } as const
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
/** The same for bunches of small leaves, as on bamboo. Beyond 100 m each turns
 * to the eye, and one card does. */
const bunched = { from: 62, power: 0.75, second: [50, 100] } as const
export const bunches = (d: number, second = false) =>
  second
    ? 1 - smooth((d - bunched.second[0]) / (bunched.second[1] - bunched.second[0]))
    : Math.min(1, (bunched.from / Math.max(1, d)) ** bunched.power)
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
export const burden = spliced(({ vertexSource, fragmentSource }) => {
  return {
    vertexSource: splice(vertexSource, [
      before('void main(){', pushed + 'varying vec3 ladenAt,ladenEye;\n'),
      ['h*h*direction*bend;', 'h*h*(direction*bend+habit.z*airPush((world*vec4(p,1.)).xyz,origin.w,seed));'],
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
})

// What only the distant forms need to know of a kind: what a leaf of its own
// shows, 1 where stems are green, width of the leaves in a bunch per length,
// where fewer are drawn than grow.
const kindFar = `const vec3 kindFar[${natives.length}]=vec3[${natives.length}](${natives
  .map(({ leaf, genome: g }) => `vec3(${leaf === organs.fan ? '2.' : '1.'},${g.swell > 0.5 || g.wood < 0.3 || g.joint > 0.5 ? '1.' : '0.'},${(g.slim * (g.holds < 0.5 ? 2 : 1)).toFixed(4)})`)
  .join(',')});\n`
const table = String.raw`
uniform highp usampler2D limbs;
float part(uint w,int at,int bits,float low,float high){return low+(high-low)*float((w>>uint(at))&((1u<<uint(bits))-1u))/float((1<<bits)-1);}
attribute float plot;varying vec2 turns;
vec3 position,treeNormal;vec4 trait,own;
// corner: branch, card, row, side.
void limb(int row,float height,vec3 toEye,float d,float leaf,bool broad,float form_,float give_,vec3 of){
  int i=int(corner.x);
  uvec4 first=texelFetch(limbs,ivec2(0,row),0);
  int count=int(first.w&0xFFFFu),stems=int(first.w>>16u);
  // Told in pieces, with wider ranges and a use for each piece.
  bool told=form_<-.5,green=told&&of.y>.5;
  position=vec3(0.);treeNormal=vec3(0.,1.,0.);trait=vec4(0.);own=vec4(0.);
  // Fewer and wider sprays further off. Each closes before it is dropped. Large
  // leaves and stems all stay: the shape of a palm is made of them.
  float keep=told?float(count):float(count)*min(1.,pow(${kept.from.toFixed(1)}/d,${kept.power.toFixed(2)}));
  if(i==0){
    if(corner.y>.5)return;
    vec2 mid=vec2(part(first.x,0,10,-.25,.25),part(first.x,10,10,-.25,.25)),top=vec2(part(first.y,0,10,-.25,.25),part(first.y,10,10,-.25,.25));
    float h=part(first.y,20,10,.5,1.2),t=corner.z,r=part(first.z,0,16,0.,${loose.radius.toFixed(3)});
    vec2 bow=2.*mid-.5*top;
    vec3 side=normalize(vec3(toEye.z,0.,-toEye.x)+vec3(1e-5,0.,0.));
    r*=(told?give_<.5?mix(1.,.8,t):mix(1.,.55,t):pow(1.-t*.97,.85))*(give_<.5?1.:1.+.5*max(0.,1.-t*11.));
    position=vec3(2.*t*(1.-t)*bow+t*t*top,h*t).xzy+side*r*corner.w;
    treeNormal=normalize(side*corner.w*1.4+toEye);
    trait=vec4(green?4./255.:0.,.5,corner.w*.25+.5,t);
    if(green)own.z=give_<.5?leaf/1023.98:0.;
    return;
  }
  if(corner.y>.5&&!told)keep=float(count)*min(1.,pow(${doubled.from.toFixed(1)}/d,${doubled.power.toFixed(2)}));
  uvec4 w=texelFetch(limbs,ivec2(i,row),0);
  float all_=float(count),kept_=keep;
  if(told&&i>stems&&(w.w>>30u)==0u){
    all_=float(count-1-stems);
    kept_=all_*(corner.y>.5?1.-smoothstep(${bunched.second[0].toFixed(1)},${bunched.second[1].toFixed(1)},d):min(1.,pow(${bunched.from.toFixed(1)}/d,${bunched.power.toFixed(2)})));
    keep=float(stems+1)+kept_;
  }
  float open=i<=stems?1.:clamp(keep-float(i),0.,1.);
  if(i>=count||open<=0.)return;
  vec3 foot=vec3(part(w.x,0,8,-.125,.125),part(w.x,16,11,0.,1.1),part(w.x,8,8,-.125,.125));
  vec3 span=vec3(part(w.y,0,10,-1.,1.),part(w.y,10,10,-1.,1.),part(w.y,20,10,-1.,1.));
  vec3 bow=vec3(part(w.z,0,7,-.12,.12),part(w.z,7,7,-.12,.12),part(w.z,14,7,-.12,.12));
  float tone=part(w.z,21,6,.3,1.3),t=corner.z,l=length(span);
  bool other=corner.y>.5;
  float across_=0.;int show_=0;
  if(told){
    foot=vec3(part(w.x,0,8,-${loose.foot.toFixed(3)},${loose.foot.toFixed(3)}),part(w.x,16,11,0.,${loose.high.toFixed(1)}),part(w.x,8,8,-${loose.foot.toFixed(3)},${loose.foot.toFixed(3)}));
    span*=${loose.span.toFixed(3)};bow*=${loose.bow.toFixed(3)}/.12;l=length(span);
    show_=int(w.w>>30u);
    if(show_==2){
      // A stem: a strip that faces the eye, round by its normals.
      if(other)return;
      float r=part(w.w,16,12,0.,${loose.radius.toFixed(3)})*(give_<.5?mix(1.,.75,t*t*t):mix(1.,.5,t));
      vec3 way=normalize(span),side=normalize(cross(way,toEye)+vec3(1e-5,0.,0.));
      position=foot+span*t+bow*4.*t*(1.-t)+side*corner.w*r;
      treeNormal=normalize(side*corner.w*1.4+toEye);
      trait=vec4(green?4./255.:0.,tone/1.604,corner.w*.25+.5,t);
      if(green)own.z=give_<.5?leaf/1023.98:0.;
      return;
    }
    // Leaves with leaflets hang them down on both sides, seen edge on.
    if(other&&show_==1&&of.x>1.5)return;
    across_=part(w.w,16,12,0.,${loose.wide.toFixed(3)})*(other&&show_==1?.55:1.);
  }
  float roll=other?part(w.z,27,5,.45,2.25):part(w.x,27,5,told?-${loose.roll.toFixed(2)}:-1.05,told?${loose.roll.toFixed(2)}:1.05);
  float wide=told?across_:broad?(other?.85:.95):(other?.42:.72);
  vec3 way=span/max(l,1e-5),flat_=normalize(cross(way,abs(way.y)>.95?vec3(1.,0.,0.):vec3(0.,1.,0.)));
  vec3 across=cos(roll)*flat_+sin(roll)*cross(way,flat_);
  // One spray must do the work of many further off, so it turns to the eye.
  vec3 facing=cross(way,toEye);
  float sine=length(facing);
  facing*=(dot(facing,across)<0.?-1.:1.)/max(sine,1e-4);
  if(show_!=1)across=normalize(mix(across,facing,.62*smoothstep(48.,125.,d)*sine));
  treeNormal=cross(across,way);
  if(treeNormal.y<0.)treeNormal=-treeNormal;
  float grown=min(1.5,sqrt(all_/max(1.,kept_)));
  position=foot+span*t+bow*4.*t*(1.-t)+across*corner.w*.5*wide*l*open*grown;
  trait=vec4(1.,tone*(.84+.28*t)/1.604,corner.w*.5+.5,t);
  float organ=broad?leaf*2.:max(leaf*2.6,l*height*.055);
  own.x=float(other&&!told?w.w>>16u:w.w&0xFFFFu)/65535.;
  own.z=min(1.,l*height/organ/1023.98);own.w=wide/8.;
  if(show_==1){trait.x=(of.x+32.*float((w.w>>28u)&3u))/255.;own.z=leaf/1023.98;}
  // Bunches of small leaves: length of one per length of the bunch.
  else if(told){trait.x=8./255.;own.z=min(1.,leaf/(l*height));}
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
varying float broadLeaved;
vec4 twigAt(vec2 uv,float species){
  uint key=uint(organ.x*65535.+.5);
  float N=max(2.,organ.z*1023.98),W=organ.w*8.;
  bool broad=broadLeaved>.5;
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

// Narrow leaves along a twig or in a rosette at its end, each from its own draw.
const bunch = String.raw`
flat varying float organSlim;
vec4 bunchAt(vec2 uv){
  uint key=uint(organ.x*65535.+.5);
  float W=organ.w*8.,L=organ.z,foot=max(length(dFdx(uv*vec2(W,1.))),length(dFdy(uv*vec2(W,1.))));
  vec2 p=vec2((uv.x-.5)*W,uv.y);
  float light_=.5,sum=0.,most_=0.;
  for(int i=0;i<13;i++){
    vec4 h=fate(key,uint(i)+400u);
    float y0=(float(i)+h.x)/13.*max(.08,1.-.8*L),a=(i%2==0?1.:-1.)*(.15+1.25*h.y)*(1.-.6*y0),l=L*(.7+.45*h.z);
    vec2 o=p-vec2(0.,y0),d=vec2(sin(a),cos(a));
    float t=dot(o,d)/l,w=organSlim*l*.5;
    if(t<-.05||t>1.05)continue;
    float half_=w*min(1.,.35+3.*t)*sqrt(max(0.,1.04-t)),soft=.5*foot+1e-4;
    float in_=clamp((half_+soft-abs(o.x*d.y-o.y*d.x))/(2.*soft),0.,1.)*min(1.,2.*half_/(half_+soft));
    sum+=in_;
    if(in_>most_){most_=in_;light_=.15+.13*h.w;}
  }
  // The twig itself.
  sum=max(sum,(1.-smoothstep(0.,.5*foot+.006,abs(p.x)))*step(p.y,1.-.6*L)*.8);
  return vec4(light_,1.,0.,min(1.,sum));
}
`

/** Shader of the grown near trees in, shader of trees made of branches out. */
export const limbs = spliced(({ vertexSource, fragmentSource }) => {
  const from = fragmentSource.indexOf('\nvarying vec4 organ;'),
    to = fragmentSource.indexOf('void main(){', from)
  if (from < 0 || to < 0) throw Error('Shader of the grown trees changed')
  return {
    vertexSource: splice(vertexSource, [
      ['attribute vec3 position,treeNormal;', 'attribute vec4 corner;' + table],
      ['attribute vec4 trait;', ''],
      ['attribute vec4 own;', ''],
      ['int slot=int(own.y*65535.+.5);', 'int slot=int(plot+.5)&32767;'],
      [
        'organ=own;',
        `vec3 stood=cameraPosition-(world*vec4(landPoint(origin.xyz),1.)).xyz;
  float standing=max(.001,length(stood));
  limb(slot,origin.w,stood/standing,standing,form.y,kindBroad(detail.w),kindForm[kindAt(detail.w)].y,kindForm[kindAt(detail.w)].z,kindFar[kindAt(detail.w)]);organSlim=kindFar[kindAt(detail.w)].z;
  organ=own;`,
      ],
      ['void main(){', kindFar + 'flat varying float organSlim;void main(){'],
      ['organTint(code,species,seed)', 'organTint(code>7.5&&code<8.5?0.:code,species,seed)'],
      ['shown=tall?1.-smoothstep(38.,47.,d):genes?1.-smoothstep(.75*near_,near_,d):grow;', `turns=vec2(plot>32767.?1.-smoothstep(${range(handover.near)},d):0.,tall&&habit.y<-.5?1.-smoothstep(${range(handover.open)},d):1.-smoothstep(${range(handover.far)},d));grow=shown=turns.x<1.&&turns.y>0.?1.:0.;`],
    ]),
    fragmentSource: splice(fragmentSource.slice(0, from) + sprayFar + 'flat varying vec4 organCut;\n' + cuts.replace('vec4 organAt(', bunch + 'vec4 organAt(').replace('if(organKind<.5)', 'if(organKind>7.5)return bunchAt(uv);\n  if(organKind<.5)') + 'flat varying vec4 organRind;float barkDepth=0.;\n' + fragmentSource.slice(to), [
      // Plates of bark are smaller than a pixel here: their mean, as in `rind`.
      [skinned, 'variation*=1.-.4*organRind.x*organRind.y;'],
      // Bunches stand for the leaves of spray.ts that are too small and many.
      // The other side of the same grain as in the grown tree and in the body,
      // so that each pixel shows exactly one of them.
      ['if(grainAt(gl_FragCoord.xy,prevailing.z)>=shown)discard;', 'float grain_=grainAt(gl_FragCoord.xy,prevailing.z);if(grain_<turns.x||grain_>=turns.y)discard;'],
    ]),
  }
})

const crown =
  canopyGLSL +
  plantSnowGLSL +
  String.raw`
uniform sampler2D bodies,habits;
varying vec4 crownOwn,crownAxis;varying float underneath,crownTrunk,crownTall;varying vec3 neighbours;varying vec3 ladenAt;
// Needles or leaves; a cone, a ball or neither; reach; 0 old kind, 1 grown, 2 with a green stem.
varying vec4 crownKind;
// Height of the highest leaf, of the middle of the card, and fronds around the top.
varying vec3 crownSpan;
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
uint crownKey;float crownFoot,crownFine,crownMass;
// How far the crown reaches at a height on one side, and how full it is.
vec2 crownAtSide(float turn_,float h){
  float own=crownOwn.x;vec2 r;
  if(own>.5){
    // Interpolation may leave a whole number just below itself.
    float slot=floor(own-.5);
    vec2 cell=vec2(mod(slot,${tile.across}.),floor(slot/${tile.across}.))*vec2(${tile.wide}.,${tile.high}.);
    vec2 at=vec2(1.+fract(turn_)*${sides}.,clamp(h/crownSpan.x*${levels}.,.5,${levels}.-.5));
    r=textureLod(bodies,(cell+at)/vec2(${tile.across * tile.wide}.,${tile.down * tile.high}.),0.).rg;
    r.x*=${widest};
  }else{
    vec3 mean=textureLod(habits,vec2((floor(crownForm.y+.5)+.5)/${natives.length}.,h/crownSpan.x),0.).rgb;
    float whorl=lumps(vec2(turn_*3.,h*5.),3,crownKey+9u)*.5;
    if(crownFoot<.07)whorl+=lumps(vec2(turn_*8.,h*17.),8,crownKey)*.95;
    r=vec2(mean.x*${widest}*crownForm.x*max(.15,1.+min(1.,mean.y)*whorl),mean.z);
  }
  // Long leaves spread from the stem, and the gaps between them widen outwards.
  if(crownSpan.z>.5){
    float off=abs(fract(turn_*crownSpan.z+1.1*h+.3*lumps(vec2(turn_*5.,h*7.),5,crownKey+3u))*2.-1.);
    r.x*=mix(1.,.45,off*sqrt(off));
  }
  return vec2(r.x*smoothstep(.0,.05,h)*(1.-smoothstep(crownSpan.x-.09,crownSpan.x,h)),r.y);
}
// Boughs lie over each other as shelves: each reaches furthest at its lower
// edge and leaves a gap below it. Broad crowns are heaps of leaves instead.
float crownRag(float turn_,float h){
  if(crownKind.x>.5){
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
  float flat_=crownKind.x>.5?1.7:1.1,sum=.62*lumps3(p*vec3(27.,27.*flat_,27.),crownKey+77u);
  float close_=1.-smoothstep(.006,.016,crownFoot);
  if(close_>0.)sum+=close_*.55*lumps3(p*vec3(71.,71.*flat_,71.),crownKey+151u);
  return crownFine*sum;
}
// The leaves of one bough stand together as a rounded heap, with a dark gap
// between it and the next. Gives how the surface leans there, around the stem
// and up, and how far out it lies, 0 in a gap and 1 on top of a heap.
vec3 heaps(float turn_,float h){
  float wide_=max(.12,(crownKind.w>.5?crownKind.z:.27)*crownForm.x);
  vec2 p=vec2(turn_*7.,h*1.25/wide_),i=floor(p-.5);
  float near_=9.;vec2 lean=vec2(0.);
  for(int n=0;n<4;n++){
    vec2 c=i+vec2(n&1,n>>1);
    ivec2 a=ivec2(int(mod(c.x,7.)),int(c.y));
    vec2 seed=vec2(seedAt(a,crownKey+211u),seedAt(a,crownKey+307u));
    vec2 off=p-c-.5-.3*seed;
    float d=dot(off,off)*(1.1+.35*seed.x);
    if(d<near_){near_=d;lean=off;}
  }
  return crownMass*vec3(lean*1.5,1.-min(1.,1.9*near_));
}
float turnOf(vec3 p){return atan(p.z,p.x)*.159154943;}
// How thin the boughs are spread, 0 to 1.
float thin(vec2 found){return clamp(1.15-.24*found.y/max(.02,found.x),0.,1.);}
// Boughs that rise outwards one above the other, -1 to 1.
float sprays(vec3 p){
  float turn_=turnOf(p);
  return 1.5*lumps(vec2(turn_*9.,(p.y-.55*length(p.xz))*24.+3.*lumps(vec2(turn_*5.,p.y*5.),5,crownKey+401u)),9,crownKey+433u);
}
vec3 crownSpot(vec3 q,vec3 dir,float t){vec3 p=q+dir*t;p.xz-=axisAt(p.y);return p;}
void pose(){
  float grain=grainAt(gl_FragCoord.xy,prevailing.z),other=fract(grain*7.31+.37),third=fract(grain*13.7+.71);
  // Only yield a pixel to a form that is actually drawn in this view.
  float visible_=crownOwn.y<.5?1.:crownOwn.y>1.5?smoothstep(${range(handover.near)},crownAt.z):
    crownKind.y<-.5?smoothstep(${range(handover.open)},crownAt.z):smoothstep(${range(handover.far)},crownAt.z);
  if(grain<1.-visible_)discard;
  vec3 right=normalize(vec3(lookAt.z,0.,-lookAt.x)+vec3(1e-5,0.,0.)),up=cross(lookAt,right),dir=-lookAt;
  vec3 q=vec3(0.,crownSpan.y,0.)+right*crownAt.x+up*crownAt.y;
  crownKey=uint(crownForm.w+.5)*40503u;
  crownFoot=max(1e-6,max(length(dFdx(crownAt.xy)),length(dFdy(crownAt.xy))));
  crownFine=1.-smoothstep(.012,.04,crownFoot);
  bool conifer=crownKind.x>.5,cone=crownKind.y>.5,told=crownKind.y<-.5,genes=crownKind.w>.5;
  crownMass=conifer||cone||told||crownSpan.z>.5?0.:1.-smoothstep(.02,.05,crownFoot);
  // Most pixels of a card miss the crown or lie well inside it, and thousands
  // of cards overlap. So one look decides, where the line of sight lies deepest
  // in a plain cone or a plain ellipsoid. Seen from the side that is
  // where it passes closest to the stem.
  float t0=-3.,t1=3.;
  if(abs(dir.y)>1e-3){float u=(.02-q.y)/dir.y,v=(crownSpan.x-q.y)/dir.y;t0=min(u,v);t1=max(u,v);}
  float level_=max(dot(dir.xz,dir.xz),1e-3);
  vec2 aside=q.xz-axisAt(clamp(q.y,0.,1.));
  float near_=-dot(aside,dir.xz)/level_,t=near_;
  float bare_=length(aside+dir.xz*near_),bareAt=q.y+dir.y*near_;
  if(cone){
    float k=-.21*crownForm.x*dir.y;
    t+=k*bare_/sqrt(level_*max(level_-k*k,1e-4));
  }else{
    vec2 a=1./vec2((genes?crownKind.z:.27)*crownForm.x,.36*crownSpan.x);a*=a;
    t=-(dot(aside,dir.xz)*a.x+(q.y-.62*crownSpan.x)*dir.y*a.y)/(level_*a.x+dir.y*dir.y*a.y);
  }
  t=clamp(t,t0,t1);
  vec3 here=crownSpot(q,dir,t);
  float least=length(here.xz),side_=turnOf(here),rag=0.,knot=0.;
  vec3 heap=vec3(0.);
  // Heaps and sprays are looked up once for a pixel, at the rim or where the
  // line of sight enters.
  bool leafy=!told&&!conifer&&!cone,heaped=false,sprayed=false;float spray=0.;
  vec2 found=crownAtSide(side_,here.y);
  float best=found.x-least;
  if(crownFine>0.&&abs(best)<.3*found.x+.06){
    // Near the outline its twigs and gaps count.
    rag=crownRag(side_,here.y);knot=tufts(here);
    found.x*=max(.12,1.+.27*rag);
    best=found.x-least+(knot-.12*crownFine)*min(.06,.5*found.x);
  }
  if(crownMass>0.&&abs(best)<.3*found.x+.02){heap=heaps(side_,here.y);heaped=true;best+=found.x*.42*(heap.z-.55*crownMass);}
  if(leafy&&crownFine>0.&&abs(best)<.6*found.x&&thin(found)>0.){spray=sprays(here);sprayed=true;best-=.45*thin(found)*crownFine*found.x*(.5-.5*spray);}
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
    if(crownMass>0.&&!heaped)heap=heaps(turnOf(here),here.y);
  }
  float sparse=leafy?thin(found):0.;
  // The bare stem shows below and between the branches.
  float trunk=crownTrunk*(told?(bareAt<.97?1.-.3*bareAt:0.):pow(max(0.,1.-bareAt),.85));
  bool stem=!in_&&bareAt>-.01&&bare_<trunk+.5*crownFoot&&third<clamp((trunk+.5*crownFoot-bare_)/crownFoot,0.,1.)*min(1.,2.*trunk/crownFoot);
  if(!stem){
    float cover=smoothstep(-.6*crownFoot,.6*crownFoot,best)*(told?found.y:mix(.72,1.,min(1.,found.y*2.)));
    // Few boughs that reach far leave gaps to see through.
    if(sparse>0.&&crownFine>0.&&!sprayed)spray=sprays(here);
    if(sparse>0.)cover*=1.-min(.93,1.25*sparse)*(1.-smoothstep(-.16,.16,crownFine*spray+.35*knot+.3*(heap.z-.45*crownMass)+.2-.5*sparse));
    if(cover<=third*.98+.01)discard;
  }
  float r=length(here.xz),h=clamp(here.y,0.,1.);
  float out_=clamp(r/max(.02,cone?crownForm.x*.165:genes?crownForm.x*crownKind.z:crownForm.x*.27),0.,1.);
  vec3 bulge=normalize(vec3(here.x,(cone?.16*r+.004:genes?.5*(h-.4):.9*(h-.45)),here.z)+vec3(0.,.001,0.));
  // Shelves: the upper side of a branch faces the sky, and between two it is dark.
  float shelf=clamp(.55*rag+1.2*knot,-1.,1.),deep=clamp(-1.5*knot,0.,1.)*min(1.,found.y*2.);
  if(stem)crownMass=0.;
  float gap=crownMass*(1.-smoothstep(0.,.55,heap.z));
  if(crownMass>0.){
    vec3 out3=normalize(vec3(here.x,0.,here.z)+vec3(1e-4,0.,0.));
    bulge=normalize(bulge+1.1*(vec3(-out3.z,0.,out3.x)*heap.x+vec3(0.,1.,0.)*heap.y));
  }
  // Any point of the round stem, as it is thinner than a pixel or two.
  float round_=1.9*fract(grain*91.7)-.95;
  gN=stem?right*round_+lookAt*sqrt(1.-round_*round_):normalize(bulge+vec3(0.,.34+.5*shelf,0.)+.5*vec3(fract(grain*31.7)-.5,fract(grain*57.3)-.5,fract(grain*83.1)-.5));
  float tone=(.62+.36*out_)*(.98+.34*shelf)*(.72+.42*h)*.9;
  gTone=stem?(crownKind.w>1.5?hue:wood)*(.72+.42*h)*(genes?1.05:conifer?1.6:1.1):hue*(genes?1.12:conifer?.98:1.04)*tone;
  // Genes give measured colours, the older kinds display colours.
  if(!genes)gTone=natural(gTone);
  gKind=stem?1.:3.;gRough=stem?.9:.55;
  vec2 body=told?vec2(.8+.2*out_,.6+.4*out_):crownLightAt(here/vec3(1.),sun,crownKind.z*crownForm.x,cone?1.:0.);
  float shade=underneath*(1.-smoothstep(.08,.72,h));
  if(laden.x+laden.y>.002&&snowPlant(ladenAt+here*crownTall,stem?gN:normalize(vec3(bulge.x,(conifer?-.12:-.2)+.62*shelf+.5*max(0.,lookAt.y),bulge.z)),stem?0.:.7,stem?.3:told?.85:conifer?.62:.4,.6*sat(1.-body.y),gTone,gRough,gN)>.6)gKind=1.;
  gSun=illumination.r*body.x*(1.-.57*shade)*mix(mix(neighbours.x,neighbours.y,sat((h-.25)/.3)),neighbours.z,sat((h-.55)/.3))*(1.+.8*shelf)*(1.+crownMass*.22-.62*gap);gAo=illumination.g*body.y*(1.-.18*shade)*(1.-.45*deep)*(1.+.45*shelf)*(1.+crownMass*.2-.5*gap);
}
`

/** Shader of the distant cards in, shader of one body for each tree out. */
export const crowns = spliced(({ vertexSource, fragmentSource }) => {
  const from = fragmentSource.indexOf('\nuniform sampler2D crownTone,crownShape;'),
    to = fragmentSource.indexOf('void main(){', from)
  if (from < 0 || to < 0) throw Error('Shader of the distant cards changed')
  return {
    vertexSource: splice(vertexSource, [
      before('void main(){', kindsGLSL + pushed + 'uniform sampler2D habits;varying vec4 crownKind;varying vec3 crownSpan;varying vec3 ladenAt;uniform sampler2D bodies;varying vec4 crownOwn,crownAxis;varying float underneath,crownTrunk,crownTall;varying vec3 neighbours;\n'),
      // Which tree this is comes in, so that the order can change every few steps.
      ['attribute vec4 origin,detail;', 'attribute float pick;uniform highp sampler2D records;uniform highp usampler2D plots;vec4 origin,detail;vec2 plot;'],
      ['void main(){', `void main(){
  int pick_=int(pick+.5);ivec2 at_=ivec2(pick_%${across},pick_/${across});
  origin=texelFetch(records,ivec2(at_.x*2,at_.y),0);detail=texelFetch(records,ivec2(at_.x*2+1,at_.y),0);plot=vec2(texelFetch(plots,at_,0).rg);
  crownTree=0.;crownSpan=vec3(1.);crownKind=crownOwn=crownAxis=vec4(0.);underneath=crownTrunk=crownTall=0.;neighbours=vec3(1.);ladenAt=vec3(0.);`],
      ['bool bankGrass=kind>7.5;', `vec4 habit=kindForm[kindAt(kind)];bool genes=kindGrown(kind),tree_=kindTree(kind,origin.w),bankGrass=false;`],
      ['bankGrass?seed+.1:kind<3.5&&origin.w>=4.5?-1.:0.', 'bankGrass?seed+.1:tree_?-1.:0.'],
      ['if(layer>-.5&&layer<1.5&&kind<3.5&&origin.w>=4.5){', `if(layer>-.5&&layer<1.5&&tree_){
    float full_=.665+.691*fract(72.347*seed),reach_=genes?habit.x:reachOf(kind);
    crownKind=vec4(kindBroad(kind)?0.:1.,genes?habit.y:kind<2.5?1.:0.,reach_,genes?habit.z<.05?2.:1.:0.);
    if(genes){
      // As in organTint, for leaves of middle age.
      hue=kindSere(kindFoliage(kindAt(kind))*(.86+.3*fract(seed*41.7))*mix(vec3(1.),vec3(1.14,1.02,.86),fract(seed*15.33)),kind,seed);
      wood=kindBark[kindAt(kind)]*.78;
    }`],
      // Shrubs get a card, and smaller plants are not seen from this far.
      ['float breadth=kind<2.5?.647:kind<3.5?.784:1.63;', 'if(genes&&!tree_){float to=kindSeen(kind,origin.w);height*=origin.w<.6?0.:smoothstep(.75*to,to,range);}float breadth=genes?2.*habit.x:kind<2.5?.647:kind<3.5?.784:1.63;'],
      ['hue=leafTint(kind,seed);', 'hue=genes?kindSere(kindFoliage(kindAt(kind))*(.86+.3*fract(seed*41.7)),kind,seed):leafTint(kind,seed);'],
      ['wood=barkTint(kind);', 'wood=genes?kindBark[kindAt(kind)]:barkTint(kind);'],
      ['vec2(kind,floor(4.*variety))', 'vec2(genes?4.:kind,floor(4.*variety))'],
      ['float H=layer<.5&&range>32.?origin.w:0.;', `float H=layer<.5&&range>(plot.y<.5?0.:plot.y>1.5?${handover.near[0].toFixed(1)}:crownKind.y<-.5?${handover.open[0].toFixed(1)}:${handover.far[0].toFixed(1)})?height:0.;`],
      [
        'p=middle+H*(right*position.x*0.60*full+up*(position.y-.5)*1.20);',
        `float reach=min(${(widest * 1.08).toFixed(3)},reach_*full_*1.62+(genes?.1:.03));
    // Half the width of the card at the foot and at the top.
    vec2 wide_=crownKind.y>.5?vec2(reach,.4*reach):vec2(reach);
    // The same bend as the near trees have at this moment.
    float rhythm=gustPhase(p.xz,prevailing.xy)-.32,h_=.6;
    float wind_=sin(rhythm)+.31*sin(1.26*prevailing.z+h_*9.+seed*13.);
    vec2 bend_=(genes?habit.z:1.)*(direction*sat(prevailing.w*.091)*(.01+.012*wind_)+airPush((world*vec4(landPoint(origin.xyz),1.)).xyz,origin.w,seed));
    float top_=texelFetch(habits,ivec2(kindAt(kind),0),0).a;
    if(plot.x>.5){int slot_=int(plot.x)-1;top_=texelFetch(bodies,ivec2((slot_%${tile.across})*${tile.wide}+2,(slot_/${tile.across})*${tile.high}+${levels}),0).g;}
    crownSpan=genes?vec3(${tallest}+${(highest - tallest).toFixed(3)}*top_,0.,${natives.map((k, i) => (k.form === 'fronds' ? `kindAt(kind)==${i}` : '')).filter(Boolean).join('||')}?6.+floor(4.*seed):0.):vec3(${tallest},.5,0.);
    if(genes)crownSpan.y=.5*crownSpan.x;
    float tall=crownSpan.y*length(d.xz)+reach*abs(d.y)+(crownKind.y>.5?.03:.11),broad_=reach+length(bend_);
    middle.y=landPoint(origin.xyz).y+(crownSpan.y-.022)*H;
    crownOwn=vec4(plot,bend_);ladenAt=(world*vec4(landPoint(origin.xyz),1.)).xyz;crownTall=origin.w;
    if(plot.x>.5){
      int slot_=int(plot.x)-1;
      ivec2 row_=ivec2((slot_%${tile.across})*${tile.wide},(slot_/${tile.across})*${tile.high}+${levels});
      crownAxis=(vec4(texelFetch(bodies,row_,0).rg,texelFetch(bodies,row_+ivec2(1,0),0).rg)*2.-1.)*${bent};
      crownTrunk=texelFetch(bodies,row_+ivec2(2,0),0).r*${loose.radius.toFixed(3)};
      wide_=texelFetch(bodies,row_+ivec2(3,0),0).rg*${widest};reach=max(wide_.x,wide_.y);
      tall=crownSpan.y*length(d.xz)+reach*abs(d.y)+(crownKind.y>.5?.03:.11);
      broad_=reach+length(bend_)+.7*max(length(crownAxis.zw),length(crownAxis.xy));
    }else{crownAxis.zw=.09*vec2(seed-.5,fract(23.21*seed)-.5);crownTrunk=crownKind.y>.5?.014:.018;}
    // Seen from above, a height shows wider parts from below it.
    wide_=min(vec2(reach),wide_+abs(wide_.x-wide_.y)*reach*2.*abs(d.y))+broad_-reach;
    broad_=mix(wide_.x,wide_.y,position.y);
    p=middle+H*(right*position.x*2.*broad_+up*(position.y*2.-1.)*tall);
    vec2 mask_=crownShade(origin.xz,texture2D(cover,(origin.xz-extent.xy)/extent.z+.5).rg);
    underneath=sat(mask_.r+.27*mask_.g);
    neighbours=vec3(overtopped(cover,origin.xz,extent,sun,.25*origin.w,origin.w),overtopped(cover,origin.xz,extent,sun,.55*origin.w,origin.w),overtopped(cover,origin.xz,extent,sun,.85*origin.w,origin.w));`,
      ],
      ['crownAt=vec3(position.x*2.,position.y*2.-1.,range);', 'crownAt=vec3(position.x*2.*broad_,(position.y*2.-1.)*tall,range);'],
      ['crownForm=vec4(full,kind,2.,6.28318*seed);', 'crownForm=vec4(full,kind,1.,floor(seed*65535.+.5));crownTree=1.;'],
      ['varying vec3 lookAt;\n', 'varying vec3 lookAt;varying float crownTree;\n'],
      ['if(crownForm.z>1.5)hue*=lively(kind,seed);', 'if(crownTree>.5&&crownKind.w<.5)hue*=lively(kind,seed);'],
    ]),
    fragmentSource: splice(fragmentSource.slice(0, from) + crown + fragmentSource.slice(to), [
      ['varying vec3 lookAt;\n', 'varying vec3 lookAt;varying float crownTree;\n'],
      ['if(crownForm.z>1.5){pose();', 'if(crownTree>.5){pose();'],
    ]),
  }
})
