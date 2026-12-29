import { canopyGLSL, cornerHeapGLSL, plantSnowGLSL } from '../light/canopy.ts'
import { splice, spliced, before } from '../light/splice.ts'
import { swayGLSL } from './sway.ts'
import { bent, held, highest, levels, loose, sides, tallest, widest } from './far.ts'
import { smooth } from './exact.ts'
import { kindsGLSL } from './kinds.ts'
import { needleOf } from './leafage.ts'
import { bunches, fields, flecked, lighted } from './leafview.ts'
import { grown, natives, organs } from './natives.ts'
import { falls } from './fall.ts'
import { cuts, finer, skinned } from './spray.ts'
import { branchGLSL, handover } from './branchSurvey.ts'

// How distant trees are drawn. `limbs` changes the shader of the grown near
// trees so that it draws sprays from the table of branches: same wind, light
// and colour, because it is the same shader. `crowns` changes the shader of
// the distant cards so that one quad finds the crown of its own tree.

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
const wood = { until: 130, strips: 40 } as const
export const bunchesAt = (d: number) => Math.max(kept.least, kept.most * Math.min(1, (kept.from / Math.max(1, d)) ** kept.power))
/** Quads for the trunk, and for a tree from `d` metres on. */
export const quadsFrom = (d: number) => 4 + (d < 190 ? 40 : 0) + Math.ceil(bunchesAt(d))

// Only evergreen needles can never satisfy broad || leafAway>.3, see
// kindBroad and kindBare in kinds.ts. Always keep the wood of larches.
const evergreen = natives.map((s, i) => !falls[i] && (i < grown ? i < 3 : s.leaf === organs.needles))
export const mayShowWood = (species: number) => !evergreen[Math.round(species)]
export const branchCell = 5
// The current eye may move to any corner of the retained view cell.
// Add two metres for float conversion and subtraction in chart space.
const guard = branchCell * Math.SQRT1_2 + 2
/** The limb shader measures from landPoint(origin). Snapping a root or
 * following a new terrain tile changes only its Y, so use the nearest
 * horizontal range to the whole cell. All four corners after this
 * prefix collapse to the same point. Keep a spare spray for GLSL pow. */
export function boughQuads(capacity: number, nearest2: number, wood2: number) {
  if (!Number.isFinite(nearest2)) return capacity
  const strips = wood2 < (wood.until + guard) ** 2 ? wood.strips : 0
  const sprays = Math.min(kept.most, 1 + Math.ceil(bunchesAt(Math.sqrt(nearest2) - guard)))
  return Math.min(capacity, 4 + strips + sprays)
}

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

// What only the distant forms need to know of a kind: what a leaf of its own
// shows, 1 where stems are green, width of the leaves in a bunch per length,
// where fewer are drawn than grow, and how far the shoots of a tree hang.
// For needles the last is the length of a shoot in metres.
const kindFar = `const vec4 kindFar[${natives.length}]=vec4[${natives.length}](${natives
  .map(({ leaf, genome: g }) => `vec4(${leaf === organs.fan ? '2.' : '1.'},${g.swell > 0.5 || g.wood < 0.3 || g.joint > 0.5 ? '1.' : '0.'},${(g.slim * (g.holds < 0.5 ? 2 : 1)).toFixed(4)},${(leaf === organs.needles ? Math.min(0.5, Math.max(0.36, 2.6 * needleOf(g))) : g.weep).toFixed(3)})`)
  .join(',')});\n`
