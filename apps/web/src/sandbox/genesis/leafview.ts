import { before, splice, spliced } from '../light/splice.ts'
import { box, corners, needleOf, piece, wide } from './leafage.ts'
import { natives, organs } from './natives.ts'
import { finer, skinned, twigTraits, type Source } from './spray.ts'
import { brush, cell, cells, close, far, field, finer as detail, layers, side, views } from './sprigs.ts'

// Draws the lists of `leafage.ts` with the shader of the grown trees: the same
// wind, ground, colour and snow. A leaf is a bent plate of its own that points
// where it grew, and its outline is worked out for each pixel, so it is sharp
// at any distance. A shoot of a conifer is a brush: rows of needles all around
// a stem, seen from where the eye is and not as a flat picture of one.
// Groups of leaves, and needles further off than arm's length, come from the
// sheets of `sprigs.ts`.

const row = (v: number[]) => `vec4(${v.map((x) => x.toFixed(4)).join(',')})`
/** Needles: length in metres, lean from the stem, needles along a length of
 * one, width per length. */
const needles = `const vec4 kindNeedle[${natives.length}]=vec4[${natives.length}](${natives
  .map(({ leaf, genome: g }) =>
    row(
      leaf === organs.needles
        ? [needleOf(g), g.lean + 0.2, g.tuft > 8 ? 9 : 7.5, g.tuft > 8 ? 0.02 : 0.042]
        : [0, 0, 0, 0],
    ),
  )
  .join(',')});\n`
/** Leaves like an open hand: how far the lobes part, or 0. */
const hands = `const float kindHand[${natives.length}]=float[${natives.length}](${natives.map(({ genome: g }) => (g.palm > 0.5 ? Math.max(0.05, g.cut) : 0).toFixed(3)).join(',')});\n`

