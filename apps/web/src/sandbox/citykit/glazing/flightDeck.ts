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
  // The moulded skin is at |Z|=2.25..2.53. Starting from a pane, only
  // the opposite liner is solid. A wall on this side masks the entire car.
  flightPart(hit,p,inv,vec3(-.1,1.16,p.z<0.?2.27:-2.27),vec3(6.07,.908,.008),5);
  // Backrests rake back 9 cm over a metre. Transform the ray by the same
  // shear so all seat parts share the same depth as the shell and aisle.
  vec3 slope=vec3(1./inv.x+.09/inv.y,1./inv.y,1./inv.z);
  vec3 seatInv=vec3((slope.x<0.?-1.:1.)/max(.00002,abs(slope.x)),inv.yz);
  for(int i=0;i<2;i++) {
    float side=i==0?1.:-1.;
    flightPart(hit,p,inv,vec3(-.1,1.92,side*1.53),vec3(5.94,.174,.564),3);
    flightPart(hit,p,inv,vec3(-.1,2.064,side*.625),vec3(5.77,.054,.068),4);
    flightPart(hit,p,inv,vec3(-.1+side*6.08,1.18,0.),vec3(.025,.93,2.32),6);
    // Under-bin service strips and grab rails at the two entrances.
    flightPart(hit,p,inv,vec3(-.1,1.738,side*1.07),vec3(5.71,.016,.036),14);
    flightPart(hit,p,inv,vec3(-3.755,1.01,side*1.211),vec3(.021,.735,.021),15);
    flightPart(hit,p,inv,vec3(1.905,1.01,side*1.211),vec3(.021,.735,.021),15);
    flightRow(hit,p,inv,.837,side*1.999,vec3(.297,.045,.044),16);
    for(int j=0;j<2;j++) {
      float z=side*(j==0?.855:1.642);
      vec3 bench=p-vec3(j==0?.096:0.,0.,0.);
      vec3 back=bench+vec3(.09*(p.y-.71),0.,0.);
      flightRow(hit,back,seatInv,1.005,z,vec3(.097,.305,.336),7);
      flightRow(hit,back,seatInv,1.418,z,vec3(.11,.116,.241),8);
      flightRow(hit,bench,inv,.645,z,vec3(.347,.073,.326),9);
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
  float f=max(px,1.e-5);
  return max(0.,min(x+f,h)-max(x-f,-h))/(2.*f);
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
    lamp=tag>3.35&&tag<3.45?vec3(.39,.284,.164):signalLight*.246;
  } else if(hit.part==5) {
    // Match the far sill, post pitch, doors and wider forward light to
    // the ferry's cladding. Only the daylight slot has a cool reflection.
    float x=q.x*6.07+6.,slot=x<10.35?fract(x/1.15):clamp((x-10.35)/1.65,0.,1.);
    float door=max(flightLine(x-1.725,.56,px),flightLine(x-8.625,.56,px));
    float frame=max(abs(q.y+.02)*2.19,abs(slot-.5)*2.42);
    float window=(1.-smoothstep(.89-a,.96+a,frame))*(1.-door);
    float reveal=flightLine(frame-.995,.062,a);
    vec3 wall=mix(vec3(.077,.082,.079),vec3(.117,.101,.08),door);
    finishColor=mix(wall,vec3(.028,.048,.056),window)*(1.-.71*reveal);
    float sky=clamp(q.y+.5,.12,1.);
    lamp=vec3(.021,.029,.036)*sky*window;
    lamp+=vec3(.034,.022,.011)*flightLine(q.y+.61,.024,a)*(1.-door);
  } else if(hit.part==6) {
    float pocket=flightLine(uv.x,.255,a);
    finishColor=mix(vec3(.127,.139,.135),dark,pocket);
    lamp=signalLight*.262*flightLine(uv.y-.71,.039,a)*pocket;
  } else if(hit.part==7||hit.part==8||hit.part==9) {
    bool passenger=tag>3.35&&tag<3.45;
    vec3 cloth=passenger?mix(vec3(.048,.102,.107),vec3(.117,.074,.047),step(.55,fract(serial*.61))):dark;
    float piping=flightLine(edge-.124,.024,a)*fine;
    float pads=flightLine(abs(uv.x)-.623,.147,a);
    float rib=flightLine(fract(uv.y*3.15)-.5,.083,a*2.)*fine;
    finishColor=mix(cloth,alloy,.24*pads+.54*piping)*(1.-.16*rib);
    if(hit.part==8){
      float cuff=1.-smoothstep(.48,.765,abs(q.z));
      finishColor=mix(dark,passenger?vec3(.353,.318,.245):alloy,.3+.59*cuff)*(1.-.41*rim);
      lamp=vec3(.087,.057,.031)*(passenger?1.:0.)*flightLine(q.y+.68,.075,a);
    }
    if(hit.part==7) {
      float band=flightLine(abs(q.z)-.6,.114,a)*smoothstep(-.1,.7,q.y);
      float tagPlate=flightLine(q.x,.54,a)*flightLine(q.y-.41,.115,a);
      finishColor=mix(finishColor,passenger?alloy:vec3(.204,.104,.032),band);
      if(passenger) {
        finishColor=mix(finishColor,dark,.71*tagPlate);
        lamp=vec3(.072,.054,.028)*tagPlate*flightLine(q.x+.28,.104,a);
      }
    }
  } else if(hit.part==10) {
    // Structural coaming. Three shadowed access hatches above the knee well.
    float vamp=abs(fract(uv.x*1.5)-.5);
    float hatch=flightLine(vamp,.412,a)*flightLine(uv.y,.61,a);
    float bolts=flightLine(vamp-.308,.027,a)*flightLine(abs(uv.y)-.44,.046,a);
    finishColor=mix(vec3(.073,.081,.076),dark,hatch)+alloy*bolts*fine;
  } else if(hit.part==11) {
    float screen=(1.-rim)*(1.-smoothstep(.0,.17,max(n.x,-n.y)));
    float scale=flightLine(fract(uv.y*3.6)-.5,.052,a)*fine;
    float mark=flightLine(uv.y-uv.x*.21,.058,a)+flightLine(abs(uv.x)-.762,.053,a);
    lamp=signalLight*screen*(.042+.126*scale+.245*mark);
    finishColor=mix(alloy,dark,screen);
  } else if(hit.part==12) {
    float vent=flightLine(abs(q.z)-.795,.105,a)*flightLine(q.x,.69,a);
    float slat=flightLine(fract(q.x*7.)-.5,.182,6.*a)*fine;
    finishColor=mix(vec3(.068,.077,.085),alloy,rim)*(1.-vent*(.39+.53*slat));
  } else if(hit.part==13) {
    finishColor=mix(dark,vec3(.29,.116,.034),step(.74,q.y));
  } else if(hit.part==14) {
    finishColor=alloy;
    lamp=vec3(.168,.116,.061)*(.36+.64*flightLine(fract(q.x*4.9)-.5,.414,a*2.));
  } else if(hit.part==15) {
    finishColor=mix(vec3(.319,.186,.066),alloy,step(.88,abs(q.y)));
  } else if(hit.part==16) {
    float release=flightLine(q.x-.52,.18,a)*flightLine(q.y,.47,a);
    finishColor=mix(dark,alloy,rim)+release*vec3(.173,.068,.033);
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
    vec3 cabinLamp=bus?vec3(.014,.011,.007):vec3(.008,.013,.015);
    if(detailed>0.) {
      FlightHit hit=FlightHit(22.,0,vec3(0.),vec3(0.));
      vec3 inv=(2.*step(vec3(0.),D)-1.)/max(vec3(.00002),abs(D));
      if(bus)flightSaloon(hit,lumenP,inv);
      else if(kind>3.45)flightLookout(hit,lumenP,inv);
      else flightBridge(hit,lumenP,inv,kind);
      vec3 lit;
      vec3 lining=flightLining(hit,kind,localPx,lit);
      cabin=mix(cabin,lining,detailed);
      cabinLamp=mix(cabinLamp,lit+(bus?.169:.104)*lining,detailed);
    }
    vec2 pane=vec2(-finish.x-2.,finish.y);
    vec2 edge=min(pane,1.-pane);
    vec2 du=dFdx(pane),dv=dFdy(pane),footprint=abs(du)+abs(dv);
    float rim=min(edge.x,edge.y);
    float f=clamp(.52*max(footprint.x,footprint.y),.00025,.085);
    float mapped=step(1.5,-finish.x);
    float sealed=mapped*(1.-smoothstep(.009-f,.026+f,rim));
    // Resolve the perimeter bus and laminated heater by their projected
    // width. Lines that are smaller than one pixel lose energy smoothly.
    float close=mapped*(1.-smoothstep(.012,.056,f));
    float copper=flightLine(rim-.044,.003,f)*close;
    float heat=bus?0.:close*flightLine(fract(pane.y*13.)-.5,.019,6.5*footprint.y)*smoothstep(.05,.06,rim);
    float film=cloudy(at.xz*1.7+at.y*.77+serial);
    float wick=(1.-smoothstep(.032,.155,rim))*mapped;
    float age=wear.y*(.32+.68*film)*(.21+.79*wick);
    // Thick laminated leaves. Keep the interior on the actual eye
    // ray while a slight pressure crown returns a travelling highlight.
    // All axes are computed around the aircraft, never at map scale.
    vec3 T,B;
    lumenFrame(dpx,dpy,du,dv,T,B);
    T/=max(.2,length(T));B/=max(.2,length(B));
    float bend=mapped*detailed*(1.-sealed)*(bus?.021:.016);
    vec3 tilt=T*(pane.x-.5)*bend+B*(pane.y-.5)*bend*.69;
    N=normalize(N+mat3(world)*tilt/max(size,.001));
    float path=inversesqrt(.573+.427*incidence*incidence);
    float through=(1.-sealed)*(1.-pow(1.-incidence,5.))*(1.-age*.28);
    vec3 tint=exp2(-(bus?vec3(.154,.106,.173):vec3(.296,.201,.194))*path);
    vec3 stock=vec3(.004,.007,.008)+tint*cabin*through;
    // The buried copper return and the print on the outside separate
    // towards grazing incidence by a fraction of the laminate depth.
    float shift=.004+.009*(1.-incidence);
    float echo=flightLine(rim-.044-shift,.002,f)*close*through;
    stock+=vec3(.047,.033,.019)*echo;
    stock=mix(stock,vec3(.012,.015,.017),sealed);
    stock=mix(stock,vec3(.214,.103,.041),.68*copper+.081*heat);
    // Grow the GGX lobe by normal variance across this pixel, including
    // the compound corners and grazing angles over the pressure seal.
    vec3 nx=dFdx(N),ny=dFdy(N);
    float variance=.25*(dot(nx,nx)+dot(ny,ny));
    float rough=mix((bus?.137:.112)+.117*age+.019*wick+.033*echo,.509,sealed);
    float a2=rough*rough;
    rough=sqrt(sqrt(min(1.,a2*a2+min(.135,variance))));
    gl_FragColor=vec4(pack(cabinLamp*tint*through),0.);
    lumenSurface(N,stock,rough,0.,mix(.38,1.,sealed),mix(.887,.58,sealed),sealed>.77?1.:2.,body);
    return;
  }
`
