import { canopyGLSL, cornerHeapGLSL, plantSnowGLSL } from '../light/canopy.ts'
import { splice, spliced, before } from '../light/splice.ts'
import { swayGLSL } from './sway.ts'
import { held, levels, loose, sides } from './far.ts'
import { smooth } from './exact.ts'
import { bunches, flecked, lighted } from './leafview.ts'
import { cuts, finer, skinned } from './spray.ts'
import { branchGLSL, handover } from './branchSurvey.ts'

// How distant trees are drawn. `limbs` changes the shader of the grown near
// trees so that it draws sprays from the table of branches: same wind, light
// and colour. Distant crowns have a native program in crowns.wgsl.ts.

export type Source = { vertexSource: string; fragmentSource: string }
export { handover }
const range = (r: readonly [number, number]) => `${r[0].toFixed(1)},${r[1].toFixed(1)}`
/** Bodies stand side by side in one picture, with a column more to wrap. */
export const tile = { wide: sides + 2, high: levels + 1, across: 56, down: 81 } as const
/** Trees in a row of the table of all records. */
export const across = 1024
export const bodyRoom = tile.across * tile.down

/** Bunches of leaves on a tree made of branches: how many up to `from` metres,
 * and how fast they get fewer and larger after that. */
const kept = { most: 340, from: 44, power: 1.6, least: 36 } as const
export const bunchesAt = (d: number) => Math.max(kept.least, kept.most * Math.min(1, (kept.from / Math.max(1, d)) ** kept.power))
/** Quads for the trunk, and for a tree from `d` metres on. */
export const quadsFrom = (d: number) => 4 + (d < 190 ? 40 : 0) + Math.ceil(bunchesAt(d))

/** Set on a branch slot only when the grown form is in this draw list. */
export const grownBit = 32768

/** Bunches of small leaves on plants told in pieces, as on bamboo, get fewer
 * and wider too. Beyond 100 m each turns to the eye, and one card does. */
const bunched = { from: 62, power: 0.75, second: [50, 100] } as const
export const bundles = (d: number, second = false) =>
  second
    ? 1 - smooth((d - bunched.second[0]) / (bunched.second[1] - bunched.second[0]))
    : Math.min(1, (bunched.from / Math.max(1, d)) ** bunched.power)

/** Grown trees that sway in the airflow and carry snow or dust. Goes around the
 * shader of the near trees, and so also reaches those made of branches. */
export const burden = spliced(({ vertexSource, fragmentSource }) => {
  return {
    vertexSource: splice(vertexSource, [
      before('void main(){', swayGLSL + cornerHeapGLSL + 'uniform float sprigCover;varying vec3 ladenAt;varying float ladenHeap;\n'),
      before('if(form.w>0.)grow=shown=1.;', `if(!tall&&form.w<0.)shown*=plantArrival(-1.-form.w);
  // A tree keeps its own moving crown while its leaf sheets are drawn.
  // Palms and other open plants do not use the sheets.
  if(tall&&habit.y>-.5&&form.w<=0.){
    if(sprigCover>=1.){gl_Position=vec4(2.,2.,2.,1.);return;}
    shown*=1.-sprigCover;
  }
  `),
      // A felled tree lies still.
      ['q.xz+=h*h*direction*bend;', `vec3 rest=q;
  if(form.w<=0.)sway(q,(world*vec4(p,1.)).xyz,origin.w,seed,habit.z);
  // The heap belongs to this branch. Keep its coordinates at rest even
  // when a gust takes the needles a metre or more from their place.
  rest=(rest-q)*origin.w;`],
      ['q.y+=leafy*.008*bend*17.*sin(h*39.+prevailing.z*3.+seed);', ''],
      ['  pLocal=p;', '  pLocal=p;ladenAt=(world*vec4(p+rest,1.)).xyz;ladenHeap=laden.x>.002&&leafy>.5?snowHeapAt(ladenAt+ladenPlace.xyz):0.;'],
    ]),
    fragmentSource: splice(fragmentSource, [
      before('\nvarying vec4 organ;', '\n' + canopyGLSL + plantSnowGLSL + 'varying vec3 ladenAt;varying float ladenHeap;'),
      [
        'gSun=illumination.r*bough.x;',
        `{
  bool leafy=scale.x>.5,needles=broadLeaved<.5;
  // gN is the side of this leaf or needle that is seen.
  // Its own tilt counts little: the heap on the bough lies over many of them.
  vec3 up=leafy?vec3(gN.x*.3,clamp((needles?.22:.08)+.25*gN.y+.62*ladenHeap,-1.,1.),gN.z*.3):n;
  // Broad leaves are smooth and give way, so less stays on them.
  float hold=leafy?(needles?.8:.6):.3;
  if(laden.x+laden.y>.002&&snowPlant(ladenAt,up,leafy?.4+.6*scale.w:0.,hold,.85*(1.-smoothstep(.06,.42,bough.y)),gTone,gRough,gN)>.6)gKind=1.;
 }
 gSun=illumination.r*bough.x;`,
      ],
    ]),
  }
})

