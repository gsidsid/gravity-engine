// One street-level interior spans the sliding doors and both of the
// recessed shop windows. Depth is measured from the building's origin,
// so the same seat or desk stays in place across all three panes.
export const concourse = `
// Residence foyers display a local landscape print. In the lowlands
// it is a layered mineral tableland, in the mountains a pine belt and
// snow line, and on the ice cap a green upper-atmosphere display.
vec3 landscapePrint(vec2 p,float px){
  float first=grain(vec2(p.x*2.1,2.3));
  float second=grain(vec2(p.x*5.1,15.));
  float u=sat(.5+.5*p.y);
  vec3 sky=vec3(.791,.739,.502);
  vec3 close=vec3(.046,.138,.113),distant=vec3(.171,.381,.397);
  float horizon=.921*first-.236,hill=.539*second-.537;
  float summit=horizon-.133*second;
  if(season.y>.5){
    float mesa=1.-smoothstep(.416,.668,abs(p.x+.783));
    horizon=.416*mesa+.063*first+.115;
    hill=.239*second-.221-.327*p.x;
    sky=mix(vec3(.832,.531,.214),vec3(.129,.203,.321),u*u);
    float disc=thin(length(p-vec2(.793,.454)),.216,px);
    sky=mix(sky,vec3(.937,.836,.593),disc);
    distant=vec3(.451,.164,.081)*(.79+.233*grain(vec2(p.x,p.y*18.)));
    close=vec3(.127,.066,.048);
  }else if(season.x>.5){
    float stream=.552+.173*sin(2.98*p.x+.451)+.114*first;
    float rays=grain(vec2(p.x*16.41+p.y,3.9));
    float aurora=exp(-5.6*abs(stream-p.y))*(.314+.921*rays);
    sky=mix(vec3(.039,.083,.184),vec3(.129,.819,.614),aurora);
    horizon-=.067;
    summit=.091*first-.036;
    close=vec3(.056,.143,.204);
    distant=mix(vec3(.269,.382,.517),vec3(.828,.923,.927),smoothstep(summit-px,summit+px,p.y));
  }else{
    float cone=abs(fract(p.x/.161)-.5);
    float tree=grain(vec2(floor(p.x/.161),7.1));
    hill+=.372*(1.-cone*2.)*(.427+.661*tree);
    distant=mix(distant,vec3(.873,.912,.854),smoothstep(summit-px,summit+px,p.y));
    sky=mix(sky,vec3(.135,.336,.43),u);
  }
  vec3 paint=mix(sky,distant,smoothstep(p.y-px,p.y+px,horizon));
  return mix(paint,close,smoothstep(p.y-px,p.y+px,hill));
}

vec3 entranceHall(vec3 p,vec2 slope,float aa,bool transfer){
  vec3 ray=vec3(slope,1.);
  vec3 inv=mix(vec3(-1.),vec3(1.),step(vec3(0.),ray))/max(abs(ray),vec3(.0001));
  vec2 edge=vec2(sign(inv.x)*7.346,inv.y<0.?.205:3.823);
  vec2 end=(edge-p.xy)*inv.xy;
  float depth=transfer?11.81:9.432;
  float reach=min(depth-p.z,min(end.x,end.y));
  vec3 q=p+ray*reach;
  // Project the window pixel through to the hit plane. Grazing rays
  // cover a much larger ceiling footprint than the window sample.
  float spread=aa*(1.+reach/max(.39,abs(cameraLocal.z)));
  float plane=reach==end.y?abs(inv.y):reach==end.x?abs(inv.x):1.;
  float px=min(.272,spread*max(1.,plane));
  bool polar=season.x>.5,desert=season.y>.5;
  vec3 lamp=transfer?vec3(.628,.888,1.):vec3(1.,.709,.403);
  vec3 accent=transfer?vec3(.139,.821,.965):vec3(1.,.796,.521);
  vec3 body=transfer?vec3(.182,.229,.276):vec3(.396,.247,.143);
  if(polar){
    lamp=transfer?vec3(.731,.911,1.):vec3(.917,.894,.739);
    accent=transfer?vec3(.269,.939,.861):vec3(.531,.844,1.);
    body=transfer?vec3(.185,.293,.332):vec3(.479,.563,.584);
  }else if(desert){
    lamp=transfer?vec3(1.,.799,.611):vec3(1.,.613,.316);
    body=transfer?vec3(.307,.195,.174):vec3(.429,.244,.139);
  }
  vec3 surface=body,emission=vec3(0.);
  float cavity=1.;
  if(reach==end.y){
    float rail=abs(abs(q.x)-4.63);
    if(inv.y>0.){
      float panel=transfer?seam(q.z,.611,.012,px):seam(q.x,.135,.018,px);
      if(polar)panel=seam(q.z,1.619,.024,px);
      if(desert)panel=thin(abs(q.x)-2.713,.278,px);
      float slot=thin(rail,.193,px)+thin(q.x,1.534,px);
      float diffuser=thin(rail,.067,px)+thin(abs(q.x)-1.317,.051,px);
      float pool=abs(fract(q.z/1.619)-.5)*1.619;
      float downlight=thin(length(vec2(abs(q.x)-2.713,pool)),.117,px);
      if(polar){
        diffuser=thin(rail,.278,px)+thin(abs(q.x)-1.317,.122,px);
        downlight=0.;
      }
      if(desert&&!transfer){
        slot=0.;
        diffuser=0.;
        downlight+=thin(length(vec2(rail,pool)),.096,px);
      }
      surface*=.74-.392*panel-.48*slot;
      emission=lamp*(diffuser*2.6+downlight*2.045+.132*exp(-4.*rail));
    }else{
      // Light bars reflect as broad bands in the polished floor.
      vec2 span=q.xz-vec2(0.,2.89);
      float mat=rect(span,vec2(1.441,1.37),px);
      float ribs=seam(span.y,.069,.016,px);
      float strip=thin(abs(q.x)-1.307,.029,px);
      vec3 floorPaint=transfer?vec3(.128,.157,.174):vec3(.144,.096,.068);
      if(polar)floorPaint=vec3(.173,.214,.247);
      if(desert)floorPaint=vec3(.18,.109,.064);
      surface=mix(floorPaint,vec3(.034+.029*ribs),mat);
      surface+=accent*.261*strip;
      vec3 reachLamp=q+abs(3.61*inv.y)*ray;
      float sheen=abs(abs(reachLamp.x)-4.63);
      emission=lamp*.079*exp(-1.47*sheen)*step(reachLamp.z,depth);
      vec2 shadow=vec2(abs(q.x)-4.51,q.z-4.267);
      cavity=1.-.573*rect(shadow,vec2(1.511,.612),.425);
      cavity*=.47+.53*smoothstep(0.,1.1,min(7.34-abs(q.x),depth-q.z));
    }
  }else{
    bool back=reach!=end.x;
    float h=back?q.x:q.z;
    float cove=thin(q.y-3.347,.046,px);
    float toe=thin(q.y-.309,.101,px);
    if(polar){
      // Insulated, washable plinth around the warming hall.
      float rail=thin(q.y-.974,.024,px);
      float reveal=thin(abs(h)-2.39,.061,px);
      surface*=1.-.41*reveal-.53*(1.-smoothstep(.92,.996,q.y));
      emission+=accent*(.33*rail+.281*reveal);
    }else if(desert){
      // Rammed sandstone courses align with the exterior material.
      float drift=grain(vec2(h*.741,q.y*1.43));
      float strata=grain(vec2(h*.27,q.y*14.62+drift*2.13));
      surface*=.74+.24*drift+.285*strata;
      float band=thin(q.y-.672,.366,px);
      surface=mix(surface,vec3(.119,.073,.054),band);
      surface+=vec3(.432,.218,.066)*thin(q.y-1.043,.024,px);
    }else if(!transfer){
      float wood=grain(vec2(h*28.,q.y*.27));
      surface*=.675+.545*wood-.4*seam(h,.167,.013,px);
    }
    surface*=1.-.672*toe;
    emission+=lamp*(1.821*cove+.59*exp(-6.*abs(q.y-3.347)));
    cavity=.57+.43*smoothstep(.28,1.39,q.y);
    if(back){
      // Lift doors or platform access, with an individual threshold
      // and a flush illuminated destination board above the desk.
      vec2 hatch=vec2(abs(q.x)-1.068,q.y-1.512);
      float frame=rect(hatch,vec2(.971,1.318),px);
      float metal=rect(hatch,vec2(.871,1.249),px);
      float seamLine=thin(hatch.x,.029,px);
      float lintel=rect(hatch-vec2(0.,1.457),vec2(.59,.05),px);
      surface=mix(surface,vec3(.041,.053,.068),frame);
      float brushed=.681+.334*grain(vec2(q.x*5.6,q.y*.17))-.473*seamLine;
      vec3 liftPaint=desert?vec3(.293,.221,.141):vec3(.217,.234,.248);
      float edge=thin(abs(hatch.x)-.811,.026,px);
      float brushLine=thin(hatch.y+.962,.241,px);
      surface=mix(surface,liftPaint*(brushed-.139*brushLine+.241*edge),metal);
      float call=thin(length(vec2(q.x,q.y-1.463)),.044,px);
      surface*=1.-.64*rect(vec2(q.x,q.y-1.463),vec2(.073,.186),px);
      emission+=lamp*(lintel*.945+call*.493);
      if(polar)emission+=accent*.061*metal*thin(hatch.y-.078,.076,px);
      vec2 place=q.xy-vec2(4.56,2.209);
      float board=rect(place,vec2(1.357,.687),px);
      float printMask=ink(transfer?23.:22.,place/vec2(2.49,1.24),px);
      surface=mix(surface,vec3(.019,.038,.046),board);
      emission+=accent*(.042*board+1.398*printMask);
      // A topographic mural on the opposite wall.
      vec2 printXY=q.xy-vec2(-4.623,1.899);
      float stock=rect(printXY,vec2(1.714,1.023),px);
      if(transfer){
        float chart=ink(26.,printXY/vec2(3.322,1.861),px*.58);
        vec3 lineColor=mix(accent,vec3(1.,.757,.352),step(printXY.y,-.148));
        surface=mix(surface,vec3(.017,.037,.059),stock);
        emission+=accent*.047*stock+lineColor*1.684*chart;
      }else{
        vec3 painting=landscapePrint(printXY,px);
        float frame=rect(printXY,vec2(1.774,1.085),px);
        float mat=rect(printXY,vec2(1.664,.973),px);
        surface=mix(surface,vec3(.042,.048,.043),frame);
        surface=mix(surface,vec3(.723,.697,.624),stock);
        surface=mix(surface,painting,mat);
        emission+=painting*mat*(polar?.459:.314);
      }
    }
  }

  // The front of the desk is set back from the pane. The outer concourse
  // stays clear between it and the bench, right through to the lifts.
  vec3 face;
  float desk=interiorHit(p,inv,vec3(4.51,.787,4.291),vec3(1.518,.582,.502),face);
  if(desk<reach){
    reach=desk;q=p+ray*reach;
    float rib=seam(q.x,.053,.007,px);
    float lip=thin(q.y-1.313,.056,px);
    float joint=thin(q.y-.302,.096,px);
    surface=body*(1.-.343*rib-.66*joint);
    surface=mix(surface,vec3(.573,.511,.393),max(lip,face.y));
    emission=accent*(1.18*thin(q.y-1.233,.016,px)+.268*exp(-8.*abs(q.y-1.233)));
    cavity=.619+.381*smoothstep(.2,.79,q.y);
  }
  float kiosk=interiorHit(p,inv,vec3(4.963,1.629,4.321),vec3(.366,.26,.062),face);
  if(kiosk<reach){
    reach=kiosk;q=p+ray*reach;
    vec2 screen=q.xy-vec2(4.963,1.656);
    float display=rect(screen,vec2(.347,.186),px);
    surface=vec3(.017,.021,.023);
    emission=accent*display*(.051+ink(transfer?24.:25.,screen/vec2(.651,.332),px*2.));
    cavity=.87;
  }
  for(int i=0;i<2;i++){
    bool back=i==1;
    vec3 seatCenter=back?vec3(-4.51,.986,4.614):vec3(-4.51,.668,4.272);
    vec3 halfSize=back?vec3(1.527,.371,.087):vec3(1.527,.121,.428);
    float bench=interiorHit(p,inv,seatCenter,halfSize,face);
    if(bench<reach){
      reach=bench;q=p+ray*reach;
      float at=q.x+4.51;
      float gap=.772*abs(fract(at/.772+.5)-.5);
      float joint=seam(at,.772,.018,px);
      float welt=thin(q.y-(back?1.316:.733),.012,px);
      float slope=smoothstep(.019,.167,gap);
      float seamHeight=back?q.y-.967:q.z-4.263;
      float inset=min(gap,.346-abs(seamHeight));
      float piping=thin(inset-.047,.006,px);
      float stitch=thin(inset-.061,.003,px)*seam(at+seamHeight,.014,.004,px);
      float textile=texture2D(alloy,vec2(at,seamHeight)*2.03).a;
      float fabric=.571+.33*slope+.248*(textile-.5)+.29*face.y;
      float shape=1.-.49*joint-.29*welt-.137*piping;
      surface=transfer?vec3(.041,.173,.257):vec3(.288,.098,.042);
      if(polar)surface=vec3(.068,.155,.219);
      if(!polar&&!desert&&!transfer)surface=vec3(.083,.148,.084);
      surface=surface*fabric*shape+.17*stitch;
      if(back)surface*=.47+.53*smoothstep(.721,1.021,q.y);
      emission=vec3(0.);
      cavity=.841-.153*float(!back);
    }
  }
  float support=interiorHit(p,inv,vec3(-4.51,.381,4.325),vec3(1.342,.176,.257),face);
  if(support<reach){
    reach=support;q=p+ray*reach;
    surface=vec3(.049,.067,.076);
    emission=lamp*.744*thin(q.y-.445,.021,px);
    cavity=.66;
  }

  float lateral=min(abs(abs(q.x)-4.63),abs(abs(q.x)-1.317));
  float wash=.537/(.416+lateral*lateral+.37*pow(max(.0,3.823-q.y),2.));
  float daylight=.317*smoothstep(-.16,.31,sun.y)/(1.+.16*reach*reach);
  vec3 ambient=vec3(.592,.71,.79)*daylight+lamp*(.279+wash);
  float grainTone=grain(vec2(q.x+q.z,q.y+.532*q.z)*2.93);
  return (surface*ambient*(.843+.319*grainTone)*cavity+emission)*vec3(.896,.937,.981);
}
`
