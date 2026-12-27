/** Bare rock from a hand's breadth to a mountain side. The same broken surface
 * is read at sizes a factor of five apart, and the distance picks which three.
 * So a face shows blocks, joints and ledges from any distance, and a closer
 * look adds smaller ones instead of enlarging the large ones. */
export const crag = `
// The first layer is broken rock, the second its beds, alike in every row.
uniform mediump sampler2DArray crags;
#if defined(GLOBE)
float bedded=.55;
#elif defined(BADLANDS)
const float bedded=1.;
#elif defined(DESERT)
const float bedded=.85;
#elif defined(GLACIAL)
const float bedded=.4;
#else
const float bedded=.55;
#endif
// lean: the way the surface tips, along the ground and up. high: how far it
// stands out. tone: a shade for every block. edge: how far a ledge juts out.
// deep: how much of the relief below the picture shows, from none to all.
struct Rock{vec3 lean;float high;float tone;float hard;float deep;};

vec4 outcropAt(vec2 uv,vec2 dx,vec2 dy){return textureGrad(crags,vec3(uv,0.),dx,dy);}
// The finest size would show its repeat. Copies shifted by a slow noise meet
// along the edges of the blocks.
vec4 outcropVaried(vec2 uv,vec2 dx,vec2 dy,float k){
  k*=7.;
  float i=floor(k),f=k-i;
  vec4 a=outcropAt(uv+sin(vec2(3.,7.)*i),dx,dy),b=outcropAt(uv+sin(vec2(3.,7.)*(i+1.)),dx,dy);
  return mix(a,b,smoothstep(.38,.62,f-.3*(a.z-b.z)));
}

// Joints keep their directions from the largest block to the smallest. Every size
// is turned a little, or all three would run down a slope side by side, like bark.
mat2 turnOf(float e){float a=.35*sin(2.1*e);return mat2(cos(a),sin(a),-sin(a),cos(a));}
vec4 upright(vec4 c,mat2 turn){return vec4((c.xy-.5)*turn+.5,c.zw);}

// How far, in tiles.
const float JAG=.007;

// The side of a rock face. f runs along it and up, b counts the beds.
void face(vec2 f,vec2 fx,vec2 fy,float size,float part,float k,mat2 t0,mat2 t1,mat2 t2,out vec4 low,out vec4 mid,out vec4 high){
  float s=pow(5.,-size);
  high=upright(outcropVaried(t0*f*s+size*.37,t0*fx*s,t0*fy*s,k),t0);
  s*=.2;
  // A large block is drawn with many pixels to a texel, so its edge would be a
  // soft bend. The smaller blocks on it break that edge up.
  mid=upright(outcropAt(t1*f*s+(size+1.)*.37+(high.xy-.5)*JAG,t1*fx*s,t1*fy*s),t1);
  s*=.2;
  low=upright(outcropAt(t2*f*s+(size+2.)*.37+(mid.xy+high.xy-1.)*JAG,t2*fx*s,t2*fy*s),t2);
}

// Where the eye meets the blocks around p. A flat picture seen at a low angle is
// only squeezed into streaks. In relief the blocks in front hide the gaps behind
// them, and their edges stand against the next ones. No distance ends it: it fades
// where it would shift the picture by less than a pixel. dot_ is the width of one.
vec3 deeper(vec3 p,vec3 n,vec3 v,vec3 px,vec3 py,vec3 way,float level,float range,float k,out float deep){
  deep=0.;
  vec3 skim=v-n*dot(n,v);
  float dot_=min(length(px),length(py));
  // Two sides that show alike would shift apart, so there it stays flat.
  float clear_=smoothstep(.5,.7,max(way.x,max(way.y,way.z)));
  // At most TALL metres stand out, and half of that to either side.
  const float TALL=14.;
  if(clear_<=0.||.42*TALL*length(skim)<dot_)return p;
  // Nearby the two larger of the three sizes stand out, far away the two
  // smaller ones, whose ledges are as high as real ones. From 60 to 300 m the
  // sizes stay the same, so the rock keeps its shape while the eye comes closer.
  float at_=level+1.-clamp(log(max(range,1.)/60.)*.62133,0.,1.);
  float size=floor(at_),part=at_-size;
  // About a third of the height the picture stands for. At full height the blocks
  // swim, because the outline of the land stays flat. One size hands over to the
  // next with the distance, or a step in height would follow the viewer around.
  float s1=pow(5.,-size),s2=.2*s1,h1=.1*(1.-part)/s1,h2=.1*part/s2;
  float low=min(1.,TALL/(h1+h2));
  deep=clear_*smoothstep(1.,3.,.42*low*(h1+h2)*length(skim)/dot_);
  if(deep<=0.)return p;
  h1*=low*deep;h2*=low*deep;
  float top=.42*(h1+h2);
  vec2 from=vec2(0.);
  vec3 a=vec3(1.,0.,0.),b=vec3(0.,1.,0.);
  // The side that shows most decides. Its axes are those of rockAt.
  if(way.x>max(way.y,way.z))a=vec3(0.,0.,1.);
  else if(way.z>way.y){a=vec3(.83,0.,-.56);b=vec3(.56,0.,.83);from.y=173.;}
  else from.x=371.;
  // One metre of height moves what is seen this far along the ground.
  vec3 along=skim/max(dot(n,v),.2);
  vec2 f=vec2(dot(p,a),dot(p,b))+from,g=vec2(dot(along,a),dot(along,b));
  vec2 fx=vec2(dot(px,a),dot(px,b)),fy=vec2(dot(py,a),dot(py,b));
  mat2 m1=turnOf(size)*s1,m2=turnOf(size+1.)*s2;
  vec2 o1=vec2(size*.37),o2=vec2((size+1.)*.37);
  // The finest size is drawn from shifted copies. Take the one that shows.
  if(size==floor(level))o1+=sin(vec2(3.,7.)*floor(7.*k+.5));
  float gap=0.,was=0.,at=top;
  // The more slanted the view, the more there is to cross. Steps finer than a
  // pixel would show nothing.
  int many=int(min(mix(6.,19.,min(1.,.4*length(g))),4.+2.*top*length(skim)/dot_));
  float step_=2.*top/float(many-1);
  for(int i=0;i<many;i++){
    vec2 q=f+g*at;
    float h=h1*(outcropAt(m1*q+o1,m1*fx,m1*fy).z-.5)+h2*(outcropAt(m2*q+o2,m2*fx,m2*fy).z-.5);
    gap=at-h;
    if(gap<=0.)break;
    was=gap;at-=step_;
  }
  if(gap<0.)at+=step_*-gap/max(was-gap,1e-4);
  return p+along*clamp(at,-top,top);
}

Rock rockAt(vec3 p,vec3 n,vec3 v,vec3 px,vec3 py,float range,float bare,vec4 broad,vec4 patchy){
  // The finest tile covers about 360 pixels.
  float level=clamp(log(max(range,1.)*.33)*.62133,0.,4.2);
  float size=floor(level),part=level-size;
  vec3 share=vec3(part,1.,1.-part);
  float k=broad.w+.6*patchy.w;
  mat2 t0=turnOf(size),t1=turnOf(size+1.),t2=turnOf(size+2.);

  // Each face is seen from the side it looks to, and slabs that lie flatter
  // than halfway from above. So no slope draws the pattern out into streaks.
  vec2 turn=n.xz*n.xz;
  float flat_=smoothstep(.4,.6,n.y*n.y+.25*(patchy.y-.5));
  float east=smoothstep(.36,.64,turn.x/max(1e-6,turn.x+turn.y)+.25*(patchy.z-.5));
  vec3 way=vec3(east*(1.-flat_),(1.-east)*(1.-flat_),flat_);
  vec4 low=vec4(0.),mid=low,high=low,l,m,h;
  Rock o;
  o.deep=0.;
  if(bare>.05)p=deeper(p,n,v,px,py,way,level,range,k,o.deep);
  o.lean=vec3(0.);
  if(way.x>.01){
    face(p.zy,px.zy,py.zy,size,part,k,t0,t1,t2,l,m,h);
    low+=l*way.x;mid+=m*way.x;high+=h*way.x;
    o.lean.zy+=((l.xy-.5)*share.x+(m.xy-.5)*share.y+(h.xy-.5)*share.z)*2.*way.x;
  }
  if(way.y>.01){
    face(p.xy+vec2(371.,0.),px.xy,py.xy,size,part,k,t0,t1,t2,l,m,h);
    low+=l*way.y;mid+=m*way.y;high+=h*way.y;
    o.lean.xy+=((l.xy-.5)*share.x+(m.xy-.5)*share.y+(h.xy-.5)*share.z)*2.*way.y;
  }
  if(way.z>.01){
    // Turned, so that joints do not run with the grid of the map.
    const mat2 across=mat2(.83,.56,-.56,.83);
    face(across*p.xz+vec2(0.,173.),across*px.xz,across*py.xz,size,part,k,t0,t1,t2,l,m,h);
    low+=l*way.z;mid+=m*way.z;high+=h*way.z;
    o.lean.xz+=(((l.xy-.5)*share.x+(m.xy-.5)*share.y+(h.xy-.5)*share.z)*2.*way.z)*across;
  }
  // The parts left out above are too small to see, but would darken the sum.
  vec3 kept=step(vec3(.01),way)*way;
  float whole=1./(kept.x+kept.y+kept.z);
  low*=whole;mid*=whole;high*=whole;o.lean*=whole;

  o.high=dot(vec3(low.z,mid.z,high.z)-.5,share*vec3(.8,.8,.7));
  o.tone=dot(vec3(low.w,mid.w,high.w)-.5,share*vec3(.6,.6,.5));

  // Beds run through the whole mountain, tilted and gently folded. Joints
  // shift them, and here and there the rock has none.
  vec3 tilt=vec3(.11,1.,-.07);
  float bed=dot(p,tilt)+45.*(broad.w-.5);
  float dx=dot(px,tilt),dy=dot(py,tilt);
  float s=.5*pow(5.,-size);
  vec4 c=textureGrad(crags,vec3(bed*s+.03*high.z,.5,1.),vec2(dx*s,0.),vec2(dy*s,0.));s*=.2;
  vec4 b=textureGrad(crags,vec3(bed*s+.03*mid.z,.5,1.),vec2(dx*s,0.),vec2(dy*s,0.));s*=.2;
  vec4 a=textureGrad(crags,vec3(bed*s+.03*low.z,.5,1.),vec2(dx*s,0.),vec2(dy*s,0.));
  float layered=mix(bedded*.35,min(1.,bedded*1.5),smoothstep(.3,.7,broad.z+.5*(patchy.w-.5)));
  // On a slab that lies nearly along the beds their edges run out into wide
  // stripes, so there the joints decide.
  layered*=1.-.85*smoothstep(.5,.75,n.y);
  // The finest beds are faint, or a slab would look like planed wood.
  o.lean.y+=dot(vec3(a.x,b.x,c.x)*2.-1.,share*vec3(1.,1.,.45))*.8*layered;
  o.tone+=dot(vec3(a.z,b.z,c.z)-.5,share*vec3(.3,.3,.1))*layered;
  o.high+=dot(vec3(a.y,b.y,c.y)-.3,share*vec3(.3,.3,.25))*layered;
  o.hard=mix(.5,b.w,layered);
  return o;
}
`
