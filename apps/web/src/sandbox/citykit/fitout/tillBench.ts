// Street counters flanking the cash-desks. The complete instrument
// group is culled in counter coordinates. Tall cabinets and stock on
// the other side of a shop can still be seen around and above it.
export const tillBench=String.raw`
void marketBench(vec3 o,vec3 d,vec3 inv,float r,float roomY,int trade,int lease,
                 vec3 oak,float px,inout Inside h){
  if(!tillSpan(o,inv,vec3(0.,1.,0.),vec3(r+.09,1.018,.569),h.t))return;
  vec3 ink=vec3(.023,.029,.029),metal=vec3(.292,.307,.298);
  vec3 frame=shopColour(trade),edge=vec3(.483,.332,.146),hit;
  bool nearFit=px<.041;
  float left=-.913*r,right=.872*r;
  if(trade==0&&lease==0){
    // Survey equipment. The calibration tubes are strapped into a
    // long timber case, separate from the adjustable binocular mount.
    for(int j=0;j<2;j++){
      float a=(j==0?-.697:.697)*r;
      paneBox(o,inv,vec3(a-.247*r,0.,-.346),vec3(a+.247*r,.823,.354),oak,65.,h);
    }
    paneBox(o,inv,vec3(-r,.823,-.423),vec3(r,.906,.412),oak*1.31,91.,h);
    if(max(o.y,o.y+d.y*h.t)<.906)return;
    paneBox(o,inv,vec3(-.86*r,.906,-.211),vec3(-.144*r,1.151,.277),frame,61.,h);
    paneBox(o,inv,vec3(-.849*r,1.151,-.205),vec3(-.153*r,1.197,.269),metal,61.,h);
    float x=r*.47;
    paneBox(o,inv,vec3(x-.183,.906,-.145),vec3(x+.183,.944,.202),ink,0.,h);
    paneBox(o,inv,vec3(x-.035,.944,.043),vec3(x+.035,1.362,.111),metal,1.,h);
    paneBox(o,inv,vec3(x-.239,1.249,-.132),vec3(x+.241,1.495,.193),ink,63.,h);
    if(!nearFit)return;
    for(int j=0;j<2;j++){
      float signX=j==0?-1.:1.;
      if(goodsRound(o.zyx,d.zyx,vec3(.034+.092*signX,1.278,-.818*r),.081,.586*r,true,h,hit)){
        h.n=h.n.zyx;h.paint=j==0?edge:metal;h.shine=62.;
      }
      if(goodsRound(o,d,vec3(x+.119*signX,1.371,-.281),.113,.205,true,h,hit)){
        h.paint=metal;h.shine=64.;
      }
    }
    paneBox(o,inv,vec3(x-.078,1.071,.012),vec3(x+.077,1.146,.149),edge,1.,h);
  }else if(trade==0){
    // A map archive. A stamp press and a nest of three route scrolls
    // stand on the reading bench. The top roll rests on the two below.
    float a=-.33*r;
    paneBox(o,inv,vec3(left,0.,-.329),vec3(a,1.784,.436),oak,66.,h);
    paneBox(o,inv,vec3(left-.043,1.784,-.367),vec3(a+.039,1.861,.472),oak*.536,1.,h);
    paneBox(o,inv,vec3(a,.0,.063),vec3(right,.931,.475),frame,65.,h);
    paneBox(o,inv,vec3(a-.023,.931,-.252),vec3(right+.051,1.02,.503),oak*1.37,92.,h);
    if(max(o.y,o.y+d.y*h.t)<1.02)return;
    paneBox(o,inv,vec3(-.181*r,1.02,-.159),vec3(.179*r,1.104,.371),metal,67.,h);
    paneBox(o,inv,vec3(-.117*r,1.103,.187),vec3(.117*r,1.447,.326),frame,67.,h);
    paneBox(o,inv,vec3(-.119*r,1.369,-.112),vec3(.119*r,1.451,.315),frame,67.,h);
    paneBox(o,inv,vec3(.277*r,1.02,-.197),vec3(.82*r,1.096,.374),oak,68.,h);
    if(!nearFit)return;
    if(goodsRound(o,d,vec3(0.,1.261,-.046),.061,.317,false,h,hit)){
      h.paint=metal;h.shine=87.;
    }
    paneBox(o,inv,vec3(-.107,1.568,-.121),vec3(.107,1.617,.04),edge,1.,h);
    float rad=min(.112,.117*r);
    for(int i=0;i<3;i++){
      float x=.549*r+(float(i)-1.)*rad;
      if(goodsRound(o,d,vec3(x,1.096+rad*(i==1?2.73205:1.),-.134+.026*float(i)),rad,.418,true,h,hit)){
        h.paint=abs(h.n.z)>.5?mix(vec3(.566,.492,.341),ink,goodsDisk(length(hit.xy),rad*.41,px)):
          mix(vec3(.354,.295,.195),frame,baySpan(hit.z/.232,.257,.489,px/.232));
        h.shine=1.;
      }
    }
  }else if(trade==1&&lease==0){
    // Cold display. A pair of stepped drawers and an upright cabinet
    // share the refrigerated return under the brushed steel worktop.
    float a=-r,b=r,top=min(roomY-.39,2.01);
    paneBox(o,inv,vec3(a+.094,0.,-.338),vec3(b-.093,.163,.324),ink,0.,h);
    paneBox(o,inv,vec3(a,.163,-.441),vec3(b,.758,.421),frame,70.,h);
    paneBox(o,inv,vec3(a-.013,.758,-.476),vec3(b+.014,.839,.46),metal,93.,h);
    paneBox(o,inv,vec3(a-.044,.125,-.533),vec3(b+.042,.18,-.432),metal,1.,h);
    if(max(o.y,o.y+d.y*h.t)<.839)return;
    paneBox(o,inv,vec3(a+.032,.839,-.269),vec3(.34*r,1.149,.367),metal,71.,h);
    paneBox(o,inv,vec3(a+.045,1.149,.011),vec3(.321*r,1.448,.328),frame,71.,h);
    paneBox(o,inv,vec3(.427*r,.839,-.307),vec3(b-.025,top,.457),vec3(.406,.455,.422),72.,h);
    if(!nearFit)return;
    paneBox(o,inv,vec3(.427*r-.021,top-.117,-.36),vec3(b-.009,top+.002,.464),frame,70.,h);
    paneBox(o,inv,vec3(b-.093,.989,-.376),vec3(b-.059,top-.196,-.295),metal,1.,h);
  }else if(trade==1){
    // Jacketed coffee urn and hot water dispenser on drip trays.
    paneBox(o,inv,vec3(left,.0,-.352),vec3(right,.963,.422),frame,70.,h);
    paneBox(o,inv,vec3(left-.053,.963,-.387),vec3(right+.037,1.042,.471),metal,94.,h);
    if(max(o.y,o.y+d.y*h.t)<1.042)return;
    for(int i=0;i<2;i++){
      float x=(i==0?-.454:.396)*r,k=i==0?1.816:1.606;
      vec3 q=o-vec3(x,0.,0.);
      if(!tillSpan(q,inv,vec3(.0,1.504,.05),vec3(.34,.472,.415),h.t))continue;
      float span=min(.292,.397*r);
      paneBox(q,inv,vec3(-span,1.042,-.341),vec3(span,1.101,.393),ink,76.,h);
      if(goodsRound(q,d,vec3(0.,1.098,.105),.251,k-1.098,false,h,hit)){
        h.paint=i==0?metal:frame;h.shine=73.;
      }
      if(goodsRound(q,d,vec3(0.,k-.003,.105),.278,.063,false,h,hit)){
        h.paint=ink;h.shine=74.;
      }
      if(!nearFit)continue;
      paneBox(q,inv,vec3(-.039,1.312,-.281),vec3(.041,1.384,-.121),edge,75.,h);
      if(goodsRound(q,d,vec3(0.,1.271,-.237),.029,.159,false,h,hit)){
        h.paint=ink;h.shine=75.;
      }
      if(i==0&&goodsRound(q,d,vec3(0.,1.101,-.226),.079,.143,false,h,hit)){
        h.paint=vec3(.624,.568,.462);h.shine=75.;
      }
      if(i==0&&goodsRound(q,d,vec3(.0,1.601,-.213),.105,.131,true,h,hit)){
        h.paint=metal;h.shine=77.;
      }
    }
  }else if(lease==0){
    // Lathe. The spindle and its thrust collar sit between the head
    // casting and tail centres, over a separate sliding tool carriage.
    vec3 rust=vec3(.284,.112,.043),oxide=vec3(.105,.096,.079);
    paneBox(o,inv,vec3(-r,0.,-.287),vec3(r,.648,.383),oxide,70.,h);
    paneBox(o,inv,vec3(-r-.027,.648,-.392),vec3(r+.027,.764,.425),rust,95.,h);
    if(max(o.y,o.y+d.y*h.t)<.764)return;
    paneBox(o,inv,vec3(-.891*r,.764,-.279),vec3(-.154*r,1.429,.312),rust,81.,h);
    paneBox(o,inv,vec3(.622*r,.764,-.123),vec3(.851*r,1.338,.183),metal,84.,h);
    paneBox(o,inv,vec3(.172*r,.764,-.347),vec3(.527*r,1.132,.244),oxide,84.,h);
    if(goodsRound(o.zyx,d.zyx,vec3(.011,1.233,-.165*r),.077,.834*r,true,h,hit)){
      h.n=h.n.zyx;h.paint=metal;h.shine=82.;
    }
    if(!nearFit)return;
    if(goodsRound(o.zyx,d.zyx,vec3(.011,1.233,-.157*r),.173,.133*r,true,h,hit)){
      h.n=h.n.zyx;h.paint=ink;h.shine=82.;
    }
    paneBox(o,inv,vec3(-.854*r,1.421,-.21),vec3(-.573*r,1.554,.286),oxide,81.,h);
    if(goodsRound(o,d,vec3(-.593*r,1.122,-.412),.207,.189,true,h,hit)){
      h.paint=metal;h.shine=83.;
    }
    if(goodsRound(o,d,vec3(.349*r,.968,-.436),.109,.127,true,h,hit)){
      h.paint=metal;h.shine=85.;
    }
  }else{
    // Press frame. Twin columns straddle the polished ram. A folded
    // control enclosure mounts to the outside cheek of the right leg.
    paneBox(o,inv,vec3(left,0.,-.314),vec3(right,.81,.311),ink,70.,h);
    paneBox(o,inv,vec3(left-.047,.81,-.409),vec3(right+.094,.937,.342),metal,96.,h);
    if(max(o.y,o.y+d.y*h.t)<.937)return;
    for(int i=0;i<2;i++){
      float x=(i==0?-.654:.211)*r;
      paneBox(o,inv,vec3(x-.084,.937,-.19),vec3(x+.084,1.878,.221),frame,86.,h);
      if(nearFit)paneBox(o,inv,vec3(x-.114,.937,-.224),vec3(x+.114,1.031,.237),ink,86.,h);
    }
    paneBox(o,inv,vec3(-.768*r,1.837,-.26),vec3(.32*r,1.997,.262),frame,86.,h);
    if(goodsRound(o,d,vec3(-.214*r,1.262,-.046),.116,.581,false,h,hit)){
      h.paint=metal;h.shine=87.;
    }
    float a=-.654*r,b=.211*r;
    paneBox(o,inv,vec3(max(-.521*r,a+.101),1.179,-.293),vec3(min(.097*r,b-.101),1.284,.239),ink,86.,h);
    paneBox(o,inv,vec3(.211*r+.074,1.208,-.275),vec3(.441*r,1.698,.151),metal,89.,h);
    if(!nearFit)return;
    if(goodsRound(o,d,vec3(-.214*r,1.548,-.046),min(.2,.224*r),.309,false,h,hit)){
      h.paint=frame;h.shine=88.;
    }
    paneBox(o,inv,vec3(max(-.539*r,a+.129),.937,-.25),vec3(min(.11*r,b-.129),1.034,.226),metal,87.,h);
    paneBox(o,inv,vec3(.498*r,.937,-.217),vec3(.79*r,1.201,.211),oak,69.,h);
  }
}
`