const table = String.raw`
uniform highp usampler2D leafage;
// Slot of the tree, piece of its list, metres up to which all of it is drawn,
// and how many there are.
attribute vec4 sheaf;
vec3 position,treeNormal;vec4 trait,own;
varying vec3 leafAcross;varying vec2 leafUv;flat varying vec4 leafForm;flat varying vec3 leafOwn;
vec4 leafLight=vec4(1.,0.,0.,0.);
float part(uint w,int at,int bits,float low,float high){return low+(high-low)*float((w>>uint(at))&((1u<<uint(bits))-1u))/float((1<<bits)-1);}
vec3 unfold(vec2 e){vec3 v=vec3(e,1.-abs(e.x)-abs(e.y));float t=max(0.,-v.z);v.xy+=vec2(v.x>=0.?-t:t,v.y>=0.?-t:t);return normalize(v);}
void leafAt(int room,int corners,float height,vec3 toEye,float d,int kind){
  int i=gl_VertexIndex>>2,c=gl_VertexIndex&3,rank=int(sheaf.y)*${piece}+i,block=corners*${piece};
  position=vec3(0.);treeNormal=vec3(0.,1.,0.);trait=vec4(0.);own=vec4(0.);
  leafAcross=vec3(1.,0.,0.);leafUv=vec2(0.);leafForm=vec4(0.);leafOwn=vec3(0.);
  float held=min(sheaf.w,float(room)),near_=sheaf.z/d,keep=min(held,sheaf.w*near_*near_);
  if(float(rank)>=held||float(rank/block*block)>=keep)return;
  int at=int(sheaf.x)*room+rank;
  uvec4 w=texelFetch(leafage,ivec2(at&${wide - 1},at/${wide}),0);
  // A block is a fair sample, and so is any share of it by the keys. The last
  // few of those drawn grow in, so none appears at once.
  float turn_=float(rank/block*block)+float(w.w&16383u)*float(block)/16384.;
  float open=keep>=held?1.:clamp((keep-turn_)/(.15*keep),0.,1.);
  if(open<=0.)return;
  float larger=sqrt(sheaf.w/max(1.,keep));
  vec3 foot=vec3(part(w.x,0,16,-${box.side.toFixed(3)},${box.side.toFixed(3)}),part(w.y,0,16,${box.low.toFixed(3)},${box.high.toFixed(3)}),part(w.x,16,16,-${box.side.toFixed(3)},${box.side.toFixed(3)}));
  vec3 way=unfold(vec2(part(w.z,0,10,-1.,1.),part(w.z,10,10,-1.,1.)));
  float turned=part(w.y,16,7,0.,1.),long_=exp2(part(w.y,23,9,-13.,0.));
  leafLight=vec4(part(w.z,20,6,0.,1.),part(w.w,16,6,-1.,1.),part(w.z,26,6,-1.,1.),part(w.w,22,6,-1.,1.));
  int what=int((w.w>>14u)&3u);
  float key=float(w.w&16383u),side=c==1||c==2?1.:-1.,t=c>1?1.:0.;
  own.x=key/65535.;
  leafOwn=vec3(key,larger,kindHand[kind]);
  if(what==1){
    // A twig: a strip that faces the eye, round by its normals.
    float r=exp2(turned*10.-15.);
    vec3 across=normalize(cross(way,toEye)+vec3(1e-5,0.,0.));
    r=max(r*(1.-.35*t),.00028*d/height)*open;
    position=foot+way*long_*t+across*side*r;
    treeNormal=normalize(across*side*1.2+toEye);
    trait=vec4(0.,.22,side*.25+.5,t);
    return;
  }
  trait=vec4(1.,.6,side*.5+.5,t);
  // Long needles make a brush so wide that a few cover a crown by themselves.
  // A long shoot without side shoots looks like a rod, so those go
  // first. Where a full tree comes near the eye each needle is drawn.
  float whole_=(what==2&&kindNeedle[kind].z>8.?2.6:1.06)+.22*fract(key*.4142136);
  if(what==2&&kindNeedle[kind].z<=8.)whole_-=.6*smoothstep(.16,.34,long_*height)*max(smoothstep(1.,1.05,larger),smoothstep(7.,14.,length(toEye*d+vec3(0.,.55*height,0.)-foot*height)));
  if(larger>whole_){
    // One plate for several of them, which bunch() draws one by one. It leans
    // towards the eye, so it hides more than a leaf would and can be smaller.
    bool shoot=what==2;
    vec3 face=normalize(cross(way,abs(way.y)>.9?vec3(1.,0.,0.):vec3(0.,1.,0.)));
    if(!shoot){float a=(turned-.5)*6.283185307;face=cos(a)*face+sin(a)*cross(way,face);}
    if(dot(face,toEye)<0.)face=-face;
    vec3 flat_=normalize(mix(face,toEye,shoot?.6:.45)),along=normalize(way-flat_*dot(way,flat_)+vec3(1e-4,0.,0.)),across=cross(flat_,along);
    // Shoots in a bunch are all young ones, however long the twig is.
    float full=max(1.,larger/(shoot?4.:9.)),one=(shoot?min(1.4*long_,kindNeedle[kind].x*10./height):long_)*full,wide_=max(.75,mix(.41,.35,smoothstep(3.,8.,larger))*larger*(shoot?sqrt(long_*one):long_)/one+.12);
    vec2 uv=vec2(side,t*2.-1.)*wide_;
    position=foot+way*long_*.5+(across*uv.x+along*uv.y)*one*open;
    leafForm=vec4(3.,wide_,kindField[kind].x,shoot?1.:0.);
    leafUv=uv;leafAcross=across;treeNormal=shoot?normalize(toEye+.6*face):face;
    // Leaves turn to the light, so they lean out of the crown they grew in and
    // not towards whoever looks. This shades the crown as one round body, and
    // each bunch as a lump of its own with a light and a dark side.
    treeNormal=normalize(treeNormal*.55+leafLight.yzw/max(.12,length(leafLight.yzw))+vec3(0.,.25,0.)+.8*(across*side+along*(t*2.-1.)));
    return;
  }
  if(what==2){
    vec4 n=kindNeedle[kind];
    float l=n.x*larger/height*open,L=long_*mix(1.,larger,.6);
    foot-=way*.5*(L-long_);
    vec3 across=normalize(cross(way,toEye)+vec3(1e-5,0.,0.)),up=cross(toEye,across);
    float ca=dot(way,toEye),sa=sqrt(max(0.,1.-ca*ca)),pad=l*1.1;
    float u=c>1?L*sa+pad:-pad,v=side*pad;
    position=foot+way*L*.5+up*(u-.5*L*sa)+across*v;
    // The free end of a shoot trembles.
    position+=across*t*L*.16*kindForm[kind].z*leafShake(key);
    leafUv=vec2(u,v)/l;leafForm=vec4(l*height>.045*d?2.:1.5,L/l,sa,ca);leafOwn.z=kindField[kind].y;
    leafAcross=across;treeNormal=toEye;
    return;
  }
  vec4 cut=kindBlade[kind];
  float l=long_*larger*open*(leafOwn.z>0.?1.14:1.),half_=leafOwn.z>0.?.62:1.22*cut.x;
  // Leaves stream to lee and flutter on their stalks.
  float shake=kindForm[kind].z*leafShake(key);
  vec2 lee=airWay(airWind.xz)*.55*kindForm[kind].z*airPress(airWind.xz,300.);
  way=normalize(way+vec3(lee.x,-.1*length(lee),lee.y));
  vec3 first=normalize(cross(way,abs(way.y)>.9?vec3(1.,0.,0.):vec3(0.,1.,0.))),second=cross(way,first);
  float a=(turned-.5)*6.283185307;
  vec3 face=cos(a)*first+sin(a)*second,across=cross(way,face);
  // The tip hangs and the plate is twisted a little, each leaf its own way.
  float own_=fract(key*.6180339),bend=(.15+.5*own_)*t,twist=(fract(key*.7548777)-.5)*.9*(t-.4)+.5*shake;
  vec3 across2=across*cos(twist)+face*sin(twist);
  position=foot+l*(way*t-face*(bend*.55-.3*shake*t)+across2*side*half_);
  treeNormal=normalize(face+way*bend*1.2-across*sin(twist));
  leafUv=vec2(t,side*half_);leafForm=vec4(1.,part(w.w,28,4,0.,1.),0.,0.);
  leafAcross=across2;
}
`

