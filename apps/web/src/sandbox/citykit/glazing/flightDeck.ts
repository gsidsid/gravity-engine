// Liftcraft glazing. The only interpolant is a linear function of clip position.
// For a perspective lens the ray through (x/w,y/w) is perpendicular to both
// X - x/w W and Y - y/w W, where X,Y,W are rows of the body-to-clip matrix.
// Remove their common scalar before interpolation. It works with a moving
// origin, tilted craft and jittered projection without passing a world eye.
export const flightSight = String.raw`
  flightRay=vec3(1.,0.,0.);
  if(uv2.y>3.04&&uv2.y<3.59) {
    vec3 X=vec3(worldViewProjection[0].x,worldViewProjection[1].x,worldViewProjection[2].x);
    vec3 Y=vec3(worldViewProjection[0].y,worldViewProjection[1].y,worldViewProjection[2].y);
    vec3 W=vec3(worldViewProjection[0].w,worldViewProjection[1].w,worldViewProjection[2].w);
    vec3 a=cross(X,Y);
    flightRay=(gl_Position.w*a-gl_Position.x*cross(W,Y)-gl_Position.y*cross(X,W))
              *(dot(a,W)<0.?-1.:1.);
  }
`

// Occlusion is resolved in a single shared space across adjacent panes. All
// lengths here are airframe units, before the lane scales its mesh. Film,
// ceramic print and heater traces stay on the outer glass at the actual UV.
export const flightOptics = String.raw`
struct FlightHit {float t; int part; vec3 face; vec3 local;};
void flightPart(inout FlightHit hit,vec3 eye,vec3 inv,vec3 centre,vec3 r,int part) {
  vec3 c=(centre-eye)*inv,h=r*abs(inv);
  vec3 a=c-h,b=c+h;
  float t=max(a.x,max(a.y,a.z));
  if(t<=.001||t>=hit.t||t>min(b.x,min(b.y,b.z)))return;
  vec3 axis=a.x==t?vec3(1,0,0):a.y==t?vec3(0,1,0):vec3(0,0,1);
  hit=FlightHit(t,part,-axis*sign(inv),clamp((eye-centre+t/inv)/r,-1.,1.));
}
// The ferry has paired seats, a centre aisle and two unobstructed door
// vestibules. Find the first possible seat along this sight line analytically.
// The number of tests is independent of the number of rows.
void flightRow(inout FlightHit hit,vec3 eye,vec3 inv,float y,float z,vec3 r,int part) {
  vec3 c=(vec3(-.14,y,z)-eye)*inv,h=vec3(6.,r.yz)*abs(inv);
  vec3 a=c-h,b=c+h;
  float t=max(0.,max(a.x,max(a.y,a.z)));
  if(t>=hit.t||t>min(b.x,min(b.y,b.z)))return;
  float s=sign(inv.x),x=eye.x+t/inv.x;
  float row=s*ceil(s*(x+5.73-s*r.x)/1.15);
  if(row==1.||row==7.)row+=s;
  if(row<0.||row>9.)return;
  flightPart(hit,eye,inv,vec3(row*1.15-5.73,y,z),r,part);
}
void flightSaloon(inout FlightHit hit,vec3 p,vec3 inv) {
  flightPart(hit,p,inv,vec3(-.1,.21,0.),vec3(6.1,.07,2.27),1);
  flightPart(hit,p,inv,vec3(-.1,2.18,0.),vec3(6.1,.07,2.27),2);
  for(int i=0;i<2;i++) {
    float side=i==0?1.:-1.;
    flightPart(hit,p,inv,vec3(-.1,1.92,side*1.53),vec3(5.94,.174,.564),3);
    flightPart(hit,p,inv,vec3(-.1,2.064,side*.625),vec3(5.77,.054,.068),4);
    flightPart(hit,p,inv,vec3(-.1,1.16,side*2.30),vec3(6.07,.908,.008),5);
    flightPart(hit,p,inv,vec3(-.1+side*6.08,1.18,0.),vec3(.025,.93,2.32),6);
    for(int j=0;j<2;j++) {
      float z=side*(j==0?.855:1.642);
      flightRow(hit,p,inv,1.00,z,vec3(.091,.309,.336),7);
      flightRow(hit,p,inv,1.415,z,vec3(.105,.118,.246),8);
      flightRow(hit,p,inv,.645,z,vec3(.347,.073,.326),9);
    }
  }
}
// Independent cockpit datums match the survey bubble, the ferry's raised
// wheelhouse and the lifter's wider bridge. +X points through the windscreen.
void flightBridge(inout FlightHit hit,vec3 eye,vec3 inv,float tag) {
  vec3 origin=tag<3.15?vec3(5.12,.907,0.):tag<3.25?vec3(7.04,1.236,0.):vec3(7.16,1.06,0.);
  vec3 p=eye-origin;
  float halfPitch=tag<3.15?.538:.666;
  flightPart(hit,p,inv,vec3(.08,-.54,0.),vec3(2.03,.04,1.66),1);
  flightPart(hit,p,inv,vec3(-1.84,.404,0.),vec3(.056,.98,1.55),6);
  flightPart(hit,p,inv,vec3(-1.14,1.036,0.),vec3(.58,.088,.34),3);
  flightPart(hit,p,inv,vec3(.283,-.057,0.),vec3(.844,.317,.167),11);
  flightPart(hit,p,inv,vec3(.902,.219,0.),vec3(.201,.125,1.10),10);
  flightPart(hit,p,inv,vec3(.932,.383,0.),vec3(.16,.039,1.086),12);
  for(int i=0;i<2;i++) {
    float side=i==0?1.:-1.,z=side*halfPitch;
    flightPart(hit,p,inv,vec3(-.24,.384,z),vec3(.101,.343,.306),7);
    flightPart(hit,p,inv,vec3(-.287,.789,z),vec3(.112,.114,.193),8);
    flightPart(hit,p,inv,vec3(.007,.027,z),vec3(.351,.088,.293),9);
    flightPart(hit,p,inv,vec3(.077,.147,z+side*.342),vec3(.238,.046,.055),12);
    flightPart(hit,p,inv,vec3(.662,.234,z),vec3(.061,.12,.26),11);
    flightPart(hit,p,inv,vec3(.507,.128,z),vec3(.143,.036,.172),13);
    flightPart(hit,p,inv,vec3(.411,.217,z-.151),vec3(.036,.085,.031),13);
    flightPart(hit,p,inv,vec3(.411,.217,z+.151),vec3(.036,.085,.031),13);
    flightPart(hit,p,inv,vec3(-1.65,.76,z),vec3(.04,.028,.277),4);
  }
}
// The low observation windows look up at the underside of the same deck.
// Two suspended heel boards leave a clear view along the central hoist well.
void flightLookout(inout FlightHit hit,vec3 eye,vec3 inv) {
  vec3 p=eye-vec3(7.16,0.,0.);
  flightPart(hit,p,inv,vec3(0.,.52,0.),vec3(1.86,.04,1.71),1);
  flightPart(hit,p,inv,vec3(0.,-.305,0.),vec3(1.9,.825,.248),6);
  for(int i=0;i<2;i++) {
    float z=i==0?.66:-.66;
    flightPart(hit,p,inv,vec3(.04,.194,z),vec3(.407,.39,.306),10);
    flightPart(hit,p,inv,vec3(.49,-.208,z),vec3(.493,.049,.311),12);
    flightPart(hit,p,inv,vec3(.85,-.093,z),vec3(.084,.124,.264),13);
    flightPart(hit,p,inv,vec3(-.667,.229,z),vec3(.083,.365,.22),3);
    flightPart(hit,p,inv,vec3(-.47,.443,z*1.6),vec3(.738,.045,.059),4);
  }
}

float flightLine(float x,float h,float px) {
  return 1.-smoothstep(max(h-px,0.),h+px,abs(x));
}
vec3 flightLining(FlightHit hit,float tag,float px,out vec3 lamp) {
  lamp=vec3(0.);
  if(hit.part==0)return vec3(.011,.019,.024);
  vec3 n=hit.face,q=hit.local;
  vec2 uv=abs(n.x)>.5?q.zy:abs(n.y)>.5?q.xz:q.xy;
  float edge=1.-max(abs(uv.x),abs(uv.y)),a=max(.006,px*3.6);
  float fine=1.-smoothstep(.008,.042,px),rim=flightLine(edge,.068,a);
  vec3 alloy=vec3(.138,.155,.158),dark=vec3(.027,.037,.046);
  vec3 signalLight=tag>3.24&&tag<3.34?vec3(1.,.475,.15):vec3(.33,.84,.92);
  vec3 finishColor=dark;
  if(hit.part==1) {
    // Slotted anti-slip tread beneath a recessed sill.
    finishColor=dark*(1.+.6*flightLine(abs(q.z)-.199,.009,px*.6));
  } else if(hit.part==2||hit.part==3) {
    float seam=flightLine(fract(uv.x*5.2)-.5,.024,px)*fine;
    float latch=flightLine(fract(uv.x*5.2),.042,px)*flightLine(uv.y+.55,.068,a);
    finishColor=mix(vec3(.285,.283,.253),alloy,seam+rim*.32);
    lamp=vec3(.28,.18,.078)*latch;
  } else if(hit.part==4) {
    finishColor=alloy;
    lamp=tag>3.35&&tag<3.45?vec3(.83,.605,.358):signalLight*.51;
  } else if(hit.part==5) {
    float door=flightLine(q.x+.742,.085,px)+flightLine(q.x-.397,.083,px);
    float window=flightLine(q.y,.412,a)*(1.-door);
    finishColor=mix(vec3(.086,.096,.101),vec3(.019,.061,.09),window);
    lamp=.093*vec3(.53,.8,1.)*window;
  } else if(hit.part==6) {
    float pocket=flightLine(uv.x,.255,a);
    finishColor=mix(vec3(.127,.139,.135),dark,pocket);
    lamp=signalLight*.262*flightLine(uv.y-.71,.039,a)*pocket;
  } else if(hit.part==7||hit.part==8||hit.part==9) {
    bool passenger=tag>3.35&&tag<3.45;
    vec3 cloth=passenger?mix(vec3(.062,.109,.113),vec3(.128,.074,.047),step(.55,fract(serial*.61))):dark;
    float welt=flightLine(edge-.131,.024,a)*fine;
    float pads=flightLine(abs(uv.x)-.633,.14,a);
    finishColor=mix(cloth,alloy,.23*pads+.49*welt);
    if(hit.part==8)finishColor=mix(finishColor,passenger?vec3(.365,.337,.252):alloy,.75);
    if(hit.part==7) {
      float band=flightLine(abs(q.z)-.6,.114,a)*smoothstep(-.1,.7,q.y);
      finishColor=mix(finishColor,passenger?alloy:vec3(.204,.104,.032),band);
    }
  } else if(hit.part==11) {
    float screen=(1.-rim)*(1.-smoothstep(.0,.17,max(n.x,-n.y)));
    float scale=flightLine(fract(uv.y*3.6)-.5,.052,a)*fine;
    float mark=flightLine(uv.y-uv.x*.21,.058,a)+flightLine(abs(uv.x)-.762,.053,a);
    lamp=signalLight*screen*(.081+.224*scale+.48*mark);
    finishColor=mix(alloy,dark,screen);
  } else if(hit.part==12) {
    finishColor=mix(vec3(.076,.089,.096),alloy,rim);
  } else if(hit.part==13) {
    finishColor=mix(dark,vec3(.29,.116,.034),step(.74,q.y));
  }
  float face=.62+.34*n.y+.061*n.z;
  float reach=1./(1.+.13*hit.t);
  return finishColor*face*reach*(1.-.21*rim);
}
`

