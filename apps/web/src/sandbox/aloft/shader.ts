import {layers,span} from './tiles.ts'

/** The planet and its air as seen from any height above the low clouds. Lengths
 * are radii of the planet and directions are those of the picture, unless a
 * name says otherwise. `globe.ts` provides the maps.
 *
 * Light is worked out in one unit, that of the sun above the air, and turned
 * into what a screen shows at the very end by `film`. */
export const planetView=`
uniform vec3 globeAxes[3],faceAxes[3];
uniform vec4 charts[${layers}];
uniform highp sampler2DArray tileColour,tileRelief,tileShare;
uniform highp sampler2D baseColour,baseRelief,skyMap;

vec3 film(vec3 light){
  vec3 v=pow(1.-exp(-5.6*light),vec3(1./2.2));
  return mix(v,v*v*(3.-2.*v),.8);
}

// The highest land, in radii. Nothing but cloud stands above it.
#define TALL (4.2/planetKm)
vec2 faceAt(vec3 n){
  float u=dot(n,faceAxes[0]);
  return u>.3?vec2(dot(n,faceAxes[1]),dot(n,faceAxes[2]))/u:vec2(99.);
}
vec3 onGlobe(vec3 n){return vec3(dot(n,globeAxes[0]),dot(n,globeAxes[1]),dot(n,globeAxes[2]));}
vec2 wholeAt(vec3 n){
  vec3 g=onGlobe(n);
  return vec2(atan(g.y,g.x)*.159154943+.5,asin(clamp(g.z,-1.,1.))*.318309886+.5);
}
// How much a finer map shows of a place, for pixels that are \`wide\` there.
float shareOf(vec2 q,vec4 chart,float wide){
  if(chart.x<=0.)return 0.;
  vec2 off=abs(q-chart.yz);
  float tile=chart.x*128.;
  if(max(off.x,off.y)>=${span/2}.*tile)return 0.;
  float fine=1.-sat(log2(wide/chart.x)-.8);
  return fine<=0.?0.:fine*textureLod(tileShare,vec3((q/tile+.5)/${span}.,chart.w),0.).r;
}
float baseLod(float wide){return max(0.,log2(wide*float(textureSize(baseRelief,0).x)*.159154943));}
float landAt(vec3 n,float wide){
  vec2 q=faceAt(n);
  float open=1.,h=0.;
  for(int i=0;i<${layers};i++){
    float w=open*shareOf(q,charts[i],wide);
    if(w<=0.)continue;
    h+=w*textureLod(tileRelief,vec3(q/(charts[i].x*${span*128}.),charts[i].w),0.).r;
    open-=w;
    if(open<.01)return h;
  }
  return h+open*textureLod(baseRelief,wholeAt(n),baseLod(wide)).r;
}
// Which side of the shore a height is on, from -1 to 1. A low beach counts as
// much as the deep sea beside it, or the line between two samples would follow
// their squares.
float sided(float h){return h/(abs(h)+.03);}
float between(vec4 h,vec2 f){
  return mix(mix(sided(h.x),sided(h.y),f.x),mix(sided(h.z),sided(h.w),f.x),f.y);
}
// Colour as light, with ice, and in \`lie\` height in km with bare rock. \`lean\`
// is the slope as a vector along the ground.
vec4 landOf(vec3 n,float wide,out vec2 lie,out vec3 lean,out float grain,out float shore){
  vec2 q=faceAt(n);
  float open=1.;
  vec4 colour=vec4(0.);
  lie=vec2(0.);lean=vec3(0.);grain=0.;shore=0.;
  vec3 east=normalize(faceAxes[1]-n*dot(n,faceAxes[1])),south=normalize(faceAxes[2]-n*dot(n,faceAxes[2]));
  for(int i=0;i<${layers};i++){
    float w=open*shareOf(q,charts[i],wide);
    if(w<=0.)continue;
    vec3 at=vec3(q/(charts[i].x*${span*128}.),charts[i].w);
    vec4 c=textureLod(tileColour,at,0.),r=textureLod(tileRelief,at,0.);
    colour+=w*vec4(c.rgb*c.rgb,c.a);
    float side=sided(r.x);
    if(abs(r.x)<.8){
      vec2 on=q/charts[i].x-.5,f=fract(on);
      ivec2 a=ivec2(floor(on))&${span*128-1},b=(a+1)&${span*128-1};
      int k=int(charts[i].w);
      side=between(vec4(texelFetch(tileRelief,ivec3(a,k),0).r,texelFetch(tileRelief,ivec3(b.x,a.y,k),0).r,
        texelFetch(tileRelief,ivec3(a.x,b.y,k),0).r,texelFetch(tileRelief,ivec3(b,k),0).r),f);
    }
    shore+=w*side;
    lie+=w*r.xw;lean+=w*(r.y*east+r.z*south);grain+=w*charts[i].x;
    open-=w;
    if(open<.01)break;
  }
  if(open>.0){
    vec2 at=wholeAt(n);
    float lod=baseLod(wide);
    vec4 c=textureLod(baseColour,at,lod),r=textureLod(baseRelief,at,lod);
    vec3 e=normalize(cross(globeAxes[2],n)+1e-5*globeAxes[0]);
    colour+=open*vec4(c.rgb*c.rgb,c.a);
    float side=sided(r.x);
    if(lod<1.&&abs(r.x)<.8){
      ivec2 size=textureSize(baseRelief,0);
      vec2 on=at*vec2(size)-.5,f=fract(on);
      ivec2 a=ivec2(floor(on)),b=a+1;
      a.x=(a.x+size.x)%size.x;b.x=b.x%size.x;
      a.y=max(a.y,0);b.y=min(b.y,size.y-1);
      side=between(vec4(texelFetch(baseRelief,a,0).r,texelFetch(baseRelief,ivec2(b.x,a.y),0).r,
        texelFetch(baseRelief,ivec2(a.x,b.y),0).r,texelFetch(baseRelief,b,0).r),f);
    }
    shore+=open*side;
    lie+=open*r.xw;lean+=open*(r.y*e+r.z*cross(n,e));
    grain+=open*6.2831853/float(textureSize(baseRelief,0).x);
  }
  return colour;
}
// Smooth noise around a planet, with waves of \`km\`.
// \`seen\` is the width of a pixel there, for the mean of what is smaller.
float around(vec3 g,float km,float seen){
  return textureLod(cloudVolume,g*(planetKm/(9.*km)),log2(max(1.,seen*10.7/km))).g;
}

// Air above a place at height \`h\` in its own scale heights, along a ray that
// climbs with the cosine c, in units of the air straight above the sea
// (Schueler, GPU Gems 3). \`x\` is the radius in scale heights.
float column(float x,float h,float c){
  float k=sqrt(1.5707963*(x+h));
  float up=k/((k-1.)*abs(c)+1.)*exp(-h);
  if(c>=0.)return up;
  float low=sqrt(max(0.,1.-c*c))*(x+h);
  return 2.*sqrt(1.5707963*low)*exp(min(x-low,18.))-up;
}
// Clear dry air, a little thinner than over an Earth.
const vec3 airy=rayleigh*.8,blueing=airy*8.;
const float hazing=.035;
// Sunlight that reaches a height in km, with the sun at the cosine c.
vec3 sunAt(float km,float c){
  float air=column(planetKm*.125,km*.125,c);
  // Ozone takes orange light on long ways.
  return exp(-air*(blueing+vec3(.004,.012,.001))-column(planetKm*.7,km*.7,c)*hazing);
}
// Light that the air between two places on a ray adds, and how much passes.
// \`turn\` is where the ray comes closest to the ground: the air is thickest there.
vec3 airlight(vec3 d,float start,float end,float turn,out vec3 passes){
  const float count=10.;
  turn=clamp(turn,start,end);
  float before=turn-start,after=end-turn,all=before+after;
  passes=vec3(1.);
  if(all<=0.)return vec3(0.);
  float a=-sqrt(before/all),b=sqrt(after/all),step=(b-a)/count;
  float c=dot(d,sun);
  float even=.0596831*(1.+c*c),ahead=.0795775*(1.-.5776)*pow(1.5776-1.52*c,-1.5);
  vec3 light=vec3(0.);
  float v=a+.5*step;
  for(int i=0;i<10;i++){
    float t=turn+sign(v)*v*v*all,part=2.*abs(v)*all*step*planetKm;
    vec3 p=t*d-center;
    float r=length(p),km=max(0.,(r-1.)*planetKm),up=dot(p,sun)/r;
    vec3 thin=airy*exp(-km*.125)*part;
    float mist=hazing*.7*exp(-km*.7)*part;
    vec3 stops=thin+mist+vec3(.0005,.0012,.00006)*exp(-abs(km-22.)*.12)*part,loss=exp(-stops);
    vec3 beam=sunAt(km,up);
    // Light that has been scattered before comes from all sides, most of it
    // through thick air.
    vec3 glow=vec3(.007,.0118,.0142)*(1.+2.4*(1.-passes))*smoothstep(-.16,.35,up);
    light+=passes*(1.-loss)/(stops+1e-9)*(thin*(even*beam+glow)+mist*(ahead*beam+glow));
    passes*=loss;
    v+=step;
  }
  return light;
}

// Cover, heaps and high ice over a place, broken up at the sizes of real clouds.
vec3 cloudsAt(vec3 n,float wide,out vec4 sky){
  vec3 g=onGlobe(n);
  float seen=wide*planetKm;
  // Fronts are bent, and never as smooth as a map with 25 km to a sample.
  float loose=max(seen,16.);
  vec3 bend=vec3(around(g,150.,loose),around(g.yzx,150.,loose),around(g.zxy,150.,loose))-.49;
  vec3 at=g+bend*(40./planetKm);
  sky=textureLod(skyMap,vec2(atan(at.y,at.x)*.159154943+.5,asin(clamp(at.z,-1.,1.))*.318309886+.5),0.);
  float broad=around(at,46.,seen),mid=around(at+bend*(12./planetKm),13.,seen),small=around(at,4.1,seen),tiny=around(at.zxy,1.3,seen);
  float fine=1.-smoothstep(1.2,4.,seen),finer=1.-smoothstep(.35,1.3,seen);
  // A sheet is broad and soft, heaps are small and have edges.
  float sheet=.62*broad+.38*mid,heap=.24*broad+.4*mid+.36*mix(.49,small,fine);
  float own=mix(sheet,heap,sat(.25+sky.g))+.1*(small-.49)*fine+.1*(tiny-.49)*finer;
  float edge=mix(.2,.1,sky.g);
  // Heaps leave gaps even under a full sky.
  float gate=mix(.93,mix(.29,.39,sky.g),sky.r);
  // A thin sheet lets the land shine through.
  float body=smoothstep(gate-edge,gate+edge+.12,own)*smoothstep(.02,.16,sky.r)*mix(.55,1.,sat(sky.r*sky.r+sky.g*.4));
  // On the way down the clouds become those of the low sky, each in its place.
  float low=theme>.5?1.-smoothstep(22.,60.,height*.001):0.;
  if(low>0.){
    vec3 off=(n*(1.+2.6/planetKm)+center)*planetKm;
    low*=1.-smoothstep(50.,140.,length(off));
    float stands=low>0.&&cloudBody.z>.01?smoothstep(.12,.62,ground(cloudOrigin-advection.xz+off.xz).x):0.;
    body=mix(body,stands,low);
    own=mix(own,.35+.4*stands,low);
  }
  vec3 wisp=vec3(g.xy*.5,g.z*1.5)+bend*(70./planetKm);
  float veil=sky.b*smoothstep(.4,.95,.5*around(wisp,90.,seen)+.3*around(wisp.yzx,23.,seen)+.2*small+.22*sky.b);
  return vec3(body,own,veil*.5);
}

vec3 seaLight(vec3 n,vec3 ray,float deepKm,vec3 bed,vec3 beam,vec3 sky,float wide){
  // Water keeps the red first. Two ways through it to the bed and back.
  vec3 through=exp(-deepKm*vec3(420.,95.,62.));
  vec3 body=mix(vec3(.0028,.0125,.031),vec3(.006,.05,.066),exp(-deepKm*9.));
  float up=max(0.,dot(n,sun));
  vec3 light=(beam*up+sky)*(body*(1.-through)+bed*through*.55)*.318;
  vec3 view=-ray,h=normalize(view+sun);
  // Waves of a fresh wind, all in one pixel (Cox and Munk, 1954).
  float gust=around(onGlobe(n),60.,wide*planetKm),rough=.022+.03*gust;
  float c=max(.02,dot(n,h)),c2=c*c;
  float spread=exp((c2-1.)/(c2*rough))/(3.14159*rough*c2*c2);
  float slant=sat(dot(n,view)),bounce=.02+.98*pow(1.-sat(dot(view,h)),5.);
  light+=beam*spread*bounce/(4.*max(.12,slant))*smoothstep(0.,.06,up);
  // The sky lies on the water at a flat angle.
  return light+sky*.32*(.02+.6*pow(1.-slant,5.));
}

/** What shows along a ray that meets the planet, from the eye at \`height\` radii.
 * \`pixel\` is the angle of one. \`reach\` comes back as the way to the ground. */
vec3 groundLight(vec3 d,vec3 p,float t,float pixel,out vec3 n){
  n=normalize(p);
  float slant=max(.08,-dot(d,n));
  float wide=t*pixel*inversesqrt(slant);
  vec2 lie;vec3 lean;float grain,shore;
  vec4 look=landOf(n,wide,lie,lean,grain,shore);
  vec3 g=onGlobe(n);
  // Between the samples of the finest map the shore and the soil go on.
  float close=1.-smoothstep(.35,1.4,wide/grain);
  float km=grain*planetKm;
  float crumb=close>0.?around(g,2.2*km,wide*planetKm)*.6+around(g.yzx,.8*km,wide*planetKm)*.4-.49:0.;
  float h=lie.x+crumb*close*(length(lean)*km*1.6+.004*smoothstep(.06,.0,abs(lie.x)));
  float side=shore+crumb*close*min(1.1,length(lean)*km*50.+.13);
  float rim=clamp(length(lean)*wide*planetKm*20.,.04,.04+.7*wide/grain);
  float dry=smoothstep(-rim,rim,side);
  // Sea ice breaks into floes, with open leads between them and a ragged edge.
  float ice=0.;
  if(dry<1.&&look.a>.02){
    float seen=wide*planetKm,sheet=around(g,34.,seen)-.49,floe=around(g.zxy,7.,seen)-.49;
    float lead=smoothstep(.0,.035+.004*seen,abs(sheet+.35*floe));
    ice=(1.-dry)*smoothstep(.3,.7,look.a+.9*sheet+.5*floe)*mix(1.,lead,.75*smoothstep(1.,.75,look.a)+.18);
  }
  vec3 albedo=look.rgb*(1.+.5*crumb*close);
  // Small slopes vanish between far samples. The land keeps its look.
  lean*=1.15+.32*max(0.,log2(km/.12));
  float steep=length(lean);
  lean*=1./(1.+.35*steep);
  vec3 facing=normalize(n-lean*max(dry,.0));
  float up=dot(n,sun),face=dot(facing,sun);
  vec3 beam=sunAt(max(0.,h),up);
  float day=smoothstep(-.2,.3,up);
  vec3 sky=(vec3(.05,.082,.135)*day+vec3(.0006,.0009,.0016))*(1.-.25*sat(dot(lean,lean)));
  // Ridges stand between the sun and the ground behind them.
  float lit=smoothstep(-.02,.05,up);
  if(up>-.03&&up<.75&&wide<.0016&&dry>0.){
    float away=max(1.5*wide,1.2*grain),open=1.;
    float start=max(0.,h);
    for(int i=0;i<6;i++){
      vec3 q=n+sun*away;
      float ray=start+(length(q)-1.)*planetKm;
      if(ray>TALL*planetKm)break;
      open=min(open,1.-smoothstep(-.12,.16,(landAt(normalize(q),max(wide,.4*away))-ray)/(away*planetKm)*2.2));
      away*=1.75;
    }
    lit*=mix(1.,open,dry);
  }
  // Loose and leafy ground is rough: it stays bright towards the edge.
  float soft=max(0.,face)*(.82+.18*sqrt(slant));
  vec3 land=albedo*(beam*soft*lit+sky)*.318;
  vec3 water=seaLight(n,d,max(0.,max(-h,-.02*side))+.02*wide*planetKm,vec3(.42,.37,.25),beam*lit,sky,wide);
  vec3 floe=vec3(.62,.69,.74)*(.9+.35*crumb*close+.3*around(g.yzx,19.,wide*planetKm))*(beam*max(0.,up)*lit+sky)*.318;
  return mix(mix(water,floe,ice),land,dry);
}

// Ray from the eye to the land. Steps are as long as no slope could reach the
// ray, so ridges stand up against the sky and hide what is behind them.
float toLand(vec3 d,float b,float c,float pixel,float sea,out bool met){
  // Roots for spheres of the sea and of the highest land share the first terms.
  float k=TALL*(2.+TALL),disc=b*b-(c-k);
  met=sea>0.;
  if(disc<=0.||b<=0.&&c>k)return sea;
  float root=sqrt(disc),t=max(0.,c>k?(c-k)/(b+root):0.),end=met?sea:b+root;
  float past=t,gapPast=1.;
  for(int i=0;i<36;i++){
    vec3 p=t*d-center;
    float r=length(p),wide=max(1e-6,t*pixel);
    float gap=(r-1.)*planetKm-max(0.,landAt(p/r,wide*1.6));
    if(gap<.35*wide*planetKm){
      met=true;
      return gap<0.?mix(past,t,sat(gapPast/max(1e-6,gapPast-gap))):t;
    }
    past=t;gapPast=gap;
    t+=max(.7*wide,gap/(planetKm*(.42+max(0.,-dot(d,p)/r))));
    if(t>=end)return met?sea:-1.;
  }
  met=met||gapPast<.4;
  return met?t:-1.;
}

/** The planet, its clouds and its air, over what lies behind them. */
vec3 planetLight(vec3 d,float b,float c,float h,float pixel,out vec3 behind,out bool ground){
  float disc=b*b-c;
  float sea=b>0.&&disc>=0.?c/max(1e-9,b+sqrt(disc)):-1.;
  bool met=sea>0.;
  float t=sea;
  // From far away the mountains are flatter than a pixel.
  if(h<.55)t=toLand(d,b,c,pixel,sea,met);
  ground=met;
  // Seen from far away the edges of land and cloud share their pixel with the sky.
  float past=sqrt(max(0.,1.+c-b*b)),blur=1./max(1e-7,b*pixel);
  float cover=h<.55?1.:sat((1.-past)*blur);
  float top=75./planetKm,k=top*(2.+top),wideAir=b*b-(c-k);
  behind=vec3(1.);
  if(wideAir<=0.||b<0.&&c>k)return vec3(0.);
  float far=b+sqrt(wideAir),near=c>k?(c-k)/far:0.;
  vec3 light=vec3(0.),passes;
  float end=met?t:far;
  vec3 haze=airlight(d,near,end,b,passes);
  behind=met?passes*(1.-cover):passes;
  if(met){
    vec3 n;
    light=groundLight(d,t*d-center,t,pixel,n)*cover;
  }
  // The low clouds are drawn on one shell and the high ice on another.
  float deck=2.6/planetKm,kd=deck*(2.+deck),dd=b*b-(c-kd);
  if(c>kd&&b>0.&&dd>0.){
    float at=(c-kd)/(b+sqrt(dd));
    if(!met||at<t+.02){
      vec3 n=normalize(at*d-center);
      float slant=max(.05,-dot(d,n)),wide=at*pixel*inversesqrt(slant);
      vec4 sky,other;
      vec3 cloud=cloudsAt(n,wide,sky);
      float up=dot(n,sun);
      vec3 flat_=normalize(sun-n*up+1e-4*globeAxes[2]);
      // Thickness towards the sun tells the lit side of a bank from the other.
      float reach=mix(9.,3.,sky.g)/planetKm+1.5*wide;
      vec3 beside=cloudsAt(normalize(n+flat_*reach),wide,other);
      float shade=(cloud.x*cloud.y-beside.x*beside.y)*mix(.9,1.5,sky.g)*sqrt(sat(1.-up*up));
      vec3 beam=sunAt(3.5,up);
      float day=smoothstep(-.2,.3,up),lit=sat(up*.86+.14)*smoothstep(-.06,.06,up);
      float thick=1.-pow(1.-sat(cloud.x),1./max(.25,slant));
      // Past the edge of the land the sheet thins out with the height of the ray.
      if(!met)thick*=sat(1.4-1.4*max(0.,(past-1.)/deck));
      if(h>=.55)thick*=sat((1.+deck-past)*blur);
      vec3 white=(beam*lit*(.68+.3*cloud.x*cloud.y+.55*clamp(shade,-.55,.5)*(1.-smoothstep(1.5,5.,wide*planetKm)))+vec3(.045,.066,.1)*day+vec3(.0005,.0008,.0014))*.29;
      // On the ground below, the shadow lies on the side away from the sun.
      if(met){
        vec3 q=normalize(t*d-center);
        vec4 over;
        float lean_=2.6/planetKm/max(.18,dot(q,sun));
        light*=1.-.58*smoothstep(0.,.1,dot(q,sun))*cloudsAt(normalize(q+sun*lean_),wide,over).x;
      }
      light=mix(light,white,thick*.96);
      float high=9.5/planetKm,kh=high*(2.+high),dh=b*b-(c-kh);
      float veil=1.-pow(1.-.8*sat(cloud.z),1./max(.3,slant));
      light=mix(light,(beam*lit*.75+vec3(.05,.07,.1)*day)*.27,veil*(1.-.6*thick));
      behind*=1.-thick*.96;
      // Less air lies over the cloud than over the ground.
      float over=met?.72:.4;
      passes=mix(passes,pow(passes,vec3(over)),thick);
      haze*=1.-(met?.25:.5)*thick;
    }
  }
  return light*passes+haze;
}
`