/** Light through the crown, as its own leaves let it: a mean and a way. Leaves
 * that grew in the shade are darker and bluer than those at the rim. */
export const lighted =
  'if(leafForm.x>.5){bough=vec2(clamp(leafLight.x+dot(leafLight.yzw,sun),0.,1.),.5+.5*clamp(leafLight.x+.5*leafLight.z,0.,1.));tint*=mix(vec3(.72,.84,.84),vec3(1.16,1.08,.88),smoothstep(.06,.55,leafLight.x));}\n  '

/** For the leaves here and for the branches of `farview.ts`. */
/** Behind a gap in the crown one leaf is in full sun and the next one is not,
 * where the crown lets through a share of it on the whole. */
export const flecked: [string, string] = [
  ' gSun=illumination.r*bough.x;',
  ' gSun=illumination.r*mix(bough.x,smoothstep(leafFleck.x-.2,leafFleck.x+.2,1.2*bough.x-.08),leafFleck.y);',
]
export const fields = `const vec2 kindField[${natives.length}]=vec2[${natives.length}](${field.map(([a, b]) => `vec2(${a}.,${b}.)`).join(',')});\n`
export const bunches = String.raw`
/** Several leaves or shoots around a point: a part of the field of its kind
 * from sprigs.ts, at a place and a turn of its own. leafForm: 3, radius of
 * the bunch in lengths of one leaf, layer of the field, 1 for shoots. */
vec4 bunch(vec3 n){
  uint key=uint(leafOwn.x);
  vec2 p=leafUv,dx=dFdx(p),dy=dFdy(p);
  float foot=.5*(length(dx)+length(dy)),edge=leafForm.y-.45,shoot=leafForm.w;
  vec4 r=fate(key,2u),z=fate(key,4u);
  // Leaves of a pixel or less would melt into one smooth sheet. The field is
  // twice as large then, and again, so tufts of leaves show as leaves did.
  float scale_=min(exp2(max(0.,floor(log2(max(foot,1e-4)*4.)+r.w))),max(1.,exp2(floor(log2(edge+.45)))));
  float a=shoot*.5*(z.x-.5)+(1.-shoot)*6.283185*z.x,ca=cos(a),sa=sin(a);
  mat2 turn=mat2(ca,sa,-sa,ca);
  vec2 from=z.yz*${(cells * cell).toFixed(2)},f=(turn*p/scale_+from)/${(cells * cell).toFixed(2)};
  vec4 s=texture(sprigs,vec3(f,leafForm.z)),o=texelFetch(sprigs,ivec3(ivec2(fract(f)*${side}.),int(leafForm.z+.5)),0);
  // Texels of the sheet to a pixel. Where it is magnified, shoots have tiles
  // with more detail, and each needle keeps its shape.
  float texels=foot/scale_*${(side / (cells * cell)).toFixed(2)};
  if(shoot>.5&&texels<.9){
    vec2 g=fract(f)*${(side * detail).toFixed(1)},q=mod(g,${side}.);
    ivec2 tile=min(ivec2(g/${side}.),ivec2(${detail - 1}));
    int sheet_=${close.map((n, k) => `${k < close.length - 1 ? `leafForm.z<${n}.5?` : ''}${layers.length + k * detail * detail}`).join(':')}+tile.y*${detail}+tile.x;
    s=textureLod(sprigs,vec3(clamp(q,vec2(.5),vec2(${side - 0.5}))/${side}.,float(sheet_)),0.);
    o=texelFetch(sprigs,ivec3(ivec2(q),sheet_),0);texels*=${detail}.;
  }
  if(s.r<.02)return vec4(0.);
  // Which leaf this is. One is there as a whole or not at all.
  vec2 off=(o.zw-.5)*${(2 * far.leaf).toFixed(2)},at=transpose(turn)*off*scale_+p;
  ivec2 id=ivec2(floor((turn*at/scale_+from)/${cell}));
  vec4 h=fate(key,uint(id.x*127+id.y*3301+70000));
  float turn_=atan(at.y,at.x),rim=edge*(1.+.28*sin(turn_*2.+6.28*r.x)+.2*sin(turn_*5.+6.28*r.z));
  // Nothing may reach over the edge of the card, or it ends in a straight cut.
  // Leaves stand looser towards the rim, so a bunch has no outline of its own.
  if(shoot>.5)rim=min(rim,edge+.05);
  else{edge=max(.3,leafForm.y-.45*scale_);rim=min(edge,rim*.95+edge*.55*(h.w-.5))-.12;}
  // Near the eye the sheet is drawn larger than it is, and its soft edges would
  // break up into dots. They stay one pixel wide.
  s.r=clamp((s.r-.4)/clamp(texels,.25,1.)+.4,0.,1.);
  // Thin leaves still hide what is behind them.
  float cover=length(at)>rim+.12?0.:min(1.,s.r*(1.+1.2*smoothstep(.04,.3,foot/scale_)));
  float tone=shoot>.5?s.g-.1+.12*(h.w-.5):s.g+.05+.16*(h.z-.5),own_=h.w;
  vec3 across=normalize(leafAcross),along=normalize(cross(across,n)),eye=normalize(organEye);
  vec3 lean=n+(1.5-.5*shoot)*((h.x-.5)*across+(h.y-.5)*along)-shoot*across*off.x*1.2;
  lean=normalize(lean);
  leafFleck=vec2(fract(h.y*7.7),(.85-.4*shoot)*(1.-smoothstep(.12,.45,foot/scale_)));
  organN=shoot>.5?normalize(lean+vec3(0.,.25,0.)):dot(lean,eye)<0.?-lean:lean;
  leafHue=(.9+.2*r.y)*mix(vec3(.8,.86,.92),vec3(1.2,1.12,.88),mix(own_,.5,.6*shoot))*mix(vec3(1.),vec3(1.15,1.05,.8),smoothstep(.7,1.,r.z)*.6*(1.-shoot));
  return vec4(tone,1.,0.,cover);
}
`

