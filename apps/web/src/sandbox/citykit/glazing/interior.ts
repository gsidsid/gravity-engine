// A room seen through a window covering roughly two to thirty pixels.
// All dimensions are in metres. The pane is z=0. Both the eye ray's
// positive depth and the travel along a projected ray point into the room.
// Called by the city, district and port materials with their own glazing,
// hours, palettes and hashes. No sampler, loop or per-building resource.
export const interiorGLSL = String.raw`
#ifndef CITY_INTERIOR
#define CITY_INTERIOR

// Exact integral of a repeating strip through one pixel. The rescaled
// period at a raking angle may be smaller than a pixel in one axis only.
float baySpan(float x,float a,float b,float width){
  float p=max(width,1e-5),len=max(b-a,0.);
  // Reduce the coordinate first to keep narrow cuts precise on long walls.
  vec2 edge=fract(x)+vec2(-.5*p,.5*p);
  vec2 s=len*floor(edge)+clamp(fract(edge)-a,0.,len);
  return clamp((s.y-s.x)/p,0.,1.);
}
float bayStrip(float x,float a,float b,float width){
  float p=max(width,1e-5);
  return clamp((min(x+.5*p,b)-max(x-.5*p,a))/p,0.,1.);
}

// Conserve a row's projected intensity without resolving individual
// rooms. A sheltered wing and a service floor can still have different
// demand. Blend at the boundaries before either block goes subpixel.
float bayCircuit(vec2 uv,vec2 px,vec2 style){
  vec2 period=vec2(9.+7.*style.x,4.+5.*style.y);
  vec2 q=uv/period+style*2.;
  vec2 area=px/period;
  float left=baySpan(q.x,.18,.72,area.x);
  float upper=baySpan(q.y,.32,.71,area.y);
  return 1.+.24*(left-.54)+.43*(upper-.39)+.41*(style.y-.5);
}

// First positive exit from the room. The two unused planes are behind
// the ray. A parallel component has infinite travel, without a 0/0.
vec3 bayExit(vec2 o,vec3 room,vec2 slope){
  vec2 remain=mix(o,room.xy-o,step(vec2(0.),slope));
  vec2 run=remain/max(abs(slope),vec2(1e-7));
  float depth=min(room.z,min(run.x,run.y));
  return vec3(clamp(o+slope*depth,vec2(0.),room.xy),depth);
}

// A cable or heating chase behind the shade. It can be either hand,
// and stops short of the opposite return. The detailed and filtered
// views see the same solid at the same setback.
vec2 bayChase(float finish,float use_,float span){
  float join_=fract(5.41*finish+.891*use_);
  float width=mix(.292,.946,finish);
  if(join_<.423||span<1.29)return vec2(0.);
  if(join_>.907&&span>5.)return vec2(span*.5-.228,span*.5+.228);
  return join_<.665?vec2(0.,width):vec2(span-width,span);
}
// An overhead light, a shelving run and a work surface occupy independent
// depths. The projecting shelf disappears behind the return at an oblique
// angle. A foreshortened fixture contributes only the area it still covers.
vec3 baySuite(vec2 from,vec3 extent,vec3 inward,vec2 pixel,vec3 sky,vec3 source,vec3 key,float plan){
  bool portSuite=plan>=0.;
  if(!portSuite)plan=key.x;
  vec3 room=max(extent,vec3(.04));
  vec2 o=clamp(from,vec2(.003),room.xy-.003);
  vec2 px=max(pixel,vec2(.001));
  float relative=max(px.x/room.x,px.y/room.y);
  float flatness=smoothstep(.23,.71,relative);
  vec2 slope=inward.xy/max(.025,inward.z);
  // A low observer sees a larger fraction of lit ceilings. Preserve
  // their projected area when the individual lights go subpixel. Side
  // walls occlude part of the run before it can reach the rear wall.
  // Integrating a block also integrates the random depth of its
  // rooms. Taking the last room's dimensions would sparkle on a pan.
  vec2 crossing=slope*mix(room.z/room.xy,vec2(1.05,1.78),flatness);
  float returnWall=min(1.,abs(crossing.x));
  float upper=clamp(1.08*crossing.y-.057,0.,1.)/(1.+.54*abs(crossing.x));
  float lower=clamp(-crossing.y,0.,1.);
  vec3 mean=sky*(.043+.014*lower)+source*(.265-.032*returnWall-.024*lower+.79*upper);
  if(flatness>=1.)return mean;
  vec3 q=bayExit(o,room,slope);
  vec3 uvw=q/room;
  vec2 edge=min(q.xy,room.xy-q.xy);
  float panel=step(room.z-.001,q.z);
  float horizontal=(1.-panel)*step(edge.y,edge.x);
  float ceiling=horizontal*step(.5,uvw.y);
  float floorHit=horizontal-ceiling;
  float sideWall=1.-horizontal-panel;

  // Rear wall, painted end and carpet have different reflectances.
  // Contact darkening remains visible at the two rear vertical corners.
  float along=mix(q.x,q.z,sideWall);
  float wallWidth=mix(px.x,px.x/max(abs(slope.x),.09),sideWall);
  float corner=min(mix(edge.x,room.z-q.z,sideWall),edge.y);
  float joint=mix(.52,1.,smoothstep(0.,.53,corner));
  float bay=mix(1.61,2.95,key.y);
  float pool=baySpan(along/bay,.17,.84,(wallWidth+.51)/bay);
  float head=room.y-q.y;
  float wash=.126+(.26+.38*pool)/(1.+.98*head*head);
  float light=mix(wash*joint,.16+.079*pool,floorHit);
  light=mix(light,.219+.21*key.x,ceiling);
  vec3 finish=mix(vec3(.95,.9,.82),vec3(.6,.81,.93),key.x);
  finish*=1.-.42*sideWall;
  float daylight=(.32+.68*panel+.36*floorHit)/(.78+.29*q.z*q.z);
  vec3 result=finish*(sky*daylight*.39+source*light);

  // Keep the plan of paneRoom when a ceiling is only a few pixels
  // high. The footprint on it is a sheared rectangle: travel along
  // depth also moves across the fittings on a raking view.
  if(ceiling>.5){
    float dz=px.y/max(.026,abs(slope.y));
    float dx=length(vec2(px.x,dz*slope.x));
    float lamp;
    if(plan<.62){
      // Suspended 1082 x 470 panels on the 2.4 x 1.8 ceiling grid.
      float row=baySpan(q.z/1.8,.369444,.630556,dz/1.8);
      float across=baySpan(q.x/2.4,.274583,.725417,dx/2.4);
      lamp=5.31*row*across;
    }else if(plan<.84){
      // Recessed strips terminate a quarter metre from the returns.
      float row=baySpan(q.z/1.7,.278824,.321176,dz/1.7);
      float end=bayStrip(q.x,.25,room.x-.25,dx);
      lamp=9.7*row*end;
      result*=1.-.34*baySpan(q.z/1.7,.246471,.353529,dz/1.7);
    }else{
      // Square of equivalent area to the 76 mm radius lens, recessed
      // between open service runs. Only a small point survives at
      // normal incidence, but a larger area lights the return wall.
      float run=baySpan(q.x/2.3,.2,.8,dx/2.3);
      result*=.51+.48*run;
      float row=baySpan(q.z/1.5,.455098,.544902,dz/1.5);
      lamp=13.*row*baySpan(q.x/1.5,.455098,.544902,dx/1.5);
    }
    // A meeting room has its own pendant. The low seats have a floor lamp.
    float useScale=key.z>=.46&&key.z<.72?.5:1.;
    float revealEdge=min(edge.x,min(q.z,room.z-q.z));
    result*=.61+.46*smoothstep(0.,.74,revealEdge);
    result+=source*(lamp*useScale);
  }else if(sideWall+panel>.5){
    // Shadow of the perimeter cove. Bounce follows the downlight pool,
    // rather than drawing a second continuous tube along the wall.
    float reveal=bayStrip(head,.17,.29,px.y);
    float end=baySpan(along/bay,.18,.78,wallWidth/bay);
    result+=source*(.76*reveal*end+.115*pool*joint/(1.+head*head));
  }else{
    result+=source*.11*baySpan(q.x/bay,.147,.76,px.x/bay);
  }

  // Preserve the six uses of paneRoom. Their silhouettes and depths
  // survive after the furniture's small parts fall below one pixel.
  // Meeting tables, low seats and bare rooms do not inherit desk rows.
  bool office=key.z<.46;
  bool control=key.z>=.72&&key.z<.8;
  bool store=key.z>=.8&&key.z<.88;
  if(office||store){
    float shelf=store?min(1.62,.48*room.z):max(.1,room.z-.51);
    vec2 rear=o+shelf*slope;
    float screen=baySpan(rear.x/bay,.09,.89,px.x/bay);
    float height=store?min(2.53,room.y-.27):room.y*(.412+.252*key.y);
    float shelfMask=bayStrip(rear.y,.04,height,px.y)*screen*step(shelf,q.z);
    vec2 pitch=store?vec2(.62,.62):vec2(.278,.407);
    float boxes=baySpan(rear.x/pitch.x,.09,.79,px.x/pitch.x)*baySpan(rear.y/pitch.y,.086,.87,px.y/pitch.y);
    vec3 shelving=mix(vec3(.035,.041,.045),vec3(.186,.115,.083),boxes);
    result=mix(result,(source+.12*sky)*shelving,shelfMask);
  }
  if(office||control){
    // The screen and its base stand forward of the shelf. Look through
    // the gap below the screen to see the return on either side.
    float front=min(.48*room.z,1.25+.5*key.y);
    vec2 bench=o+front*slope;
    float y=min(room.y*.359,.735),pitch=1.5+.35*key.x;
    float desk=baySpan(bench.x/pitch,.04,.931,px.x/pitch);
    float top=desk*bayStrip(bench.y,y-.116,y,px.y);
    float cabinet=baySpan(bench.x/pitch,.053,.325,px.x/pitch)*bayStrip(bench.y,.05,y-.1,px.y);
    float display=baySpan(bench.x/pitch,.39,.762,px.x/pitch)*bayStrip(bench.y,y+.103,y+.497,px.y);
    float show=step(front,q.z);
    vec3 readout=mix(vec3(.036,.245,.315),vec3(.393,.139,.035),step(.72,key.x));
    if(control){
      float board=panel*bayStrip(q.x,.08*room.x,.92*room.x,px.x)*bayStrip(q.y,1.13,2.37,px.y);
      float screen=baySpan(q.x/1.3,.027,.973,px.x/1.3)*baySpan((q.y-1.13)/.62,.049,.951,px.y/.62);
      result=mix(result,(.025+1.9*screen*readout)*source,board);
    }
    result=mix(result,.038*source+.012*sky,show*max(max(cabinet,top),display));
    result+=readout*source*display*show*step(.248,key.z);
  }else if(key.z<.60){
    // One suspended bar above a central table. Chairs are closer than
    // the table and occlude its leading edge.
    float z=.52*room.z,x=room.x*.5,w=min(room.x*.32,1.9);
    vec2 table=o+z*slope;
    float alongTable=bayStrip(table.x-x,-w,w,px.x)*step(z,q.z);
    float lamp=alongTable*bayStrip(table.y,room.y-.95,room.y-.88,px.y);
    float cap=alongTable*bayStrip(table.y,.7,.774,px.y);
    result=mix(result,source*.096,cap)+source*lamp*8.4;
    float front=max(.04,z-.86);
    vec2 chair=o+front*slope;
    float backs=bayStrip(chair.x-x,-w,w,px.x)*baySpan((chair.x-x)/.72,.16,.84,px.x/.72);
    float seats=step(front,q.z)*backs*bayStrip(chair.y,.408,.936,px.y);
    result=mix(result,source*vec3(.048,.039,.037),seats);
  }else if(key.z<.72){
    float z=.45*room.z,x=room.x*(.2+.25*key.x);
    vec2 seat=o+z*slope;
    float sofa=bayStrip(seat.x-x,-.17,2.07,px.x)*bayStrip(seat.y,.1,.84,px.y);
    float lamp=bayStrip(seat.x-x,2.22,2.47,px.x)*bayStrip(seat.y,1.44,1.64,px.y);
    result=mix(result,source*vec3(.112,.076,.054),sofa*step(z,q.z));
    result+=source*vec3(3.,2.4,1.65)*lamp*step(z,q.z);
  }
  // Project the same lowered beam and under-mounted downlight
  // as the near room. The front edge is visible on the way up, the
  // lit underside is narrower as the eye approaches the horizon.
  if(portSuite&&plan>.47&&room.y>2.43){
    float z=.62+.78*key.x,y=room.y-.17-.17*key.y;
    float reach=slope.y*.299;
    vec2 face=o+(z-.123)*slope;
    float faceY=bayStrip(face.y,y-max(0.,reach),room.y,px.y);
    float span=bayStrip(face.x,0.,room.x,px.x);
    vec3 timber=mix(vec3(.219,.214,.208),vec3(.132,.076,.052),step(.45,key.y));
    vec3 header=(.48*source+.096*sky)*timber;
    result=mix(result,header,faceY*span);
    if((key.z<.6||key.z>=.72&&key.z<.88)&&room.x>1.3){
      float strip=bayStrip(face.y+.085*slope.y,y-.033-max(0.,.083*slope.y),y+.008,px.y);
      result+=source*(1.84*strip*bayStrip(face.x+.085*slope.x,.25,room.x-.25,px.x));
    }
  }
  if(portSuite){
    vec2 chase=bayChase(key.x,key.z,room.x);
    if(chase.y>0.){
      vec2 face=o+.273*slope;
      float near=bayStrip(face.y,.0,room.y,px.y);
      float side=.218*slope.x;
      float cover=bayStrip(face.x,chase.x-max(side,0.),chase.y-min(side,0.),px.x);
      float lip=bayStrip(face.x,chase.x,chase.y,px.x);
      vec3 beam=(source+.35*sky)*(.062-.036*lip);
      result=mix(result,beam,near*cover);
    }
  }
  return mix(result,mean,flatness);
}

// District suites and fitted displays supply a finish seed rather
// than a port bay id. Use their fixed seed at every view distance.
vec3 bayView(vec2 from,vec3 extent,vec3 inward,vec2 pixel,vec3 sky,vec3 source,vec3 key){
  return baySuite(from,extent,inward,pixel,sky,source,key,-1.);
}
#endif
`