const table = String.raw`
uniform highp usampler2D limbs;
float part(uint w,int at,int bits,float low,float high){return low+(high-low)*float((w>>uint(at))&((1u<<uint(bits))-1u))/float((1<<bits)-1);}
attribute float plot;varying vec2 turns;flat varying vec2 branchSeed;
vec3 position,treeNormal;vec4 trait,own;
varying vec3 leafAcross;varying vec2 leafUv;flat varying vec4 leafForm;flat varying float sprigKey;
vec4 leafLight=vec4(1.,0.,0.,0.);float leafAway=0.;
// corner: quad, bends and four times the quads of a piece that is told, share
// along the quad, side.
float off(uint w,int at){return part(w,at,9,-${held.off.toFixed(2)},${held.off.toFixed(2)});}
void limb(int row,float height,vec3 toEye,float d,float leaf,bool broad,float form_,float give_,vec4 of,float field,float width_){
  int c=int(corner.x)-4,bends=int(corner.y)&3,per=int(corner.y)>>2;
  uvec4 first=texelFetch(limbs,ivec2(0,row),0);
  int count=int(first.w&0xFFFFu),stems=int(first.w>>16u);
  // Told in pieces, with wider ranges and a use for each piece.
  bool told=form_<-.5,green=told&&of.y>.5;
  position=vec3(0.);treeNormal=vec3(0.,1.,0.);trait=vec4(0.);own=vec4(0.);
  leafAcross=vec3(1.,0.,0.);leafUv=vec2(0.);leafForm=vec4(0.);sprigKey=0.;
  if(c<0){
    vec2 mid=vec2(part(first.x,0,10,-.25,.25),part(first.x,10,10,-.25,.25)),top=vec2(part(first.y,0,10,-.25,.25),part(first.y,10,10,-.25,.25));
    float h=part(first.y,20,10,.5,1.2),t=(float(c+4)+corner.z)*.25,r=part(first.z,0,told?16:14,0.,${loose.radius.toFixed(3)});
    vec2 bow=2.*mid-.5*top;
    vec3 side=normalize(vec3(toEye.z,0.,-toEye.x)+vec3(1e-5,0.,0.));
    r*=(told?give_<.5?mix(1.,.8,t):mix(1.,.55,t):pow(1.-t*.97,.85))*(give_<.5?1.:1.+.5*max(0.,1.-t*11.));
    vec2 at_=2.*t*(1.-t)*bow+t*t*top;
    if(!told){
      // A tree has wandered at every quarter of its trunk.
      vec2 line[5]=vec2[5](vec2(0.),vec2(off(first.x,0),off(first.x,9)),vec2(off(first.x,18),off(first.y,0)),vec2(off(first.y,9),off(first.y,18)),vec2(off(first.z,14),off(first.z,23)));
      at_=line[c+4+int(corner.z+.5)];
      h=.5+.7*float((first.x>>27u)|((first.y>>27u)<<5u))/1023.;
    }
    position=vec3(at_,h*t).xzy+side*r*corner.w;
    treeNormal=normalize(side*corner.w*1.4+toEye);
    trait=vec4(green?4./255.:0.,.5,corner.w*.25+.5,t);
    if(green)own.z=give_<.5?leaf/1023.98:0.;
    return;
  }
  int i=1+c/per,sub=c%per,nth=0;
  bool other=sub>=bends,bare=false;
  float t=other?corner.z:(float(sub)+corner.z)/float(bends),open=1.,many_=1.,grown=1.;
  if(!told){
    // The branches themselves show between broad leaves, then their leaves.
    // All wood strips have finished fading by 130 m. At long range
    // use their slots for sprays and keep the full shape of the crown.
    int wood=d<130.&&(broad||leafAway>.3)?min(40,count-1):0;
    bare=c<wood;
    if(count<2||c>=wood+${kept.most})return;
    nth=c-wood;i=bare?1+c:1+nth%(count-1);
    many_=max(${kept.least}.,${kept.most.toFixed(1)}*min(1.,pow(${kept.from.toFixed(1)}/d,${kept.power.toFixed(2)})));
    open=bare?1.-smoothstep(70.+30.*leafAway,100.+30.*leafAway,d):clamp((many_-float(nth))/(.15*many_),0.,1.);
  }
  if(i>=count||open<=0.)return;
  uvec4 w=texelFetch(limbs,ivec2(i,row),0);
  if(!told&&!bare&&nth>=count-1){
    // Once each branch has a bunch, the longer of two takes the next one.
    uint o=(uint(nth)*0x9E3779B1u)^(w.w*0x85EBCA77u);o^=o>>15;
    uvec4 v=texelFetch(limbs,ivec2(1+int(o%uint(count-1)),row),0);
    vec3 p=vec3(part(w.y,0,10,-1.,1.),part(w.y,10,10,-1.,1.),part(w.y,20,10,-1.,1.)),q=vec3(part(v.y,0,10,-1.,1.),part(v.y,10,10,-1.,1.),part(v.y,20,10,-1.,1.));
    if(dot(q,q)>dot(p,p))w=v;
  }
  if(told&&i>stems&&(w.w>>30u)==0u){
    // Fewer and wider bunches further off. Each closes before it is dropped.
    // Large leaves and stems all stay: the shape of a palm is made of them.
    float all_=float(count-1-stems),some=all_*(other?1.-smoothstep(${bunched.second[0].toFixed(1)},${bunched.second[1].toFixed(1)},d):min(1.,pow(${bunched.from.toFixed(1)}/d,${bunched.power.toFixed(2)})));
    open=clamp(some-float(i-stems-1),0.,1.);
    if(open<=0.)return;
    grown=min(1.5,sqrt(all_/max(1.,some)));
  }
  const float off_=${held.off.toFixed(2)},bow_=${held.bow.toFixed(2)};
  vec3 foot=vec3(part(w.x,0,10,-off_,off_),part(w.x,20,12,0.,1.1),part(w.x,10,10,-off_,off_));
  vec3 span=vec3(part(w.y,0,10,-1.,1.),part(w.y,10,10,-1.,1.),part(w.y,20,10,-1.,1.));
  vec3 bow=told?vec3(part(w.z,0,7,-1.,1.),part(w.z,7,7,-1.,1.),part(w.z,14,7,-1.,1.)):vec3(part(w.z,0,8,-bow_,bow_),part(w.z,8,8,-bow_,bow_),part(w.z,16,8,-bow_,bow_));
  float tone=part(w.z,told?21:24,6,.3,1.3),l=length(span);
  if(!told)t=corner.z;
  float across_=0.;int show_=0;
  if(told){
    foot=vec3(part(w.x,0,8,-${loose.foot.toFixed(3)},${loose.foot.toFixed(3)}),part(w.x,16,11,0.,${loose.high.toFixed(1)}),part(w.x,8,8,-${loose.foot.toFixed(3)},${loose.foot.toFixed(3)}));
    span*=${loose.span.toFixed(3)};bow*=${loose.bow.toFixed(3)};l=length(span);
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
  if(!told){
    vec3 way=span/max(l,1e-5);
    if(bare){
      t*=.8;
      vec3 side=normalize(cross(way,toEye)+vec3(1e-5,0.,0.));
      float r=.4*part(first.z,0,14,0.,${loose.radius.toFixed(3)})*min(1.,2.2*l)*(1.-.9*t)*open;
      position=foot+span*t+bow*4.*t*(1.-t)+side*corner.w*r;
      treeNormal=normalize(side*corner.w*1.4+toEye);
      trait=vec4(0.,.4,corner.w*.25+.5,t);
      return;
    }
    // One bunch: somewhere among the side twigs of this branch, where the
    // grown tree has them.
    uint key=uint(w.w&0xFFFFu)+uint(nth)*7919u;
    uint h=key*0x9E3779B1u;h^=h>>15;h*=0x2C1B3C6Du;h^=h>>12;h*=0x297A2D39u;h^=h>>15;
    vec4 e=vec4(h&255u,(h>>8u)&255u,(h>>16u)&255u,h>>24u)/255.;
    float s=broad?.2+.85*pow(e.x,.8):.16+.84*pow(e.x,.75),turn_=e.y*6.283185,reach_=(broad?.52*mix(.35,1.,smoothstep(0.,.45,s)):.36)*l*pow(max(0.,1.-.82*s),.85);
    vec3 flat_=normalize(cross(way,abs(way.y)>.95?vec3(1.,0.,0.):vec3(0.,1.,0.))),high_=cross(flat_,way);
    if(high_.y<0.)high_=-high_;
    vec3 out_=broad?cos(turn_)*flat_+.5*sin(turn_)*high_:(e.y<.5?-1.:1.)*flat_-.25*high_*e.w;
    float share_=sqrt(e.z);
    if(fract(e.x*61.+e.w*17.)<leafAway){
      // Its leaves have fallen, and the twig that held them shows.
      t=corner.z;
      vec3 twig_=(out_*.8+way*.6)*reach_*(.7+.6*share_),side=normalize(cross(twig_,toEye)+vec3(1e-5,0.,0.));
      position=foot+span*s+bow*4.*s*(1.-s)+twig_*t+vec3(0.,.12,0.)*reach_*t*t+side*corner.w*max(.0005,.0003*d/height)*(1.-.5*t)*open;
      treeNormal=normalize(side*corner.w*1.4+toEye);
      trait=vec4(0.,.4,corner.w*.25+.5,t);
      return;
    }
    vec3 mid=foot+span*s+bow*4.*s*(1.-s)+(out_*.8+way*.6)*reach_*share_;
    if(broad)mid.y-=min(.3,.45*of.w)*l*share_*s;
    // As large as the bunches of the grown tree when it draws as many.
    float half_=(broad?2.2:3.1)*width_/sqrt(many_)*clamp(l/((broad?.8:.6)*width_),.4,broad?.95:1.6),one=max(broad?1.1*leaf:of.w,.0013*d)/height,wide_=max(.75,half_/one);
    // The last leaves of the year hang one by one, not in full bunches.
    half_=wide_*one*open*(1.-.6*leafAway);
    // A sparse spray turns towards the eye. In particular from above, a
    // full face at every tier would inflate the silhouette of the tree.
    half_*=mix(1.,(broad?.82:.72)-.26*abs(toEye.y),smoothstep(84.,194.,d));
    vec3 face=normalize(mix(broad?vec3(e.w-.5,.45,fract(e.x*37.)-.5):high_,toEye,broad?.6:.8)),along=normalize((broad?way+out_:out_+.5*way)-face*dot(broad?way+out_:out_+.5*way,face)+vec3(1e-4,0.,0.)),across=cross(face,along);
    vec2 uv=vec2(corner.w,corner.z*2.-1.);
    vec3 out2=(across*uv.x+along*uv.y)*half_;
    // Twigs of a broad tree lie in level layers with gaps between them.
    if(broad)out2.y*=.78;
    position=mid+out2;
    leafUv=uv*wide_;leafAcross=across;treeNormal=broad?face:normalize(face+.4*toEye);
    leafForm=vec4(3.,wide_,field,broad?0.:1.);sprigKey=float(h&16383u);own.x=sprigKey/65535.;
    // More light towards the rim, and most on the side of the sun.
    vec3 rel=vec3(mid.x/width_,broad?(mid.y-.6)/.45:.5*(mid.y-.4),mid.z/width_)/(broad?1.:max(.2,1.1-mid.y));
    float rim=min(1.,length(rel));
    leafLight=vec4(broad?.26+.24*rim*rim:.14+.3*rim*rim,(broad?.36:.4*rim)*rel*min(1.,1.2/max(.01,length(rel))));
    treeNormal=normalize(treeNormal*.55+rel/max(.3,length(rel))+vec3(0.,.25,0.)+.8*(across*uv.x+along*uv.y));
    // Within a bough the outer and upper sprays shade the others.
    leafLight*=broad?.76+.34*share_:.45+.9*share_*share_*(.6+.4*e.w);
    leafLight=mix(leafLight,vec4(1.,0.,0.,0.),.75*leafAway);
    trait=vec4(1.,.6*mix(.85,1.,share_),corner.w*.5+.5,corner.z);
    return;
  }
  float roll=other?part(w.z,27,5,.45,2.25):part(w.x,27,5,told?-${loose.roll.toFixed(2)}:-1.05,told?${loose.roll.toFixed(2)}:1.05);
  float wide=across_;
  vec3 way=span/max(l,1e-5),flat_=normalize(cross(way,abs(way.y)>.95?vec3(1.,0.,0.):vec3(0.,1.,0.)));
  vec3 across=cos(roll)*flat_+sin(roll)*cross(way,flat_);
  vec3 facing=cross(way,toEye);
  float sine=length(facing);
  facing*=(dot(facing,across)<0.?-1.:1.)/max(sine,1e-4);
  if(show_!=1)across=normalize(mix(across,facing,.62*smoothstep(48.,125.,d)*sine));
  treeNormal=cross(across,way);
  if(treeNormal.y<0.)treeNormal=-treeNormal;
  position=foot+span*t+bow*4.*t*(1.-t)+across*corner.w*.5*wide*l*open*grown;
  trait=vec4(1.,tone*(.84+.28*t)/1.604,corner.w*.5+.5,t);
  own.x=float(w.w&0xFFFFu)/65535.;
  own.w=wide/8.;
  if(show_==1){trait.x=(of.x+32.*float((w.w>>28u)&3u))/255.;own.z=leaf/1023.98;}
  // Bunches of small leaves: length of one per length of the bunch.
  else if(told){trait.x=8./255.;own.z=min(1.,leaf/(l*height));}
}
`

