/** Bare rock from a hand's breadth to a mountain side. The same broken surface
 * is read at sizes a factor of five apart, and the distance picks which three.
 * So a face shows blocks, joints and ledges from any distance, and a closer
 * look adds smaller ones instead of enlarging the large ones. */
export const crag = `
// The first layer is broken rock, the second its beds, alike in every row.
uniform mediump sampler2DArray crags;
#if defined(BADLANDS)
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
struct Rock{vec3 lean;float high;float tone;float hard;};

vec4 outcropAt(vec2 uv,vec2 dx,vec2 dy){return textureGrad(crags,vec3(uv,0.),dx,dy);}
// The finest size would show its repeat. Copies shifted by a slow noise meet
// along the edges of the blocks.
vec4 outcropVaried(vec2 uv,vec2 dx,vec2 dy,float k){
  k*=7.;
  float i=floor(k),f=k-i;
  vec4 a=outcropAt(uv+sin(vec2(3.,7.)*i),dx,dy),b=outcropAt(uv+sin(vec2(3.,7.)*(i+1.)),dx,dy);
  return mix(a,b,smoothstep(.38,.62,f-.3*(a.z-b.z)));
}

// The side of a rock face. f runs along it and up, b counts the beds.
void face(vec2 f,vec2 fx,vec2 fy,float size,float part,float k,out vec4 low,out vec4 mid,out vec4 high){
  float s=pow(5.,-size);
  high=outcropVaried(f*s+size*.37,fx*s,fy*s,k);
  s*=.2;
  mid=outcropAt(f*s+(size+1.)*.37,fx*s,fy*s);
  s*=.2;
  low=outcropAt(f*s+(size+2.)*.37,fx*s,fy*s);
}

Rock rockAt(vec3 p,vec3 n,vec3 px,vec3 py,float range,vec4 broad,vec4 patchy){
  // The finest tile covers about 360 pixels.
  float level=clamp(log(max(range,1.)*.33)*.62133,0.,4.2);
  float size=floor(level),part=level-size;
  vec3 share=vec3(part,1.,1.-part);
  float k=broad.w+.6*patchy.w;

  // Each face is seen from the side it looks to.
  vec2 turn=n.xz*n.xz;
  float east=smoothstep(.36,.64,turn.x/max(1e-6,turn.x+turn.y)+.25*(patchy.z-.5));
  vec4 al=vec4(.5),am=al,ah=al,bl=al,bm=al,bh=al;
  if(east>.01)face(p.zy,px.zy,py.zy,size,part,k,al,am,ah);
  if(east<.99)face(p.xy+vec2(371.,0.),px.xy,py.xy,size,part,k,bl,bm,bh);
  vec2 u=((al.xy-.5)*share.x+(am.xy-.5)*share.y+(ah.xy-.5)*share.z)*2.*east;
  vec2 w=((bl.xy-.5)*share.x+(bm.xy-.5)*share.y+(bh.xy-.5)*share.z)*2.*(1.-east);
  vec4 low=mix(bl,al,east),mid=mix(bm,am,east),high=mix(bh,ah,east);

  Rock o;
  o.lean=vec3(w.x,u.y+w.y,u.x);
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
  // The finest beds are faint, or a slab would look like planed wood.
  o.lean.y+=dot(vec3(a.x,b.x,c.x)*2.-1.,share*vec3(1.,1.,.45))*.8*layered;
  o.tone+=dot(vec3(a.z,b.z,c.z)-.5,share*vec3(.3,.3,.1))*layered;
  o.high+=dot(vec3(a.y,b.y,c.y)-.3,share*vec3(.3,.3,.25))*layered;
  o.hard=mix(.5,b.w,layered);
  return o;
}
`
