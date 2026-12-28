/** Cold land: snow that the wind has packed and cut, bare ice, and ground that
 * stays frozen for years. Needs `lots`, `swell`, `clumps` and `oblique` of the
 * ground shader, and cells.ts. Every shape belongs to its place in the world, and the wind that lays
 * the snow turns them. All heights are metres. */
export const arcticGLSL = `
// Metres along the wind and across it.
vec2 downwind(vec2 p){return vec2(dot(p,lay),dot(p,vec2(-lay.y,lay.x)));}

// Wind presses snow into hard layers and then cuts them back from the side it
// comes from. What stays are tongues with a steep nose and stepped flanks, that
// trail off behind. Between fields of them the snow lies smooth.
float sastrugi(vec2 p,float px){
  vec2 w=downwind(p);
  vec4 b=swell(w*vec2(.037,.083)+3.7);
  vec4 a=swell(w*vec2(.21,.6)+b.xy*1.9);
  float cut=smoothstep(-.22,.16,b.y),t=a.x+.55+.5*b.x;
  float k=t*3.4,f=fract(k);
  // Uphill along the wind is the side that it cuts.
  float nose=mix(.95,.2,smoothstep(-.25,.2,a.z));
  float h=.12*mix(1.6*t,floor(k)+smoothstep(0.,nose,f),cut);
  if(px<.35){
    vec4 c=swell(w*vec2(.9,2.6)+a.xy*1.5+11.);
    float e=(c.x+.5)*3.;
    h+=.034*cut*(1.-smoothstep(.12,.35,px))*(floor(e)+smoothstep(0.,mix(.9,.3,smoothstep(-.3,.3,c.z)),fract(e)));
  }
  return h+.35*b.x;
}

// Ground that freezes hard in winter shrinks and cracks. Melt water fills the
// cracks and freezes, and year by year the wedges push up a rim on both sides.
// Distance to the nearest wedge, a number for each field, and the width of the trough.
// It is laid out in the metres of the closest station of the planet, so it stays
// where it is when a flight changes its chart. Where two of them meet runs a crack.
// "sown" is 0 for all that is laid out this way, and the number of the chart for the rest.
uniform vec4 homes[8],numbers[2];
struct Home{vec2 p;vec2 turn;float edge;vec2 inward;uint key;};
vec2 seenFrom(vec2 p,vec4 h){vec2 d=p-h.xy;return vec2(dot(d,h.zw),dot(d,vec2(-h.w,h.z)));}
Home homeAt(vec2 p){
  uint chart=sown;sown=0u;
  int a=0,b=0;float da=1e9,db=1e9;
  for(int k=0;k<8;k++){
    float d=length(p-homes[k].xy);
    if(d<da){b=a;db=da;a=k;da=d;}else if(d<db){b=k;db=d;}
  }
  int first=min(a,b),last=max(a,b);
  float sum=da+db,gap=.5*(a==first?db-da:da-db);
  if(abs(gap)<20.&&db<1e8)gap+=16.*swell(vec2(sum/67.,.37)).x+5.*swell(vec2(sum/13.,.71)).x;
  int own=gap>0.?first:last;
  vec4 h=homes[own];
  Home answer=Home(seenFrom(p,h),h.zw,abs(gap),normalize(h.xy-homes[own==first?last:first].xy+vec2(1e-3)),uint(numbers[own>>2][own&3]));sown=chart;return answer;
}
struct Wedge{float off;float id;float wide;vec2 inward;};
Wedge wedges(vec2 p){
  uint chart=sown;sown=0u;
  vec4 bend=swell(p/23.+7.1),kink=swell(p/4.7+2.9);
  vec2 q=(p+2.6*bend.xy+1.1*kink.xy)/17.;
  ivec2 c=ivec2(floor(q));vec2 f=q-floor(q),near=vec2(0.);ivec2 home=ivec2(0);
  float best=9.,edge=9.;vec2 inward=vec2(0.);
  for(int k=0;k<9;k++){
    ivec2 o=ivec2(k%3-1,k/3-1);vec2 r=vec2(o)+.5+.84*lots(c+o)-f;
    float d=dot(r,r);if(d<best){best=d;near=r;home=o;}
  }
  for(int k=0;k<25;k++){
    ivec2 o=home+ivec2(k%5-2,k/5-2);vec2 r=vec2(o)+.5+.84*lots(c+o)-f,d=r-near;
    if(dot(d,d)<1e-5)continue;
    d=normalize(d);
    float e=dot(.5*(near+r),d);
    if(e<edge){edge=e;inward=-d;}
  }
  // Some cracks are young and narrow, and in old ones the ice has melted out.
  Wedge answer=Wedge(edge*17.,lots(c+home+91).x+.5,max(.25,.75+.8*bend.y+.5*kink.y),inward);sown=chart;return answer;
}
Wedge wedgeAt(Home h){
  Wedge w=wedges(h.p);
  w.inward=w.inward.x*h.turn+w.inward.y*vec2(-h.turn.y,h.turn.x);
  if(h.edge<w.off){w.off=h.edge;w.inward=h.inward;}
  return w;
}
// Wet flats hold water in the middle of a field, drained ones have domed
// fields between deep troughs.
float wedged(float d,float wide,float dry){
  return -.42*wide*exp(-d*d/(wide*wide))+mix(.24*exp(-pow((d-2.1)/1.2,2.))-.1*smoothstep(2.5,5.,d),.1*smoothstep(0.,6.,d),dry);
}

// Frozen ground lets no water through, so it stands in fields with a rim and
// in lakes that have thawed out many of them. Metres inside the shore, less than 0
// on land. frost.ts has the same for plants.
float lowland(vec2 p,float moist,float grade){
  uint chart=sown;sown=0u;
  float least=1e9,all=0.,sum=0.;
  for(int k=0;k<8;k++)least=min(least,length(p-homes[k].xy));
  for(int k=0;k<8;k++){
    float share=1.-(length(p-homes[k].xy)-least)/1200.;
    if(share<=0.)continue;
    share*=share*(3.-2.*share);
    vec2 q=seenFrom(p,homes[k]);
    all+=share;sum+=share*(.5*swell(q/170.+3.3).x+.3*swell(q/43.+9.1).x);
  }
  float answer=moist+sum/all-.4*smoothstep(.002,.012,grade);sown=chart;return answer;
}
float lake(vec2 p,float low){uint chart=sown;sown=0u;float answer=45.*(low-.83)+2.4*swell(p/7.3+1.7).x;sown=chart;return answer;}
float pool(vec2 p,Wedge w,float off,float low){
  uint chart=sown;sown=0u;
  float answer=off-mix(10.,1.7,smoothstep(.0,.3,low-.68+.4*(w.id-.5)))-1.8*swell(p/3.1+5.7).x;sown=chart;return answer;
}
// Soil that froze from all sides was pressed up as bare round patches of silt.
// Inside of a patch, in shares of 2.9 metres.
float boils(vec2 p){
  uint chart=sown;sown=0u;
  vec2 q=p/2.9,i=floor(q),f=q-i;ivec2 c=ivec2(i);
  float inside=-9.;
  for(int k=0;k<9;k++){
    ivec2 o=ivec2(k%3-1,k/3-1);
    vec2 r=vec2(o)+.5+.7*lots(c+o)-f;
    inside=max(inside,.15+.46*lots(c+o+ivec2(31,17)).x-length(r));
  }
  float answer=inside+.3*swell(p/1.1).x-.6*(1.-smoothstep(-.02,.16,swell(p/61.+8.).x+.4*swell(p/17.).x));sown=chart;return answer;
}

// Straight breaks in a slab of ice, a few to each cell of the lattice, that cross
// as they please: signed distance to the nearest, its own number, how far to its end.
vec3 breaks(vec2 q){
  vec2 i=floor(q),f=q-i;ivec2 c=ivec2(i);
  vec3 near=vec3(9.,0.,0.);
  for(int k=0;k<9;k++){
    ivec2 o=ivec2(k%3-1,k/3-1);
    vec2 h=lots(c+o),g=lots(c+o+ivec2(57,113));
    float a=6.2831853*g.x;vec2 way=vec2(cos(a),sin(a)),d=f-vec2(o)-.5-h;
    float along=dot(d,way),reach=.55+.8*abs(g.y);
    float off=dot(d,vec2(-way.y,way.x))+.035*sin(along*5.+h.x*20.);
    float over=max(0.,abs(along)-reach);
    if(abs(off)+over<abs(near.x))near=vec3((off<0.?-1.:1.)*(abs(off)+over),g.y+.5,smoothstep(reach,.5*reach,abs(along)));
  }
  return near;
}
// Old ice without snow. One sees into it: broken planes that stand in the ice as
// pale veils below a sharp white line, clouds of bubbles, and blue between them.
vec3 blueIce(vec2 p,vec3 v,float px,out float rough,out vec2 lean){
  vec2 w=downwind(p),in_=v.xz/max(.35,sqrt(max(0.,1.77-dot(v.xz,v.xz))));
  vec4 wide=swell(p/37.+2.3),mid_=swell(p/8.3+wide.xy),small=swell(oblique*p/2.1+mid_.xy);
  float pale=sat(.4+.8*wide.x+.55*mid_.x+.35*small.x);
  vec3 tone=mix(vec3(.115,.225,.33),vec3(.33,.46,.555),pale);
  float white=0.;
  for(int k=0;k<4;k++){
    float size=k==0?23.:k==1?6.1:k==2?1.9:.47,seen=1.-smoothstep(.015,.06,px/size);
    if(seen<=0.)continue;
    vec2 q=p+.05*size*mid_.xy;
    if(k==1)q=oblique*q;
    vec3 b=breaks(q/size+float(k)*5.3);
    float d=b.x*size,thin=.004+.0011*size*(.4+b.y);
    // The plane leans away below the line, so its veil shows on one side.
    float slant=b.y>.5?d:-d,deep_=.018*size+.05;
    float veil=slant>0.?exp(-slant/deep_)*(.25+.6*smoothstep(-.2,.3,small.y)):0.;
    float line=(1.-smoothstep(.6,1.5,abs(d)/max(thin,.7*px)))*min(1.,thin/max(.7*px,1e-4)*1.6);
    white+=seen*b.z*(.42*veil+.75*line)*(k<2?1.:k==2?.6:.45*smoothstep(-.1,.25,small.w+mid_.y));
  }
  // Bubbles hang at a depth of a hand and more, and slide under the surface.
  for(int k=0;k<4&&px<.05;k++){
    float size=k==0?.31:k==1?.13:k==2?.034:.011,close_=1.-smoothstep(.12,.4,px/size);
    if(close_<=0.)break;
    vec4 b=clumps((p-in_*(k==0?.12:k==1?.3:k==2?.05:.021))/size,.05+.5*smoothstep(-.05,.35,mid_.y+.4*small.y),vec2(0.));
    // A film of air shows at its rim, and where the sun strikes it.
    float rim=length(b.yz),glow=.22+.6*smoothstep(.35,1.6,rim)+.9*(1.-smoothstep(0.,.32,length(b.yz-.55*sun.xz)));
    white+=close_*(1.-smoothstep(.02,.05,px))*(k==0?.12:k==1?.22:.5)*smoothstep(.0,.12+px/size,b.x)*glow*(.4+.6*b.w);
  }
  // Rime and blown grains lie in the shallow cups that summer left.
  float dust=smoothstep(.1,.5,small.x+.6*mid_.y+.3*wide.y);
  tone=mix(tone,vec3(.52,.61,.66),.45*dust);
  vec4 cups=swell(p/.62),long_=swell(w*vec2(.3,.9));
  float dent=1.-smoothstep(.08,.3,px);
  lean=.02*long_.w*vec2(-lay.y,lay.x)+.035*dent*cups.zw;
  // Sun and wind have licked shallow pits into it, down to the seams of its grains.
  float pits=1.-smoothstep(.01,.04,px);
  if(pits>0.){vec4 a=swell(p/.105),b=swell(oblique*p/.037+a.xy);lean+=pits*(.05*a.zw+.03*(b.zw*oblique));tone*=1.+.22*pits*(a.x+.6*b.x);}
  // Clouds of air too fine to see one by one, and faint seams between the grains.
  float hairs=1.-smoothstep(.0015,.006,px);
  if(hairs>0.){
    vec4 a=swell(p/.041+mid_.xy),b=swell(oblique*p/.0085+a.xy*1.4);
    Cell c=cellAt((p+.012*a.xy+.002*b.xy)/.036,23u,1.);
    white+=hairs*(.2*(1.-smoothstep(0.,.03+px/.036,c.edge))*smoothstep(-.1,.3,small.x+.8*a.y)+.2*smoothstep(.05,.4,a.x)*(.6+b.y));
    lean+=hairs*.05*(pairOf(c.key)-.5);
  }
  tone=mix(tone,vec3(.62,.71,.76),sat(white)*.85);
  rough=mix(.16,.42,sat(white+.8*dust));
  return tone;
}

// How far the wind keeps old ice free of snow, about -.5 to .5. It sweeps long
// tracts, most of all rises and slopes that face it.
float swept(vec2 p,float lee,float rise){
  vec2 w=downwind(p);
  vec4 wide=swell(w*vec2(.0007,.0016)+5.1),tract=swell(w*vec2(.006,.021)+wide.xy),patch_=swell(w*vec2(.043,.11)+tract.xy);
  return .75*wide.x+.35*tract.x+.2*patch_.x-.9*lee+.35*rise;
}

// Low plants of the cold: moss in the wet, sedge, dwarf birch that turns red,
// pale lichen on dry rims, and peat between the hummocks. Each kind grows in
// patches of every size, down to a hand, so no size of patch stands out.
vec3 tundra(vec2 p,float moist,float dry,float px){
  vec2 broad_=vec2(0.),fine_=vec2(0.);
  vec2 q=p;float size=47.;
  for(int k=0;k<7;k++){
    float seen=1.-smoothstep(.3,.8,px/size);
    if(seen<=0.)break;
    vec2 s=swell(q/size+float(k)*3.7).xy*seen;
    if(k<3)broad_+=s*(k==0?.8:.65);else fine_+=s*.62;
    q=oblique*q;size*=.39;
  }
  float wet=sat(moist+.7*broad_.x+.35*fine_.x-.4*dry);
  vec3 t=mix(vec3(.150,.118,.068),vec3(.098,.104,.048),smoothstep(.3,.75,wet));
  t=mix(t,vec3(.150,.078,.045),.55*smoothstep(.0,.55,broad_.y+.8*fine_.x));
  t=mix(t,vec3(.245,.232,.180),.6*smoothstep(.1,.7,fine_.y+.35*broad_.x+.45*dry-.15));
  t=mix(t,vec3(.062,.050,.038),.6*smoothstep(.15,.6,-fine_.x+.3*wet));
  return t*(.86+.3*fine_.y);
}

// What the climate says about a place. The mean of the whole year, in kelvin.
#ifdef WARM_TILE
// Only frost thresholds use these functions. Every threshold is at or
// below 277 K, even at a shared edge with a coarser neighbour.
float yearly(){return 277.5;}
#else
float yearly(){return 200.+127.5*lasting.w;}
#endif
#if defined(WARM_TILE) || defined(ALPINE_TILE)
float glacial(){return 0.;}
#else
// Share of old ice below the snow: where more falls than melts, for ever.
float glacial(){return smoothstep(.3,.8,lasting.y)*(1.-smoothstep(.3,.7,dry.w));}
#endif
// Share of ground that stays frozen below, and is level and soft enough to crack.
float frozen(float grade){
#ifdef ALPINE_TILE
  return 0.;
#else
  return (1.-smoothstep(264.,271.,yearly()))*(1.-smoothstep(.012,.05,grade))*(1.-smoothstep(.25,.7,dry.w))*(1.-.9*sat(lasting.z));
#endif
}

// Hummocks of peat and moss that frost pushes up: metres below their tops.
// How many of them there are is for "mounded" to say.
float hummocks(vec2 p){
  uint chart=sown;sown=0u;
  float s=swell(p/3.7+6.3).x+.45*swell(p/1.45+2.1).x;
  sown=chart;
  return .3*(1.-smoothstep(-.28,.22,s));
}
float mounded(float moist,float low){
  return (1.-smoothstep(270.,277.,yearly()))*smoothstep(263.,270.,biome.z)*smoothstep(.25,.45,moist)*(1.-smoothstep(.55,.72,low));
}

// Relief that is finer than the triangles of the ground, for an eye close to it.
// "at" is where the nearest crack was looked for. Around it the crack runs straight.
struct Hewn{float snow;float cracked;float dry;float full;vec2 at;Wedge crack;float mound;Home home;};
float reliefAt(vec2 p,Hewn r,float px){
  float h=0.;
  if(r.snow>0.)h+=r.snow*(sastrugi(p,px)-.62);
  if(r.cracked>0.)h+=r.cracked*(wedged(abs(r.crack.off+dot(p-r.at,r.crack.inward)),r.crack.wide,r.dry)-.24);
  if(r.mound>0.&&px<1.5){
    vec2 d=p-r.at;
    h-=r.mound*(1.-smoothstep(.4,1.5,px))*hummocks(r.home.p+vec2(dot(d,r.home.turn),dot(d,vec2(-r.home.turn.y,r.home.turn.x))));
  }
  return h*r.full;
}
// Where a view ray meets the relief. The triangles lie at its highest parts, so
// the ray goes on below them.
vec2 meet(vec2 p,vec3 v,vec3 n,Hewn r,float px){
  float down=max(.05,dot(v,n)/n.y),far=min(1.1*r.full/down,14.),before=0.,hit=far,over=0.,under=0.;
  // The finest steps of the snow are for the light alone.
  float stridePx=max(px,.01);
  px=max(px,.36);
  // At the outer edge even a full traverse can be subpixel. Keep
  // three intersection refinements, and shorten only the initial walk.
  float travel=far*length(v.xz);
  int steps=int(clamp(3.+travel/stridePx*3.,4.,11.));
  for(int i=1;i<=steps;i++){
    float t=far*float(i)/float(steps);t*=.3+.7*t/far;
    float gap=reliefAt(p-v.xz*t,r,px)+down*t;
    if(gap>0.){hit=t;under=gap;break;}
    before=t;over=gap;
  }
  // Between the last two steps the ground is nearly even, so aim at the crossing.
  for(int i=0;i<3;i++){
    float m=mix(before,hit,clamp(over/min(-1e-5,over-under),.08,.92)),gap=reliefAt(p-v.xz*m,r,px)+down*m;
    if(gap>0.){hit=m;under=gap;}else{before=m;over=gap;}
  }
  return p-v.xz*mix(before,hit,clamp(over/min(-1e-5,over-under),0.,1.));
}
// Sunlight past the ridges on the way to a place.
float past(vec2 p,vec3 n,Hewn r,float px){
  px=max(px,.36);
#ifdef ALPINE_TILE
  // No snow or cracks. Every sample lies between -.3*mound*full
  // and zero. If even the lowest point clears the tallest neighbour
  // at t=.31, none of the four sun samples can shade it. Round outwards.
  float climb=dot(sun,n)/n.y,dark=0.;
  if(climb<.02||.309*climb+.011>.301*r.mound*r.full)return 1.;
  float h=reliefAt(p,r,px);
#else
  float h=reliefAt(p,r,px),climb=dot(sun,n)/n.y,dark=0.;
  if(climb<.02)return 1.;
#endif
  for(int i=1;i<=4;i++){
    float t=.26*float(i*i)+.05;
#ifdef ALPINE_TILE
    if(h+climb*t+.011>0.)break;
#endif
    dark=max(dark,(reliefAt(p+sun.xz*t,r,max(px,.03*t))-h-climb*t-.012)/(.02+.05*t));
  }
  return 1.-sat(dark);
}
`
