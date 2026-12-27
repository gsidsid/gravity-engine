/** Still water of swamps, bogs and lakes, drawn on the ground itself: the land
 * is level at the height of the water there (planet/marsh.rs), and every vertex
 * carries the depth. Peat stains it like tea, so the bed shows in the
 * shallows only. Tussocks stand in it, mud lies around it, and duckweed and
 * lily pads cover it where it is warm, shallow and out of the wind. */
export const mereGLSL = `
struct Mere{
  float water; // share of open water
  float mud;   // share of bare wet mud beside it
  float raft;  // share of floating leaves
  float mound; // share of a tussock standing in it
  vec3 tone;   // linear, of water and leaves together
  vec2 lean;
  float rough;
};
// Leaves that float flat, each at a place, of a size and an age of its own:
// share, age, and how it is tipped.
vec4 pads(vec2 q,float many,float soft){
  vec2 i=floor(q),f=q-i;
  ivec2 c=ivec2(i);
  vec4 top=vec4(0.);
  float order=-1.;
  for(int k=0;k<9;k++){
    ivec2 o=ivec2(k%3-1,k/3-1);
    vec2 h=lots(c+o);
    float own=fract(h.x*61.7+h.y*17.3);
    if(own>many)continue;
    float r=.22+.3*fract(h.y*7.9);
    vec2 d=f-vec2(o)-.5-h*.8;
    float far=length(d),turn=atan(d.y,d.x)+40.*h.x;
    // A notch runs from the rim to the stalk, and the rim is a little wavy.
    float slit=abs(fract(turn/6.2831853)-.5)*6.2831853*far;
    float in_=1.-smoothstep(r-soft,r+soft,far*(1.+.05*sin(5.*turn)));
    in_*=smoothstep(.0,.02+soft,slit-.12*far);
    float high=fract(h.x*23.1);
    if(in_<.02||high<order)continue;
    order=high;
    top=vec4(max(in_,top.x),fract(h.x*13.7),h*.1+d/r*.05);
  }
  return top;
}
Mere mereAt(vec2 p,float deep,float footing,float range,float warm,float shade,float windy,float salt){
  Mere m=Mere(0.,0.,0.,0.,vec3(0.),vec2(0.),.05);
  // The vertices know the depth every eight metres. The rim between them is
  // as ragged as roots and peat make it.
  vec4 a=swell(p/9.3+5.1),b=swell(oblique*p/2.7+11.7),c=vec4(0.),d=vec4(0.);
  if(footing<.5)c=swell(p/.71+3.9)*(1.-smoothstep(.2,.5,footing));
  if(footing<.12)d=swell(oblique*p/.17+8.3)*(1.-smoothstep(.05,.12,footing));
  float torn=.34*a.x+.22*b.x+.11*c.x+.04*d.x;
  float bed=deep+torn*(1.-smoothstep(.35,1.1,deep));
  float soft=.012+.25*min(1.,footing);
  m.water=smoothstep(-soft,soft,bed);
  m.mud=smoothstep(-.34,-.12,bed+.1*b.y)*(1.-m.water);
  // Sedge builds its own small islands wherever it can reach the bed.
  float reach=(1.-smoothstep(.12,.6,bed))*smoothstep(-.2,.02,bed);
  float seen=1.-smoothstep(.15,.6,footing);
  if(reach>.01&&seen>0.&&salt<.5){
    vec4 t=clumps(p/.74,.42*reach*smoothstep(-.1,.3,a.y+.5*b.y),.95*c.xy+.55*d.xy);
    m.mound=seen*smoothstep(.04,.2,t.x+.12*d.y);
    m.lean=-t.yz*.35*m.mound;
    m.water*=1.-m.mound;
  }
  if(m.water<=0.)return m;
  float under=max(0.,bed);
  // Rotting leaves on the bed, and the light that comes back from it through
  // brown water.
  vec3 floor_=mix(vec3(.034,.027,.017),vec3(.085,.068,.043),sat(.5+.8*b.y+.7*c.y));
  floor_=mix(floor_,vec3(.2,.165,.115)*(1.+.25*c.x+.2*d.x),salt);
  if(footing<.06&&under<.6&&salt<.5){
    vec4 t=pads(p/.16+.3*c.xy,.55,.05+footing*4.);
    floor_=mix(floor_,mix(vec3(.03,.02,.012),vec3(.13,.085,.04),t.y),t.x*.8*(1.-smoothstep(.03,.06,footing)));
  }
  m.tone=floor_*exp(-(under+.02)*mix(vec3(3.4,4.8,8.),vec3(1.6,1.1,1.6),salt))+vec3(.0032,.0036,.0024);
  // Creeks between banks carry fine mud, more in some reaches than in others.
  m.tone+=vec3(.026,.0165,.0075)*warm*(1.-salt)*smoothstep(.05,.7,under)*sat(.7+.7*a.y);
  // Air over open water moves it a little. Between trees it hardly does.
  float open_=smoothstep(.45,1.3,deep)*(1.-.8*shade);
  float blow=windy*(.12+.88*open_)*sat(.6+1.2*a.y);
  float t_=prevailing.z;
  if(footing<.35){
    vec4 w=swell(p/.55+vec2(.9,.6)*t_),u=swell(oblique*p/.23-vec2(.5,.8)*t_);
    m.lean+=m.water*(.09*w.zw+.05*u.zw)*blow*(1.-smoothstep(.1,.35,footing));
  }
  m.rough=mix(.045,.17,sat(blow*(.35+smoothstep(.05,.4,footing))));
  // Duckweed drifts together in still corners, and closes over small pools.
  float calm=(1.-salt)*warm*(1.-smoothstep(.55,1.2,deep))*(1.-.6*open_);
  if(calm>.01){
    vec4 e=swell(oblique*p/31.+2.7);
    float drift=e.x+.55*a.y+.3*b.y+.16*c.y+.08*d.y;
    float film=smoothstep(-.03,.05,drift-.62+.5*(1.-calm));
    // Single leaves of a few millimetres at the feet of the viewer.
    if(footing<.02){
      vec4 s=pads(p/.013,.96,.12);
      film*=mix(1.,.35+.65*s.x*(.7+.6*s.y),1.-smoothstep(.004,.02,footing));
    }
    vec3 weed=mix(vec3(.075,.095,.014),vec3(.16,.18,.032),sat(.5+.7*c.y+.6*d.x+.5*b.x));
    m.tone=mix(m.tone,weed*(1.+.5*d.y),film);
    m.lean*=1.-film;m.rough=mix(m.rough,.62,film);m.raft=film;
    // Lilies root in deeper water, in companies.
    float lily=smoothstep(.02,.3,e.y+.4*a.x-.12)*smoothstep(.1,.3,deep)*(1.-.8*film);
    if(lily>.01){
      const float size=.46;
      float near_=1.-smoothstep(.1,.3,footing/size);
      vec4 q=vec4(.42*lily,.5,0.,0.);
      if(near_>0.)q=mix(q,pads(p/size+.05*c.xy,.75*lily,.02+footing/size),near_);
      vec3 leaf=mix(vec3(.05,.105,.02),vec3(.13,.185,.045),fract(q.y*5.3));
      leaf=mix(leaf,vec3(.27,.17,.04),smoothstep(.88,.97,q.y));
      leaf*=1.+.25*d.x;
      m.tone=mix(m.tone,leaf,q.x);m.raft=max(m.raft,q.x);
      m.lean=mix(m.lean,q.zw,q.x);m.rough=mix(m.rough,.32,q.x);
    }
  }
  return m;
}
`
