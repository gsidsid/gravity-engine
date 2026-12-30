// Only the hand-selected portico stocks, in metres from the front model.
// Reuse the process grain and its differentials. The same seat coordinates
// drive both the washed area at the foot and the drip marks on the leg.
export const porticoPatina = String.raw`
float ppPitch=max(.0001,max(length(dpx),length(dpy)));
float ppNear=1.-smoothstep(.045,.183,ppPitch);
if(ppNear>0.){
  bool iceStep=portDust.w>.51;
  bool cinder=!iceStep&&portDust.w>.26;
  bool alloy=stock==65||stock==66;
  bool mat=stock==67;
  vec3 p=lumenP;
  bool aisle=abs(p.x)<15.;
  vec2 seat=aisle?vec2(5.081,19.94308):vec2(31.584,20.27466);
  vec2 local=vec2(abs(p.x),p.z)-seat;
  bool walk=arcadeZone==12||(arcadeZone==14&&p.y<.019&&n.y>.7);
  vec2 grainAxis=walk?p.xz:abs(n.x)>.51?p.zy:p.xy;
  // High-frequency work stops while the broad water line is still
  // legible across the street. No independent lamps or texture fetches.
  float close=1.-smoothstep(.009,.048,ppPitch);
  float mottled=lumenPick(grainAxis*(walk?vec2(1.096,1.764):vec2(3.55,.783)));
  float wash=lumenPick(grainAxis*(walk?vec2(5.417,8.713):vec2(17.93,1.816))+
                       vec2(mottled,-.77*mottled));
  float grain=(skin.height-.5)*.52;
  float scratch=.5;
  if(close>.003){
    vec2 q=grainAxis*(walk?vec2(24.3,61.1):alloy?vec2(7.15,93.4):vec2(49.3,8.1));
    scratch=lumenPick(q+wash*.81);
    grain+=(scratch-.5)*close;
  }
  float chip=0.,press=0.,rub=0.,pool=0.,smut=0.,sediment=0.,score=0.,flange=0.;
  vec3 slope=vec3(0.);
  vec3 dustTone=iceStep?vec3(.341,.321,.265):cinder?vec3(.267,.147,.076):vec3(.124,.103,.069);
  vec2 heel=abs(local)-(iceStep?vec2(aisle?.664:.7525,.713):
                      cinder?vec2(.526,.6505):vec2(.6135,.6335));
  float footprint=max(heel.x,heel.y);
  if(walk){
    // The runnels are 288 mm wide, with a bridge over the waterway at
    // the crossing. Most stains are on the lee side of the cast rims.
    float flank=abs(p.x);
    float line=p.z-21.491;
    float screen=abs(line)-.144;
    float sheltered=1.-smoothstep(-.047,.235,screen+.052*grain);
    float recess=1.-smoothstep(.041,.249,footprint+.079*grain);
    float shoe=1.-smoothstep(.148,.832,footprint+.24*(wash-.5));
    float kiosk=1.-smoothstep(.206,.798,p.z-16.38+.167*grain);
    float through=1.-smoothstep(.069,1.02,abs(p.z-17.82+.171*(mottled-.5)));
    float toe=1.-smoothstep(.216,1.448,abs(flank-26.24954+.38*(wash-.5)));
    float turn=1.-smoothstep(.46,2.454,flank+.37*mottled);
    float tread=max(max(through,toe),turn)*(1.-shoe);
    // The lower part of a damp patch clears out again along the
    // path of the queue. Irregular islands survive at low incidence.
    float tide=.51*mottled+.43*wash+.144*grain+.169*shoe+.089*kiosk+
               .133*sheltered-.081*tread;
    float wetEdge=smoothstep(.479,.73,tide);
    pool=(cinder?.21:iceStep?.85:.94)*wetEdge*(1.-.56*recess);
    float runoff=smoothstep(.481,.84,tide+.119*grain);
    rub=tread*(.281+.43*wash)+.239*sheltered;
    smut=.314*recess+.138*shoe+.093*kiosk+.10*wash+.067*grain+.262*pool;
    flange=.371*recess+.115*sheltered+.096*kiosk;
    sediment=runoff*(.041+.111*recess+.097*sheltered+.12*kiosk);
    // The two 208 mm copper-oxide guide strips each terminate against
    // a 33 mm iron spline on the right. Packed black fines collect at
    // both lips. Abrasion exposes the opposite edge through the sand.
    if(cinder&&flank<1.34&&p.z>18.831&&p.z<21.347){
      float fromGuide=p.x-sign(p.x)*.685;
      float fromKey=fromGuide-.1205;
      float radius=min(abs(fromGuide+.104),abs(abs(fromKey)-.0165));
      float relief=1.-smoothstep(.002,.011+ppPitch,radius);
      float trap=1.-smoothstep(.008,.097,abs(fromKey)+.026*(grain-.22));
      float seam=1.-smoothstep(.001,.038+ppPitch,radius+.024*(wash-.47));
      float dirt=clamp(trap*(.224+.39*wash)+.42*seam+.29*relief,0.,1.);
      smut+=.759*dirt;
      flange+=.44*dirt;
      rub*=1.-.923*dirt;
      sediment*=1.-.72*dirt;
      slope.x+=sign(fromKey)*(.151*relief+.043*trap)*close;
      float side=abs(fromGuide+.087);
      score+=close*(1.-smoothstep(.001,.009+ppPitch,side))*(.254+.729*scratch);
    }
    // A few granules and turned slivers caught where the cove meets
    // the old slab. Their glint and contact darkening share an outline.
    if(close>.003&&shoe+sheltered+kiosk>.065){
      vec2 q=mat2(.927,.375,-.375,.927)*p.xz*vec2(21.6,27.3);
      vec2 id=floor(q);
      float seed=lumenHash(id);
      vec3 s=fract(seed*vec3(19.07,42.11,251.3));
      vec2 x=fract(q)-.5-(s.xy-.5)*.513;
      x.x+=x.y*(s.z-.5);
      float h=.053+.166*s.y*s.y;
      float d=max(abs(x.x),abs(x.y)*.78+.212*abs(x.x));
      float blur=min(.187,.024+ppPitch*13.);
      float piece=close*smoothstep(.7,.913,seed+.222*grain)*min(1.,h*.043/ppPitch)*
        min(1.,.971*shoe+.737*kiosk+.619*sheltered)*(.168+.832*runoff);
      float grit=1.-smoothstep(h-blur,h+blur,d);
      float edge=1.-smoothstep(h+.022-blur,h+.079+blur,d);
      chip=piece*grit;
      press=.628*piece*(edge-grit);
      slope.xz+=piece*edge*x*1.98;
    }
    if(alloy){
      // Burnish the projecting edge of the frame. Abrasion on the
      // cast grille is interrupted at the recessed lip, off the stone.
      float lip=abs(abs(line)-.104);
      float keep=min(1.,.021/ppPitch);
      score+=keep*close*smoothstep(.547,.867,scratch+grain*.29);
      rub+=.411*sheltered+.474*keep*(1.-smoothstep(.002,.027+ppPitch,lip));
      slope.z+=sheltered*.083*grain;
    }else if(close>.01){
      // A hard trolley corner scribes a short arc in the exposed
      // turn only. Vary the inside and outside reach with the approach.
      float k=abs(length(vec2(flank-2.388,p.z-20.341))-1.963)-.043;
      score+=(1.-smoothstep(.006,.021+ppPitch,abs(k+.018*grain)))*
        min(1.,.018/ppPitch)*smoothstep(.35,.752,wash+.086*grain)*through;
    }
  }else{
    // The two low retaining bolts feed a pair of gravity streaks.
    // The stepped rubber under the sill catches grit beyond their run.
    bool cheek=abs(n.x)>.51;
    float tread=p.y;
    float base=1.-smoothstep(.08,.537,tread+.094*grain);
    float yBand=iceStep?(aisle?.332:.377):cinder?(aisle?.288:.391):.217;
    float rim=cheek?local.y+(iceStep?.057:.022):local.x;
    float u=abs(rim)-(iceStep?.459:cinder?.329:.341);
    float run=1.-smoothstep(.017,.086,abs(u+.026*grain)+.022*wash);
    float drip=run*smoothstep(-.042,.136,yBand-tread)*(.32+.618*wash);
    float impact=1.-smoothstep(.014,.097,abs(tread-(iceStep?.128:cinder?.171:.228))+.051*grain);
    float strike=1.-smoothstep(.018,.254,abs(tread-1.314)+.085*(wash-.5));
    float mineral=smoothstep(.413,.821,mottled*.414+.557*wash+.143*grain);
    smut=.176*base+.296*drip+.108*wash+.062*grain+.091*mineral;
    flange=.137*base+.192*drip;
    sediment=mineral*(.063+.202*base+.153*drip);
    float abrasion=close*smoothstep(.51,.906,scratch+.276*grain);
    score=abrasion*(.079+.886*impact+.49*strike);
    rub=.146*strike+.483*impact+.318*score;
    chip=smoothstep(.671,.92,.6*wash+.4*scratch+.27*grain)*(.094+.788*base+.201*strike);
    press=.318*mineral*base+.211*drip;
    if(cheek)slope.z=.092*run*sign(u)*drip;
    else slope.x=.092*run*sign(u)*drip;
  }
  float polish=mat?.193:1.;
  vec3 al=albedo*max(.134,1.04+.146*grain-.89*smut-.16*press);
  al=mix(al,dustTone,clamp(sediment*(cinder?1.:iceStep?.788:.673)+.69*chip,0.,.847));
  al+=polish*min(vec3(.112),.045+.23*albedo)*(.209*rub+.37*score);
  albedo=mix(albedo,al,ppNear);
  ao*=1.-ppNear*min(.72,flange+.412*press+.172*pool);
  rough=clamp(rough+ppNear*(.103*grain+.154*sediment+.173*chip-
    (.361*pool+.193*rub+.263*score)*polish),.099,.97);
  if(!mat)metal=mix(metal,alloy?.851:.363,ppNear*min(.627,.51*score+.347*chip));
  bump+=slope*ppNear;
}
`
