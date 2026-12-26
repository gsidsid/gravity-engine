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
// stands out. tone: a shade for every block. hard: resistance of the bed.
struct Rock{vec3 lean;float high;float tone;float hard;};

vec4 outcropAt(vec2 uv,vec2 dx,vec2 dy){return textureGrad(crags,vec3(uv,0.),dx,dy);}
// Copies shifted by a slow noise meet along the edges of the blocks.
// Stagger the blend by a third of a cycle per octave. Only one of the
// three sizes needs a second sample. The others have finished or not begun.
vec4 rockJoint(vec4 a,vec4 b,float t){
  return mix(a,b,smoothstep(.18,.82,t-.17*(a.z-b.z)));
}
void face(vec2 f,vec2 fx,vec2 fy,vec3 scale,float size,vec2 a,vec2 b,float band,float t,
          out vec4 low,out vec4 mid,out vec4 high){
  high=outcropAt(f*scale.x+size*.37+a,fx*scale.x,fy*scale.x);
  mid=outcropAt(f*scale.y+(size+1.)*.37+(band<.5?b:a),fx*scale.y,fy*scale.y);
  low=outcropAt(f*scale.z+(size+2.)*.37+(band<1.5?b:a),fx*scale.z,fy*scale.z);
  float s=band<.5?scale.x:band<1.5?scale.y:scale.z;
  vec4 other=outcropAt(f*s+(size+band)*.37+b,fx*s,fy*s);
  if(band<.5)high=rockJoint(high,other,t);
  else if(band<1.5)mid=rockJoint(mid,other,t);
  else low=rockJoint(low,other,t);
}

Rock rockAt(vec3 p,vec3 n,vec3 px,vec3 py,float range,vec4 broad,vec2 folds){
  // The finest tile covers about 360 pixels.
  float level=clamp(log(max(range,1.)*.33)*.62133,0.,4.2);
  float size=floor(level),part=smoothstep(0.,1.,level-size);
  vec3 scale=pow(vec3(.2),size+vec3(0.,1.,2.));
  // An octave keeps its own scale, offset and copy as the camera moves
  // it from low to mid to high. Count the three blends from low to high.
  float phase=21.*(broad.w+.6*(.5+folds.y))+1.;
  float tick=floor(phase)+size,cycle=floor((tick+.5)/3.);
  float band=2.-(tick-3.*cycle),t=fract(phase);
  vec2 first=sin(vec2(3.,7.)*cycle),next=sin(vec2(3.,7.)*(cycle+1.));

  // Each face is seen from the side it looks to.
  vec2 turn=n.xz*n.xz;
  float east=smoothstep(.377,.623,turn.x/max(1e-6,turn.x+turn.y)+.25*folds.x);
  vec4 al=vec4(.5),am=al,ah=al,bl=al,bm=al,bh=al;
  if(east>0.)face(p.zy,px.zy,py.zy,scale,size,first,next,band,t,al,am,ah);
  if(east<1.)face(p.xy+vec2(371.,0.),px.xy,py.xy,scale,size,first,next,band,t,bl,bm,bh);
  vec2 u=(am.xy+mix(ah.xy,al.xy,part)-1.)*2.*east;
  vec2 w=(bm.xy+mix(bh.xy,bl.xy,part)-1.)*2.*(1.-east);
  vec4 low=mix(bl,al,east),mid=mix(bm,am,east),high=mix(bh,ah,east);

  // Blend two complete pairs. At the handoff the next pair is identical,
  // including the finer layer's reduced contrast and the bed underneath it.
  vec2 coarse=mix(mid.zw,low.zw,part)-.5,fine=mix(high.zw,mid.zw,part)-.5;
  Rock o;
  o.lean=vec3(w.x,u.y+w.y,u.x);
  o.high=.8*coarse.x+.7*fine.x;
  o.tone=.6*coarse.y+.5*fine.y;

  // Beds run through the whole mountain, tilted and gently folded. Joints
  // shift them, and here and there the rock has none.
  vec3 tilt=vec3(.11,1.,-.07);
  float bed=dot(p,tilt)+45.*(broad.w-.5);
  float dx=dot(px,tilt),dy=dot(py,tilt);
  vec3 s=.5*scale;
  vec4 c=textureGrad(crags,vec3(bed*s.x+.03*high.z,.5,1.),vec2(dx*s.x,0.),vec2(dy*s.x,0.));
  vec4 b=textureGrad(crags,vec3(bed*s.y+.03*mid.z,.5,1.),vec2(dx*s.y,0.),vec2(dy*s.y,0.));
  vec4 a=textureGrad(crags,vec3(bed*s.z+.03*low.z,.5,1.),vec2(dx*s.z,0.),vec2(dy*s.z,0.));
  float layered=mix(bedded*.35,min(1.,bedded*1.5),smoothstep(.3,.7,broad.z+.5*folds.y));
  // The finest beds are faint, or a slab would look like planed wood.
  vec4 thick=mix(b,a,part),thin=mix(c,b,part);
  o.lean.y+=((thick.x*2.-1.)+.45*(thin.x*2.-1.))*.8*layered;
  o.tone+=(.3*(thick.z-.5)+.1*(thin.z-.5))*layered;
  o.high+=(.3*(thick.y-.3)+.25*(thin.y-.3))*layered;
  o.hard=mix(.5,thick.w,layered);
  return o;
}
`
