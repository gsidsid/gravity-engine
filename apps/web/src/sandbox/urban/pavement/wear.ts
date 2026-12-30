import { aggregate, lapSeal } from '../../citykit/mobility/ordinary/aggregate.ts'

// Paving on the road model and commercial plots. Keep wear in metres.
// Site coordinates carry large repairs across model boundaries. The
// short strokes and grooves use the local drawing for sub-centimetre work.
// Both callers pass their filtered footprint and apply pavementTint once.
export const streetWear = String.raw`
{
  float asphalt=float(coat==76);
  float marked=float(coat==77);
  float wheel=float(coat==76&&coating<.71);
  float closeRange=1.-smoothstep(.032,.162,span);
  float grainRange=1.-smoothstep(.004,.019,span);
  float roadRange=1.-smoothstep(.267,1.76,span);
  float outside=step(-1.5,fitted.x);
  float dry=float(portDust.w>.26&&portDust.w<.45);
  float polarWeight=step(.48,portDust.w);
  // The ordinary viaduct carries the undeformed offset on its hot
  // running faces. Keep the street, all other decks and indoor uses
  // on their original charts. Both shader paths use this same datum.
  float chain=-224.-fitted.y;
  bool viaduct=(coat==76||coat==77)&&abs(fitted.x+1.)<.001&&chain>.438&&chain<12.402;
  float streetAxis=-272.-fitted.y;
  bool localRoad=coat==76&&abs(fitted.x+1.)<.001&&abs(streetAxis)<7.;
  bool trafficCourse=coat==76&&(localRoad||viaduct);
  float shoulder=0.,sweep=0.,wash=0.;
  vec2 world=siteP.xz;
  float bank=.5,scuff=.5,bed=.5,stone=.5,fines=.5,pitting=0.,grit=0.;
  float damage=0.,rub=0.;
  if(coat!=79){
    bank=siteNoise(world*vec2(.132,.071));
    scuff=siteNoise(world*vec2(.327,.48)+bank*.62);
    if(roadRange>0.)bed=siteNoise(world*.0371+vec2(17.4,5.2));
    if(viaduct){
      // Follow first and pitch in motorways/timetable. The .84 m wide
      // fleet datum also carries narrower passenger axles. Blend their
      // histories without displacing the authored roller stock edges.
      float lane=chain-(2.42+3.76*clamp(floor((chain-.54)/3.76),0.,2.));
      float wander=(bank-.5)*.109+(scuff-.5)*.063;
      float track=abs(lane+wander);
      float blur=min(.194,span*.76);
      // Churn varies with broad patches of exposed aggregate, not with
      // the model origin. Confining that variation to the contact bell
      // keeps the nominal binder continuous at a lane change or joint.
      float grainLoad=smoothstep(.29,.741,.48*bed+.418*bank+.102*scuff);
      float pressure=.448+.513*grainLoad;
      // Half tracks from fleet/schedule: cars .714, service .783,
      // shuttles .819 and freight .857. Keep the middle slightly more
      // polished than either furthest shoulder of the traffic mix.
      float lightAxle=1.-smoothstep(.041-blur,.201+.027*grainLoad+blur,abs(track-.714));
      float loadAxle=1.-smoothstep(.047-blur,.222+.046*grainLoad+blur,abs(track-.849));
      float channel=mix(loadAxle,lightAxle,.353)+.127*min(loadAxle,lightAxle);
      wheel=asphalt*channel*roadRange*pressure;
      // Restore nominal binder roughness before applying pressure.
      // A close-in engraved band is already .208 smoother. Rebuild
      // the same continuous gradient from either side of that band.
      if(asphalt>.5&&coating<.71)surface=min(.984,surface+.208);
      surface-=.266*wheel;
      shoulder=max(1.-smoothstep(.628,1.312,chain),smoothstep(10.914,12.084,chain));
      // Wind along the guard and rubber over the wheel paths polish
      // narrow streaks. Longitudinal phase comes from the site, never
      // from the per-instance origin which resets every 36 metres.
      wash=bank*.46+scuff*.34+bed*.20;
      if(closeRange>0.){
        sweep=(siteNoise(vec2(chain*12.47+scuff*.62,bank*4.92+bed*.75))-.5)
          *(1.-smoothstep(.017,.114,span));
      }
    }
    if(closeRange>0.){
      // Registered road faces follow the site through curvature, shears
      // and changes of model origin. Other drawings retain their own
      // local treatment, including all markings, concrete and metal.
      vec2 originP=trafficCourse?world:at;
      stone=siteNoise(originP*6.31+.581*scuff);
      if(span<.064)fines=mix(.5,siteNoise(originP*24.8+stone*.56),1.-smoothstep(.013,.064,span));
      pitting=(1.-smoothstep(.159,.346,fines*.61+stone*.39))*closeRange;
      grit=closeRange*((stone-.5)*.277+(fines-.5)*.226)-.292*pitting;
      // The inserted roller strips are 570 mm wide, spanning all axle
      // paths plus braking allowance. The polished contact is narrower.
      // Roll off its tint AND roughness before the edge, so a light raking
      // across loose sand never reveals a pair of unbroken ruler lines.
      if(!viaduct&&wheel>.5&&outside>.5){
        float station=localRoad?streetAxis:at.y;
        float distanceToRoller=abs(abs(abs(station)-2.35)-.849);
        float offset=(bank-.5)*.065+(scuff-.5)*.092;
        float cuff=.119+offset+(stone-.5)*.085+(fines-.5)*.067;
        float width=max(.024,cuff);
        // Wide braking marks, lift platforms and off-axis wheels retain
        // their survey away from the two longitudinal wear corridors.
        float blend=(1.-smoothstep(.289,.492,distanceToRoller))*closeRange;
        float margin=smoothstep(width,min(width+.146,.281),distanceToRoller)*blend;
        wheel=1.-margin;
        surface+=margin*.208;
        // Original insert is 32% pale track stone. Match the adjoining
        // binder before windblown mineral and the final wet coat apply.
        brightness*=1.-margin*mix(.166,.145,dry);
      }
      if(trafficCourse){
        // Leave more of the tint and normal range for individual
        // clasts than for the broad weather bands in their bedding.
        grit*=.614;
        pitting*=.729;
${aggregate}
      }else if(grainRange>0.){
        vec2 lattice=mat2(38.24,-17.28,17.28,38.24)*at;
        float key=siteHash(floor(lattice));
        vec2 point=fract(lattice)-.5+.265*(fract(key*vec2(38.91,61.39))-.5);
        point.x+=point.y*(key-.5)*.84;
        vec2 cut=abs(point)*vec2(1.08,.93);
        float facet=max(max(cut.x,cut.y),.701*cut.x+.69*cut.y);
        float size=.154+.155*fract(key*176.34);
        float aa=max(.017,span*21.);
        float rock=1.-smoothstep(size-aa,size+aa,facet);
        float flaky=fract(73.15*key)-.416;
        float lip=1.-smoothstep(.001,aa+.042,abs(facet-size));
        float weight=grainRange*(.36+.53*stone)*(1.-.56*wheel-.39*marked);
        grit+=weight*(rock*flaky*1.54-.139*lip);
        slope+=weight*lip*(.18*point/(.081+facet));
        float fleck=siteHash(floor(lattice*4.617+key))-.5;
        grit+=weight*fleck*(1.-smoothstep(.001,.0063,span))*.44;
        surface-=.083*weight*flaky*rock;
      }
    }
  }
  if(coat==79){
    // Nonslip brass studs and drained channel covers have different
    // installed roughness. Preserve the height of the walking plane.
    bool grate=coating<.49;
    vec2 pitch=grate?vec2(.107,.036):vec2(.056);
    vec2 cell=(fract(at/pitch+.5)-.5)*pitch;
    vec2 d=abs(cell);
    float weight=1.-smoothstep(.005,.038,span);
    float w=max(.0006,span*.7);
    float radial=length(cell);
    float recess=grate ? 1.-smoothstep(-w,w,max(d.x-.041,d.y-.0075))
                       : 1.-smoothstep(.011-w,.014+w,radial);
    if(grate){
      float cut=mix(.32,recess,weight);
      brightness*=1.-.73*cut;
      surface+=.28*cut;
      depression*=1.-.49*cut;
      slope-=weight*vec2(0.,.32*sign(cell.y))*(1.-smoothstep(.0004,.003+w,abs(d.y-.0075)));
    }else{
      float shoulder=1.-smoothstep(.001,.004+w,abs(radial-.011));
      brightness*=1.+weight*(.117*recess-.18*shoulder);
      surface-=.17*weight*recess;
      slope+=.36*weight*shoulder*cell/max(.001,radial);
    }
  }else{
    float mottling=(bank-.5)*.176+(scuff-.5)*.298;
    // The pressure strips are surveyed geometry, shared with pedestrian
    // crossings and halt lines. A wheel closes the pores but allows some
    // churned gravel under braking, especially where two repairs meet.
    float glaze=smoothstep(.41,.758,.43*bank+.57*scuff-.11*pitting);
    if(viaduct){
      mottling*=.46;
      grit*=.81;
    }
    if(trafficCourse){
      mottling*=.801;
      // Broad binder. Overlapping passes leave a restrained yet
      // unbroken contact sheen below the resolvable aggregate.
      surface-=wheel*(.013+.028*closeRange);
    }
    rub=wheel*glaze;
    float chip=marked*closeRange*clamp(1.37*pitting+.12-.25*scuff,0.,1.);
    if(viaduct)chip*=.49;
    brightness*=max(.31,1.+mottling*(.84-.42*marked)
       +grit*(.77+.31*asphalt-.26*wheel)-wheel*.041-.156*rub-.63*chip);
    surface+=wheel*.187-.102*rub+.12*(scuff-.5)+.073*(bank-.5)+.163*chip;
    depression*=1.-.183*pitting;
  }

  if(coat==76||coat==77){
    float press=asphalt*(1.-wheel*.61);
    float oil=smoothstep(.614,.891,.48*bank+.34*bed+.18*scuff);
    if(viaduct)oil*=.51;
    brightness*=1.+press*(bed-.5)*(viaduct?.146:.292)-oil*.237;
    surface-=oil*.116+wheel*.028;
    // Keep forecourt rubber under a roof. Outside, a sparse set of
    // utility trenches cuts through the compacted course. Use a different
    // extent, age and shoulder for each saw cut, never a repeated decal.
    if(viaduct){
      // Saw cuts at service trenches belong on city streets. Physical
      // joints and incident repairs are already laid into this deck.
      // Wheel drag and polishing run along traffic. Lane paint sheds
      // small flecks first at the edges of the thermoplastic.
      float polish=(.31+.69*wash)*wheel;
      float edge=chain<.94?abs(chain-.68):chain>11.36?abs(chain-11.84):min(abs(chain-4.3),abs(chain-8.06));
      float fringe=smoothstep(.026,.086+min(.085,span),edge);
      float paintLoss=marked*closeRange*(.049+.264*fringe)*smoothstep(.39,.82,wash+pitting*.22+sweep*.133);
      brightness*=1.+asphalt*sweep*(.043+.126*polish)-paintLoss-.042*polish;
      surface+=.118*paintLoss-.033*polish+.031*sweep*asphalt;
      damage=clamp(.372*pitting+.691*paintLoss,0.,1.);
${lapSeal}
    }else if(roadRange>0.&&outside>.5){
      vec2 pitch=vec2(6.32,5.57);
      vec2 bay=(world+vec2(8.14,-3.79))/pitch;
      bay.x+=.409*mod(floor(bay.y),2.);
      float job=siteHash(floor(bay)+vec2(6.87,41.24));
      float sealant=0.,repair=0.;
      float blur=max(.007,.83*span);
      if(job>.51&&span<.58){
        vec2 seedPair=fract(job*vec2(17.23,55.7));
        vec2 pos=(fract(bay)-.5)*pitch;
        pos+=(seedPair-.5)*vec2(1.03,.935);
        vec2 r=vec2(1.32+seedPair.y*.562,.431+seedPair.x*.563);
        if(job<.719)r=r.yx;
        // Approximately 20–45 mm of crumbling sealant around an
        // irregular rectangular repair, blended over the pixel width.
        vec2 q=abs(pos)-r;
        float chip=(stone-.5)*.071+(fines-.5)*.033;
        float boundary=max(max(q.x,q.y),.702*(q.x+q.y)+.056)+chip;
        float fade=1.-smoothstep(.27,.58,span);
        repair=fade*(1.-smoothstep(-blur,blur,boundary));
        sealant=fade*(1.-smoothstep(.015-blur,.033+blur,abs(boundary)))*min(1.,.041/blur);
        float lip=sealant*(.35+.65*stone);
        vec2 normal=sign(pos)*vec2(step(q.y,q.x),step(q.x,q.y));
        slope+=normal*press*sign(boundary)*lip*.124;
        brightness*=1.+asphalt*(repair*(seedPair.x*.356-.324)-.366*lip);
        depression*=1.-sealant*.176;
        surface-=asphalt*(.068*repair+.096*lip);
      }

      // Branches and a ragged fringe meet at the same stressed section.
      // A fresh repair interrupts the deep fracture. No repeating grid.
      float risk=smoothstep(.328,.697,.52*bank+.19*bed+.29*scuff);
      float crack=0.;
      if(risk>.005&&span<.442){
        float joint=siteNoise(world*.378+vec2(12.261,55.31))-.498;
        float split=siteNoise(world.yx*vec2(1.443,.991)+.171*scuff)-.481;
        float roughEdge=.122*(stone-.5)+.037*(fines-.5);
        float a=joint*2.48+.317*split+roughEdge;
        float vein=abs(a);
        float branch=abs(split*.826-.173*joint+.374*roughEdge);
        float width=.009+.018*scuff+.024*pitting;
        float reach=min(1.,(.031+width)/blur)*(1.-smoothstep(.128,.442,span));
        float mainCut=1.-smoothstep(width-blur,width+blur,vein);
        float splinter=(1.-smoothstep(.007-blur,.009+blur,branch))
          *(1.-smoothstep(.041,.317,vein))*.67;
        float land=1.-smoothstep(.005,.047+blur,abs(vein-width));
        float resolved=risk*reach*(1.-repair*.84);
        crack=resolved*max(mainCut,splinter);
        float ridge=land*resolved;
        brightness*=1.+asphalt*(ridge*.116-crack*.718);
        slope+=press*vec2(.11,-.137)*sign(a)*ridge;
        depression*=1.-crack*.241;
        surface-=asphalt*crack*.138;
      }
      damage=clamp(.58*sealant+1.069*crack+pitting*.44,0.,1.);
      float abrasion=smoothstep(.52,.837,.43*scuff+.41*bank+.18*stone+.119*pitting);
      float bare=clamp(abrasion*.59+.199*pitting+.424*damage,0.,.78);
      brightness*=1.-roadRange*(asphalt*.143*abrasion+marked*bare);
      surface+=roadRange*(marked*.153*bare-asphalt*.078*abrasion);
    }
  }
  // Jointed precast paving in the city. Phase the returns with the block,
  // even on a rotated terrace. Integrate the small grooves over the pixel
  // before the outdoor fog and snow passes. Neither the sun nor the camera
  // should cause a bright moving line at the far end of a row.
  if(coat==78 && coating>.74 && span<.54){
    bool polar=coating>.785;
    bool works=!polar && coating>.768;
    vec2 pitch=polar?vec2(1.44,3.24):works?vec2(3.84,2.16):vec2(2.16,1.08);
    vec2 lane=at/pitch+vec2(.186,.355);
    if(!polar)lane.x+=.5*mod(floor(lane.y),works?3.:2.);
    vec2 part=floor(lane);
    vec2 st=(fract(lane)-.5)*pitch;
    vec2 joint=pitch*.5-abs(st);
    float width=max(.001,span*.64);
    float keep=1.-smoothstep(.126,.54,span);
    float grain=siteHash(part+vec2(82.7,3.15));
    float weather=siteHash(part.yx+vec2(41.23,.63));
    float cut=polar?.015:works?.010:.008;
    float spall=smoothstep(.552,.853,(1.-fines)*.364+.329*weather+.36*stone);
    cut+=.007*max(0.,scuff-.33)+.016*pitting+.041*spall*closeRange;
    vec2 bite=1.-smoothstep(vec2(cut-width),vec2(cut+width),joint);
    vec2 arris=1.-smoothstep(vec2(cut),vec2(cut+.019+width),joint);
    float fade=keep*min(1.,.033/width);
    float groove=max(bite.x,bite.y);
    float land=min(joint.x,joint.y);
    float dirt=(1.-smoothstep(.011,.213,land))*(.19+.16*scuff)*keep;
    float damp=1.-smoothstep(.06,.35,land+.16*(.5-bank));
    brightness*=1.+keep*(.173*(grain-.5)+.098*(weather-.5))-.52*groove*fade-dirt;
    slope+=sign(st)*(.28*fade)*(arris-bite);
    depression*=1.-.49*fade*groove;
    surface+=.071*keep*(grain-.5)-.08*damp*keep;
    damage=clamp(dirt*1.823+groove*fade*.393+.341*pitting,0.,1.);
    // Broom marks cross at the joint. Isolated utility panels retain
    // their gasket and grip when grit fills the saw cuts on either side.
    if(closeRange>.01){
      vec2 across=grain>.5?at:at.yx;
      float rake=siteNoise(across*vec2(11.73,.981)+weather*3.)-.5;
      float streak=rake*closeRange;
      brightness*=1.+.157*streak-.177*spall*dirt;
      surface+=.053*streak;
      if(grain<.142){
        vec2 hood=abs(st)-min(pitch*vec2(.324,.356),vec2(.574,.628));
        float edge=max(max(hood.x,hood.y),.709*(hood.x+hood.y)+.053);
        float lip=1.-smoothstep(.006-width,.017+width,abs(edge));
        float gasket=1.-smoothstep(-width,width,edge);
        float grid=abs(fract(dot(st,vec2(8.91,8.91)))-.5);
        float grip=(1.-smoothstep(.035,.107+width*7.,grid))*(1.-smoothstep(.009,.052,span));
        brightness*=1.-closeRange*(.322*gasket+.306*lip-.154*gasket*grip);
        surface-=.094*gasket*closeRange;
        slope+=.178*sign(st)*lip*vec2(step(hood.y,hood.x),step(hood.x,hood.y))*closeRange;
      }else if(weather>.689&&st.x*(grain-.5)>0.&&st.y*(weather-.833)>0.){
        // Only the corner under load carries a shear crack. Keep the
        // other three arrises in the same slab intact.
        float cleave=dot(joint,vec2(.748,.553))-.456*grain+.111*(stone-.5)+.038*(fines-.5);
        float split=closeRange*min(1.,.018/width)*(1.-smoothstep(.003,.012+width,abs(cleave)));
        brightness*=1.-.462*split;
        depression*=1.-.26*split;
        slope+=split*sign(st)*vec2(.097,.085)*sign(cleave);
        damage+=.242*split;
      }
      // Anchor pockets behind the corner chamfers, plus a shallow saw
      // relief on the long sides of removable surface heating trays.
      vec2 bolt=joint-(works?.107:.078);
      float radius=length(bolt);
      float hole=polar?.024:.017;
      float inset=1.-smoothstep(hole-width,hole+width,radius);
      float lip=1.-smoothstep(.001,.005+width,abs(radius-hole-.005));
      float fit=closeRange*min(1.,.02/width)*float(polar||works||grain<.35);
      brightness*=1.+fit*(.18*lip-.48*inset);
      surface-=.34*inset*fit;
      slope+=.18*fit*sign(st)*bolt*lip/max(.001,radius);
      if(polar){
        float seal=1.-smoothstep(.005,.009+width,abs(joint.x-.151));
        brightness*=1.-.38*fit*seal;
      }
    }
  }

  // Wind sorts the mineral fines into the low points. Worn-through
  // thermoplastic and aggregate share the same deposit, a much thinner
  // film crosses actual wheelpaths. A sheltered room has neither.
  if(coat<79&&outside>.5&&roadRange>0.){
    float sidewalk=float(coat==78);
    float dustBed=clamp(.59*damage+.243*pitting+.132*scuff,0.,1.);
    float acrossPaint=1.-.77*marked;
    if(viaduct){
      // Fast traffic keeps the middle clear. Entrained sand and salt
      // settle at the actual .44 m divider and the outer slotted drain.
      // The porous asphalt takes a trace even between two wheel runs.
      float trough=smoothstep(.246,.796,wash+dustBed*.216+sweep*.089);
      float drift=clamp(.066+.174*trough+.643*shoulder*(.5+.66*trough)+sweep*.057,0.,1.);
      float film=drift*acrossPaint*roadRange*(1.-.843*wheel);
      vec3 mineral=dry>.5?vec3(1.103,.653,.231):mix(vec3(.158,.153,.126),vec3(.467,.505,.56),polarWeight);
      pavementTint+=film*mineral;
      surface=mix(surface,.871,film*.529);
      slope*=1.-film*.418;
    }else if(dry>.5){
      vec2 wind=vec2(dot(world,vec2(.917,.399)),dot(world,vec2(-.399,.917)));
      float wave=siteNoise(wind*vec2(.239,1.34)+vec2(scuff*.7,bank*1.83));
      // On a street section the longitudinal local axis begins at
      // the junction and the slot drain starts at 5.77 m from crown.
      float reach=abs(localRoad?streetAxis:at.y);
      float verge=smoothstep(3.81,5.58,reach)*(1.-smoothstep(5.81,6.59,reach));
      float tail=.419*wave+.263*bank+.166*bed+.159*scuff+.226*dustBed
        +.162*verge*asphalt+.193*(stone-.5)+.15*(fines-.5);
      float banked=smoothstep(.561,.822,tail);
      float grains=smoothstep(.59,.844,tail+.184*(stone-.5)+.17*(fines-.5));
      float sand=clamp(.706*banked+.294*grains,0.,1.)*roadRange*acrossPaint*
        (1.-.79*wheel-.63*sidewalk);
      // Accumulation is strongest where the kerb traps dust. Traffic
      // lifts the loose surface, leaving exposed stone between drifts.
      if(localRoad)sand*=.65+.31*verge+.04*dustBed;
      pavementTint+=sand*vec3(3.216,1.782,.697);
      surface=mix(surface,.887,sand);
      depression=mix(depression,.951,.76*sand);
      slope*=1.-sand*.647;
    }else{
      float salt=smoothstep(.515,.782,.338*scuff+.447*bank+.202*bed+.263*dustBed);
      float film=salt*acrossPaint*roadRange*(1.-.54*wheel-.53*sidewalk);
      pavementTint+=film*mix(vec3(.258,.226,.147),vec3(.672,.797,.912),polarWeight);
      surface+=.048*film;
    }
  }
  brightness=clamp(brightness,mix(.146,.351,marked),1.893);
  surface=clamp(surface,.12,.97);
}
`
