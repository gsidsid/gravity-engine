// Close display work. The final item code on each hit selects the actual
// finish in shop.ts. The room and the street share a floor datum. All the
// counters leave circulation space behind, lit from a fixed ceiling track.
export const counterGLSL = String.raw`
void displayFit(vec3 o,vec3 d,vec3 inv,vec3 room,vec2 id,int trade,vec3 oak,inout Inside h,out vec2 marker){
  vec3 steel=vec3(.19,.22,.223),black=vec3(.029,.033,.036);
  float w=room.x,z=room.z,y=room.y;
  float odd=paneHash(id+55.2);
  float high=min(y-.238,2.57);
  // The shelf return occupies the last 510 mm. Facing it at an angle
  // reveals the deep side panel as well as the fronts of the cases.
  paneBox(o,inv,vec3(.106,.075,z-.51),vec3(w-.127,high,z),oak*.67,2.,h);
  paneBox(o,inv,vec3(.075,high,z-.572),vec3(w-.086,high+.081,z),black,1.,h);
  float r=min(w*.348,1.95),x=mix(r+.275,w-r-.275,.23+.54*odd);
  float p=1.328+.376*paneHash(id+43.2);
  marker=vec2(x,p);
  if(trade==0){
    // Range supply house. Long oak bench over two separate sets of
    // drawers, instrument case, then a pair of optics on a small stand.
    for(int j=0;j<2;j++){
      float k=j==0?-1.:1.,a=x+k*r*.697;
      paneBox(o,inv,vec3(a-r*.247,.031,p-.346),vec3(a+r*.247,.823,p+.354),oak,3.,h);
    }
    paneBox(o,inv,vec3(x-r,.823,p-.423),vec3(x+r,.906,p+.412),oak*1.31,1.,h);
    paneBox(o,inv,vec3(x-r*.86,.906,p-.211),vec3(x-r*.144,1.151,p+.277),vec3(.079,.142,.133),4.,h);
    paneBox(o,inv,vec3(x-r*.849,1.151,p-.205),vec3(x-r*.153,1.207,p+.269),steel,1.,h);
    float a=x+r*.47;
    marker=vec2(a,1.371);
    paneBox(o,inv,vec3(a-.183,.906,p-.145),vec3(a+.183,.944,p+.202),black,0.,h);
    paneBox(o,inv,vec3(a-.033,.944,p+.043),vec3(a+.034,1.362,p+.111),steel,1.,h);
    paneBox(o,inv,vec3(a-.239,1.249,p-.266),vec3(a+.241,1.495,p+.193),black,5.,h);
  }else if(trade==1){
    // Frost dispensary. Cold table with a recessed plinth, raked upper
    // tray and stainless toe rail. A tall return cabinet on one end.
    vec3 milk=vec3(.48,.514,.483),sage=vec3(.118,.202,.185);
    float a=x-r,b=x+r;
    marker=vec2(x+.427*r,p);
    paneBox(o,inv,vec3(a+.094,0.,p-.338),vec3(b-.093,.163,p+.324),black,0.,h);
    paneBox(o,inv,vec3(a,.163,p-.441),vec3(b,.758,p+.421),sage,6.,h);
    paneBox(o,inv,vec3(a-.013,.758,p-.476),vec3(b+.014,.839,p+.46),steel,1.,h);
    paneBox(o,inv,vec3(a+.032,.839,p-.238),vec3(x+.34*r,1.127,p+.367),milk,7.,h);
    paneBox(o,inv,vec3(a+.045,1.127,p+.011),vec3(x+.321*r,1.335,p+.328),sage,7.,h);
    paneBox(o,inv,vec3(x+.427*r,.839,p-.307),vec3(b-.025,min(y-.39,2.01),p+.457),milk,8.,h);
    paneBox(o,inv,vec3(a-.044,.125,p-.533),vec3(b+.042,.18,p-.442),steel,1.,h);
  }else if(trade==2){
    // Copper motor works. Painted engine bed, chucks on separate
    // uprights, sun-browned cover, and a chain wheel over the gear box.
    vec3 rust=vec3(.284,.112,.043),oxide=vec3(.105,.096,.079);
    marker=vec2(x-.522*r,1.154);
    paneBox(o,inv,vec3(x-r,.027,p-.287),vec3(x+r,.648,p+.383),oxide,6.,h);
    paneBox(o,inv,vec3(x-r-.027,.648,p-.392),vec3(x+r+.027,.764,p+.425),rust,1.,h);
    paneBox(o,inv,vec3(x-.891*r,.764,p-.279),vec3(x-.154*r,1.543,p+.312),rust,9.,h);
    paneBox(o,inv,vec3(x-.165*r,1.124,p-.081),vec3(x+.664*r,1.298,p+.104),steel,1.,h);
    paneBox(o,inv,vec3(x+.622*r,.764,p-.123),vec3(x+.851*r,1.338,p+.183),steel,3.,h);
    paneBox(o,inv,vec3(x+.172*r,.764,p-.347),vec3(x+.527*r,1.132,p+.244),oxide,4.,h);
  }else{
    // Upper commercial floor. Panelled service spine separates the
    // light well from a counter with an articulated survey terminal.
    marker=vec2(x,1.323);
    paneBox(o,inv,vec3(x-r,.041,p+.659),vec3(x+r,.852,p+1.225),oak,3.,h);
    paneBox(o,inv,vec3(x-r-.041,.852,p+.575),vec3(x+r+.041,.91,p+1.28),steel,1.,h);
    paneBox(o,inv,vec3(x-.044,.91,p+.91),vec3(x+.043,1.302,p+.992),black,0.,h);
    paneBox(o,inv,vec3(x-.417,1.096,p+.83),vec3(x+.417,1.55,p+.954),black,10.,h);
  }
  // The profile of the suspended task light is visible from a low car.
  // Its hangers land on the opaque back of the channel.
  if(y>2.59){
    float top=max(2.281,y-(trade==2?.66:.48));
    float lengthM=r*.87;
    paneBox(o,inv,vec3(x-lengthM,top-.093,p-.135),vec3(x+lengthM,top,p+.126),black,11.,h);
    for(int k=0;k<2;k++){
      float u=x+(k==0?-.71:.71)*lengthM;
      paneBox(o,inv,vec3(u-.017,top,p-.011),vec3(u+.017,y,p+.015),steel,0.,h);
    }
  }
  // A deep shelf or wall cabinet reads in profile at street grazing
  // angles where the entire rear wall has disappeared from view.
  float edge=d.x>0.?w-.318:.0;
  if(w>3.35)
    paneBox(o,inv,vec3(edge,.126,2.44),vec3(edge+.318,high-.052,z-.556),oak,2.,h);
}
`
