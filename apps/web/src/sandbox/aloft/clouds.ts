import { bankWalk } from '../sky/handoff.ts'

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
#define CREST 5.
// How much the clouds of the low sky take over close to the eye. They are the
// same that a landing ship meets, so none changes its shape on the way down.
float handed(vec3 off){return closeBy*localCloud(length(off));}
${bankWalk}
// Every size of shape is turned its own way. Along the same axes the cells of the
// noise would agree, and banks would end on straight lines.
const mat3 turnA=mat3(2.,2.,-1.,-1.,2.,2.,2.,-1.,2.)/3.,turnB=mat3(2.,3.,6.,3.,-6.,2.,6.,2.,-3.)/7.;
struct Weather{float cover;float heaped;float ice;vec3 bend;};
vec4 grown(vec3 g,float period,float seen){return textureLod(cloudBase,g/period,max(0.,log2(seen*128./period)));}
// The noise as so many times its usual spread from its mean.
vec4 even(vec4 n){return (n-vec4(.59,.479,.45,.496))*vec4(10.2,10.2,10.2,11.);}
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
Weather chartAt(vec3 g,float seen){
  Weather w;
  // The fine shapes are younger than the large ones and less drawn out.
  vec3 fresh=wound(g,.75)-g;
  g=wound(g,2.7);
  // Winds turn around each other. That draws the edges of the weather out into
  // fronts and hooks, where the chart only has smooth spots.
  vec4 a=grown(turnB*g+71.,1500.,seen),b=grown(turnA*g-33.,430.,seen);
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
  // Each size of shape gets its share of one bell curve, so this gate leaves the
  // asked cover. Real cloud has shapes of all sizes at once, from banks as wide
  // as a country to specks.
  vec4 a=even(grown(turnA*q,210.,seen));
  float gap=clamp(1.-w.cover,.002,.998),gate=4.91*(pow(gap,.14)-pow(1.-gap,.14));
  // A sheet is broad and torn at its rim, heaps are small and keep apart.
  float broad=mix(.62*a.a+.36*a.r,.42*a.a+.2*a.r,w.heaped);
  float inside=broad-gate;
  top=FOOT;
  if(inside<-2.6)return inside;
  vec4 m=even(grown(turnB*q+17.,67.,seen));
  inside+=mix(.4*m.a+.25*m.r,.45*m.r,w.heaped);
  if(inside<-2.2)return inside;
  vec4 b=even(grown(turnB*(turnA*q)+(a.arg+m.gar)*.35+9.,26.,seen));
  inside+=mix(.3*b.r,.5*b.r+.25*b.g,w.heaped);
  vec4 e=even(grown(turnA*(turnB*g)+b.rgb*.12,8.3,seen));
  inside+=mix(.14*e.r,.4*e.r+.2*e.g,w.heaped);
  float dome=sqrt(clamp(inside*.3,0.,1.));
  // Tops are low beside their width. Only the middle of a deep bank towers, with
  // a smooth crown where the air above stops it.
  float tower=smoothstep(.9,2.1,broad+.3*m.r-gate*.5)*w.heaped*w.cover;
  top+=mix(.3+.4*dome+.05*b.r,.2+(.5+.4*w.cover)*dome+(.16*b.r+.1*e.r)*dome*(1.-.6*tower)+2.*tower*dome,w.heaped);
  // Close by, the heads have heads of their own.
  float fine=1.-smoothstep(.08,.3,seen);
  if(fine>0.){
    vec4 f=even(grown(g+b.rgb*.06,2.9,seen));
    inside+=fine*mix(.1,.3,w.heaped)*f.r;
    top+=fine*dome*mix(.03,.09,w.heaped)*f.r;
  }
  return inside;
}
// Share of a pixel that a bank fills. What is finer than a pixel turns to grey.
float filled(float inside,float heaped,float seen){
  float lost=smoothstep(1.,14.,seen),rim=mix(1.5,.8,heaped)+1.1*lost;
  // Rims and thin sheets let the ground through.
  return smoothstep(-rim*mix(.4,1.,lost),rim,inside)*mix(.12,1.,smoothstep(-.4,2.2,inside));
}
// Water at a height over a place.
float blunt=0.;
float waterAt(vec3 g,float z,Weather w,float seen){
  if(z>CREST||z<FOOT-.15-.5*blunt)return 0.;
  // The UNORM field has even().r <= (1-.59)*10.2 = 4.182. Bound
  // both ends of the height mix at dome=1, tower=heaped*cover.
  // Include the fine heads, the soft rim and 10 m for rounding.
  const float red=4.2,heads=(.16+.1)*red;
  float sheet=.7+.05*red;
  float tower=.7+.4*w.cover+heads+(2.-.6*heads)*w.heaped*w.cover;
  float fine=1.-smoothstep(.08,.3,seen);
  float cap=mix(sheet,tower,w.heaped)+fine*mix(.03,.09,w.heaped)*red;
  if(z>FOOT+cap+.13+.4*blunt)return 0.;
  float top,inside=bankOver(g,w,seen,top);
  return filled(inside,w.heaped,seen)*(1.-smoothstep(top-.25-blunt,top+.12+.4*blunt,z))*smoothstep(FOOT-.15-.5*blunt,FOOT+.1+.3*blunt,z);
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
// The global chart is shared across flights. A selected weather level
// affects only the observed column and its surroundings on the ground.
uniform vec4 cloudReport;
Weather weatherAt(vec3 g,float seen){
  Weather w=chartAt(g,seen);
  if(cloudReport.w>0.){
    vec3 off=g-fixedOn(vec3(0.,planetKm,0.));
    // Carry the boundary with the fronts of this weather system. Leave
    // the centre over the ship and the rest of the globe unchanged.
    vec3 wind=w.bend*min(.5,22./max(1.,length(w.bend)));
    float distance_=length(off+wind*smoothstep(30.,80.,length(off)));
    float weight=cloudReport.w*(1.-smoothstep(30.,118.,distance_));
    w.cover=mix(w.cover,cloudReport.x,weight);
    w.heaped=mix(w.heaped,cloudReport.y,weight);
    w.ice=mix(w.ice,cloudReport.z,weight);
  }
  return w;
}
// Track a patch on the planet about the ship. Use the same three-dimensional
// cloud field while a ray can still resolve its heads. The observer can move
// away from the patch even when the lens height stays put.
float columnShare(vec3 d,float sea){
  if(cloudReady<=0.||height<=20000.||sea<=0.||d.y>=-.52||cloudSteps<=0.)return 0.;
  float distance_=sea*planetKm;
  vec3 off=(sea*d-center-vec3(0.,1.,0.))*planetKm;
  float cover=smoothstep(.01,.07,max(cloudBody.z,cloudMiddle.z));
  float angular=1.-smoothstep(.11,.27,finest*distance_);
  return cloudReady*cover*angular*smoothstep(.52,.8,-d.y)*smoothstep(20000.,28000.,height)
    *(1.-smoothstep(40.,118.,length(off)))*(1.-smoothstep(80.,155.,distance_));
}
// Share of the sun at the sea, n its normal and toSea in km from the lens.
float sunUnder(vec3 n,float seen,vec3 toSea,float localDeck){
  float up=dot(n,sun);
  if(up<=.01&&(closeBy==0.||sun.y<=.02))return 1.;
  float way=1.1/max(.1,up),shade=0.;
  vec3 over=normalize(n*planetKm+sun*(FOOT+way)),off=over*(planetKm+FOOT)+center*planetKm;
  float near=max(handed(off),bankFade*localDeck);
  if(near>0.&&cloudBody.z>.01){
    // In the overlap, cast from the actual deck. Projecting the orbital
    // cloud base instead moves the shadow by kilometres under a low sun.
    vec3 lens=vec3(cloudOrigin.x-advection.x,height*.001,cloudOrigin.y-advection.z);
    shade=near*(1.-cloudShade(lens+toSea,sun));
  }
  if(near<1.&&bankFade>0.&&up>.01){
    vec3 p=fixedOn(over)*planetKm;
    Weather w=weatherAt(p,seen);
    float top;
    if(w.cover>.02)shade+=bankFade*(1.-near)*.86*filled(bankOver(p,w,max(seen,.4),top),w.heaped,seen)*mix(.8,1.,w.heaped)*smoothstep(.01,.12,up);
  }
  return 1.-shade;
}
/** Light from the banks along a ray, and the share that passes them. \`limit\` is
 * the way to the ground in radii, or below zero, and \`at\` the way to the cloud. */
vec4 banksAlong(vec3 d,float b,float c,float limit,float pixel,out float at){
  at=limit;
  float up=CREST/planetKm,k=up*(2.+up),disc=b*b-(c-k);
  if(bankFade==0.||disc<=0.||b<=0.&&c>k)return vec4(0.,0.,0.,1.);
  float root=sqrt(disc),start=max(0.,c>k?(c-k)/(b+root):0.),end=b+root;
  float low=(FOOT-.4)/planetKm,kl=low*(2.+low),dl=b*b-(c-kl);
  if(dl>0.&&b>0.&&c>kl)end=(c-kl)/(b+sqrt(dl));
  if(limit>0.)end=min(end,limit);
  // Past its lowest point a ray only climbs out again, behind what it has met.
  else if(b>start)end=min(end,b);
  if(end<=start)return vec4(0.,0.,0.,1.);
  vec3 eye=eyeAt=fixedOn(-center)*planetKm,ray=fixedOn(d),s=fixedOn(sun);
  float from=start*planetKm,way=(end-start)*planetKm;
  // Every sample (including the edge search) is in [from,from+way].
  // If even the far end belongs entirely to the local sky, alongAt
  // gives zero for the whole walk. Leave 100 m for globe subtraction.
  if(closeBy==1.&&handed(ray*(from+way+.1))==1.)return vec4(0.,0.,0.,1.);
  float wide=(start+.5*(end-start))*pixel*planetKm;
  vec3 mid=eye+ray*(from+.5*way);
  float slant=max(.05,abs(dot(ray,normalize(mid)))),seen=wide*inversesqrt(slant);
  // The weather changes over many kilometres, so its two ends are enough.
  Weather near=weatherAt(normalize(eye+ray*(from+.12*way))*planetKm,seen);
  Weather far=weatherAt(normalize(eye+ray*(from+.88*way))*planetKm,seen);
  if(max(near.cover,far.cover)<.02)return vec4(0.,0.,0.,1.);
  // Heights smaller than a pixel need no walk.
  // A ray that grazes the layer stays in it for long.
  float samples=bankSamples(seen,slant);
  int steps=int(ceil(samples));
  float step=way/samples,shift=mix(chartShift(),.5,smoothstep(.05,.3,seen));
  // A shape shorter than a step would show as a comb of slices.
  seen=max(seen,.45*step);
  // The rims are as soft as a step is high, or they show the steps.
  blunt=min(1.2,.6*step*max(slant,abs(dot(ray,normalize(eye+ray*from)))));
  // At the edge of the planet a pixel is taller than most clouds.
  blunt=max(blunt,min(2.,1.1*wide*(1.-slant)*(1.-slant)));
  float passes=1.,hit=-1.,before=0.,mean=0.;
  Weather w=near;
  for(int i=0;i<steps&&passes>.03;i++){
    // As a sample enters, integrate just the remaining length. The
    // preceding samples stay put at an integer boundary.
    float fraction=min(1.,samples-float(i));
    float t=(float(i)+shift*fraction)*step;
    float water=alongAt(eye+ray*(from+t),t/way,near,far,seen,w);
    // On the long steps of a flat ray even thin vapour counts, or its edge is cut.
    if(water*step*fraction<=.002){before=t;continue;}
    if(hit<0.){
      // The place where the ray went in, for a clear edge between two steps.
      float a=before,e=t;
      for(int k=0;k<4;k++){
        float half_=.5*(a+e);
        if(alongAt(eye+ray*(from+half_),half_/way,near,far,seen,w)>.35*water)e=half_;else a=half_;
      }
      hit=e;
    }
    float share=passes*(1.-exp(-water*fraction*min(step,1.5)*mix(1.6,4.5,w.heaped)));
    mean+=share*max(t,hit);passes-=share;
  }
  if(hit<0.)return vec4(0.,0.,0.,1.);
  at=(from+hit)/planetKm;
  // Light from a little inside, where the folds still differ.
  hit=mix(hit,mean/(1.-passes),.5);
  vec3 p=eye+ray*(from+hit);
  alongAt(p,hit/way,near,far,seen,w);
  float r=length(p),z=r-planetKm,top,inside=bankOver(p*(planetKm/r),w,seen,top);
  // Where steps are coarse, the crown stands for whatever height they found.
  float level=mix(z,max(FOOT,top-.15),sat(blunt*4.));
  p*=(planetKm+level)/r;r+=level-z;z=level;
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
  // Deep cloud sends back more light than a shallow one.
  float deep=smoothstep(-.4,3.4,inside)*mix(.62,.92,w.heaped);
  float open=sat((z-FOOT)/max(.3,top-FOOT));
  vec3 beam=sunAt(z,high);
  float day=smoothstep(-.2,.3,high),lit=smoothstep(-.05,.07,high)*sat(.35+.75*high);
  float c1=dot(d,sun),silver=.12*pow(sat(c1),6.);
  // Drops scatter every colour alike, so light that has gone round among them
  // is whiter than the beam.
  vec3 mild=mix(beam,vec3(dot(beam,vec3(.3,.5,.2))),.55*smoothstep(.02,.3,high));
  vec3 light=mild*lit*(.52*exp(-1.5*wet)+.4*exp(-.25*wet)+silver)+vec3(.06,.088,.13)*day*(.35+.65*open)+vec3(.0005,.0008,.0014);
  return vec4(light*mix(.1,.27,deep)*(1.-passes),passes);
}
// The local sky and the orbital sky see the very same moving column.
// Find the centre of that layer on the sphere, then express the ray in
// the tangent chart used by the deck. The volume retains its own depth.
vec4 skyBanks(vec3 d,float b,float c,float sea,float pixel,float share,out float at){
  if(bankFade<=0.||(closeBy==1.&&sea*planetKm<39.))share=0.;
  vec4 chart=vec4(0.,0.,0.,1.);
  float there=sea;
  if(share<1.)chart=banksAlong(d,b,c,sea,pixel,there);
  if(share<=0.){at=there;return chart;}
  float z=.5*(cloudBody.z>.01?cloudBody.x+cloudBody.y:cloudMiddle.x+cloudMiddle.y)+advection.y;
  float k=z/planetKm*(2.+z/planetKm);
  float hit=(c-k)*planetKm/(b+sqrt(max(0.,b*b-(c-k))));
  float height_=z-hit*(d.y+(1.-d.y*d.y)*cloudBend*hit);
  vec4 bank=columnAt(d,cloudShift(),height_);
  float body=1.-bank.a;
  float away=bankAway/planetKm;
  if(body>.002){
    // The nearby sky displays the square root of this light. Match its
    // midtones and lit heads through the orbital film curve. Leave air
    // to the planet pass and keep the light premultiplied by coverage.
    vec3 white=clamp(bank.rgb/body,0.,1.);
    vec3 light=bank.rgb*(.075+.17*white);
    // The low sky is composited over this one. With coverage C and a
    // foreground share s, the background needs C*(1-s)/(1-s*C).
    // Undo cloudLight's .965 coverage normalization in the denominator.
    // Even an opaque head can then enter smoothly from zero.
    float left=1.-handed(d*bankAway);
    float fraction=left/(1.-.965*(1.-left)*body);
    bank=vec4(light*fraction,1.-body*fraction);
  }else bank=vec4(0.,0.,0.,1.);
  if(share>=1.){at=away;return bank;}
  vec4 both=mix(chart,bank,share);
  at=mix(there*(1.-chart.a),away*(1.-bank.a),share)/max(1e-6,1.-both.a);
  return both;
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
