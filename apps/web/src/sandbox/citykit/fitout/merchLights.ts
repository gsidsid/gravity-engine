// Tenant detail lives in the existing lighting contract. No lamp can
// illuminate a closed shop. The three task lights have different mounting
// hardware and footprints on the floor, counter and adjacent wall.
export const tenantLightsGLSL=String.raw`
void counterLight(vec3 o,vec3 d,vec3 inv,vec3 room,int bank,float x,float p,float r,
                  vec3 oak,inout Inside h,out vec4 task){
  float y=room.y,w=room.x,z=room.z;
  float under=max(2.162,y-(bank==0?1.04:bank==1?.318:.704));
  float axis=bank==0?r*.528:bank==1?r*.842:r*.454;
  float run=bank==2?p+.69:p-.039;
  vec3 dark=vec3(.032,.036,.031),steel=vec3(.182,.208,.212);
  task=vec4(x,under,run,axis);
  if(max(o.y,o.y+d.y*h.t)<under)return;
  if(bank==0){
    // Two spun housings. The tall ceiling brackets pierce the top rim,
    // the turned face under each shade receives a frosted glass inset.
    for(int i=0;i<2;i++){
      float u=x+(i==0?-axis:axis);
      vec3 hit;
      if(goodsRound(o,d,vec3(u,under,run),.263,.157,false,h,hit)){
        h.paint=oak*.728;h.shine=22.;
      }
      paneBox(o,inv,vec3(u-.076,under+.154,run-.077),vec3(u+.078,under+.23,run+.078),dark,1.,h);
      paneBox(o,inv,vec3(u-.019,under+.23,run-.018),vec3(u+.019,y,run+.018),steel,1.,h);
    }
  }else if(bank==1){
    // Light box on a rebated ceiling plenum. Its dark reveal separates
    // the edge of the cast housing from the face of the broad diffuser.
    paneBox(o,inv,vec3(x-axis-.107,under+.097,run-.298),
      vec3(x+axis+.107,y,run+.316),steel,1.,h);
    paneBox(o,inv,vec3(x-axis-.044,under+.051,run-.259),
      vec3(x+axis+.044,under+.101,run+.262),dark,0.,h);
    paneBox(o,inv,vec3(x-axis,under,run-.198),vec3(x+axis,under+.053,run+.187),steel,23.,h);
  }else{
    // A steel busway hugs one wall. One blade reaches out on a short
    // arm over the test bench, hung from the two vertical dropper rods.
    float u=x-axis;
    paneBox(o,inv,vec3(u-.109,under+.117,.0),vec3(u+.119,under+.273,z-.68),dark,1.,h);
    for(int i=0;i<2;i++){
      float k=i==0?.43:z-1.044;
      paneBox(o,inv,vec3(u-.048,under+.267,k-.037),vec3(u+.048,y,k+.038),steel,1.,h);
    }
    paneBox(o,inv,vec3(u-.315,under+.081,run-.144),vec3(x+axis+.071,under+.165,run+.124),steel,1.,h);
    paneBox(o,inv,vec3(u-.264,under,run-.112),vec3(x+axis,under+.083,run+.092),dark,24.,h);
  }
}

vec3 tenantWall(vec3 q,vec3 room,vec3 n,int trade,int bank,float high,vec3 oak,
                float px,inout vec3 lamp){
  float u=abs(n.x)>.5?q.z:q.x;
  vec3 trim=shopColour(trade),dark=vec3(.023,.026,.027);
  vec3 lime=trade==1?vec3(.424,.477,.456):vec3(.477,.391,.292);
  float y=q.y;
  if(bank==0){
    // Lacquered timber and coloured safety glass in the transom above
    // the long counter cupboard. Its source is the room, never the sun
    // on the rear wall. The brass sill catches a sliver of warmer light.
    float board=baySpan(u/.19,.08,.91,px/.19);
    vec3 paint=mix(oak*(.48+.379*board),lime,smoothstep(1.29,1.303+px,y));
    float panel=baySpan(u/1.092,.0,.092,px/1.092);
    paint=mix(paint,oak*.571,max(panel,roomLine(y-1.283,.058,px)));
    float top=min(room.y-.32,high+.874);
    if(top>high+.29){
      float reveal=bayStrip(y,high+.166,top,px);
      float window=bayStrip(y,high+.254,top-.058,px)*baySpan(u/1.092,.164,.934,px/1.092);
      float light=baySpan(u/.364,.068,.917,px/.364);
      paint=mix(paint,dark,reveal);
      paint=mix(paint,trim*.76,window);
      lamp+=vec3(.496,.37,.237)*window*light*(.14+.32*smoothstep(high+.14,top,y));
    }
    return paint;
  }
  if(bank==1){
    // Tiled walls and a continuous washable splashback. Each rib is
    // attached to a stainless carrier. The top return shades the liner.
    float grid=baySpan(u/.612,.033,.962,px/.612)*baySpan(y/.297,.048,.95,px/.297);
    float band=bayStrip(y,.992,1.183,px);
    vec3 paint=mix(lime,trim,.723-.533*smoothstep(1.172,1.31,y))*(.62+.38*grid);
    paint=mix(paint,dark,band);
    float slot=bayStrip(y,1.074,1.144,px)*baySpan(u/.242,.107,.844,px/.242);
    paint+=vec3(.147,.159,.164)*slot;
    float rail=bayStrip(y,2.477,2.624,px);
    paint=mix(paint,trim*.563,rail);
    lamp+=vec3(.21,.276,.241)*rail*baySpan(u/2.402,.274,.916,px/2.402);
    return paint;
  }
  float panel=baySpan(u/1.573,.014,.937,px/1.573);
  vec3 paint=mix(trim,lime,.52*smoothstep(.88,1.,y))*(.497+.503*panel);
  float clip=baySpan(u/.783,.054,.114,px/.783);
  float upper=min(room.y-.35,2.372),a=abs(y-upper);
  float pipes=roomLine(a-.074,.041,px);
  paint=mix(paint,mix(trim*.72,vec3(.321,.276,.201),clip),pipes);
  paint*=1.-.61*roomLine(a-.042,.018,px);
  return paint;
}

// Work surfaces, rear cabinets, and service hatches. Use true metres for
// pulls and mouldings even in the odd end unit of a subdivided frontage.
vec3 counterFinish(int code,vec3 paint,vec3 q,vec3 n,vec3 room,vec2 marker,
                   vec4 task,float px,inout vec3 lamp){
  vec3 dark=vec3(.012,.016,.016),metal=vec3(.341,.325,.275);
  float x=q.x,y=q.y,front=step(.5,-n.z);
  if(code>=22&&code<=24){
    if(n.y<-.5){
      float hole;
      if(code==22){
        vec2 v=vec2(abs(q.x-task.x)-task.w,q.z-task.z);
        hole=goodsDisk(length(v),.224,px);
      }else{
        float along=abs(q.x-task.x);
        float frame=roomLine(q.z-task.z,code==23?.178:.078,px);
        hole=frame*(1.-.64*baySpan(along/.382,.012,.06,px/.382));
      }
      lamp+=hole*(code==22?vec3(5.12,3.71,2.09):code==23?vec3(2.67,3.197,3.32):vec3(4.83,4.05,3.31));
    }else{
      paint*=.71+.64*roomLine(y-task.y-.033,.013,px);
      lamp+=vec3(.223,.194,.126)*roomLine(y-task.y-.012,.012,px);
    }
    return paint;
  }
  if(code==26){
    lamp+=vec3(1.164,1.031,.862)*(step(n.y,-.5)+front*.29);
    return paint;
  }
  if(front<.5)return paint;
  if(code==25){
    float pitch=.246,level=fract(y/pitch)*pitch;
    float ledge=roomLine(level-.024,.014,px);
    float grip=roomLine(level-.166,.028,px)*baySpan(x/.633,.207,.744,px/.633);
    paint*=.784+.28*level/pitch-.61*ledge;
    paint=mix(paint,metal,grip);
    paint*=1.-.52*baySpan(x/.633,.0,.031,px/.633);
  }else if(code==27){
    float u=abs(x-.5*room.x);
    float port=roomLine(u-.094*room.x,min(.052*room.x,.229),px)*bayStrip(y,1.183,1.92,px);
    float rib=baySpan(y/.191,.838,.967,px/.191);
    paint*=.78-.341*rib;
    paint=mix(paint,dark,max(roomLine(u,.026,px),port));
    float rail=roomLine(u-.046,.013,px)*bayStrip(y,.971,1.71,px);
    paint=mix(paint,metal,rail);
    lamp+=vec3(.37,.29,.172)*port*(.43+.72*baySpan(y/.167,.037,.873,px/.167));
  }else if(code==28||code==30){
    float a=x<marker.x?-.454:.396;
    vec2 at=code==28?vec2(marker.x+a*marker.y,a<0.?1.54:1.337):vec2(task.x+.47*min(.348*room.x,1.95),1.844);
    vec2 dial=q.xy-at;
    float r=length(dial);
    float tick=roomLine(abs(dial.y-.387*dial.x),.009,px);
    paint=mix(paint,dark,goodsDisk(r,.124,px));
    paint=mix(paint,metal*(1.-.71*tick),goodsDisk(r,.093,px));
    lamp+=vec3(.613,.484,.334)*goodsDisk(r,.093,px)*(1.-tick);
  }else if(code==29){
    float openings=baySpan(x/.399,.196,.82,px/.399)*bayStrip(y,1.146,1.211,px);
    paint=mix(paint,dark,openings);
  }
  return paint;
}

vec3 counterIrradiance(vec3 q,vec3 n,vec4 task,int bank,float ambient,float nearShelf){
  vec3 light=task.xyz-q;
  // Project onto the short area source over the bench, or onto the
  // nearer shade of the pendant pair, then evaluate the falloff once.
  if(bank==0)light.x-=sign(light.x)*task.w;
  else light.x-=clamp(light.x,-task.w,task.w);
  float distance2=max(.012,dot(light,light));
  float angle=max(0.,dot(n,light)*inversesqrt(distance2));
  float spot=(.29+.91*angle)*step(.001,light.y)/(1.+.263*distance2);
  vec3 warmth=bank==0?vec3(1.97,1.433,.944):bank==1?vec3(1.427,1.732,1.861):vec3(1.832,1.541,1.227);
  return vec3(ambient*(.535+.456*nearShelf))+warmth*spot;
}
`
