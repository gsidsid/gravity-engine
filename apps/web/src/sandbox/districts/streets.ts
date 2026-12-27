import { settlementGLSL, terrainReceiver } from '../settlementLight/shadow.ts'
// Nearest surveyed centreline. Look up only the sections sharing this
// cell and preserve signed offsets through all terrain LOD transitions.
export const routeMapName = 'Surveyed road sections'
export const streets = `
// The same surveyed pavement for the land shader and the fallback mesh.
// Lane markings and light pockets stay in metres for both sizes of stand.
float rimInk(float d,float width,float aa){
  return (1.-smoothstep(width-aa,width+aa,abs(d)))*min(1.,1.45*width/aa);
}
float apronDistance(vec2 q,float r){
  vec2 a=abs(q);
  // The safety cylinder fits entirely inside the chamfered apron.
  return max(max(a.x,a.y),.70710678*(a.x+a.y))-r;
}
float paintGrain(vec2 xy){
  vec2 f=fract(xy),g=f*f*(3.-2.*f);
  vec3 a=fract(floor(xy).xyx*vec3(.1031,.1030,.0973));
  vec3 b=fract((floor(xy).xyx+vec3(1,0,1))*vec3(.1031,.1030,.0973));
  vec3 c=fract((floor(xy).xyx+vec3(0,1,0))*vec3(.1031,.1030,.0973));
  vec3 d=fract((floor(xy).xyx+1.)*vec3(.1031,.1030,.0973));
  vec4 h=fract(vec4(dot(a,a.yzx+31.13),dot(b,b.yzx+31.13),dot(c,c.yzx+31.13),dot(d,d.yzx+31.13)));
  return mix(mix(h.x,h.y,g.x),mix(h.z,h.w,g.x),g.y);
}
vec3 districtPad(vec3 paint,vec2 q,float radius,vec3 signalColor,vec2 gravel,float aa,out vec3 lamps){
  vec2 p=abs(q);
  float r=length(q);
  float edge=apronDistance(q,radius);
  float shoulder=max(abs(q.x-5.71)-2.52,abs(q.y-radius-1.204)-1.997);
  float deck=1.-smoothstep(-.03-aa,.03+aa,edge);
  float extent=max(p.x,p.y), lateral=min(p.x,p.y);
  float bed=paintGrain(q*.137+.004);
  float mottle=paintGrain(q*1.731+.298);
  float fine=aa<.116?paintGrain(q*8.46+mottle*.48):.5;
  float grain=aa<.019?paintGrain(q*74.63):.5;
  float erosion=clamp(.317*bed+.326*mottle+.262*fine+.267*grain,0.,1.);
  float dirt=clamp(.638*gravel.x+.301*gravel.y+.271*erosion,0.,1.);
  // Running around the wheel line, the gang drain leaves a full-width
  // interruption at the road end. No cylindrical hazard band.
  float lane=smoothstep(.566*radius-aa,.566*radius+aa,q.y);
  float gate=lane*(1.-smoothstep(2.39-aa,2.48+aa,p.x));
  float cut=1.-gate;
  float throat=edge+2.365;
  float lip=rimInk(throat,.119,aa)*cut;
  float foot=extent*.4142136<lateral?abs(p.x-p.y)*.707107:lateral;
  float slots=1.-smoothstep(.023,.068,aa);
  float grate=(.78-.364*slots*rimInk((fract(foot*12.)-.5)/12.,.015,aa))*lip;
  float bedEdge=rimInk(abs(throat)-.157,.035,aa)*cut;
  float offset=radius*.231;
  vec2 socket=vec2(lateral-offset,extent-radius+1.617);
  float casing=max(abs(socket.x)-1.419,abs(socket.y)-.382);
  float guard=1.-smoothstep(-aa,aa,casing);
  float id=atan(abs(q.x)+.001,q.y);
  float falloff=1.-smoothstep(.49*radius,.859*radius,r);
  float soot=exp(-r*r/(64.+21.*mottle))*(.49+.37*dirt);
  soot+=.271*falloff*exp(-abs(7.2-r)*.44)*(.63+.32*sin(id*12.+erosion*2.));
  vec3 bedColor=mix(vec3(.293,.296,.291),paint,.42);
  vec3 apron=bedColor*(.847+.207*bed+.19*erosion+.226*grain-.141*dirt);
  float inside=apronDistance(q, radius*.641);
  apron=mix(apron*.81,apron*1.176,smoothstep(-.281,.11,inside));
  apron*=1.-.616*soot-.13*rimInk(inside-.127,.024,aa);
  apron*=1.-.227*rimInk(edge+.68,.027,aa);
  apron=apron*(1.-grate)+bedEdge*vec3(.117,.116,.103);
  // Brackets are gear-clearance witnesses. The lead-in is a single
  // broken keel line terminating in a pair of opposing capture bars.
  float track=rimInk(q.x,.084,aa)*rimInk(q.y,.481*radius,aa);
  track*=rimInk(fract((q.y+1.3)/2.6)-.5,.36,aa/2.6);
  float nose=0.;
  for(int i=0;i<2;i++){
    float y=q.y+radius*(.341+.101*float(i))-.601*p.x;
    nose=max(nose,rimInk(y,.195,aa)*smoothstep(-aa,aa,.144*radius-p.x));
  }
  vec2 d=p-vec2(radius*.341,radius*.439);
  float load=max(max(d.x,d.y),.707107*(d.x+d.y+1.826));
  float brackets=rimInk(load,.168,aa)*smoothstep(-4.28-aa,-4.28+aa,min(d.x,d.y));
  float centre=rimInk(p.x-1.48,.152,aa)*rimInk(p.y,1.14,aa);
  float entry=rimInk(p.x-2.07,.096,aa)*lane;
  float stop=rimInk(q.y-radius*.614,.131,aa)*rimInk(q.x,2.17,aa);
  float crossing=rimInk(fract((q.y-radius+.118)*1.565)-.5,.18,aa*1.565)
     *rimInk(p.x-1.819,.204,aa)*lane;
  float tangent=rimInk(edge+3.09,.104,aa)*cut;
  float keep=1.-smoothstep(.41*radius-aa,.41*radius+aa,lateral);
  float stripe=rimInk(edge+1.19,.336,aa)*keep*cut;
  float hazard=rimInk((fract((foot-.52*edge)*.76)-.5)/.76,.303,aa);
  float arcs=rimInk(r-radius*.558,.114,aa)*smoothstep(1.38-aa,1.38+aa,min(p.x,p.y));
  float line=max(max(track,centre),max(nose,brackets));
  float white=max(line,max(arcs,max(entry,stop)));
  float colour=max(crossing,max(tangent,stripe*hazard));
  float printed=.913-.22*erosion-.593*smoothstep(.748,.916,erosion);
  float edgeGloss=1.-.183*soot;
  apron=mix(apron,signalColor,printed*colour);
  apron=mix(apron,vec3(.921,.922,.851),white*printed*edgeGloss);
  float mask=1.-smoothstep(.025,.246,aa);
  apron=mix(apron,vec3(.114,.129,.136),guard*(1.-.337*fine));
  apron*=1.-.25*exp(-max(casing,0.)*5.);
  float skid=exp(-pow(abs(p.x-1.307),2.)*7.)*smoothstep(.12*radius,.71*radius,q.y);
  apron*=1.-skid*(.018+.083*dirt)*(.39+.61*mottle);
  vec3 under=mix(vec3(.306,.319,.319),vec3(.389,.394,.376),dirt);
  float comp=max(abs(q.x-5.71)-1.95,abs(q.y-radius-1.648)-.978);
  float island=1.-smoothstep(-aa,.1+aa,shoulder);
  under*=1.-.652*island*exp(-2.61*max(0.,comp));
  float walk=rimInk(p.x-2.07,.096,aa)*lane;
  under=mix(under,signalColor,walk*(1.-smoothstep(.191,1.5,edge)));
  float source=rimInk(socket.x,1.022,aa)*rimInk(socket.y,.126,aa);
  float beam=exp(-3.344*dot(vec2(max(abs(socket.x)-1.151,0.),socket.y),vec2(max(abs(socket.x)-1.151,0.),socket.y)));
  lamps=vec3(.543,1.12,1.36)*(source*(1.-.77*mask)*1.78+beam*.124);
  lamps+=vec3(1.18,.66,.28)*rimInk(r-radius*.534,.069,aa)*rimInk(p.x-3.2,1.31,aa);
  return mix(under,apron,deck);
}

#if defined(STREETS) && defined(WEBGL2)
uniform highp sampler2D guideways;
vec4 routeRecord(int i){
  return texelFetch(guideways,ivec2(i%256,i/256),0);
}
${settlementGLSL}
// A local formation carries its junction flags in the spare survey
// channel. Retain the winning span's flag and distance to the stop bar.
float serviceJunction;
// X holds a district surface code or a regional arrival class.
// Y is the distance back from the sill, or the nearest receiving head.
vec2 arrival;
int guideCode;
vec3 guideEnds;

vec4 roadAt(vec2 p){
  serviceJunction=-1.;
  arrival=vec2(0.,9999.);
  guideCode=0;
  guideEnds=vec3(9999.);
  ivec2 cell=ivec2(floor(p/80.+128.));
  vec4 result=vec4(99999.,0.,0.,0.);
  ivec2 head=ivec2(0);
  if(all(greaterThanEqual(cell,ivec2(0)))&&all(lessThan(cell,ivec2(256))))
    head=ivec2(texelFetch(guideways,cell,0).rg);
  for(int i=0;i<head.y;i++){
     int k=head.x+i*2;
     vec4 line=routeRecord(k);
     vec4 attr=routeRecord(k+1);
     if(attr.z<0.){
       vec2 q=p-line.xy;
       vec2 route=line.zw-line.xy;
       float reach=length(route);
       vec2 axis=reach>.001?route/reach:vec2(0.,1.);
       vec2 pLocal=vec2(dot(q,vec2(axis.y,-axis.x)),dot(q,axis));
       float curb=max(abs(pLocal.x-5.71)-2.52,abs(pLocal.y-attr.x-1.204)-1.997);
       float gap=min(apronDistance(pLocal,attr.x),reach>.001?curb:9999.);
       if(gap<result.x){result=vec4(gap,pLocal.x,attr.z,pLocal.y);serviceJunction=-1.;guideCode=0;arrival=vec2(0.,9999.);}
       if(gap>0.&&reach>attr.x+3.){
         float along=clamp(dot(axis,q),attr.x+2.78,reach);
         float edge=length(q-along*axis)-2.78;
         if(edge<result.x){result=vec4(edge,along-attr.x,-2.78,dot(q,vec2(-axis.y,axis.x)));serviceJunction=-1.;guideCode=0;arrival=vec2(0.,9999.);}
       }
       continue;
     }
     vec2 delta=line.zw-line.xy;
     float len=length(delta);
     vec2 axis=delta/len;
     vec2 eye=p-line.xy;
     float along=dot(axis,eye);
     float travel=clamp(along,0.,len);
     float dist=length(eye-travel*axis);
     float width=mix(attr.x,attr.z,travel/len);
     float gap=dist-width;
     if(gap>=result.x)continue;
     float approach=0.,remaining=9999.;
     float junction=-1.;
     if(attr.w>0.){
       float flags=attr.w-1.;
       float fork=mod(flags,4.);
       float head=mod(floor(flags*.25),4.);
       bool tail=flags>=16.;
       float start=(fork==1.||fork==3.)?travel:9999.;
       float end=fork>=2.?len-travel:9999.;
       junction=min(start,end);
       // Stop the asphalt at the exact fabricated threshold. Only
       // real intermediate bends can carry a full-width round cap.
       if(head>0.)gap=max(gap,-along);
       if(tail)gap=max(gap,along-len);
       if(head==2.||tail)remaining=min(head==2.?along:9999.,tail?len-along:9999.);
     }else if(attr.w< -16.){
       float flags=-16.-attr.w;
       float aKind=mod(flags,4.), bKind=floor(flags*.25);
       bool nearA=bKind==0.||(aKind>0.&&along<len*.5);
       remaining=nearA?along:len-along;
       approach=nearA?aKind:bKind;
       // A transfer turnout has a short bumper reserve. A county
       // dock already owns a receiving floor beyond its threshold.
       float limit=approach==3.?0.:min(8.6,width*.74);
       gap=max(gap,-remaining-limit);
     }else if(attr.w<0.){
       approach=attr.w;
       remaining=len-along;
       if(approach<=-3.)gap=max(gap,-remaining);
     }
     if(gap<result.x){
       result=vec4(gap,travel+attr.y,width,dist*sign(dot(eye,vec2(-axis.y,axis.x))));
       guideCode=int(attr.w);
       guideEnds=vec3(along,len-along,dot(eye,vec2(-axis.y,axis.x)));
       serviceJunction=junction;
       arrival=vec2(approach,remaining);
     }
  }
  return result;
}
float marking(float x,float r,float aa){
 return (1.-smoothstep(r-aa,r+aa,abs(x)))*min(1.,r*1.31/aa);
}
// White or amber paint at one end of a span: x is the white, y the amber.
// d runs into the span from its end, u away from its middle.
vec2 doorHatch(float d,float u,float width,float depth,float aa){
  float box=smoothstep(-aa,aa,d)*(1.-smoothstep(depth-aa,depth+aa,d))*(1.-smoothstep(width-aa,width+aa,abs(u)));
  float bars=marking(fract((d+u)*.5)*2.-1.,.3,aa);
  float frame=max(max(marking(d-.15,.15,aa),marking(d-depth+.15,.15,aa)),marking(abs(u)-width+.15,.15,aa));
  return vec2(0.,box*max(bars,frame));
}
float bar(float d,float at,float thick,float u,float width,float aa){
  return marking(d-at,thick,aa)*(1.-smoothstep(width-aa,width+aa,abs(u)));
}
// A crossing for people: strips along the way, side by side.
float zebra(float d,float u,float width,float from,float to,float aa){
  float strips=marking(fract(u)-.5,.25,aa);
  return strips*smoothstep(from-aa,from+aa,d)*(1.-smoothstep(to-aa,to+aa,d))*(1.-smoothstep(width-aa,width+aa,abs(u)));
}
vec2 guidePaint(vec4 road,float aa){
  float u=guideEnds.z,half_m=road.z-.6;
  vec2 paint=vec2(0.);
  if(guideCode>0){
    int code=guideCode-1,door=(code>>2)&3;
    float d=guideEnds.x;
    // Keep clear in front of a door, hold short of a landing dock, and give
    // the wide mouth of a carrier stand a double line.
    if(door==1)paint=doorHatch(d,u,half_m,3.4,aa);
    else if(door==2)paint=vec2(max(bar(d,1.2,.3,u,half_m,aa),bar(d,2.4,.3,u,half_m,aa)*marking(fract(u*.5)-.5,.25,.5*aa)),0.);
    else if(door==3)paint=vec2(max(bar(d,1.5,.3,u,half_m,aa),bar(d,2.7,.3,u,half_m,aa)),0.);
    if((code&32)!=0)paint.y=max(paint.y,bar(guideEnds.y,1.2,.3,u,half_m,aa));
    // A lane gives way where it joins the county road.
    if((code&16)!=0)paint.x=max(paint.x,bar(guideEnds.y,2.,.3,u,half_m,aa)*marking(fract(u*.8)-.5,.3,.8*aa));
  // A last piece shorter than its marks points anywhere, so it gets none.
  }else if(guideCode<=-16&&guideEnds.x+guideEnds.y>6.){
    int ends=-16-guideCode;
    for(int k=0;k<2;k++){
      int stop=(ends>>(2*k))&3;
      float d=k==0?guideEnds.x:guideEnds.y;
      if(stop==1)paint.x=max(paint.x,bar(d,2.,.3,u,half_m,aa));
      else if(stop==2)paint=max(paint,doorHatch(d,u,half_m,5.,aa));
      else if(stop==3)paint.x=max(paint.x,max(bar(d,2.,.3,u,half_m,aa),bar(d,3.4,.15,u,half_m,aa)));
    }
  }else if(guideCode<0&&guideCode>-16){
    // The boxes keep to the bay at the end, clear of the street beside it.
    float edge=marking(road.x+.25,.06,aa);
    if(guideCode==-1)paint.x=max(edge,marking(u,.06,aa)*marking(fract(road.y*.125)-.5,.25,.125*aa));
    else if(guideCode==-2)paint.x=edge;
    else if(guideCode==-3){paint=doorHatch(guideEnds.y+2.,u,half_m,2.7,aa);paint.x=edge;}
    else if(guideCode==-4)paint.x=max(edge,zebra(guideEnds.y,u,half_m,.5,3.,aa));
    else paint=doorHatch(guideEnds.y+2.,u,half_m,2.4,aa);
  }
  return paint;
}
vec3 pave(vec3 surface,vec4 road,float coverage,float aa,vec2 gravel,float wet,float sky,float daylight,float seconds){
  if(coverage<.001)return surface;
  if(road.z<0.&&road.z> -3.){
    float lateral=abs(road.w);
    float strip=marking(lateral-2.07,.114,aa);
    float bead=marking(road.x+.26,.096,aa);
    float stepOff=marking(road.y-5.96,1.45,aa)*marking(fract(lateral*1.14)-.5,.209,aa)*step(lateral,1.95);
    float herring=marking(fract((road.y+.58*lateral)*.317)-.5,.058,aa)*step(2.19,lateral);
    float link=marking(fract(road.y*.25)-.5,.038,aa)*bead;
    vec3 base=vec3(.321,.337,.34)*(.839+.37*gravel.x);
    base=mix(base,vec3(.947,.717,.484),(.89-.41*gravel.y)*max(max(stepOff,strip),herring));
    vec3 fill=base*(vec3(.478,.523,.574)*sky+vec3(1.141,.958,.788)*daylight)*(1.-.266*wet);
    return mix(surface,fill+link*vec3(1.42,1.77,2.1),coverage*(1.-smoothstep(-aa,.747+aa,road.x)));
  }
  if(road.z<0.){
    vec3 lamps;
    vec3 signalColor=vec3(.943,.611,.209);
#ifdef GLACIAL
    signalColor=vec3(.919,.384,.162);
#elif defined(BADLANDS)
    signalColor=vec3(.82,.303,.132);
#endif
    vec3 pad=districtPad(vec3(.263,.283,.312),road.yw,-road.z,signalColor,gravel,aa,lamps);
    float skirt=smoothstep(-aa,1.133+aa,road.x+.783*(gravel.r-.51)+.32*(gravel.g-.5));
    vec3 pavement=pad*(vec3(.478,.523,.574)*sky+vec3(1.141,.958,.788)*daylight)*(1.-.266*wet);
    return mix(surface,pavement+lamps,coverage*(1.-skirt));
  }
  float edge=road.x,u=abs(road.w),s=road.y;
  float seal=1.-smoothstep(-aa,aa,edge);
  vec2 ends=guideCode==0||aa>1.5?vec2(0.):guidePaint(road,aa)*seal*(.9-.45*gravel.g);
  if(arrival.x<0.){
    // A pedestrian estate gets a stone walk and drain. Reserve the
    // rubbed tyre lanes for utility access. All distances are metres.
    bool walk=arrival.x==-2.||arrival.x==-4.;
    bool door=arrival.x<=-3.;
    float d=arrival.y;
    float wetLine=marking(edge+.128,.069,aa);
    float channel=marking(edge+.369,.092,aa);
    float apron=door?1.-smoothstep(2.3,4.4,d):0.;
    float strip=marking(edge+.633,.059,aa);
    float ramp=walk?marking(edge+.717,.171,aa):0.;
    float brake=walk?0.:marking(abs(u-1.726)-.814,.484,aa);
    float hatch=door?marking(d-1.181,.108,aa)*(1.-smoothstep(-.97,-.49,edge)):0.;
    float tread=marking(fract(u*1.786)-.5,.245,aa*1.786);
    float stepOff=door&&walk?marking(d-2.161,.748,aa)*tread:0.;
    float socket=marking(edge+.477,.064,aa)*marking(fract(s/6.25)-.5,.043,aa/6.25);
    vec3 paving=walk?vec3(.427,.415,.381):vec3(.269,.271,.257);
#ifdef GLACIAL
    paving+=vec3(.127,.185,.253)*smoothstep(.529,.778,.63*gravel.r+.37*gravel.g);
#elif defined(BADLANDS)
    paving*=vec3(1.073,.931,.795);
#endif
    paving=mix(paving,vec3(.433,.414,.376),apron*.55);
    paving*=.874+.16*gravel.x+.082*gravel.y-.189*brake-.521*channel-.292*wetLine;
    float stencil=max(max(hatch,strip*.79),max(ramp*.56,stepOff));
    vec3 enamel=walk?vec3(.887,.812,.631):vec3(.944,.619,.198);
    paving=mix(paving,enamel,(.895-.332*gravel.y)*stencil);
    paving=mix(mix(paving,vec3(.76,.77,.75),ends.x),vec3(.93,.58,.17),ends.y);
    vec3 lit=paving*(vec3(.476,.533,.583)*sky+vec3(1.034,.928,.804)*daylight)*(1.-.257*wet);
    lit+=socket*vec3(.82,1.07,1.18);
    float shoulder=1.-smoothstep(-aa,.466+aa,edge+.216*(gravel.x-.5));
    return mix(surface,lit,coverage*shoulder);
  }
  // Service links carry one lane in each direction. Both the tyre
  // separation and the 128 mm double stripe meet the fabricated sill.
  // Keep the aggregate and wear in metres through every rounded bend.
  if(serviceJunction>=0.){
    float run=smoothstep(6.17-aa,7.7+aa,serviceJunction);
    float stop=marking(serviceJunction-9.8,.212,aa)*smoothstep(.24,.61,u)
              *(1.-smoothstep(-.87-aa,-.66+aa,edge));
    // The last twelve metres of a bay lane are a waiting line
    // and a pale loading saddle under the shutter, with no centre stripe.
    float dock=1.-smoothstep(6.85,12.18,arrival.y);
    run*=1.-dock;
    stop=max(stop,marking(arrival.y-8.473,.194,aa)*(1.-smoothstep(-.711,-.454,edge)));
    float lip=marking(edge+.24,.074,aa);
    float center=marking(u-.14,.064,aa);
    float throat=smoothstep(8.,15.,road.z);
    float passing=throat*marking(u-.514*road.z,.139,aa)*marking(fract(s*.056)-.5,.182,.056*aa);
    float track=abs(u-.47*road.z);
    float wear=marking(track-1.13,.35,aa)*(.53+.41*gravel.r);
    float braking=(1.-smoothstep(0.,37.,serviceJunction))*marking(track-1.13,.616,aa)*gravel.g;
    float drain=marking(edge+.71,.162,aa);
    float dirt=.067+.091*gravel.r+.094*gravel.g;
    float fade=clamp(.918-.316*gravel.g-.32*braking,.21,.873);
    vec3 asphalt=vec3(.234,.246,.254);
    vec3 stone=vec3(.372,.357,.308);
#ifdef GLACIAL
    float crust=smoothstep(.48,.792,.391*gravel.r+.543*gravel.g+.191*smoothstep(-3.1,0.,edge));
    asphalt=mix(vec3(.22,.276,.309),vec3(.599,.672,.719),crust*.736);
    stone=mix(vec3(.436,.486,.537),vec3(.717,.778,.811),crust);
    fade*=1.-.63*crust;
#elif defined(BADLANDS)
    asphalt=vec3(.287,.224,.197);
    stone=vec3(.454,.327,.212);
#endif
    vec3 bed=mix(stone,asphalt*(1.-.154*wear-.234*braking-.313*drain*run),seal)*(.851+dirt);
    bed=mix(bed,stone*(.823+dirt),dock*.742);
    float cradle=marking(u-3.782,.084,aa)*dock;
    bed=mix(bed,vec3(.839,.783,.626),fade*max(max(stop,cradle),run*max(lip,passing)));
    bed=mix(bed,vec3(.939,.544,.154),run*fade*center);
    bed=mix(mix(bed,vec3(.839,.783,.626),ends.x),vec3(.939,.544,.154),ends.y);
    vec3 lit=bed*(vec3(.422,.486,.548)*sky+vec3(1.033,.941,.813)*daylight)*(1.-wet*.292);
    float at=fract((s+6.09)/22.68)*22.68-11.34;
    float beacon=run*marking(edge+.74,.116,aa)*marking(at,.377,aa);
    float scatter=exp(-.81*(edge+.74)*(edge+.74)-.71*at*at)*(.49+.263*wet);
    lit+=vec3(1.,.61,.247)*(1.29*beacon+run*scatter*(1.-daylight*.67));
    float shoulder=smoothstep(.18,3.06,edge+.98*(gravel.r-.5)+.58*(gravel.g-.5));
    return mix(surface,lit,coverage*(1.-shoulder));
  }
  if(guideCode<0&&guideCode>-16){
    // Courts are walked and driven slowly: no lanes, no running lights.
    bool foot=guideCode==-2||guideCode==-4;
    float slab=max(marking(fract(s*.4)-.5,.012,.4*aa),marking(fract(road.w*.4)-.5,.012,.4*aa));
    vec3 bed=foot?vec3(.41,.405,.385):vec3(.27,.276,.272);
#ifdef GLACIAL
    bed=mix(bed,vec3(.62,.69,.75),.35+.3*gravel.r);
#elif defined(BADLANDS)
    bed*=vec3(1.17,.92,.78);
#endif
    bed*=(.86+.2*gravel.r+.13*gravel.g)*(1.-(foot?.22:.1)*slab);
    bed=mix(mix(bed,vec3(.76,.77,.75),ends.x),vec3(.93,.58,.17),ends.y);
    vec3 lit=bed*(vec3(.478,.523,.574)*sky+vec3(1.141,.958,.788)*daylight)*(1.-.266*wet);
    float rim=smoothstep(.1,1.6,edge+.9*(gravel.r-.5)+.5*(gravel.g-.5));
    return mix(surface,lit,coverage*(1.-rim));
  }
  // Narrow roads belong to the country: worn asphalt where a few parcels share
  // one, and a gravel track with grass between the wheels where one uses it.
  vec3 country=vec3(0.);
  float rural=1.-smoothstep(8.2,9.,road.z+.9*(gravel.g-.5));
  if(rural>0.){
    float loose=1.-smoothstep(4.7,5.6,road.z+.8*(gravel.r-.5));
    float rough=edge+1.5*(gravel.r-.5)+.9*(gravel.g-.5);
    float bed=1.-smoothstep(-.35,.35+aa,rough*mix(.6,1.,loose));
    float wheel=marking(u-mix(.58*road.z,1.25,loose),mix(1.35,.42,loose),max(aa,.3));
    vec3 tar=vec3(.215,.219,.215),stones=vec3(.36,.335,.285);
#ifdef GLACIAL
    tar=mix(tar,vec3(.6,.67,.73),smoothstep(.35,.7,gravel.g-.35*wheel));
    stones=mix(vec3(.3,.33,.36),vec3(.68,.74,.79),smoothstep(.3,.7,gravel.g-.3*wheel));
#elif defined(BADLANDS)
    tar=vec3(.262,.213,.186);
    stones=vec3(.43,.292,.202);
#endif
    // Old patches and long repairs are darker, wheels polish it paler.
    tar*=.8+.3*gravel.r+.16*gravel.g+.1*wheel;
    tar*=1.-.2*smoothstep(.62,.7,gravel.r);
    float worn=.75-.6*gravel.g;
    float lines=max(marking(edge+.42,.075,aa),marking(u,.075,aa)*marking(fract(s*.0833)*12.-6.,1.5,aa));
    tar=mix(tar,vec3(.66,.66,.62),lines*worn);
    stones*=.72+.42*gravel.g+.2*gravel.r+.16*wheel;
    vec3 day=vec3(.478,.523,.574)*sky+vec3(1.141,.958,.788)*daylight;
    country=mix(tar,stones,loose)*day*(1.-.266*wet);
    // Grit that wheels throw off lies along the edge and thins out.
    float shoulder=1.-smoothstep(.1,2.6+aa,rough);
    country=mix(mix(surface,stones*day*(1.-.266*wet),.75*shoulder),country,bed);
    float grown=loose*(1.-smoothstep(.3,.75,u+.5*(gravel.r-.5)))*smoothstep(.25,.6,gravel.g+.2);
    country=mix(country,surface,.8*grown);
    country=mix(surface,country,coverage);
    if(rural>=1.)return country;
  }
  // The road survey carries the paved half-width. Wider dual roads have
  // a protected third lane and an arctic trench for service equipment.
  float trunk=smoothstep(10.,14.,road.z);
  float seam=marking(u-.71*road.z,.193,aa);
  float channel=marking(edge+.434,.819,aa);
  float joint=marking(fract(s*.061)*16.3934-8.19,.051,aa);
  float crossing=marking(fract(s*.0039)*256.41-124.,13.,aa);
  float reserve=marking(edge+2.21,1.27,aa);
  float box=marking(fract((s+u)*.299)*3.344-1.67,.343,aa);
  float chevron=trunk*reserve*box*crossing;
  float stripe=max(marking(u-.31,.139,aa),marking(edge+1.1,.159,aa));
  float skip=marking(fract(s*.056)*17.857-8.93,3.14,aa);
  stripe=max(stripe,marking(u-.44*road.z,.137,aa)*skip);
  stripe=max(stripe,seam*trunk*skip);
  stripe=max(stripe,chevron);
  // Axle tracks have the same lane offset as the autonomous line-haul
  // fleet. Two polished bands merge into a braking fan at the gates.
  float apron=1.-smoothstep(23.,133.,abs(s));
  float approach=5.7+.18*sin(.086*s)*smoothstep(20.,80.,abs(s));
  float track=abs(u-approach);
  float tyre=marking(track-1.301,.436+.28*apron,aa);
  float drag=marking(track-1.38,.902,aa)*smoothstep(.197,.643,gravel.g);
  float grease=marking(track,1.827,aa)*smoothstep(.213,.773,gravel.r);
  float dock=apron*marking(u-5.7,3.11,aa);
  float rib=marking(fract(s*.131)*7.633-3.81,.263,aa)*dock;
  float stop=marking(s+23.667,.398,aa)*dock;
  stripe=max(stripe,max(.27*rib,stop));
  vec3 ash=vec3(.291,.301,.294);
  vec3 verge=vec3(.434,.401,.335);
#ifdef GLACIAL
  float plow=smoothstep(.38,.724,.38*gravel.r+.61*gravel.g+.167*smoothstep(-4.,0.,edge));
  ash=mix(vec3(.235,.279,.329),vec3(.59,.671,.746),.073+.663*plow);
  ash*=1.-.114*marking(edge+4.16,1.53,aa);
  ash*=1.-.153*marking(u-.216*road.z,1.84,aa);
  ash=mix(ash,vec3(.253,.316,.374),.548*drag+.136*tyre);
  verge=vec3(.57,.633,.702);
#elif defined(BADLANDS)
  ash=vec3(.329,.239,.192);
  verge=vec3(.521,.332,.225);
#endif
  vec3 tarmac=ash*(.93+.21*gravel.r+.17*(gravel.g-.5)-.107*tyre);
  tarmac*=1.-.159*channel-.194*joint-.069*reserve;
  tarmac*=.87+.173*gravel.r+.117*gravel.g;
  tarmac*=1.-.133*drag-.086*grease-.089*apron*tyre;
  stripe*=1.-(.101+.368*gravel.g+.141*drag);
  vec3 albedo=mix(verge*(.76+.534*gravel.g),tarmac,seal);
#ifdef GLACIAL
  albedo+=vec3(.113,.129,.164)*marking(edge-1.67,1.38,aa)*(.621+.41*plow);
  stripe*=1.-.69*plow;
  albedo*=1.-.21*marking(edge-3.14,1.16,aa);
#endif
  albedo=mix(albedo,mix(vec3(.76,.789,.801),vec3(.97,.632,.219),1.-step(1.,u)),stripe);
  vec3 color=albedo*(vec3(.478,.523,.574)*sky+vec3(1.141,.958,.788)*daylight)*(1.-.266*wet);
  // Embedded amber route lights and an illuminated two-way transit strip.
  float interval=fract(s*.027)*37.037-18.52;
  float beacon=marking(edge+.46,.423,aa)*marking(interval,1.434,aa);
  float guide=marking(edge+.41,.059,aa)*(.39+.23*trunk);
  float bloom=exp(-.137*edge*edge-.043*interval*interval)*smoothstep(.21,1.57,aa);
  // Sequential inset signals indicate the safe running direction. Use
  // sub-metre white studs instead of vehicle silhouettes on the surface.
  float eta=fract((s+sign(road.w)*seconds*18.)*.00421);
  float travel=exp(-6.93*eta);
  float stud=marking(edge+1.37,.157,aa)*marking(fract(s*.0917)*10.906-5.45,.729,aa);
  color+=(bloom*.38+guide)*vec3(1.,.548,.193);
  color+=beacon*vec3(2.14,1.13,.483);
  color+=stud*(.082+2.83*travel)*vec3(.772,.951,1.13);
  float handoff=marking(u-9.15,.119,aa)*marking(fract(s*.18)*5.556-2.78,1.1,aa);
  color+=vec3(.812,1.27,1.43)*handoff*apron*(.263+1.71*travel);
  float mulch=smoothstep(-1.71,2.94,edge)*(.437+.22*gravel.r);
  if(arrival.x>0.&&arrival.y<31.){
    // Collector markings end before the unloading positions. The two
    // pairs of guides follow the real hauler wheels at ±5.7 m. Leave a
    // zebra and a curbside refuge for passengers crossing to a stand.
    bool publicSide=arrival.x==1.;
    float d=arrival.y;
    float hardback=1.-smoothstep(16.4,30.3,d);
    float slots=marking(abs(u-5.7)-2.136,.113,aa)*marking(d-6.841,9.817,aa);
    float stopLine=marking(d-17.185,.237,aa)*smoothstep(.41,1.,u);
    float endbar=marking(d+2.976,.143,aa)*marking(u-5.7,2.237,aa);
    float crossing=publicSide?marking(d-2.57,1.124,aa)*marking(fract(u*1.073)-.5,.212,aa*1.073):0.;
    float safe=marking(u,1.414,aa)*marking(d-5.429,7.241,aa);
    float hash=marking(fract((d-u)*.593)-.5,.119,aa*.593);
    float paint=max(max(slots,stopLine),max(crossing,endbar))*(1.-smoothstep(-.724,-.293,edge));
    vec3 endMix=tarmac*(1.193-.119*tyre+.061*gravel.g);
    endMix=mix(endMix,vec3(.865,.789,.651),paint*.926);
    endMix=mix(endMix,vec3(.881,.556,.159),safe*hash*.777*(1.-crossing));
    vec3 lamp=marking(d-15.4,.136,aa)*marking(u-8.31,.209,aa)*vec3(1.46,.852,.344);
    endMix*=vec3(.471,.534,.58)*sky+vec3(1.014,.922,.808)*daylight;
    color=mix(color,endMix*(1.-.267*wet)+lamp,hardback*seal);
  }
  color=mix(color,mix(vec3(.76,.789,.801),vec3(.97,.632,.219),ends.y)*(vec3(.478,.523,.574)*sky+vec3(1.141,.958,.788)*daylight)*(1.-.266*wet),max(ends.x,ends.y));
  color=mix(color,surface,.094+mulch);
  return mix(mix(surface,color,coverage),country,rural);
}
${terrainReceiver}
#endif
`
