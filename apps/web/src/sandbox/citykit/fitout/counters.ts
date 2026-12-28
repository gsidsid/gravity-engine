// Close display work. The final item code on each hit selects the actual
// finish in shop.ts. The room and the street share a floor datum. All the
// counters leave circulation space behind their worktops.
export const counterGLSL = String.raw`
void displayFit(vec3 o,vec3 d,vec3 inv,vec3 room,vec2 id,int trade,int climate,int lease,int bank,
                vec3 oak,float px,inout Inside h,out vec2 marker,out vec4 task){
  vec3 steel=vec3(.19,.22,.223),black=vec3(.029,.033,.036);
  float w=room.x,z=room.z,y=room.y;
  float odd=paneHash(id+55.2);
  float high=trade<3?stockHeight(y,id,bank):trade==4?y-.146:trade==3?min(y-.238,2.319):min(y-.238,2.573);
  float caseCode=12.+float(trade);
  if(trade<3)inventory(o,d,inv,room,trade,bank,oak,high,h);
  else{
    paneBox(o,inv,vec3(.106,.075,z-.51),vec3(w-.127,high,z),oak*.67,caseCode,h);
    paneBox(o,inv,vec3(.075,high,z-.572),vec3(w-.086,high+.081,z),black,1.,h);
  }
  float r=min(w*.348,1.95),x=mix(r+.275,w-r-.275,.23+.54*odd);
  float p=1.328+.376*paneHash(id+43.2);
  marker=vec2(x,p);
  task=vec4(0.);
  if(trade<3)counterLight(o,d,inv,room,bank,x,p,r,oak,h,task);
  // A ray above the tallest counter cannot see its equipment. Keep
  // this branch before any of the cylinders or compound case tests.
  if(trade<3&&min(o.y,o.y+d.y*h.t)>2.076)return;
  if(trade<3&&lease==1){
    concession(o,inv,x,p,r,trade,oak,h,marker);
  }else if(trade<3&&lease==2){
    till(o,d,inv,x,p,r,trade,climate,oak,px,h,marker);
  }else if(trade==0){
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
  }else if(trade==3){
    // Upper commercial floor. Panelled service spine separates the
    // light well from a counter with an articulated survey terminal.
    marker=vec2(x,1.323);
    paneBox(o,inv,vec3(x-r,.041,p+.659),vec3(x+r,.852,p+1.225),oak,3.,h);
    paneBox(o,inv,vec3(x-r-.041,.852,p+.575),vec3(x+r+.041,.91,p+1.28),steel,1.,h);
    paneBox(o,inv,vec3(x-.044,.91,p+.91),vec3(x+.043,1.302,p+.992),black,0.,h);
    paneBox(o,inv,vec3(x-.417,1.096,p+.83),vec3(x+.417,1.55,p+.954),black,10.,h);
    float a=x+.45*r;
    paneBox(o,inv,vec3(a-.13,.91,p+.682),vec3(a+.143,1.151,p+1.091),steel,4.,h);
  }else if(trade==4){
    // Inboard data centre. Two banks on a raised underfloor trunk,
    // their narrow maintenance aisle running back from the light well.
    float radius=min(.41,w*.203);
    for(int j=0;j<2;j++){
      float c=j==0?radius+.075:w-radius-.075;
      float back=z-(j==0?.614:1.191);
      float front=(j==0?.792:1.264)+.564*odd;
      paneBox(o,inv,vec3(c-radius,.0,front),vec3(c+radius,.267,back),black,0.,h);
      paneBox(o,inv,vec3(c-radius+.024,.267,front+.053),vec3(c+radius-.023,high,back),steel,16.,h);
      paneBox(o,inv,vec3(c-radius,high,front),vec3(c+radius,high+.075,back),black,1.,h);
    }
  }else{
    // Conference bench. A central service bar, slab and cantilevered
    // seats on the far edge keep the area in front of the window clear.
    float c=w*.5,l=min(.36*w,2.086);
    paneBox(o,inv,vec3(c-.57*l,.0,p+.652),vec3(c+.57*l,.729,p+.937),black,1.,h);
    paneBox(o,inv,vec3(c-l,.729,p+.228),vec3(c+l,.797,p+1.357),oak,1.,h);
    for(int i=0;i<2;i++){
      float u=c+(i==0?.63:-.63)*l;
      paneBox(o,inv,vec3(u-.184,.0,p+1.48),vec3(u+.184,.458,p+1.671),steel,0.,h);
      paneBox(o,inv,vec3(u-.258,.458,p+1.323),vec3(u+.258,.535,p+1.764),oak,0.,h);
      paneBox(o,inv,vec3(u-.253,.535,p+1.681),vec3(u+.253,1.172,p+1.764),oak,0.,h);
    }
  }
  if(trade<3)return;
  // Mount each lamp to the local ceiling structure. The underside of
  // the diffuser and its blind front are separate visible surfaces.
  if(y>2.59&&max(o.y,o.y+d.y*h.t)>y-1.047){
    float run=trade>=3?p+.77:p;
    if(climate==0){
      float top=max(2.293,y-(trade==5?.793:.336+.273*odd));
      float halfM=trade==4?.281:r*.87;
      paneBox(o,inv,vec3(x-halfM,top-.093,run-.135),vec3(x+halfM,top,run+.126),black,11.,h);
      for(int k=0;k<2;k++){
        float u=x+(k==0?-.71:.71)*halfM;
        paneBox(o,inv,vec3(u-.017,top,run-.011),vec3(u+.017,y,run+.015),steel,0.,h);
      }
    }else if(climate==1){
      float top=y-.208-.166*odd;
      paneBox(o,inv,vec3(.0,top,.562),vec3(w,y,.981),vec3(.39,.431,.45),3.,h);
      paneBox(o,inv,vec3(.281,top-.039,.719),vec3(w-.281,top,.841),steel,11.,h);
      paneBox(o,inv,vec3(w-.334,y-.228,.981),vec3(w,y,z),steel,1.,h);
    }else{
      float rail=y-.493-.143*odd;
      float u=min(w*.35,.914);
      paneBox(o,inv,vec3(u-.145,rail,.0),vec3(u+.19,y,z),steel*.691,1.,h);
      paneBox(o,inv,vec3(u+.19,rail+.131,.0),vec3(u+.349,rail+.315,z),oak,4.,h);
      paneBox(o,inv,vec3(u-.066,rail-.071,.548),vec3(u+.097,rail,z-.748),black,11.,h);
    }
  }
  // A deep shelf or wall cabinet reads in profile at street grazing
  // angles where the entire rear wall has disappeared from view.
  float edge=d.x>0.?w-.318:.0;
  if(w>3.35&&trade==3&&abs(d.x)>.02){
    paneBox(o,inv,vec3(edge,.126,2.44),vec3(edge+.318,high-.052,z-.556),oak,caseCode,h);
  }
}
`