const drawn =
  String.raw`
varying vec4 organ;uniform highp sampler2DArray sprigs;
varying vec3 leafAcross;varying vec2 leafUv;flat varying vec4 leafForm;flat varying vec3 leafOwn;flat varying vec4 organCut,leafNeedle;
varying vec3 organEye;varying float broadLeaved;
const bool bunched=true;
vec3 leafHue=vec3(1.),leafLean=vec3(0.),organN=vec3(0.,1.,0.);
bool organFlesh=false;float organKind=1.,barkDepth=0.,organGloss=0.;
// Whether the sun finds this leaf: its own draw, and how far it shows.
vec2 leafFleck=vec2(0.);
vec4 fate(uint a,uint b){
  uint h=a*0x9E3779B1u^(b+0x7F4A7C15u)*0x85EBCA77u;
  h^=h>>15;h*=0x2C1B3C6Du;h^=h>>12;h*=0x297A2D39u;h^=h>>15;
  uint k=h*0x9E3779B1u;k^=k>>14;
  return vec4(h&0xFFFFu,h>>16,k&0xFFFFu,k>>16)/65535.;
}
/** How far a point lies inside the outline of a leaf, in lengths of it. x
 * across, y along from the end of its stalk, r and q its own draws. */
float inside(vec2 p,vec4 r,vec4 q){
  if(leafOwn.z<=0.){
    float side=p.x>0.?r.w:fract(r.w*7.31);
    return p.y<0.||p.y>1.?-.1:bladeHalf(p.y,side,organCut,r)-abs(p.x);
  }
  // Lobes from one place near the stalk, each a pointed blade with a few teeth.
  p.y-=.2;
  float best=.13-length(p);
  p.x=abs(p.x)*(p.x>0.?1.+.1*(r.x-.5):1.-.1*(r.x-.5));
  for(int i=0;i<3;i++){
    float a=i==0?0.:i==1?.82+.12*(r.y-.5):1.72+.2*(r.z-.5),long_=i==0?.78:i==1?.68:.4;
    vec2 d=vec2(sin(a),cos(a));
    float t=dot(p,d)/long_,off=abs(p.x*d.y-p.y*d.x);
    if(t<=0.||t>=1.)continue;
    float s=t*3.4+.2*q.x,w=mix(.38,.27,leafOwn.z)*long_*pow(1.-t,.62)*min(1.,.55+1.6*t);
    w*=.8+.42*(1.-fract(s))*smoothstep(.2,.45,t)+.12*smoothstep(.35,0.,t);
    best=max(best,(w-off)*.8);
  }
  return best;
}
vec4 plate(vec3 n){
  uint key=uint(leafOwn.x);
  vec2 dx=dFdx(leafUv),dy=dFdy(leafUv);
  // A leaf seen nearly edge on is thin and not a haze.
  float foot=min(max(length(dx),length(dy)),2.5*sqrt(abs(dx.x*dy.y-dx.y*dy.x))+.01);
  vec3 across=normalize(leafAcross),along=normalize(cross(n,across));
  bool back=dot(n,organEye)<0.;
  float v=leafUv.y,u=leafUv.x,cover;
  vec4 r=fate(key,5u),q=fate(key,6u);
  float stalk=.1+.12*r.x;
  u=(u-stalk)/(1.-stalk);
  float in_=inside(vec2(v,u),r,q);
  cover=clamp(in_/max(foot,1e-4)+.5,0.,1.);
  if(u<.02)cover=max(cover,clamp((.011-abs(v))/max(foot,1e-4)+.5,0.,1.)*step(-stalk,u));
  // Smaller than a few pixels only the share that it covers is left.
  cover=mix(cover,.5,smoothstep(.4,.9,foot));
  float fine_=1.-smoothstep(.008,.035,foot);
  float rib=1.-smoothstep(.004,.012+foot,abs(v)),s=(u-abs(v)*.8)*(7.+4.*r.z);
  if(leafOwn.z>0.){
    // Ribs run out into each lobe.
    vec2 p=vec2(abs(v),u-.2);
    rib=max(rib,(1.-smoothstep(.004,.012+foot,abs(p.x*.682-p.y*.731)))*step(0.,p.x*.731+p.y*.682));
  }
  float vein=(1.-smoothstep(.02,.09+foot*9.,abs(fract(s)-.5)))*smoothstep(0.,.03,abs(v))*fine_;
  // Halves folded along the rib, and the blade raised between its veins.
  float sign_=v>0.?1.:-1.;
  n=normalize(n-across*sign_*(.16+.25*q.x)*smoothstep(0.,.03+foot,abs(v))+along*(fract(s)-.5)*.16*fine_);
  organN=back?-n:n;
  leafFleck=vec2(q.y,.85);
  // The lower side is paler and duller.
  float old=leafForm.y;
  leafHue=mix(vec3(1.),vec3(1.3,1.1,.62),smoothstep(.7,1.,q.z)*.5+.6*old)*(.8+.4*q.w)*(back?vec3(1.12,1.1,1.25):vec3(1.));
  return vec4(.56+.1*rib*fine_+.05*vein,1.,0.,cover);
}
/** What brush() and shoot() have in common: needles too fine for a pixel, the
 * way they face, and their colour. */
vec4 needled(uint key,float foot,float cover,float tone,vec2 round_,vec4 r){
  float L=leafForm.y,sa=leafForm.z,u=leafUv.x,v=leafUv.y,blur=smoothstep(.09,.3,foot);
  if(blur>0.){
    // How much they cover, with a ragged rim.
    float along=clamp(u,0.,L*sa),off=length(vec2(u-along,v)),k=floor(u*2.2+20.);
    vec4 e=fate(key,uint(int(k))*2u+(v>0.?1u:0u)+700u);
    float rim=(.85+.35*e.x)*max(.35,sin(leafNeedle.y));
    float in_=(1.-smoothstep(rim-.5*foot-.12,rim+.5*foot+.12,off))*min(1.,1.15-.35*off);
    if(cover<=0.){tone=.5;round_=vec2(clamp(v,-.8,.8),.7);}
    cover=mix(cover,in_,blur);
    tone=mix(tone,(.3+.24*e.y)*(.6+.35*min(1.,off)),blur);
    round_=mix(round_,vec2(clamp(v*1.1,-.9,.9)+(e.z-.5)*.8,.6),blur);
  }
  vec3 across=normalize(leafAcross),eye=normalize(organEye);
  organN=normalize(across*round_.x+eye*round_.y+vec3(0.,.25,0.));
  // This year's growth is a fresher green.
  leafHue*=(.85+.3*r.y)*mix(vec3(1.),vec3(1.35,1.3,.9),smoothstep(L*.55,L,u/max(sa,.1))*r.z);
  return vec4(tone,1.,0.,cover);
}
vec4 brush(){
  uint key=uint(leafOwn.x);
  float L=leafForm.y,sa=leafForm.z,ca=leafForm.w,u=leafUv.x,v=leafUv.y;
  float foot=max(length(vec2(dFdx(u),dFdx(v))),length(vec2(dFdy(u),dFdy(v))));
  float lean=leafNeedle.y,dens=leafNeedle.z,thick=leafNeedle.w,blur=smoothstep(.09,.3,foot);
  float open=1.,front=-2.,tone=.5;vec2 round_=vec2(0.);
  vec4 r=fate(key,3u);
  if(blur<1.)for(int m=0;m<9;m++){
    vec4 h=fate(key,uint(m)+20u);
    float a=(float(m)+.8*(h.x-.5)+r.x)*.6981317,c=cos(a),s=sin(a),tilt=lean*(.8+.4*h.y);
    if(s<-.8)continue;
    vec2 D=vec2(cos(tilt)*sa-sin(tilt)*s*ca,sin(tilt)*c);
    float dl=max(length(D),1e-3);
    // Which needle of this row passes the pixel.
    float base=abs(D.y)>.12?(u-v*D.x/D.y)/max(sa,.05):u/max(sa,.05);
    float j=clamp(floor(base*dens),0.,floor(L*dens));
    vec4 e=fate(key,uint(int(j)*16+m)+100u);
    float at=min(L,(j+.5+.7*(e.x-.5))/dens),taper=1.-.45*smoothstep(.75,1.,at/L);
    vec2 q=vec2(u-at*sa,v)-0.*D;
    float x=dot(q,D)/dl,len=(.75+.35*e.y)*dl*taper,off=abs(q.x*D.y-q.y*D.x)/dl;
    if(x<0.||x>len)continue;
    float w=thick*(1.-.7*x/len),in_=clamp((max(w,.5*foot)-off)/max(foot,1e-4)+.5,0.,1.)*min(1.,1.3*w/(.5*foot)+.15);
    open*=1.-in_;
    if(in_>.15&&s>front){front=s;tone=(.3+.26*e.z+.14*s)*(.5+.6*x/len);round_=vec2(c,s)*.8+(e.xy-.5)*.9;}
  }
  float cover=1.-open;
  // The stem between them.
  if(abs(v)<max(.055,.5*foot)&&u>0.&&u<L*sa&&front<mix(.62,.35,blur)){cover=max(cover,min(1.,.09/foot));tone=.4;leafHue=mix(vec3(2.1,.95,.75),vec3(1.),blur);round_=vec2(v*12.,.8);}
  return needled(key,foot,cover,tone,round_,r);
}
/** The same from the sheets of sprigs.ts, for all but the nearest. */
vec4 shoot(){
  uint key=uint(leafOwn.x);
  float L=leafForm.y,sa=leafForm.z,ca=leafForm.w,u=leafUv.x,v=leafUv.y;
  float foot=max(length(vec2(dFdx(u),dFdx(v))),length(vec2(dFdy(u),dFdy(v))));
  vec4 r=fate(key,3u);
  float along=max(sa,.35),w=u/along,view=leafOwn.z+floor(min(ca*.5+.5,.999)*${views}.);
  vec2 f=vec2(w/${brush.long}.+r.x,(r.y<.5?-v:v)/${brush.high}+.5);
  vec4 s=texture(sprigs,vec3(f,view)),o=texelFetch(sprigs,ivec3(ivec2(fract(f)*${side}.),int(view+.5)),0);
  // Only needles that stand on this piece of the stem.
  float base=(w-(o.z-.5)*${(2 * far.needle).toFixed(1)})*along,wood=smoothstep(.8,.95,s.g);
  float cover=abs(v)>1.14||base<-.12||base>L*sa+.12?0.:min(1.,s.r*(1.+.5*smoothstep(.03,.15,foot)));
  float c=(o.w*2.-1.)*(r.y<.5?-1.:1.),tone=mix(s.g,.4,wood);
  leafHue=mix(vec3(1.),vec3(2.1,.95,.75),wood);
  return needled(key,foot,cover,tone,vec2(c,.75*sqrt(max(0.,1.-c*c)))*.8+(tone-.4)*vec2(1.2,.8),r);
}
` +
  bunches +
  String.raw`vec4 organAt(vec2 uv,float species,vec3 n){if(leafForm.x>2.5)return bunch(n);return leafForm.x>1.75?brush():leafForm.x>1.25?shoot():plate(n);}
`