// When overlapping trees all exchange the same pixels the diagonal period
// of interleaved gradient noise shows through the canopy. Rotate its phase
// by the same root seed in both representations, then in small cells.
// Keep the shared pattern of the grown trees during the near exchange.
// While sprig sheets arrive, a card can still be showing at either end
// of that exchange. Ease along the shorter arc before the far fade begins.
const exchange = String.raw`
float branchGrain(float grain_,float cover_,vec2 root_){
  if(cover_<=0.||cover_>=1.||root_.y<=${handover.near[1]}.)return grain_;
  uvec2 cell=uvec2(gl_FragCoord.xy)>>2u;
  uint phase=(cell.x*0x9E3779B1u)^(cell.y*0x85EBCA77u)^(uint(root_.x+.5)*0xC2B2AE3Du);
  phase^=phase>>16u;
  float shift=float(phase&255u)/256.;
  if(root_.y<${handover.far[0]}.)shift=(shift-step(.5,shift))*smoothstep(${handover.near[1]}.,${handover.far[0]}.,root_.y);
  return fract(grain_+shift);
}
`

// A crown and its sprays share one pigment gradient. Zero shelf is the
// mean for a spray whose individual leaves still carry their own relief.
const pigment = String.raw`
float crownToneAt(float rim,float shelf,float h){
  return (.62+.36*rim)*(.98+.34*shelf)*(.72+.42*h)*.9;
}
`