// Return a normal glazing material to the light stage for sky reflections,
// solar response and motion. Only work lights and displays emit directly.
// Keep a coarse continuous contribution after the mesh loses its panel UVs.
export const flightDeck = String.raw`
  if(kind>3.04&&kind<3.59) {
    vec3 D=flightRay*inversesqrt(max(1.e-12,dot(flightRay,flightRay)));
    float incidence=clamp(-dot(n,D),0.,1.);
    float localPx=max(.0002,px/max(.001,size));
    float detailed=1.-smoothstep(.049,.146,localPx);
    bool bus=kind>3.35&&kind<3.45;
    vec3 cabin=bus?vec3(.079,.085,.079):vec3(.044,.066,.072);
    vec3 cabinLamp=bus?vec3(.038,.025,.013):vec3(.012,.023,.027);
    if(detailed>0.) {
      FlightHit hit=FlightHit(22.,0,vec3(0.),vec3(0.));
      vec3 inv=(2.*step(vec3(0.),D)-1.)/max(vec3(.00002),abs(D));
      if(bus)flightSaloon(hit,lumenP,inv);
      else if(kind>3.45)flightLookout(hit,lumenP,inv);
      else flightBridge(hit,lumenP,inv,kind);
      vec3 lit;
      vec3 lining=flightLining(hit,kind,localPx,lit);
      cabin=mix(cabin,lining,detailed);
      cabinLamp=mix(cabinLamp,lit+.108*lining,detailed);
    }
    vec2 pane=vec2(-finish.x-2.,finish.y);
    vec2 edge=min(pane,1.-pane);
    float rim=min(edge.x,edge.y),f=min(.045,localPx*.75);
    float sealed=finish.x< -1.5?1.-smoothstep(.017-f,.038+f,rim):0.;
    // Return and local heater grid in the laminate. Strength falls to zero
    // before the conductor spacing approaches the footprint of one pixel.
    float close=1.-smoothstep(.004,.021,localPx);
    float copper=flightLine(rim-.052,.003,f)*close;
    float heat=bus?0.:close*flightLine(fract(pane.y*13.)-.5,.019,15.*f)*step(.053,rim);
    float film=cloudy(at.xz*1.7+at.y*.77+serial);
    float wick=(1.-smoothstep(.032,.155,rim))*step(.5,-finish.x-1.);
    float age=wear.y*(.32+.68*film)*(.21+.79*wick);
    float through=(1.-sealed)*(1.-.951*pow(1.-incidence,5.))*(1.-age*.23);
    vec3 tint=vec3(.689,.828,.857);
    vec3 stock=vec3(.006,.013,.017)+tint*cabin*through;
    stock=mix(stock,vec3(.012,.015,.017),sealed);
    stock=mix(stock,vec3(.226,.112,.043),.74*copper+.116*heat);
    float rough=mix(.056+.115*age,.426,sealed);
    gl_FragColor=vec4(pack(cabinLamp*tint*through),0.);
    lumenSurface(N,stock,rough,0.,1.,mix(1.,.62,sealed),sealed>.77?1.:2.,body);
    return;
  }
`