/** Shader of the grown trees in, shader of their leaves out. `room` is the
 * number of entries that a slot holds. */
export const leaves = (room: number) =>
  spliced(({ vertexSource, fragmentSource }: Source) => {
    const from = fragmentSource.indexOf('\nvarying vec4 organ;'),
      to = fragmentSource.indexOf('void main(){', from)
    if (from < 0 || to < 0) throw Error('Shader of the grown trees changed')
    return {
      vertexSource: splice(vertexSource, [
        ['attribute vec3 position,treeNormal;', ''],
        ['attribute vec4 trait;', ''],
        ['attribute vec4 own;', ''],
        // The leaf fragment supplies its own organKind. Leaving the output on
        // the vertex side makes Babylon synthesize a conflicting fragment input.
        ['flat varying vec4 organCut,organRind;flat varying vec3 organMiddle,organSpine;', 'flat varying vec4 organCut;'],
        ['flat varying float organKind;', ''],
        ['organKind=organShow(code);', 'float organKind=organShow(code);'],
        [twigTraits, ''],
        [finer, 'vec2 finer=vec2(0.);'],
        ['int slot=int(own.y*65535.+.5);', 'int slot=int(sheaf.x+.5);'],
        [
          'organ=own;',
          `vec3 stood=cameraPosition-(world*vec4(landPoint(origin.xyz),1.)).xyz-vec3(0.,.55*origin.w,0.);
  int kind_=kindAt(detail.w);leafNeedle=kindNeedle[kind_];
  float away_=length(stood);
  leafAt(${room},${corners(room)},origin.w,away_>1e-5?stood/away_:vec3(0.,0.,1.),max(1.,away_),kind_);
  organ=own;`,
        ],
        ['void main(){', needles + hands + fields + table + 'flat varying vec4 leafNeedle;void main(){'],
        // Light through the crown, as its own leaves let it.
        before('bulge=normalize(', lighted),
        ['*(genes&&habit.w<.5?1.05:1.604)*(.72+.42*h);', '*1.604;'],
      ]),
      fragmentSource: splice(fragmentSource.slice(0, from) + '\n' + drawn + fragmentSource.slice(to), [
        [skinned, ''],
        flecked,
        // Leaves let light through, so shade among them is green and not black.
      ]),
    }
  })
