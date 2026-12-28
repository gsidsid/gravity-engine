// Shop types share a shell and lighting circuit. The profile is owned
// by the tenant, not the pane. Cabinet bounds are used both to hit the
// furniture and to place the stock on its real joinery.
export const tenantGLSL=String.raw`
float stockHeight(float y,vec2 id,int bank){
  float variation=paneHash(id+98.7);
  float ht=bank==0?1.897+.412*variation:bank==1?3.19+.42*variation:2.631+.46*variation;
  return min(y-.243,ht);
}
vec2 stockSpan(float w,int bank,float x){
  if(bank==1)return vec2(.346*w,w-.104);
  if(bank==2)return x<.5*w?vec2(.097,w*.324):vec2(w*.676,w-.127);
  return vec2(.106,w-.127);
}
vec3 shopColour(int trade){
  return trade==0?vec3(.09,.162,.145):trade==1?vec3(.22,.312,.312):vec3(.231,.092,.048);
}

void inventory(vec3 o,vec3 d,vec3 inv,vec3 room,int trade,int bank,vec3 oak,float high,inout Inside h){
  float w=room.x,z=room.z;
  vec3 trim=shopColour(trade);
  if(bank==0){
    // A long, low apothecary cupboard with three loose shelves. The
    // wall behind is left open for a glazed transom above its cornice.
    paneBox(o,inv,vec3(.106,0.,z-.51),vec3(w-.127,high,z),oak,12.+float(trade),h);
    paneBox(o,inv,vec3(.07,high,z-.613),vec3(w-.09,high+.103,z),oak*.5,1.,h);
  }else if(bank==1){
    // Tall pick bins finish against the roller cupboard. A light under
    // the leading edge washes the front of its drawing slides.
    float a=w*.346;
    paneBox(o,inv,vec3(a,0.,z-.51),vec3(w-.104,high,z),trim,12.+float(trade),h);
    paneBox(o,inv,vec3(.056,0.,z-.68),vec3(a,high-.386,z),trim,25.,h);
    paneBox(o,inv,vec3(.051,high-.401,z-.786),vec3(a,high-.286,z),trim*.57,26.,h);
  }else{
    // The central service hatch is flanked by two independent steel
    // shelving towers. Leave the returns clear for the door runners.
    paneBox(o,inv,vec3(.097,0.,z-.51),vec3(w*.324,high,z),trim,12.+float(trade),h);
    paneBox(o,inv,vec3(w*.676,0.,z-.51),vec3(w-.127,high,z),trim,12.+float(trade),h);
    paneBox(o,inv,vec3(w*.324,.0,z-.218),vec3(w*.676,high-.171,z),trim,27.,h);
    paneBox(o,inv,vec3(w*.317,high-.184,z-.563),vec3(w*.683,high+.027,z),trim*.47,26.,h);
  }
  if(w<3.35||abs(d.x)<.02)return;
  // No branch traces more than one return. Each occupies wall on one
  // flank only except in the deep stores with the central delivery door.
  if(bank==0&&d.x>0.||bank==1&&d.x<0.)return;
  float x=d.x>0.?w-.318:0.;
  paneBox(o,inv,vec3(x,.0,2.44),vec3(x+.318,high-.052,z-.556),oak,18.+float(trade),h);
}

// Reading room desk, insulated cold counter or bench lathe make up the
// first lease. In smaller shops a tradesperson rents the counter itself.
// The equipment for these concessions fits within the same work aisle.
void concession(vec3 o,vec3 inv,float x,float p,float r,int trade,vec3 oak,
                inout Inside h,out vec2 marker){
  vec3 metal=vec3(.306,.304,.269),frame=shopColour(trade),ink=vec3(.023,.028,.027);
  float left=x-.913*r,right=x+.872*r;
  marker=vec2(x,1.307);
  if(trade==0){
    // Chart desk with a tall hanging archive and separate reading ledge.
    float a=x-.33*r;
    paneBox(o,inv,vec3(left,0.,p-.329),vec3(a,1.784,p+.436),oak,25.,h);
    paneBox(o,inv,vec3(left-.043,1.784,p-.367),vec3(a+.039,1.861,p+.472),oak*.536,1.,h);
    paneBox(o,inv,vec3(a,.0,p+.063),vec3(right,.931,p+.475),frame,3.,h);
    paneBox(o,inv,vec3(a-.023,.931,p-.252),vec3(right+.051,1.02,p+.503),oak*1.37,1.,h);
    paneBox(o,inv,vec3(a+.078,1.02,p+.017),vec3(x+.319*r,1.241,p+.409),metal,4.,h);
    paneBox(o,inv,vec3(x+.37*r,1.02,p-.157),vec3(right-.047,1.136,p+.326),vec3(.537,.462,.312),3.,h);
  }else if(trade==1){
    // Hot drinks. Two jacketed brewers on a drained stainless board.
    paneBox(o,inv,vec3(left,0.,p-.352),vec3(right,.963,p+.422),frame,6.,h);
    paneBox(o,inv,vec3(left-.053,.963,p-.387),vec3(right+.037,1.042,p+.471),metal,1.,h);
    float r1=min(.317,r*.287);
    for(int i=0;i<2;i++){
      float a=x+(i==0?-.454:.396)*r;
      float k=i==0?1.816:1.613;
      paneBox(o,inv,vec3(a-r1,1.042,p-.09),vec3(a+r1,k,p+.387),i==0?metal:oak,28.,h);
      paneBox(o,inv,vec3(a-r1-.017,k,p-.123),vec3(a+r1+.017,k+.081,p+.416),ink,1.,h);
      paneBox(o,inv,vec3(a-.046,1.198,p-.231),vec3(a+.046,1.37,p-.081),ink,1.,h);
    }
    marker=vec2(x,r);
  }else{
    // Clamp press. Two narrow lateral posts and a raised head allow
    // the back shelf and wall to remain visible through the throat.
    paneBox(o,inv,vec3(left,0.,p-.314),vec3(right,.81,p+.311),ink,6.,h);
    paneBox(o,inv,vec3(left-.047,.81,p-.409),vec3(right+.094,.937,p+.342),metal,1.,h);
    for(int i=0;i<2;i++){
      float a=x+(i==0?-.654:.211)*r;
      paneBox(o,inv,vec3(a-.079,.937,p-.221),vec3(a+.079,1.85,p+.249),frame,1.,h);
    }
    marker=vec2(x-.214*r,1.484);
    paneBox(o,inv,vec3(x-.768*r,1.837,p-.26),vec3(x+.32*r,1.997,p+.262),frame,4.,h);
    paneBox(o,inv,vec3(marker.x-.101,1.261,p-.217),vec3(marker.x+.101,1.841,p+.208),metal,1.,h);
    paneBox(o,inv,vec3(x-.521*r,1.179,p-.293),vec3(x+.097*r,1.284,p+.239),ink,0.,h);
    paneBox(o,inv,vec3(x+.41*r,.937,p-.19),vec3(right,1.335,p+.185),oak,3.,h);
  }
}

void till(vec3 o,vec3 inv,float x,float p,float r,int trade,vec3 oak,
          inout Inside h,out vec2 marker){
  vec3 shell=shopColour(trade),black=vec3(.035,.044,.046);
  vec3 metal=vec3(.221,.23,.22);
  float a=x-.637*r,b=x+.593*r,k=p+.603;
  marker=vec2(x-.082*r,1.428);
  // A service point, set well back from the glass. Leave room
  // in front for the low seasonal bin. The terminal and thermal printer
  // have separate feet on the worktop.
  paneBox(o,inv,vec3(a,.0,k-.392),vec3(b,.927,k+.337),shell,6.,h);
  paneBox(o,inv,vec3(a-.037,.927,k-.451),vec3(b+.061,1.008,k+.399),oak,1.,h);
  paneBox(o,inv,vec3(marker.x-.066,1.008,k-.139),vec3(marker.x+.066,1.312,k+.061),metal,1.,h);
  paneBox(o,inv,vec3(marker.x-.428,1.197,k-.231),vec3(marker.x+.428,1.683,k-.037),black,10.,h);
  paneBox(o,inv,vec3(x+.363*r,1.008,k-.311),vec3(b,1.273,k+.216),metal,4.,h);
  float m=trade==1?x-.48*r:x+.47*r;
  paneBox(o,inv,vec3(m-.43*r,.0,p-.676),vec3(m+.43*r,1.036,p-.078),shell*.71,3.,h);
  paneBox(o,inv,vec3(m-.467*r,1.036,p-.733),vec3(m+.467*r,1.268,p-.053),
          trade==0?oak:metal,29.,h);
  if(trade==0){
    paneBox(o,inv,vec3(m-.36*r,1.268,p-.474),vec3(m+.37*r,1.485,p-.091),oak,4.,h);
    paneBox(o,inv,vec3(m-.212*r,1.485,p-.281),vec3(m+.312*r,1.622,p-.076),shell,7.,h);
  }else if(trade==1){
    paneBox(o,inv,vec3(m-.312*r,1.268,p-.47),vec3(m+.219*r,1.324,p-.19),oak,1.,h);
    paneBox(o,inv,vec3(m-.196*r,1.324,p-.454),vec3(m+.133*r,1.649,p-.213),vec3(.51,.47,.389),7.,h);
  }else{
    paneBox(o,inv,vec3(m-.124,1.268,p-.353),vec3(m+.133,2.016,p-.156),metal,1.,h);
    paneBox(o,inv,vec3(m-.392,1.601,p-.472),vec3(m+.392,2.073,p-.187),shell,30.,h);
  }
}
`