const table = String.raw`
uniform highp usampler2D limbs;
float part(uint w,int at,int bits,float low,float high){return low+(high-low)*float((w>>uint(at))&((1u<<uint(bits))-1u))/float((1<<bits)-1);}
attribute float plot;varying vec2 turns;flat varying vec2 branchSeed;
vec3 position,treeNormal;vec4 trait,own;
varying vec3 leafAcross;varying vec2 leafUv;flat varying vec4 leafForm;flat varying vec3 leafOwn;
vec4 leafLight=vec4(1.,0.,0.,0.);float leafAway=0.;
// corner: quad, bends and four times the quads of a piece that is told, share
// along the quad, side.
float off(uint w,int at){return part(w,at,9,-${held.off.toFixed(2)},${held.off.toFixed(2)});}
// The same row and piece are shared by all four corners. An absent
// piece used to put all four at the root, producing no fragments.
bool emptyPiece=false;
void limb(int row,float height,vec3 toEye,float d,float leaf,bool broad,float form_,float give_,vec4 of,float field,float width_){
  int c=int(corner.x)-4,bends=int(corner.y)&3,per=int(corner.y)>>2;
  uvec4 first=texelFetch(limbs,ivec2(0,row),0);
  int count=int(first.w&0xFFFFu),stems=int(first.w>>16u);
  // Told in pieces, with wider ranges and a use for each piece.
  bool told=form_<-.5,green=told&&of.y>.5;
  position=vec3(0.);treeNormal=vec3(0.,1.,0.);trait=vec4(0.);own=vec4(0.);
  leafAcross=vec3(1.,0.,0.);leafUv=vec2(0.);leafForm=vec4(0.);leafOwn=vec3(0.);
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
    int wood=d<${wood.until}.&&(broad||leafAway>.3)?min(${wood.strips},count-1):0;
    bare=c<wood;
    if(count<2||c>=wood+${kept.most}){emptyPiece=true;return;}
    nth=c-wood;i=bare?1+c:1+nth%(count-1);
    many_=max(${kept.least}.,${kept.most.toFixed(1)}*min(1.,pow(${kept.from.toFixed(1)}/d,${kept.power.toFixed(2)})));
    open=bare?1.-smoothstep(70.+30.*leafAway,100.+30.*leafAway,d):clamp((many_-float(nth))/(.15*many_),0.,1.);
  }
  if(i>=count||open<=0.){emptyPiece=true;return;}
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
    if(open<=0.){emptyPiece=true;return;}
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
      if(other){emptyPiece=true;return;}
      float r=part(w.w,16,12,0.,${loose.radius.toFixed(3)})*(give_<.5?mix(1.,.75,t*t*t):mix(1.,.5,t));
      vec3 way=normalize(span),side=normalize(cross(way,toEye)+vec3(1e-5,0.,0.));
      position=foot+span*t+bow*4.*t*(1.-t)+side*corner.w*r;
      treeNormal=normalize(side*corner.w*1.4+toEye);
      trait=vec4(green?4./255.:0.,tone/1.604,corner.w*.25+.5,t);
      if(green)own.z=give_<.5?leaf/1023.98:0.;
      return;
    }
    // Leaves with leaflets hang them down on both sides, seen edge on.
    if(other&&show_==1&&of.x>1.5){emptyPiece=true;return;}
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
    leafForm=vec4(3.,wide_,field,broad?0.:1.);leafOwn=vec3(float(h&16383u),1.,0.);own.x=leafOwn.x/65535.;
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
      [finer, 'vec2 finer=vec2(0.);'],
      ['int slot=int(own.y*65535.+.5);', 'int slot=int(plot+.5)&' + (grownBit - 1) + ';'],
      [
        'organ=own;',
        `vec3 stood=cameraPosition-(world*vec4(landPoint(origin.xyz),1.)).xyz;
  // Decide the handover from the snapped root before reading a limb.
  // A fallen tree overrides the usual distance fade and must stay.
  {
    float d=length(stood);
    vec4 habit=kindForm[kindAt(detail.w)];
    bool tall=kindTree(detail.w,origin.w);
    float branchLimit=branchEnd(origin.w);
    turns=vec2(plot>${grownBit - 1}.?1.-smoothstep(${range(handover.near)},d):0.,tall&&habit.y<-.5?1.-smoothstep(${range(handover.open)},d):1.-smoothstep(branchStart(branchLimit),branchLimit,d));
    if(habit.y>-.5)turns*=1.-sprigCover;
    if(habit.y>-.5)turns.y*=branchArrival(form.z,d);
    if(form.w<=0.&&(turns.x>=1.||turns.y<=0.)){gl_Position=vec4(2.,2.,2.,1.);return;}
  }
  float standing=max(.001,length(stood));
  leafAway=kindBare(detail.w,detail.z);
  limb(slot,origin.w,stood/standing,standing,form.y,kindBroad(detail.w),kindForm[kindAt(detail.w)].y,kindForm[kindAt(detail.w)].z,kindFar[kindAt(detail.w)],kindField[kindAt(detail.w)].x,kindForm[kindAt(detail.w)].x*form.x);organSlim=kindFar[kindAt(detail.w)].z;
  if(emptyPiece){gl_Position=vec4(2.,2.,2.,1.);return;}
  organ=own;`,
      ],
      ['void main(){', kindFar + fields + branchGLSL + pigment + 'flat varying float organSlim;void main(){'],
      before('bulge=normalize(', lighted + distantLeaves),
      ['organTint(code,species,seed)', 'organTint(code>7.5&&code<8.5?0.:code,species,seed)'],
      ['shown=tall?1.-smoothstep(38.,47.,d):genes?1.-smoothstep(.75*near_,near_,d):grow;',
        'branchSeed=vec2(floor(seed*65535.+.5),d);grow=shown=turns.x<1.&&turns.y>0.?1.:0.;'],
    ]),
    fragmentSource: splice(fragmentSource.slice(0, from) + sprayFar + 'flat varying vec4 organCut;\n' + cuts.replace('vec4 organAt(', 'uniform highp sampler2DArray sprigs;varying vec3 leafAcross;varying vec2 leafUv;flat varying vec4 leafForm;flat varying vec3 leafOwn;' + bunches + bunch + 'vec4 organAt(').replace('if(organKind<.5)return twigAt(uv,species);', 'if(organKind>7.5)return bunchAt(uv);\n  if(organKind<.5)return bunch(n);') + 'flat varying vec4 organRind;float barkDepth=0.;\n' + fragmentSource.slice(to), [
      // Plates of bark are smaller than a pixel here: their mean, as in `rind`.
      flecked,
      [skinned, 'variation*=1.-.4*organRind.x*organRind.y;'],
      // Bunches stand for the leaves of spray.ts that are too small and many.
      // The other side of the same grain as in the grown tree and in the body,
      // so that each pixel shows exactly one of them.
      ['if(grainAt(gl_FragCoord.xy)>=shown)discard;', 'float grain_=grainAt(gl_FragCoord.xy);if(grain_<turns.x||branchGrain(grain_,turns.y,branchSeed)>=turns.y)discard;'],
    ]),
  }
})

const crown =
  canopyGLSL +
  plantSnowGLSL +
  exchange +
  pigment +
  String.raw`
