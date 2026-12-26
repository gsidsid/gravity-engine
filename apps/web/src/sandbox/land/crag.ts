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
// A single angle per scale leaves long parallel streaks across a mountain.
// Give each shifted copy its own rigid orientation. Change the copy at
// the same joint as the offset, never by rotating UVs under the camera.
mat2 turnOf(float scale,float copy){
  float a=1.1*scale+2.4*copy;
  return mat2(cos(a),sin(a),-sin(a),cos(a));
}
vec4 upright(vec4 c,mat2 turn){return vec4((c.xy-.5)*turn+.5,c.zw);}

void face(vec2 f,vec2 fx,vec2 fy,vec3 scale,float size,vec2 a,vec2 b,float band,float t,
          mat2 t0,mat2 t1,mat2 t2,mat2 turn,out vec4 low,out vec4 mid,out vec4 high){
  high=outcropAt(t0*f*scale.x+size*.37+a,t0*fx*scale.x,t0*fy*scale.x);
  mid=outcropAt(t1*f*scale.y+(size+1.)*.37+(band<.5?b:a),t1*fx*scale.y,t1*fy*scale.y);
  low=outcropAt(t2*f*scale.z+(size+2.)*.37+(band<1.5?b:a),t2*fx*scale.z,t2*fy*scale.z);
  float s=band<.5?scale.x:band<1.5?scale.y:scale.z;
  vec4 other=outcropAt(turn*f*s+(size+band)*.37+b,turn*fx*s,turn*fy*s);
  // Return both samples' slopes to the face before mixing.
  high=upright(high,t0);
  mid=upright(mid,t1);
  low=upright(low,t2);
  other=upright(other,turn);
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
  mat2 t0=turnOf(size,cycle);
  mat2 t1=turnOf(size+1.,band<.5?cycle+1.:cycle);
  mat2 t2=turnOf(size+2.,band<1.5?cycle+1.:cycle);
  mat2 nextTurn=turnOf(size+band,cycle+1.);
  vec2 first=sin(vec2(3.,7.)*cycle),next=sin(vec2(3.,7.)*(cycle+1.));

  // Each face is seen from the side it looks to, and slabs that lie flatter
  // than halfway from above. So no slope draws the pattern out into streaks.
  vec2 turn=n.xz*n.xz;
  float flat_=smoothstep(.4,.6,n.y*n.y+.25*(folds.y));
  float east=smoothstep(.36,.64,turn.x/max(1e-6,turn.x+turn.y)+.25*(folds.x));
  vec3 way=vec3(east*(1.-flat_),(1.-east)*(1.-flat_),flat_);
  vec4 low=vec4(0.),mid=low,high=low,l,m,h;
  // Fade a projection to zero before skipping its samples so camera
  // motion cannot cause a one-percent jump on polished cliff edges.
  way=max(way-.01,vec3(0.));
  way/=way.x+way.y+way.z;
  Rock o;
  o.lean=vec3(0.);
  if(way.x>0.){
    face(p.zy,px.zy,py.zy,scale,size,first,next,band,t,t0,t1,t2,nextTurn,l,m,h);
    low+=l*way.x;mid+=m*way.x;high+=h*way.x;
    o.lean.zy+=(m.xy+mix(h.xy,l.xy,part)-1.)*2.*way.x;
  }
  if(way.y>0.){
    face(p.xy+vec2(371.,0.),px.xy,py.xy,scale,size,first,next,band,t,t0,t1,t2,nextTurn,l,m,h);
    low+=l*way.y;mid+=m*way.y;high+=h*way.y;
    o.lean.xy+=(m.xy+mix(h.xy,l.xy,part)-1.)*2.*way.y;
  }
  if(way.z>0.){
    // Turned, so that joints do not run with the grid of the map.
    const mat2 across=mat2(.83,.56,-.56,.83);
    face(across*p.xz+vec2(0.,173.),across*px.xz,across*py.xz,scale,size,first,next,band,t,t0,t1,t2,nextTurn,l,m,h);
    low+=l*way.z;mid+=m*way.z;high+=h*way.z;
    o.lean.xz+=((m.xy+mix(h.xy,l.xy,part)-1.)*2.*way.z)*across;
  }

  // Blend two complete pairs. At the handoff the next pair is identical,
  // including the finer layer's reduced contrast and the bed underneath it.
  vec2 coarse=mix(mid.zw,low.zw,part)-.5,fine=mix(high.zw,mid.zw,part)-.5;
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
  // On a slab that lies nearly along the beds their edges run out into wide
  // stripes, so there the joints decide.
  layered*=1.-.85*smoothstep(.5,.75,n.y);
  // The finest beds are faint, or a slab would look like planed wood.
  vec4 thick=mix(b,a,part),thin=mix(c,b,part);
  o.lean.y+=((thick.x*2.-1.)+.45*(thin.x*2.-1.))*.8*layered;
  o.tone+=(.3*(thick.z-.5)+.1*(thin.z-.5))*layered;
  o.high+=(.3*(thick.y-.3)+.25*(thin.y-.3))*layered;
  o.hard=mix(.5,thick.w,layered);
  return o;
}
`
