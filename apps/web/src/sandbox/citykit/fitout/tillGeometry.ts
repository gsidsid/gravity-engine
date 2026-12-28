// The window is a measured room chart. Intersect the foreground island
// first. Once it blocks the eye ray, no appliance behind it is traced.
// All local frames preserve the parameter of the original sight line.
export const tillGeometry=String.raw`
bool tillSpan(vec3 o,vec3 inv,vec3 center,vec3 radius,float limit){
  vec3 mid=(center-o)*inv,reach=radius*abs(inv);
  vec3 lo=mid-reach,hi=mid+reach;
  return max(0.,max(lo.x,max(lo.y,lo.z)))<min(limit,min(hi.x,min(hi.y,hi.z)));
}

float tillHand(int trade){return trade==1?-1.:1.;}
vec3 tillPitch(vec3 v,float s){
  float c=.98418332;
  return vec3(v.x,c*v.y+s*v.z,c*v.z-s*v.y);
}
vec3 tillBody(int climate){
  if(climate==1)return vec3(.392,.434,.422);
  return climate==0?vec3(.062,.157,.131):vec3(.287,.095,.042);
}

// Front island. The case occupies one bounded volume, separate from
// the back shelves. Only the articles shown on the island live here.
void tillSamples(vec3 o,vec3 d,vec3 inv,int trade,vec3 shell,vec3 oak,float px,inout Inside h){
  vec3 brass=vec3(.425,.247,.094),steel=vec3(.292,.319,.308),dark=vec3(.028,.032,.031);
  vec3 hit;
  if(trade==0){
    // Portable survey telescope in its open carrying case. The lid
    // stands on the rear hinge. Two lens barrels project from a yoke.
    paneBox(o,inv,vec3(-.607,.0,-.239),vec3(.604,.144,.258),oak,42.,h);
    paneBox(o,inv,vec3(-.596,.138,.156),vec3(.593,.684,.231),shell,43.,h);
    paneBox(o,inv,vec3(-.483,.143,-.18),vec3(.234,.416,.142),dark,44.,h);
    if(px>=.041)return;
    for(int i=0;i<2;i++){
      if(goodsRound(o,d,vec3(i==0?-.308:.047,.346,-.265),.148,.361,true,h,hit)){
        h.paint=brass;h.shine=45.;
      }
    }
    // A separate calibration tube at the end of the felt insert.
    if(goodsRound(o,d,vec3(.409,.144,-.037),.111,.329,false,h,hit)){
      h.paint=steel;h.shine=46.;
    }
    if(goodsRound(o,d,vec3(.409,.468,-.037),.098,.062,false,h,hit)){
      h.paint=brass;h.shine=47.;
    }
  }else if(trade==1){
    // Weighed canisters in the recessed drip tray. Keep individual
    // shoulders and spun lids, even from an almost end-on approach.
    paneBox(o,inv,vec3(-.618,.0,-.253),vec3(.617,.112,.244),steel,42.,h);
    if(px>=.041){
      paneBox(o,inv,vec3(-.552,.112,-.17),vec3(.553,.574,.166),shell,46.,h);
      return;
    }
    for(int i=0;i<3;i++){
      float f=float(i),x=(f-1.)*.386,height=i==1?.554:i==0?.393:.456;
      float z=i==1?.062:-.035;
      if(goodsRound(o,d,vec3(x,.112,z),.165,height,false,h,hit)){
        h.paint=i==1?shell:i==0?vec3(.356,.163,.061):vec3(.098,.208,.184);
        h.shine=46.;
      }
      if(goodsRound(o,d,vec3(x,height+.107,z),.172,.063,false,h,hit)){
        h.paint=steel;h.shine=47.;
      }
    }
  }else{
    // A shop balance with an iron pedestal, an enamel valve block, a
    // deep dial can and a journal bearing resting on the load platform.
    paneBox(o,inv,vec3(-.61,.0,-.246),vec3(.603,.116,.238),shell,42.,h);
    paneBox(o,inv,vec3(.185,.107,-.046),vec3(.426,.711,.156),shell,48.,h);
    paneBox(o,inv,vec3(.056,.113,-.214),vec3(.562,.312,.182),dark,48.,h);
    if(goodsRound(o,d,vec3(.299,.627,-.149),.246,.327,true,h,hit)){
      h.paint=shell;h.shine=49.;
    }
    if(px>=.041)return;
    if(goodsRound(o,d,vec3(.299,.627,-.201),.211,.057,true,h,hit)){
      h.paint=steel;h.shine=50.;
    }
    paneBox(o,inv,vec3(-.567,.116,-.219),vec3(-.06,.188,.192),steel,51.,h);
    if(goodsRound(o,d,vec3(-.321,.367,-.179),.18,.33,true,h,hit)){
      h.paint=steel;h.shine=52.;
    }
    paneBox(o,inv,vec3(-.511,.18,-.171),vec3(-.127,.259,.149),dark,51.,h);
  }
}

// Separate drawers, thermal printer and terminal. The display tips up
// ten degrees on the hinge, about an axle behind the instrument plane.
void tillRegister(vec3 o,vec3 d,vec3 inv,float r,float side,vec3 shell,float px,inout Inside h){
  vec3 steel=vec3(.252,.281,.271),black=vec3(.034,.039,.037);
  float s=min(.83*r,1.),u=-side*.204*r,v=side*.273*r;
  if(tillSpan(o,inv,vec3(u,.32,-.074),vec3(.377*s,.326,.352),h.t)){
    paneBox(o,inv,vec3(u-.371*s,0.,-.355),vec3(u+.371*s,.108,.173),shell,35.,h);
    paneBox(o,inv,vec3(u-.064*s,.108,-.069),vec3(u+.064*s,.432,.067),steel,36.,h);
    vec3 pivot=vec3(u,.417,-.119);
    if(px<.041){
      vec3 a=tillPitch(o-pivot,.177153),ray=tillPitch(d,.177153);
      vec3 rev=(step(vec3(0.),ray)*2.-1.)/max(abs(ray),vec3(.000001));
      float old=h.t;
      paneBox(a,rev,vec3(-.343*s,-.191,-.052),vec3(.343*s,.191,.081),black,37.,h);
      if(h.t<old)h.n=tillPitch(h.n,-.177153);
      paneBox(o,inv,vec3(u-.284*s,.108,-.331),vec3(u+.284*s,.174,-.139),black,40.,h);
    }else{
      paneBox(o,inv,pivot-vec3(.343*s,.191,.052),pivot+vec3(.343*s,.191,.081),black,37.,h);
    }
  }
  if(tillSpan(o,inv,vec3(v,.172,-.058),vec3(.161*s,.18,.239),h.t)){
    paneBox(o,inv,vec3(v-.146*s,0.,-.281),vec3(v+.146*s,.231,.167),shell,38.,h);
    if(px>=.041)return;
    paneBox(o,inv,vec3(v-.157*s,.198,-.267),vec3(v+.157*s,.267,.154),steel,38.,h);
    paneBox(o,inv,vec3(v-.082*s,.251,-.144),vec3(v+.082*s,.343,-.131),vec3(.596,.56,.45),39.,h);
  }
}

void till(vec3 o,vec3 d,vec3 inv,float x,float p,float r,int trade,int climate,vec3 oak,float px,
          inout Inside h,out vec2 marker){
  marker=vec2(x,p);
  o-=vec3(x,0.,p);
  float side=tillHand(trade),m=side*.47*r;
  vec3 shell=tillBody(climate),steel=vec3(.276,.273,.236);
  vec3 frame=mix(shopColour(trade),shell,.47);
  vec3 island=o-vec3(m,0.,-.403);
  if(tillSpan(island,inv,vec3(0.,.959,0.),vec3(.476*r,.968,.358),h.t)){
    paneBox(island,inv,vec3(-.427*r,.0,-.294),vec3(.427*r,.943,.291),frame,33.,h);
    paneBox(island,inv,vec3(-.467*r,.943,-.327),vec3(.467*r,1.046,.336),trade==0?oak:steel,34.,h);
    float s=min(.68*r,1.);
    vec3 sampleEye=(island-vec3(0.,1.046,0.))/s;
    if(tillSpan(sampleEye,inv*s,vec3(0.,.438,0.),vec3(.629,.441,.278),h.t))
      tillSamples(sampleEye,d/s,inv*s,trade,shell,oak,px/s,h);
  }
  o.z-=.603;
  if(!tillSpan(o,inv,vec3(0.,.819,0.),vec3(.643*r+.065,.822,.464),h.t))return;
  paneBox(o,inv,vec3(-.637*r,.0,-.392),vec3(.593*r,.927,.337),frame*.74,31.,h);
  paneBox(o,inv,vec3(-.637*r-.037,.927,-.451),vec3(.593*r+.061,1.008,.399),oak,32.,h);
  if(max(o.y,o.y+h.t*d.y)>=1.008)
    tillRegister(o-vec3(0.,1.008,0.),d,inv,r,side,shell,px,h);
}
`
