import { courtFinish } from '../garages/thresholdFinish'
import { arcadeChart, arcadePatina } from '../fitout/arcadePatina'

// PortMetal uses one shared program for structures, marked pavement,
// vehicles and equipment. Preserve the charts from terminalFloor and
// buildingWorks alongside the fitted arcade surfaces. Use the actual inlay coordinates and the grain sample
// already fetched by PortMetal. No extra material or texture per building.
export const buildingFinish = String.raw`
#if defined(PORT_FACE) && defined(DIFFUSE)
${arcadeChart}
if (fitted.y< -7.5 && fitted.y> -10.5 && stock>=64 && vDiffuseUV.y< -23.5 && vDiffuseUV.y> -38.5 && n.y>.7) {
  // Station survey in metres. Each load frame sits in a 236 m square
  // parcel, with an access lane either side of the boarding spine.
  vec2 p=lumenP.xz;
  vec2 pad=vec2(abs(p.x)-196.,p.y-356.);
  float radius=length(pad);
  float lane=abs(abs(p.x)-52.), crossLane=abs(p.y-191.);
  vec2 spanM=max(vec2(.0001),abs(dpx.xz)+abs(dpy.xz));
  float px=min(spanM.x,spanM.y), wide=max(spanM.x,spanM.y);
  bool frozen=fitted.y> -9.5 && fitted.y< -8.5, arid=fitted.y< -9.5;
  // The half-spans and 45 degree clips match harbours/plating.ts.
  // Signed distances are negative inside the load bed and the frame.
  vec2 shoulder=abs(pad)-(arid?vec2(61.,52.):frozen?vec2(48.,60.):vec2(52.,58.));
  float bedEdge=max(max(shoulder.x,shoulder.y),(shoulder.x+shoulder.y+((arid||frozen)?10.:12.))*.707107);
  float frameEdge=max(max(abs(pad.x),abs(pad.y))-115.,(abs(pad.x)+abs(pad.y)-195.)*.707107);
  int processId=int(floor(.5-vDiffuseUV.y));
  float patchField=lumenPick(p*vec2(.039,.058)+p.yx*vec2(.013,-.017));
  float chips=lumenPick(p*vec2(.27,.196)+patchField*.76);
  chips=mix(chips,.5,smoothstep(.72,3.8,wide));
  if(frozen) {
    // The blanket ends at the last extrusion outside the lamp blocks.
    // Connected heating loops keep the threshold, tugs, central cart,
    // passenger walk and stand stencil readable through heavy snowfall.
    float edge=min(frameEdge,abs(pad.x)-33.6);
    edge=min(edge,min(abs(p.x)-30.6,crossLane-11.6));
    edge=min(edge,max(abs(abs(p.x)-96.)-7.1,p.y-239.65));
    edge=min(edge,max(abs(abs(p.x)-141.62)-13.65,abs(p.y-516.05)-11.45));
    edge=min(edge,lane-7.42);
    edge-=.87*(patchField-.5)+.53*(chips-.5);
    deiced=edge<0. || stock==70 || processId==38;
    float brine=smoothstep(-5.4,-.14,edge)*(.36+.57*patchField);
    if(stock!=70 && processId!=38 && processId!=28) {
      albedo=mix(albedo,vec3(.41,.49,.56),.61*brine);
      rough=mix(rough,.775,brine);
    }
  }
  // Race lights retain the stock lens response. The flush phosphor bar
  // sits below that intensity. Leave both out of the blast and tyre masks.
  if(processId==38) {
    glow+=albedo*.34;
  }else if(stock!=70 && px<7.5){
    bool ink=processId==28 || processId==32;
    float keep=1.-smoothstep(2.8,7.5,px);
    float nearPlate=1.-smoothstep(.22,1.38,wide);
    // Radial scoring is dragged outwards by the jet. The two stands see
    // different traffic and prevailing wind despite sharing their layout.
    vec2 radial=pad/max(10.,radius);
    float plume=lumenPick(radial*11.+vec2(.018*radius,p.x<0.?3.:7.)+.56*patchField);
    float soot=1.-smoothstep(18.,74.,radius+12.*(patchField-.5)+pad.x*(arid?.14:-.064));
    soot*=.46+.45*plume+.18*chips;
    float blast=soot*(.46+.54*smoothstep(4.,25.,radius));
    float joint=min(min(abs(bedEdge),abs(bedEdge-4.5)),min(abs(frameEdge),abs(frameEdge+2.)));
    float trap=(1.-smoothstep(.02,1.54+px,joint))*(.72+.28*chips);
    // Paired wheel paths polish the service lanes. Drainage intercepts
    // debris at the lane edge, including the return across the head road.
    float route=min(lane,max(78.-abs(p.x),crossLane));
    float track=abs(route-1.36);
    float tyres=(1.-smoothstep(.28,.98+px,track))*(1.-smoothstep(.42,2.6,px));
    float trail=1.-smoothstep(1.4,5.8,route);
    float gutter=1.-smoothstep(.04,1.08+px,min(abs(lane-8.36),abs(crossLane-11.8)));
    gutter*=1.-smoothstep(1.2,3.5,px);
    // Isolated replacement castings outside the clamp frames.
    // Butt joints break at alternate courses. Integrate kerfs away when
    // looking down the apron removes their width.
    float face=1.-smoothstep(-5.,0.,bedEdge)+smoothstep(-1.,2.,frameEdge);
    vec2 grid=(p-vec2(0.,160.))/vec2(9.75,12.6);
    grid.x+=.5*mod(floor(grid.y),2.);
    vec2 seam=abs(fract(grid+.5)-.5)*vec2(9.75,12.6);
    vec2 cut=(1.-smoothstep(vec2(.018),.066+spanM*.67,seam))*min(vec2(1.),.099/spanM);
    float score=max(cut.x,cut.y)*face;
    float recast=(lumenHash(floor(grid))-.5)*face*(1.-smoothstep(.67,3.35,wide));
    float grime=(ink?.38:1.)*keep;
    float scar=(.14+.16*chips)*trap+.29*tyres+.098*trail+.26*gutter+.49*blast;
    float rub=clamp(scar*(.83+.29*patchField),0.,.69);
    albedo*=max(.21,1.+grime*(.23*recast+.22*(patchField-.5)+.17*(chips-.5)-.54*score-rub));
    if(!ink){
      vec3 deposit=arid?vec3(.23,.097,.045):frozen?vec3(.29,.36,.415):vec3(.046,.059,.048);
      float drift=(arid?.28:frozen?.13:.18)*smoothstep(.42,.85,.53*patchField+.47*chips+.23*trap);
      albedo=mix(albedo,deposit,drift*keep);
    }
    rough=clamp(rough+grime*(.19*blast+.15*trap-.27*tyres-.14*trail+.15*recast),.14,.955);
    ao*=1.-.31*score-.15*trap*keep;
    metal*=1.-.61*grime*rub;
    bump+=vec3(cut.x,0.,cut.y)*sign(vec3(fract(grid.x)-.5,0.,fract(grid.y)-.5))*(.28*nearPlate*face);
  }
}else if (stock==74 && abs(vDiffuseUV.x+1.125)<.01 && vDiffuseUV.y< -72.11 && vDiffuseUV.y> -73.14) {
  // The quarry and its natural outcrops share a continuous snow survey.
  // The generic port treatment would frost every exposed triangle lip.
  deiced=true;
  metal=0.;
  rough=.891;
  float drift=clamp(-72.125-vDiffuseUV.y,0.,1.);
  float px=.5*(length(dpx)+length(dpy));
  if(px<9.) {
    vec3 p=lumenP;
    // The visible ends of the beds break at a set of oblique joints.
    // Only the broken side of a joint traps debris. Outlining both
    // sides of a noise threshold reads as ink contours from the air.
    float strike=dot(p,vec3(.84,.08,-.61));
    float dip=dot(p,vec3(.139,1.,-.223));
    float keep=1.-smoothstep(1.18,9.,px);
    float fine=1.-smoothstep(.18,2.37,px);
    float fold=lumenPick(vec2(strike*.014+dip*.004,dip*.019+p.z*.008))-.5;
    // Sample the stone through its thickness. Two parallel samples
    // of the existing lattice, interpolated at the actual third
    // coordinate, give a continuous volume on front AND end faces.
    // Projection onto the face of the quarry would streak across each
    // steep return. Keep these fields in the original local metres.
    const vec2 slice=vec2(7.,13.);
    float through=dot(p,vec3(.589,.102,.808));
    vec3 beds=vec3(.046*strike-.029*dip,dip*.102,through*.057)+vec3(-1.63,2.92,.93)*fold;
    vec2 bed=beds.xy+floor(beds.z)*slice;
    float shale=mix(lumenPick(bed),lumenPick(bed+slice),smoothstep(0.,1.,fract(beds.z)))-.5;
    float flake=0.;
    if(fine>.001) {
      vec3 plate=vec3(.345*through-.104*dip,.178*strike+.59*dip,.241*strike-.064*through)
        +vec3(shale*1.31,fold*1.77,.48*shale);
      vec2 cleave=plate.xy+floor(plate.z)*slice;
      flake=(mix(lumenPick(cleave),lumenPick(cleave+slice),smoothstep(0.,1.,fract(plate.z)))-.5)*fine;
    }
    float grain=(skin.height-.5)*(1.-smoothstep(.09,.52,px));
    float vein=shale+.42*flake+.26*grain-.17*fold;
    float wind=.58*fold+.22*shale+.32*flake+.19*grain;
    // A scarp has a sequence of ledges across the bedding. Joints
    // interrupt it vertically. The ragged edge and the cleft share a
    // displacement so that each drift ends on the lip of a real bed.
    // Work in metres and fade out within a pixel of the narrow cuts.
    float scarp=0., seam=0., glaze=0., scour=0., ripple=0.;
    if(fine>.001){
      vec3 joints=vec3(strike-.302*dip,dip+.097*strike,through+.18*dip);
      vec3 crack=joints*vec3(.173,.047,.137)+vec3(.61,.93,.78)*shale;
      vec2 fault=crack.xy+floor(crack.z)*slice;
      float shear=mix(lumenPick(fault),lumenPick(fault+slice),smoothstep(0.,1.,fract(crack.z)))-.5;
      vec3 chip=joints.zxy*vec3(.721,.584,.87)+vec3(1.68,.738,1.147)*shear;
      vec2 spot=chip.xy+floor(chip.z)*slice;
      float fleck=mix(lumenPick(spot),lumenPick(spot+slice),smoothstep(0.,1.,fract(chip.z)))-.5;
      float stepM=dip+9.82*fold+2.05*shale+1.58*shear+.58*fleck;
      // Fractures change the local spacing. A light edge above a
      // dark reveal is visible only along the broken part of a course.
      float strata=stepM*.183+.268*shear+.11*flake;
      float ledge=(fract(strata+.5)-.5)*5.464;
      float band=max(.035,.73*px);
      float jointEnd=smoothstep(-.19,.19,shear+.54*flake+.15*fold)*fine;
      float heel=1.-smoothstep(.07,.205+band,abs(ledge+.17));
      float lip=1.-smoothstep(.04,.126+band,abs(ledge-.133));
      seam=jointEnd*.26/(.26+band)*(lip-.982*heel);
      scarp=jointEnd*(.138*sign(ledge)*smoothstep(.03,.36+band,abs(ledge))*
        (1.-smoothstep(.6,2.4,abs(ledge)))+.074*fleck);
      glaze=smoothstep(.11,.41,shear-.43*shale+.22*fleck)*fine;
      // Snow drags in long, low ribs across a bed. Use a second
      // direction on the shoulders where a vertical projection pinches.
      float gust=dot(p,vec3(.345,.591,.914))+.83*shale+1.38*fold+.36*fleck;
      ripple=(lumenPick(vec2(.093*strike+.23*fold,1.54*gust))-.5)*(1.-smoothstep(.09,.62,px));
      scour=(.341*shear+.352*fleck+.158*ripple+.238*grain)*fine;
    }
    float cover=drift+(.53*wind+scour+.37*scarp+.121*seam)*keep;
    float frost=smoothstep(.128+.153*fine,.73-.192*fine,cover)*keep;
    float stone=keep*(1.-frost);
    float cut=(1.-smoothstep(-.45,-.21,vein))*smoothstep(-.28,.26,fold+.53*flake)*stone;
    float quartz=smoothstep(.273,.463,vein)*stone;
    float iron=smoothstep(.18,.46,fold-.22*vein+.16*glaze)*stone;
    albedo*=vec3(1.)+quartz*vec3(.18,.174,.191)+iron*vec3(.132,.022,-.095);
    albedo*=max(.28,1.+stone*(.5*fold+.55*vein+.64*flake+.48*grain+
        .73*seam+scarp+.25*glaze)-.32*cut);
    // Fresh snow bridges the fractures. A packed cornice carries
    // wind ripples but no exposed shale normal, occlusion or stain.
    albedo=mix(albedo,vec3(.514,.612,.719)*(1.+.37*wind+.32*scour+.084*ripple),frost);
    ao*=1.-.172*cut+.17*min(0.,seam)*stone;
    rough-=.124*quartz+.066*glaze;
    bump+=vec3(.139,1.,-.223)*(.116*cut+(.26*flake+.243*seam-.372*scarp)*stone)+
      vec3(.57,-.103,.583)*(.31*grain+.107*shale*fine*stone+.16*scour)+
      vec3(.345,.591,.914)*(.129*ripple+.074*scour)*frost;
  }
}else if (arcadeBase>4. && arcadeBase<7. && vDiffuseUV.x<-.5 && stockRough>=0.) {
  vec3 ca,cb;
  lumenFrame(dpx,dpy,duv*vec2(-1.25,1.25),duw*vec2(-1.25,1.25),ca,cb);
  vec2 axes=max(vec2(.05),vec2(length(ca),length(cb)));
  vec2 extent=min(axes,vec2(800.));
  vec2 mm=vec2((fract(-vDiffuseUV.x+.5)-.1)*1.25,(fract(arcadeBase)-.1)*1.25)*extent;
  vec2 sampleM=max(vec2(.00001),(abs(duv)+abs(duw))*1.25*extent);
  float px=min(sampleM.x,sampleM.y);
  if (px<7.5) {
    float family=floor(arcadeBase)-4.;
    bool frozen=family==1., arid=family==2.;
    bool roof=n.y>.69, soffit=n.y<-.68, poured=stock==74;
    bool press=!poured && (stock==65 || stock==72 || stock==69);
    bool folded=roof && !poured && stock!=68;
    // A casing is built in lifts well above the scale of its individual
    // sheets. The milling below disappears first. Keep replacement runs,
    // contact shadows and accumulated runoff at flight distance. Work in
    // the survey frame so adjacent buildings never start at the same stain.
    vec2 broad=vec2(max(extent.x,extent.y),min(extent.x,extent.y));
    float resolved=(1.-smoothstep(2.75,7.5,px))*smoothstep(7.,24.,broad.x)*smoothstep(2.,6.,broad.y);
    if(resolved>0.){
      vec2 rim=max(vec2(0.),min(mm,extent-mm));
      float crossM=dot(siteP.xz,vec2(siteN.z,-siteN.x))/max(.01,length(siteN.xz));
      vec2 chart=roof||soffit ? siteP.xz+siteP.y*vec2(.62,.32) :
        vec2(crossM,siteP.y)+siteP.xz*.057;
      float cloud=lumenPick(chart*vec2(.033,.051)+chart.yx*vec2(-.009,.005));
      vec2 rate=soffit?vec2(.062,.178):roof?vec2(.133,.053):
        arid?vec2(.147,.047):frozen?vec2(.252,.069):vec2(.218,.028);
      float veil=lumenPick(chart*rate+.49*cloud);
      veil=mix(veil,cloud,smoothstep(.19,.86,max(sampleM.x*rate.x,sampleM.y*rate.y)));
      // Keep the collecting lip against the actual perimeter. Water runs
      // down from the head; only resident silt reaches an overhead return.
      float head=soffit||roof?min(rim.x,rim.y):extent.y-mm.y;
      float bleed=1.-smoothstep(.13,2.4+8.3*veil+px,head);
      vec2 toe=(1.-smoothstep(vec2(.018),vec2(1.18)+.78*sampleM,rim))*min(vec2(1.),1.74/sampleM);
      float lip=max(toe.x,toe.y);
      float seam=0.,repair=0.,shoulder=0.,drainage=0.;
      if(!roof){
        // A deep underside has separate service covers. On vertical
        // faces, cast lifts and replaceable folded jackets age differently.
        vec2 pitch=soffit?vec2(9.75,18.6):poured?vec2(23.7,10.44):
          press?vec2(11.8,20.4):vec2(15.8,14.45);
        vec2 course=mm/pitch;
        if(poured||soffit)course.x+=.5*mod(floor(course.y),2.);
        vec2 jointM=(fract(course+.5)-.5)*pitch;
        vec2 line=abs(jointM);
        vec2 shadow=(1.-smoothstep(vec2(.036),vec2(.24)+.68*sampleM,line))*min(vec2(1.),.42/sampleM);
        float clear=1.-smoothstep(.11,.42,max(sampleM.x/pitch.x,sampleM.y/pitch.y));
        seam=max(shadow.x,shadow.y)*clear;
        float casting=lumenHash(floor(course)+vec2(float(stock),family)*5.61);
        repair=(casting-.5)*clear*(poured?.113:.208);
        if(!soffit && (press||poured) && px<1.8 && clear>0.){
          // A 70 mm seal between two 175 mm returns, recessed 30 mm in
          // folded stock or 10 mm in concrete. Integrate the signed slope
          // over each axis of the pixel. Opposing shoulders cancel at range.
          float relief=clear*(1.-smoothstep(.48,1.8,px));
          vec2 halfM=max(vec2(.028),sampleM*.5);
          vec2 profile=(clamp(abs(jointM-halfM),.035,.21)-
                        clamp(abs(jointM+halfM),.035,.21))/(2.*halfM);
          vec2 tilt=profile*(resolved*relief*(press?.17:.056))/axes;
          bump+=ca*tilt.x+cb*tilt.y;
          if(press)shoulder=.13*seam*relief*max(abs(profile.x),abs(profile.y));

          // Water leaves the joint in the course ABOVE. A staggered pour
          // drains onto the centre of the next lift. The uppermost course
          // collects at the real header, with a second path at the jamb.
          float drop=min(head,(1.-fract(course.y))*pitch.y);
          float outlet=min(rim.x,poured?.5*pitch.x-line.x:line.x);
          float width=.19+.54*veil;
          float runnel=(1.-smoothstep(0.,width+.55*sampleM.x,outlet))*min(1.,width/sampleM.x);
          float reach=1.-smoothstep(.035,2.2+5.7*casting,drop);
          float feed=smoothstep(.32,.71,.56*casting+.35*(1.-cloud)+.09*bleed);
          drainage=relief*(.29*feed*reach*runnel*min(1.,.97/sampleM.y)-.105*(veil-.5));
        }
      }
      float runoff=smoothstep(.42,.865,.39*cloud+.61*veil+.19*bleed+.18*lip+.16*seam+drainage);
      float wash=resolved*runoff;
      vec3 deposit=soffit?vec3(.119,.115,.106):arid?vec3(.264,.121,.064):
        frozen?vec3(.293,.353,.417):vec3(.061,.074,.062);
      float residue=soffit?.23:arid?.228:frozen?.173:.152;
      float dark=soffit?.097:arid?.24:frozen?.21:.35;
      albedo*=1.+resolved*(repair+.211*(cloud-.5)+.173*(veil-.5)-.31*lip-.36*seam+shoulder);
      albedo=mix(albedo,deposit,wash*residue)*(1.-wash*dark);
      rough=clamp(rough+resolved*(.39*repair+.091*seam)+wash*(soffit||arid?.116:frozen?.069:-.185),.084,.975);
      metal*=1.-.38*wash;
      ao*=1.-resolved*(.16*lip+.13*seam);
    }
    // Roof membranes have physical drains and movement joints. A second
    // screen of "tiles" even a few metres apart obliterates those features.
    // Runoff follows the long fall of the roof. Sediment collects in laps,
    // recedes from hotter exposed patches, and breaks up at aggregate scale.
    if (roof && (poured || stock==68) && px<2.4) {
      vec2 r=extent.x>extent.y?mm:mm.yx;
      vec2 fall=vec2(max(extent.x,extent.y),min(extent.x,extent.y));
      vec2 edge=min(r,fall-r);
      float fillet=min(edge.x,edge.y);
      float wide=1.-smoothstep(.21,1.17,max(sampleM.x,sampleM.y));
      vec2 planeP=lumenP.xz+vec2(.82,.35)*lumenP.y;
      float cloud=lumenPick(planeP*vec2(.089,.13));
      float fine=lumenPick(planeP*vec2(.33,.26)+.61*cloud);
      float streak=lumenPick(vec2(.155,.91)*r+cloud*.32);
      float trace=clamp(.39*cloud+.24*fine+.17*streak+.2*skin.height,0.,1.);
      float toe=1.-smoothstep(.0,.31+.66*fine+px,fillet);
      float tide=smoothstep(.43,.86,trace+.19*toe);
      vec3 silt=arid?vec3(.25,.12,.054):frozen?vec3(.239,.294,.344):vec3(.059,.068,.046);
      float wet=(frozen?.28:arid?.19:.81)*smoothstep(.49,.72,trace+.08*toe);
      float scaleM=1.-smoothstep(.53,2.4,px);
      albedo=mix(albedo,silt,(arid?.32:.19)*tide*scaleM);
      albedo*=1.+scaleM*(.153*(cloud-.5)+wide*(.093*(fine-.5)+.067*(streak-.5)-.104*toe)-.145*wet);
      rough=clamp(rough+scaleM*(.183*(trace-.5)-.31*wet),.19,.95);
      ao*=1.-.072*toe*wide;
    }else if(!soffit && px<.68){
      // Folded sheets have longitudinal ribs. Poured walls only show sparse
      // formwork lifts. Filter small joints out before the eye can read a grid.
      vec2 target=roof ? vec2(.83,12.4) :
         poured ? vec2(7.21,3.48) : press ? vec2(2.36,5.1):vec2(3.16,2.89);
      vec2 count=max(vec2(1.),floor(extent/target+.5));
      vec2 pitch=extent/count, cell=mm/pitch;
      float row=floor(cell.y);
      if ((poured || stock==64) && count.x>1.5)cell.x+=mod(row,2.)*(roof?.5:.25);
      vec2 id=floor(cell), f=fract(cell), rim=max(vec2(0.),min(mm,extent-mm));
      vec2 edge=min(min(f,1.-f)*pitch,rim);
      vec2 halfWidth=folded?vec2(.012,.005):poured?vec2(.004,.006):vec2(.007,.011);
      vec2 retain=1.-smoothstep(vec2(.034),vec2(.28),sampleM);
      if (folded) retain.y*=.21;
      if (poured) retain.x*=.15;
      vec2 coverage=clamp((halfWidth-edge)/sampleM+.5,0.,1.)*
        min(vec2(1.),2.*halfWidth/sampleM)*retain;
      vec2 falloff=1.-smoothstep(vec2(.008),vec2(.034)+sampleM*.5,edge);
      vec2 direction=sign(.5-f);
      float joint=max(coverage.x,coverage.y);
      float reveal=max(falloff.x*retain.x,falloff.y*retain.y);
      float keep=1.-smoothstep(.21,.68,px);
      float grain=lumenHash(id+floor(extent*.87)+family*41.);
      // Replaced sheets retain their own mill shade and specular response.
      // A narrow raised seam on the pan roof. A recess in stone or tile.
      float draw=retain.x*retain.y;
      float millShade=(grain-.5)*(poured?.069:.108)*draw;
      vec2 slope=(falloff-coverage)*direction*retain;
      slope*=folded?vec2(.78,-.37):vec2(-.47);
      float close=1.-smoothstep(.026,.245,max(sampleM.x,sampleM.y));
      if(close>0.) {
        vec2 r=abs(edge-(poured?vec2(.32,.23):vec2(.091,.124)));
        float d=length(r);
        float pin=1.-smoothstep(.016,.034+px*.6,d);
        float washer=1.-smoothstep(.026,.051+px*.6,d);
        float pull=(poured?-.46:.31)*pin-.38*washer;
        millShade+=pull*close;
        slope+=direction*close*(pin-washer)*.42;
      }
      // Wash follows gravity down the joints. Felt laps hold water and
      // dust on the lee side. Keep the broad patch visible at flight scale.
      vec2 soil=roof ? lumenP.xz : vec2(dot(lumenP,ca/extent.x),lumenP.y);
      float wash=lumenPick(soil*(roof?vec2(.47,.22):vec2(1.39,.127))+n.z*.93);
      float weather=clamp(.67*wash+.33*skin.height,0.,1.);
      float dam=1.-smoothstep(.03,.82+sampleM.y,rim.y);
      float trace=smoothstep(.38,.84,weather+.21*reveal+.16*dam);
      float filth=trace*(arid?.45:frozen?.29:.40)*keep;
      vec3 dirt=arid?vec3(.28,.154,.082):frozen?vec3(.23,.27,.29):vec3(.065,.068,.049);
      albedo*=max(.21,1.+millShade-.38*joint-.091*reveal-.125*dam*keep);
      albedo=mix(albedo,dirt,filth*(.34+.29*dam));
      albedo*=1.-filth*(frozen?.24:.56);
      ao*=1.-.26*joint-.082*reveal;
      rough=clamp(rough+.13*trace*keep+.163*joint+.36*millShade,.1,.98);
      metal*=1.-.54*filth;
      bump+=ca*(slope.x/extent.x)+cb*(slope.y/extent.y);
    }
  }
}
${arcadePatina}
${courtFinish}
#endif
`
