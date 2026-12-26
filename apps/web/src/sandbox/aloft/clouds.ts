/** Clouds as seen from above their tops: banks with a height of their own, the
 * light on them, and their shadows. Lengths are km. A place is a vector from the
 * middle of the planet along the axes that turn with it, so a pattern stays
 * where it is while the planet turns under the eye.
 *
 * The weather chart says how much cloud there is and of what kind. Its samples
 * lie far apart, so every shape below some 50 km comes from `cloudBase`, the
 * noise that the low sky is made of. */
export const cloudsAloft = `
// The level base of the banks, and a height that none of them passes.
#define FOOT 1.
#define CREST 5.6
// How much the clouds of the low sky take over close to the eye. They are the
// same that a landing ship meets, so none changes its shape on the way down.
float closeBy=0.;
float handed(vec3 off){return closeBy*(1.-smoothstep(40.,60.,length(off)));}
struct Weather{float cover;float heaped;float ice;vec3 bend;};
vec4 grown(vec3 g,float period,float seen){return textureLod(cloudBase,g/period,max(0.,log2(seen*128./period)));}
// Lows of the middle latitudes, as directions with a reach in km. Air turns
// around them, faster further in, which winds the weather into spirals.
const vec4 lows[8]=vec4[8](
  vec4(0.698,0.254,0.669,300.),
  vec4(-0.266,0.570,0.777,260.),
  vec4(-0.714,-0.333,0.616,230.),
  vec4(0.196,-0.539,0.819,280.),
  vec4(0.383,0.663,-0.643,290.),
  vec4(-0.533,0.308,-0.788,250.),
  vec4(-0.338,-0.724,-0.602,270.),
  vec4(0.484,-0.280,-0.829,300.));
vec3 wound(vec3 g,float much){
  for(int i=0;i<8;i++){
    vec3 axis=lows[i].xyz;
    vec3 off=g-axis*planetKm;
    float far=dot(off,off)/(lows[i].w*lows[i].w);
    if(far>=1.)continue;
    float turn=sign(axis.z)*much*(1.-far)*(1.-far)/(1.+1.5*far),c=cos(turn),s=sin(turn);
    g=g*c+cross(axis,g)*s+axis*dot(axis,g)*(1.-c);
  }
  return g;
}
Weather weatherAt(vec3 g,float seen){
  Weather w;
  // The fine shapes are younger than the large ones and less drawn out.
  vec3 fresh=wound(g,.75)-g;
  g=wound(g,2.7);
  // Winds turn around each other. That draws the edges of the weather out into
  // fronts and hooks, where the chart only has smooth spots.
  vec4 a=grown(g+71.,1500.,seen),b=grown(g.yzx-33.,430.,seen);
  vec3 up=g/planetKm;
  w.bend=cross(up,vec3(a.a,a.r,a.g)-vec3(.5,.42,.36))*210.+cross(up,vec3(b.a,b.r,b.g)-vec3(.5,.42,.36))*62.;
  vec3 at=normalize(g+w.bend);
  vec3 sky=textureLod(skyMap,vec2(atan(at.y,at.x)*.159154943+.5,asin(clamp(at.z,-1.,1.))*.318309886+.5),0.).rgb;
  w.bend=fresh+w.bend*.35;
  w.cover=sky.r;w.heaped=sky.g;w.ice=sky.b;
  return w;
}
// How far a place lies inside a bank, zero at its rim, in the spread of the
// noise, and the height of its top.
float bankOver(vec3 g,Weather w,float seen,out float top){
  vec3 q=g+w.bend;
  vec4 a=grown(q,210.,seen);
  // The noise is close to a bell curve, so this much of it leaves the asked share.
  float gap=clamp(1.-w.cover,.002,.998),gate=4.91*(pow(gap,.14)-pow(1.-gap,.14));
  // A sheet is broad and torn at its rim, heaps are round and keep apart.
  float inside=(mix(.44*a.a+.26*a.r-.372,.2*a.r+.24*a.g-.233,w.heaped))*20.-gate;
  top=FOOT;
  if(inside<-2.2)return inside;
  vec4 b=grown(q+(a.arg-.45)*vec3(5.)+9.,26.,seen);
  inside+=mix(.18*b.a+.12*b.r-.161,.32*b.r+.24*b.g-.304,w.heaped)*20.;
  // Heaps rise like domes, about as high as they are wide. A sheet is level.
  float dome=sqrt(clamp(inside*.3,0.,1.));
  top+=mix(.25+.9*dome,.15+(.8+1.3*w.cover+1.4*smoothstep(1.5,3.5,inside)*w.cover)*dome*(.55+.9*b.g),w.heaped);
  // Close by, the heads have heads of their own.
  float fine=1.-smoothstep(.12,.45,seen);
  if(fine>0.){
    vec4 e=grown(g+(b.rgb-.45)*.9,3.7,seen);
    inside+=fine*mix(1.6,2.6,w.heaped)*(.6*e.r+.4*e.g-.54);
    top+=fine*dome*mix(.25,1.1,w.heaped)*(e.g-.48);
  }
  return inside;
}
// Share of a pixel that a bank fills. What is finer than a pixel turns to grey.
float filled(float inside,float heaped,float seen){
  float lost=smoothstep(1.,14.,seen),rim=mix(1.3,.4,heaped)+1.3*lost;
  // Rims and thin sheets let the ground through.
  return smoothstep(-rim*mix(.4,1.,lost),rim,inside)*mix(.16,1.,smoothstep(-.4,2.2,inside));
}
// Water at a height over a place.
float blunt=0.;
float waterAt(vec3 g,float z,Weather w,float seen){
  if(z>CREST)return 0.;
  float top,inside=bankOver(g,w,seen,top);
  return filled(inside,w.heaped,seen)*smoothstep(top+.12+.4*blunt,top-.25-blunt,z)*smoothstep(FOOT-.15,FOOT+.1,z);
}
vec3 eyeAt;
// The same on a ray, between the weather at its two ends.
float alongAt(vec3 p,float m,Weather a,Weather b,float seen,out Weather w){
  w.cover=mix(a.cover,b.cover,m);w.heaped=mix(a.heaped,b.heaped,m);w.ice=0.;w.bend=mix(a.bend,b.bend,m);
  float r=length(p);
  float left=1.-handed(p-eyeAt);
  return left<=0.?0.:left*waterAt(p*(planetKm/r),r-planetKm,w,seen);
}
vec3 fixedOn(vec3 v){return vec3(dot(v,globeAxes[0]),dot(v,globeAxes[1]),dot(v,globeAxes[2]));}
// Share of the sun that reaches the land at a place, n its direction in the
// picture.
float sunUnder(vec3 n,float seen){
  float up=dot(n,sun);
  if(up<=.01)return 1.;
  float way=1.1/max(.1,up),shade=0.;
  vec3 over=normalize(n*planetKm+sun*(FOOT+way)),off=over*(planetKm+FOOT)+center*planetKm;
  float near=handed(off);
  if(near>0.&&cloudBody.z>.01)shade=near*.86*smoothstep(.12,.62,ground(cloudOrigin-advection.xz+off.xz).x);
  if(near<1.){
    vec3 p=fixedOn(over)*planetKm;
    Weather w=weatherAt(p,seen);
    float top;
    if(w.cover>.02)shade+=(1.-near)*.86*filled(bankOver(p,w,max(seen,.4),top),w.heaped,seen)*mix(.8,1.,w.heaped);
  }
  return 1.-shade*smoothstep(.01,.12,up);
}
/** Light from the banks along a ray, and the share that passes them. \`limit\` is
 * the way to the ground in radii, or below zero, and \`at\` the way to the cloud. */
vec4 banksAlong(vec3 d,float b,float c,float limit,float pixel,out float at){
  at=limit;
  float up=CREST/planetKm,k=up*(2.+up),disc=b*b-(c-k);
  if(disc<=0.||b<=0.&&c>k)return vec4(0.,0.,0.,1.);
  float root=sqrt(disc),start=max(0.,c>k?(c-k)/(b+root):0.),end=b+root;
  float low=(FOOT-.1)/planetKm,kl=low*(2.+low),dl=b*b-(c-kl);
  if(dl>0.&&b>0.&&c>kl)end=(c-kl)/(b+sqrt(dl));
  if(limit>0.)end=min(end,limit);
  // Past its lowest point a ray only climbs out again, behind what it has met.
  else if(b>start)end=min(end,b);
  if(end<=start)return vec4(0.,0.,0.,1.);
  vec3 eye=eyeAt=fixedOn(-center)*planetKm,ray=fixedOn(d),s=fixedOn(sun);
  float from=start*planetKm,way=(end-start)*planetKm;
  float wide=(start+.5*(end-start))*pixel*planetKm;
  vec3 mid=eye+ray*(from+.5*way);
  float slant=max(.05,abs(dot(ray,normalize(mid)))),seen=wide*inversesqrt(slant);
  // The weather changes over many kilometres, so its two ends are enough.
  Weather near=weatherAt(normalize(eye+ray*(from+.12*way))*planetKm,seen);
  Weather far=weatherAt(normalize(eye+ray*(from+.88*way))*planetKm,seen);
  if(max(near.cover,far.cover)<.02)return vec4(0.,0.,0.,1.);
  // Heights smaller than a pixel need no walk.
  int steps=seen>3.5?5:seen>1.?9:14;
  float step=way/float(steps),shift=mix(cloudShift(),.5,smoothstep(.05,.3,seen));
  // The rims are as soft as a step is high, or they show the steps.
  blunt=min(1.,.6*step*slant);
  float passes=1.,hit=-1.,before=0.,mean=0.;
  Weather w=near;
  for(int i=0;i<steps&&passes>.03;i++){
    float t=(float(i)+shift)*step;
    float water=alongAt(eye+ray*(from+t),t/way,near,far,seen,w);
    if(water<=.01){before=t;continue;}
    if(hit<0.){
      // The place where the ray went in, for a clear edge between two steps.
      float a=before,e=t;
      for(int k=0;k<4;k++){
        float half_=.5*(a+e);
        if(alongAt(eye+ray*(from+half_),half_/way,near,far,seen,w)>.35*water)e=half_;else a=half_;
      }
      hit=e;
    }
    float share=passes*(1.-exp(-water*step*mix(1.6,4.5,w.heaped)));
    mean+=share*max(t,hit);passes-=share;
  }
  if(hit<0.)return vec4(0.,0.,0.,1.);
  at=(from+hit)/planetKm;
  // Light from a little inside, where the folds still differ.
  hit=mix(hit,mean/(1.-passes),.5);
  vec3 p=eye+ray*(from+hit);
  alongAt(p,hit/way,near,far,seen,w);
  float r=length(p),z=r-planetKm;
  float high=dot(p,s)/r;
  // What stands towards the sun, near by for the folds and far off for the long
  // shadows of a low sun.
  float wet=0.,reach=max(.35,.8*seen);
  for(int i=0;i<4;i++){
    vec3 q=p+s*reach;
    float l=length(q);
    wet+=waterAt(q*(planetKm/l),l-planetKm,w,max(seen,.3*reach))*min(reach,3.)*.8;
    reach*=2.7;
  }
  float top,inside=bankOver(p*(planetKm/r),w,seen,top);
  // Deep cloud sends back more light than a shallow one.
  float deep=smoothstep(-.4,3.4,inside)*mix(.62,1.,w.heaped);
  float open=sat((z-FOOT)/max(.3,top-FOOT));
  vec3 beam=sunAt(z,high);
  float day=smoothstep(-.2,.3,high),lit=smoothstep(-.05,.07,high)*sat(.35+.75*high);
  float c1=dot(d,sun),silver=.12*pow(sat(c1),6.);
  // Drops scatter every colour alike, so light that has gone round among them
  // is whiter than the beam.
  vec3 mild=mix(beam,vec3(dot(beam,vec3(.3,.5,.2))),.55*smoothstep(.02,.3,high));
  vec3 light=mild*lit*(.62*exp(-2.2*wet)+.3*exp(-.35*wet)+silver)+vec3(.06,.088,.13)*day*(.35+.65*open)+vec3(.0005,.0008,.0014);
  return vec4(light*mix(.1,.27,deep)*(1.-passes),passes);
}
// High ice, drawn out by the wind into strands.
float iceAt(vec3 g,Weather w,float seen){
  if(w.ice<.01)return 0.;
  vec3 q=g+w.bend;
  q=vec3(q.xy*.45,q.z*1.6);
  vec4 a=grown(q,240.,seen),b=grown(q.zxy+a.rga*9.,47.,seen);
  float gap=clamp(1.-.8*w.ice,.004,.996);
  float inside=(.4*a.a+.25*a.r+.35*b.a-.52)*17.-4.91*(pow(gap,.14)-pow(1.-gap,.14));
  return smoothstep(-1.,3.6,inside);
}
`