// Only compact broadleaf bunches stand for the rounded part of the card.
// Keep the close tree through the last grown pixels. Ahead of the far
// exchange, use the crown pigment in place of the warm bias for a single
// sunlit leaf. The leaf shader still applies its own factor of 1.2.
const distantLeaves = String.raw`
  if(genes&&leafForm.x>2.5&&leafForm.w<.5&&d>${handover.near[1]}.){
    float rim=clamp(radial/max(.02,habit.x*fullness),0.,1.);
    float tone=crownToneAt(rim,0.,clamp(h,0.,1.));
    tint=mix(tint,leaf*(1.12/1.2)*tone,smoothstep(${handover.near[1]}.,${handover.far[0]}.,d));
  }
`

const sprayFar = exchange + String.raw`
varying vec4 organ;varying vec2 turns;flat varying vec2 branchSeed;varying float broadLeaved;
vec3 leafHue=vec3(1.),leafLean=vec3(0.);vec2 leafFleck=vec2(0.);
vec4 fate(uint a,uint b){
  uint h=a*0x9E3779B1u^(b+0x7F4A7C15u)*0x85EBCA77u;
  h^=h>>15;h*=0x2C1B3C6Du;h^=h>>12;h*=0x297A2D39u;h^=h>>15;
  uint k=h*0x9E3779B1u;k^=k>>14;
  return vec4(h&0xFFFFu,h>>16,k&0xFFFFu,k>>16)/65535.;
}
const bool bunched=true;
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
      // Distant bark uses just the product of two species constants. Evaluate
      // it once here and send its flat value instead of all four coefficients.
      ['flat varying vec4 organCut,organRind;', 'flat varying vec4 organCut;flat varying float barkWear;'],
      ['organRind=kindRind[kindAt(species)];', 'vec2 rind=kindRind[kindAt(species)].xy;barkWear=.4*rind.x*rind.y;'],
      // The branch fragment uses turns for both handovers.
      ['varying float shown;', 'float shown;'],
      [finer, 'vec2 finer=vec2(0.);'],
      ['int slot=int(own.y*65535.+.5);', 'int slot=int(plot+.5)&' + (grownBit - 1) + ';'],
      [
        'organ=own;',
        `vec3 stood=cameraPosition-(world*vec4(landPoint(origin.xyz),1.)).xyz;
  float standing=max(.001,length(stood));
  leafAway=kindBare(detail.w,detail.z);
  limb(slot,origin.w,stood/standing,standing,form.y,kindBroad(detail.w),kindForm[kindAt(detail.w)].y,kindForm[kindAt(detail.w)].z,kindFar[kindAt(detail.w)],kindField[kindAt(detail.w)].x,kindForm[kindAt(detail.w)].x*form.x);organSlim=kindFar[kindAt(detail.w)].z;
  organ=own;`,
      ],
      ['void main(){', branchGLSL + pigment + 'flat varying float organSlim;void main(){'],
      before('bulge=normalize(', lighted + distantLeaves),
      ['organTint(code,species,seed)', 'organTint(code>7.5&&code<8.5?0.:code,species,seed)'],
      ['shown=tall?1.-smoothstep(38.,47.,d):genes?1.-smoothstep(.75*near_,near_,d):grow;', `float branchLimit=branchEnd(origin.w);
  branchSeed=vec2(floor(seed*65535.+.5),d);
  turns=vec2(plot>${grownBit - 1}.?1.-smoothstep(${range(handover.near)},d):0.,tall&&habit.y<-.5?1.-smoothstep(${range(handover.open)},d):1.-smoothstep(branchStart(branchLimit),branchLimit,d));
  if(habit.y>-.5)turns*=1.-sprigCover;
  if(habit.y>-.5)turns.y*=branchArrival(form.z,d);
  grow=shown=turns.x<1.&&turns.y>0.?1.:0.;`],
    ]),
    fragmentSource: splice(fragmentSource.slice(0, from) + sprayFar + 'flat varying vec4 organCut;\n' + cuts.replace('vec4 organAt(', 'uniform highp sampler2DArray sprigs;varying vec3 leafAcross;varying vec2 leafUv;flat varying vec4 leafForm;flat varying float sprigKey;' + bunches.replace('leafOwn.x', 'sprigKey') + bunch + 'vec4 organAt(').replace('if(organKind<.5)return twigAt(uv,species);', 'if(organKind>7.5)return bunchAt(uv);\n  if(organKind<.5)return bunch(n);') + 'flat varying float barkWear;float barkDepth=0.;\n' + fragmentSource.slice(to), [
      // Plates of bark are smaller than a pixel here: their mean, as in `rind`.
      ['varying float shown;', ''],
      flecked,
      [skinned, 'variation*=1.-barkWear;'],
      // Bunches stand for the leaves of spray.ts that are too small and many.
      // The other side of the same grain as in the grown tree and in the body,
      // so that each pixel shows exactly one of them.
      ['if(grainAt(gl_FragCoord.xy)>=shown)discard;', 'float grain_=grainAt(gl_FragCoord.xy);if(grain_<turns.x||branchGrain(grain_,turns.y,branchSeed)>=turns.y)discard;'],
    ]),
  }
})