uniform sampler2D bodies,habits;
uniform float sprigCover;
varying vec4 crownOwn,crownAxis;varying float underneath,crownTrunk,crownTall;varying vec3 neighbours;varying vec3 ladenAt;
// Share of its leaves that lie on the ground.
flat varying float crownBare;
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
// Clumps of leaves at the ends of boughs, with the sky between them, -1 to 1.
float sprays(vec3 p){return 1.7*lumps3(p*vec3(12.,14.,12.),crownKey+401u)+.5*lumps3(p*vec3(21.,24.,21.),crownKey+433u);}
vec3 crownSpot(vec3 q,vec3 dir,float t){vec3 p=q+dir*t;p.xz-=axisAt(p.y);return p;}
void pose(){
  float grain=grainAt(gl_FragCoord.xy),other=fract(grain*7.31+.37),third=fract(grain*13.7+.71);
  // Only yield a pixel to a form that is actually drawn in this view.
  float visible_=crownOwn.y<.5?1.:crownOwn.y>1.5?smoothstep(${range(handover.near)},crownAt.z):
    crownKind.y<-.5?smoothstep(${range(handover.open)},crownAt.z):smoothstep(crownForm.z*(${handover.far[0]}./${handover.far[1]}.),crownForm.z,crownAt.z);
  float passed=(1.-visible_)*(crownKind.y<-.5?1.:1.-sprigCover);
  passed*=crownTree-1.;
  if(branchGrain(grain,passed,vec2(crownForm.w,crownOwn.y>1.5?0.:crownAt.z))<passed)discard;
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
  if(abs(dir.y)>1e-3){
    // A steep ray descends faster than a cone widens. Its analytic
    // closest approach can run all the way to the bare trunk. Limit
    // that search to the broad lower boughs as the eye passes overhead.
    // Keep the true foot for side views, stems and rounded crowns.
    float base_=cone?mix(.02,crownSpan.x/6.,smoothstep(.7,.96,-dir.y)):.02;
    float u=(base_-q.y)/dir.y,v=(crownSpan.x-q.y)/dir.y;
    t0=min(u,v);t1=max(u,v);
  }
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
  if(leafy&&crownFine>0.&&abs(best)<.6*found.x&&thin(found)>0.){spray=sprays(here);sprayed=true;best-=.3*thin(found)*crownFine*found.x*(.5-.5*spray);}
  bool in_=best>0.;
  // The bare stem shows below and between the branches.
  float trunk=crownTrunk*(told?(bareAt<.97?1.-.3*bareAt:0.):pow(max(0.,1.-bareAt),.85));
  bool stem=(!in_||third<.8*crownBare)&&bareAt>-.01&&bare_<trunk+.5*crownFoot&&other<clamp((trunk+.5*crownFoot-bare_)/crownFoot,0.,1.)*min(1.,2.*trunk/crownFoot);
  // The entry search refines the branch surface, but never changes best.
  // Fullness comes from normalized bytes and gaps and bare twigs can only
  // reduce cover. Skip the search if even a solid crown would miss.
  float limit_=smoothstep(-.6*crownFoot,.6*crownFoot,best);
  if(!stem&&limit_<=third*.98+.01)discard;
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
  if(!stem){
    float cover=limit_*(told?found.y:mix(.72,1.,min(1.,found.y*2.)));
    // Few boughs that reach far leave gaps to see through.
    if(sparse>0.&&crownFine>0.&&!sprayed)spray=sprays(here);
    if(sparse>0.)cover*=1.-min(.97,1.6*sparse)*(1.-smoothstep(-.1,.1,crownFine*spray+.35*knot+.3*(heap.z-.45*crownMass)+.8-.5*sparse));
    // Bare twigs let most of the sky through, least where they are many.
    cover*=1.-crownBare*mix(.72,.5,min(1.,best/max(.02,.6*found.x)));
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
  float tone=crownToneAt(out_,shelf,h);
  gTone=stem?(crownKind.w>1.5?hue:wood)*(.72+.42*h)*(genes?1.05:conifer?1.6:1.1):hue*(genes?1.12:conifer?.98:1.04)*tone;
  bool twig_=!stem&&other<crownBare;
  // Young twigs are brown on white trunks too.
  if(twig_)gTone=mix(wood,genes?vec3(.12,.1,.082):vec3(.28,.26,.235),.65)*(.6+.3*out_);
  // Genes give measured colours, the older kinds display colours.
  if(!genes)gTone=natural(gTone);
  gKind=stem||twig_?1.:3.;gRough=stem||twig_?.9:.55;
  vec2 body=told?vec2(.8+.2*out_,.6+.4*out_):mix(crownLightAt(here/vec3(1.),sun,crownKind.z*crownForm.x,cone?1.:0.),vec2(1.),.65*crownBare);
  float shade=underneath*(1.-smoothstep(.08,.72,h));
  if(laden.x+laden.y>.002){
    // Carry the same snow as the sprays. Bare twigs hold as much as
    // wood, even where only a fraction of a crown has lost its leaves.
    vec3 at=ladenAt+here*crownTall;
    bool bareWood=stem||twig_,needles=abs(crownKind.x)>.5;
    // The outer normal of a crown already leans toward the sky. Broad
    // leaves inside it lie at all angles and show less white.
    float resolved=1.-smoothstep(.12,.4,crownFoot*crownTall);
    float pillow=resolved>0.&&laden.x>.002?resolved*snowHeapAt(at+ladenPlace.xyz):0.;
    // At a distance each pixel sees a mix of snow and the dark gaps
    // between sprays. Keep those gaps as the individual heaps fade.
    float cap=(needles?.11+.11*resolved:0.)+.25*gN.y+.34*shelf+.58*pillow;
    vec3 up=bareWood?gN:vec3(.3*gN.x,clamp(cap,-1.,1.),.3*gN.z);
    if(snowPlant(at,up,bareWood?0.:.7,bareWood?.3:needles?.8:.6,
      .85*(1.-smoothstep(.06,.42,body.y)),gTone,gRough,gN)>.6)gKind=1.;
  }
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
      before('void main(){', kindsGLSL + swayGLSL + branchGLSL + 'uniform float sprigCover;uniform sampler2D habits;varying vec4 crownKind;varying vec3 crownSpan;varying vec3 ladenAt;flat varying float crownBare;uniform sampler2D bodies;varying vec4 crownOwn,crownAxis;varying float underneath,crownTrunk,crownTall;varying vec3 neighbours;\n'),
      // Move a corner a fraction r of its way to the camera. In clip
      // coordinates the camera has w=0, so dividing by 1-r leaves x,y,w
      // untouched and adds r/(1-r) times the camera's clip z. Keeping
      // w preserves the existing interpolation and the painted outline.
      ['gl_Position=worldViewProjection*vec4(p,1.);', `
  gl_Position=worldViewProjection*vec4(p,1.);
  if(crownDepth!=0.){
    vec3 lens_=(cameraPosition-world[3].xyz)*mat3(world);
    gl_Position.z+=crownDepth*(worldViewProjection*vec4(lens_,1.)).z;
  }`],
      // Which tree this is comes in, so that the order can change every few steps.
      ['attribute vec4 origin,detail;', 'attribute float pick;uniform highp sampler2D records,roots;uniform highp usampler2D plots;vec4 origin,detail;vec2 plot;'],
      ['void main(){', `void main(){
  float crownDepth=0.;
  int pick_=int(pick+.5);ivec2 at_=ivec2(pick_%${across},pick_/${across});
  origin=texelFetch(records,ivec2(at_.x*2,at_.y),0);detail=texelFetch(records,ivec2(at_.x*2+1,at_.y),0);plot=vec2(texelFetch(plots,at_,0).rg);
  crownTree=crownBare=0.;crownSpan=vec3(1.);crownKind=crownOwn=crownAxis=vec4(0.);underneath=crownTrunk=crownTall=0.;neighbours=vec3(1.);ladenAt=vec3(0.);`],
      ['bool bankGrass=kind>7.5;', `vec4 habit=kindForm[kindAt(kind)];bool genes=kindGrown(kind),tree_=kindTree(kind,origin.w),bankGrass=false;
  bool portrait=layer>-.5&&layer<1.5&&tree_;`],
      ['bankGrass?seed+.1:kind<3.5&&origin.w>=4.5?-1.:0.', 'bankGrass?seed+.1:tree_?-1.:0.'],
      // New tree species also have kind > 3.5. Only the understory
      // receives the ground's dapple. The crown already shades itself
      // and samples the neighbours at three different heights in pose().
      ['if(layer>1.5 || kind>3.5){', 'if(!portrait&&(layer>1.5||kind>3.5)){'],
      ['if(layer>-.5&&layer<1.5&&kind<3.5&&origin.w>=4.5){', `if(portrait){
    float full_=.665+.691*fract(72.347*seed),reach_=genes?habit.x:reachOf(kind);
    // A pine or cypress has a rounded crown but still carries needles.
    crownKind=vec4(kindBroad(kind)?0.:genes&&habit.y<.5?-1.:1.,genes?habit.y:kind<2.5?1.:0.,reach_,genes?habit.z<.05?2.:1.:0.);
    if(genes){
      // As in organTint, for leaves of middle age.
      hue=kindSere(kindFoliage(kindAt(kind))*(.86+.3*fract(seed*41.7))*mix(vec3(1.),vec3(1.14,1.02,.86),fract(seed*15.33)),kind,seed);
      wood=kindBark[kindAt(kind)]*.78;
    }`],
      // The same record owns both the close plant and the far card. The
      // size stays fixed. Only pixels belonging to a live mesh transfer.
      ['float breadth=kind<2.5?.647:kind<3.5?.784:1.63;', `if(genes&&!tree_){
      float to=kindSeen(kind,origin.w),close_=1.-smoothstep(.75*to,to,range);
      float arrived=plot.y>2.5?plantArrival(plot.x+65536.*(plot.y-3.)):step(1.5,plot.y);
      cardCover=vec2(arrived*close_,min(cardCover.y,max(close_,plantCover(kind,origin.w,range))));
      if(height<=0.||cardCover.y<=cardCover.x){gl_Position=vec4(2.,2.,2.,1.);return;}
    }
    float breadth=genes?2.*habit.x:kind<2.5?.647:kind<3.5?.784:1.63;`],
      before('vec2 lean=.094*vec2(seed-.5,fract(seed*23.21)-.5);',
        'if(genes&&!tree_)bend=habit.z*vertical*vertical*stemLean((world*vec4(landPoint(origin.xyz),1.)).xyz,origin.w,seed);\n    '),
      ['hue=leafTint(kind,seed);', `hue=leafTint(kind,seed);
    if(genes&&!tree_){
      // The same measured leaf pigment and seasonal variation as organTint.
      vec3 mean=kindFoliage(kindAt(kind))*(.86+.3*fract(seed*41.7))*mix(vec3(1.),vec3(1.14,1.02,.86),fract(seed*15.33));
      hue=kindSere(.84*mix(vec3(dot(mean,vec3(.25,.6,.15))),mean,.82),kind,seed);
      ladenAt=(world*vec4(p,1.)).xyz;
    }`],
      ['wood=barkTint(kind);', 'wood=genes?kindBark[kindAt(kind)]:barkTint(kind);'],
      ['vec2(kind,floor(4.*variety))', 'vec2(genes?4.:kind,floor(4.*variety))'],
      ['float H=layer<.5&&range>32.?origin.w:0.;', `float branchLimit=branchEnd(origin.w),arrival=1.;
    if(plot.y>2.5){
      arrival=branchArrival(texelFetch(roots,ivec2(int(plot.y)-3,2),0).z,range);
      plot.y=1.;
    }
    float H=layer<.5&&range>(plot.y<.5?0.:plot.y>1.5?${handover.near[0].toFixed(1)}:crownKind.y<-.5?${handover.open[0].toFixed(1)}:branchStart(branchLimit))?height:0.;
    if(layer<.5&&crownKind.y>-.5&&sprigCover>0.)H=height;
    if(layer<.5&&arrival<1.)H=height;`],
      [
        'p=middle+H*(right*position.x*0.60*full+up*(position.y-.5)*1.20);',
        `float reach=min(${(widest * 1.08).toFixed(3)},reach_*full_*1.62+(genes?.1:.03));
    // Half the width of the card at the foot and at the top.
    vec2 wide_=crownKind.y>.5?vec2(reach,.4*reach):vec2(reach);
    // The same bend as the near trees have at this moment.
    vec2 bend_=(genes?habit.z:1.)*stemLean((world*vec4(landPoint(origin.xyz),1.)).xyz,origin.w,seed);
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
    // The front and back of an ellipsoid meet halfway on a tilted
    // plane. Use its slope in depth, so on a descent a neighbouring
    // crown can hide the stem while leaving its leader in front.
    if(H>0.&&crownKind.y>-.5){
      float a=.4*crownSpan.x,b=clamp(reach_*full_,.065,.65);
      float side_=length(d.xz);
      float along_=max(.001,a*a*side_*side_+b*b*d.y*d.y);
      float slope_=(a*a-b*b)*d.y*side_/along_;
      float offset_=clamp(slope_*(position.y*2.-1.)*tall,-.55,.55);
      float shift_=H*offset_*smoothstep(8.*H,18.*H,range);
      crownDepth=shift_/max(range-shift_,1.);
    }
    vec2 mask_=crownShade(origin.xz,texture2D(cover,(origin.xz-extent.xy)/extent.z+.5).rg);
    underneath=sat(mask_.r+.27*mask_.g);
    // At a quarter, half and all of its height.
    neighbours=vec3(overtopped(cover,origin.xz,extent,sun,.25*origin.w,origin.w),overtopped(cover,origin.xz,extent,sun,.55*origin.w,origin.w),overtopped(cover,origin.xz,extent,sun,.85*origin.w,origin.w));`,
      ],
      ['crownAt=vec3(position.x*2.,position.y*2.-1.,range);', 'crownAt=vec3(position.x*2.*broad_,(position.y*2.-1.)*tall,range);'],
      ['crownForm=vec4(full,kind,2.,6.28318*seed);', 'crownForm=vec4(full,kind,branchLimit,floor(seed*65535.+.5));crownTree=1.+arrival;'],
      ['varying vec3 lookAt;\n', 'varying vec3 lookAt;varying float crownTree;\n'],
      ['if(crownForm.z>1.5)hue*=lively(kind,seed);', // The record still has the fraction that says how cold the season is.
      'if(crownTree>.5){if(crownKind.w<.5)hue*=lively(detail.w,seed);crownBare=kindBare(detail.w,seed);}'],
    ]),
    fragmentSource: splice(fragmentSource.slice(0, from) + crown + fragmentSource.slice(to), [
      ['varying vec3 lookAt;\n', 'varying vec3 lookAt;varying float crownTree;\n'],
      ['if(crownForm.z>1.5){pose();', 'if(crownTree>.5){pose();'],
      before('vec4 branch=texture2D(atlas,coordinates.xy);', `if(cardCover.x>=0.){
      float sample_=grainAt(gl_FragCoord.xy);
      if(sample_<cardCover.x||sample_>=cardCover.y)discard;
    }
    `),
      before('color=albedo*lit*(.581+.789*detail.r);', `if(cardCover.x>=0.){
      // Match the dimmer understory pigment on individually lit organs.
      gTone=albedo*(.62+.74*detail.r)*.56;
      if(laden.x+laden.y>.002&&snowPlant(ladenAt,gN,leaf,.4,.6*sat(1.-gAo),gTone,gRough,gN)>.6)gKind=1.;
    }
    `),
    ]),
  }
})
