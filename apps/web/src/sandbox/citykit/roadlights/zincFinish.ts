import { headFinish } from './headFinish'

// Close steelwork on the six-lane carriageway only. The chart names
// the actual piece and follows any stretching of its instance. Work on
// the material before dust deposition. A witness line is passive paint.
export const zincFinish=String.raw`
#if !defined(MOTOR_TRACTION) && !defined(CITY_SHAPES)
if(fitted.x>191.55&&fitted.x<215.45&&fitted.y< -44.&&fitted.y> -84.&&pixel<.047){
  float nameplate=floor(fitted.x+.5);
  float climate=floor((nameplate-192.)*.125);
  float part=nameplate-192.-climate*8.;
  bool snow=climate==1.,sand=climate==2.;
  float u=64.+fitted.y,v=(fitted.x-nameplate)*3.125;
  float rangeFade=1.-smoothstep(.013,.047,pixel);
  float fine=1.-smoothstep(.0016,.011,pixel);
  float exposure=lumenPick(siteP.xz*.196+vec2(.13,.739)*siteP.y);
  float wet=snow?.87:sand?.58:1.;
  vec2 offset=vec2(.317*part-.28*n.z,.11*float(stock)+.96*n.x);
  float sheet=lumenPick(p*vec2(7.1,4.6)+exposure*.29+offset);
  float rain=lumenPick(p*vec2(69.3,5.7)+sheet*.61+offset);
  // Only wetted areas carry long wash lines. The drier patches
  // and upper flats have a shorter, broken grain.
  float bloom=lumenPick(mat2(22.2,8.73,-9.13,27.2)*p+sheet*.93+offset);
  float streaks=onTop?.14:.204+.512*smoothstep(.288,.734,sheet);
  float drip=mix(bloom,rain,streaks);
  float dirt=0.,rust=0.,rub=0.,paintMark=0.,indent=0.;
  vec3 mark=sand?vec3(.61,.54,.315):snow?vec3(.737,.252,.037):vec3(.751,.455,.069);
  vec2 slope=vec2(0.);
  float join=0.,flash=0.;

  // Dull patches in the zinc bath are interrupted by small groups
  // of differently oriented crystals. Retain the substrate texture,
  // the original plate colour and the broad rolled grain.
  float fleck=skin.height-.5;
  if(pixel<.0066){
    // The spangle has a diffuse core and a narrower reflective
    // edge. Disturb the crystal fronts and filter out distant cells.
    vec2 q=mat2(.84,.532,-.532,.84)*p*vec2(151.,184.)+vec2(bloom,rain)*2.26;
    float crystal=lumenPick(q+offset);
    float spangle=mix(crystal,smoothstep(.381,.593,crystal),.41)-.5;
    float polish=stock==65?.817:stock==66?.646:.275;
    fleck+=spangle*polish*(1.-smoothstep(.0011,.0066,pixel));
  }
  float oxide=smoothstep(.473,.732,drip*.39+sheet*.29+skin.height*.32);
  float bare=smoothstep(.22,.74,.24*sheet+.57*drip+.19*skin.height);
  float sparkle=fleck*.518+(drip-.5)*.124+(exposure-.5)*.237;

  if(part>=5.){
    // The polygonal head has a rolled edge, a dark forming annulus,
    // a die impression and a thin, sometimes broken torque stripe.
    vec2 q=vec2(u,v);
    float r=length(q);
    float hex=max(abs(q.x)*1.1547,abs(q.y)+abs(q.x)*.57735);
    float rim=part==5.?hex:r;
    vec2 radial=q/max(r,.016);
    float aa=clamp(pixel*31.,.011,.32);
    float lip=smoothstep(.69-aa,.91+aa,rim);
    float seat=1.-smoothstep(.015,.069+aa,abs(rim-.704));
    float centre=1.-smoothstep(.052,.145+aa,r);
    float arc=1.-smoothstep(.009,.061+aa,abs(r-.29));
    // Bolt tool marks follow individual tightening angles. The
    // short witness strokes are confined to signed-off fasteners.
    float angle=dot(p-.032*q,vec2(7.73,14.95))+exposure*12.6;
    vec2 axis=vec2(cos(angle),sin(angle));
    vec2 rotated=mat2(axis.x,axis.y,-axis.y,axis.x)*q;
    float score=arc*smoothstep(.05,.17,abs(rotated.y+.297*rotated.x));
    join=.54*seat+.722*centre+.51*score;
    indent=(centre+.63*score)*fine;
    slope+=radial*(.42*lip-.113*centre-.135*seat)*(.44+.56*fine);
    float checkLine=abs(rotated.x+.176*rotated.y-.096);
    float witness=(1.-smoothstep(.044,.115+aa,checkLine))*smoothstep(.12,.42,rotated.y);
    paintMark=witness*(.79+.21*bare)*smoothstep(-.139,.272,2.*axis.x*axis.y);
    float nick=smoothstep(.695,.842,abs(rotated.x-.156*rotated.y));
    rub=lip*(.51+.419*bare+.275*nick)+.142*bare;
    flash=lip*(.51+.35*bare+.26*nick);
    dirt=.156+.345*(1.-bare)+.18*seat;
    rust=oxide*(.32+.499*seat);
  }else{
    float y=lumenP.y,z=abs(lumenP.z);
    float sx=sign(lumenP.z);
    float border=abs(v);
    float crown=smoothstep(.795,.993,border);
    float grit=smoothstep(.075,.4,exposure+.23*sheet);
    float wipe=0.;
    // The coordinates below are the axes of the bolts and pivots
    // on the authored flanges, not a screen-space screw pattern.
    vec2 delta=vec2(2.);
    float radius=.033;
    float run=.278;
    float bite=0.;
    if(part<.5){
      float width=sand?.569:snow?.423:.458;
      float cheek=sand?.818:snow?.567:.681;
      float head=sand?2.684:snow?2.841:2.728;
      float axis=.5*(head+1.631);
      vec2 door=vec2(u*sx,y-axis);
      if(abs(u)>width){
        float pin=y<1.934?1.696:y<2.313?2.235:2.388;
        delta=vec2(abs(u)-cheek,y-pin);
        radius=.044;
        run=.392;
        float chafe=abs(abs(u)-cheek);
        float path=abs(chafe-(sand?.118:snow?.171:.145));
        bite=1.-smoothstep(.003,.018+pixel,path);
        join+=.62*(1.-smoothstep(.0,.051,path));
      }else{
        bool latch=door.x>=0.;
        vec2 bearing=latch?vec2(width-.144,-.097):vec2(.045-width,door.y>.0?.249:-.296);
        delta=door-bearing;
        radius=latch?.039:.028;
        run=latch?.327:.202;
        float rim=min(width-.031-abs(u),.5*(head-1.694)-abs(door.y));
        float flange=abs(rim);
        join=.382*(1.-smoothstep(.0,.064,flange));
        bite=1.-smoothstep(.002,.011+pixel,abs(rim-.012));
        float pull=length((delta+vec2(.0,.107))*vec2(1.,.541));
        if(latch)wipe=(1.-smoothstep(.026,.125,pull))*(.37+.63*bare);
        float line=head-y;
        dirt+=.476*(1.-smoothstep(.015,.18,line))*(.32+drip);
        // Sand catches in the inner concentric seal and at the six
        // transverse dogs. A service wrench has polished the outer land.
        if(sand&&n.z*sx>.97){
          vec2 disc=door-vec2(-.149,.119);
          float r=length(disc);
          if(r<.279){
            vec2 pin=abs(disc.x)>.1425?vec2(.19,0.):vec2(.095,.16454483);
            delta=disc-sign(disc)*pin;
            radius=.021;
            run=.096;
            join+=.513*(1.-smoothstep(.0,.034,abs(r-.151)));
            bite+=.73*(1.-smoothstep(.0,.016+pixel,abs(r-.208)));
            wipe+=.21*(1.-smoothstep(.008,.054,abs(r-.172)))*bare;
            dirt+=.265*(1.-smoothstep(.002,.064,abs(r-.23)));
          }
        }
        // Small hand-drawn grease-pencil inspection tick, with a
        // trailing registration line below the intake/service door.
        vec2 chalk=door-vec2(.071,-.5*(head-1.631)+.104);
        if(abs(chalk.x)<.135&&abs(chalk.y)<.068&&n.z*sx>.76){
          float h=chalk.y+.004*(drip-.5);
          float a=abs(h-.698*abs(chalk.x+.016)+.017);
          float b=abs(h-.095*chalk.x+.027);
          float tick=min(max(a,abs(chalk.x+.012)-.051),max(b,abs(chalk.x-.031)-.078));
          if(sand){
            float ringCut=abs(length(vec2(chalk.x+.037,h*.88))-.022);
            float dash=max(abs(chalk.x-.021)-.036,abs(h-.234*chalk.x));
            tick=min(ringCut,dash);
          }else if(snow){
            float checkA=abs(h-.971*abs(chalk.x+.036)+.029);
            float checkB=abs(h-.697*abs(chalk.x-.013)+.021);
            tick=min(max(checkA,abs(chalk.x+.032)-.031),max(checkB,abs(chalk.x-.026)-.036));
          }
          paintMark=(1.-smoothstep(.001,.004+pixel,tick))*(.246+.517*bare)*fine;
          mark=vec3(.732,.696,.55);
        }
      }
      dirt+=.198*(1.-smoothstep(1.557,1.971,y));
    }else if(part<1.5){
      // The base trap, edge of the grout and the seat of the nuts
      // are continuously wetted. Rust follows the hold-down axis.
      delta=vec2(abs(u)-1.101,y-1.177);
      radius=.062;
      run=.172;
      float fold=min(abs(y-1.18),abs(y-1.451));
      join=.446*(1.-smoothstep(.0,.093,fold));
      float joint=abs(abs(u)-(sand?.919:snow?.745:.811));
      dirt+=.269*(1.-smoothstep(.01,.133,joint))+.182*(1.-smoothstep(1.112,1.372,y));
      // The inboard lug sits between two vertical ribs. A wiped
      // border and punched inspection arc share the plate datum,
      // clear of the two existing retaining screws and stamped margin.
      if(abs(u)<.178&&abs(y-1.318)<.082&&z>.102&&n.z*sx>.84){
        vec2 gauge=vec2(u*sx,y-1.318);
        delta=vec2(abs(u)-.142,y-1.303);
        radius=.028;
        float cut=min(.1745-abs(u),.064-abs(gauge.y));
        float key=length(gauge-vec2(.062,.002));
        float rim=1.-smoothstep(.001,.0042+pixel,abs(cut-.009));
        float punch=1.-smoothstep(.001,.004+pixel,abs(key-.035));
        float indexCut=max(abs(gauge.y+.023),abs(gauge.x+.038)-.061);
        float slot=1.-smoothstep(.001,.004+pixel,indexCut);
        wipe=.82*(rim+.32*bare)*fine;
        indent+=(punch+.54*slot)*fine;
        join+=(.57*punch+.73*slot)*fine;
        float witness=abs(gauge.x-.064+gauge.y*.419);
        paintMark=(1.-smoothstep(.002,.007+pixel,witness))*
          (1.-smoothstep(.03,.04,key))*(.41+.42*bare)*fine;
      }
      if(onTop&&y<1.22){
        float foot=length(vec2(abs(u)-1.101,z-.119));
        join+=.652*(1.-smoothstep(.075,.121,foot));
        rust+=.53*(1.-smoothstep(.079,.121,foot))*(.328+.672*oxide);
      }
    }else if(part<3.5){
      // Both faces of the crush rail. Locate the through attachment
      // first. A lap or retaining dog supersedes it on the same web.
      float station=u-4.*floor(u*.25+.5);
      float side=abs(station);
      if(part<2.5){
        float pin=y>.932?1.077:y>.664?.75:.578;
        float shiftX=pin>1.?u-8.*floor(u*.125+.5):station;
        delta=vec2(shiftX,y-pin);
        float lap=u-sign(u)*(abs(u)<11.143?7.143:15.143);
        if(abs(lap)<.201&&abs(u)>6.8&&y<.924){
          delta=vec2(lap-(y>.663?.054:-.054),y-(y>.663?(sand?.877:.751):(sand?.54:.56)));
          radius=.023;
          join=.345*(1.-smoothstep(.004,.07,abs(lap)));
        }else if(pin>1.&&abs(shiftX)>.131&&abs(shiftX)<.384){
          delta=vec2(abs(shiftX)-(snow?.274:sand?.208:.248),y-1.143);
          radius=.022;
        }else if(y<.844&&y>.508&&abs(abs(u)-9.)<.663){
          delta=vec2(abs(abs(u)-9.)-(snow?.547:sand?.401:.473),y-.672);
          radius=.02;
        }
        // Wiped ridge of a folded section, with long tyre transfer
        // and short exposed scratches in its wake. No new stripes.
        float ridge=abs(y-(sand?.612:snow?.588:.64));
        float rubBand=1.-smoothstep(.023,.142,ridge);
        float streak=lumenPick(vec2(u*1.49,y*148.+.65*sheet));
        wipe=rubBand*smoothstep(.536,.882,streak)*fine;
        dirt+=.27*rubBand*bare+.196*(1.-smoothstep(.215,.543,y));
        bite+=.49*wipe;
      }else{
        delta=vec2(station,y-.52);
        radius=.043;
        if(snow){
          float brace=abs(u-12.*floor(u/12.+.5))-1.147;
          if(abs(brace)<.302&&y>.38)delta=vec2(brace,y-.692);
        }else if(sand){
          float shield=abs(4.*floor(u*.25)+2.);
          if(y>.674&&(shield==14.||shield==6.))delta=vec2(side-.269,y-.786);
        }else{
          if(y>.595){
            float span=abs(4.*floor(u*.25)+2.);
            float guide=span==6.||span==14.?.734:.661;
            delta=vec2(side-.309,y-guide);
          }
        }
        dirt+=.246*(1.-smoothstep(.056,.285,side));
        join+=.315*(1.-smoothstep(.0,.085,abs(y-1.164)));
      }
      // The two independent straps on a handrail joint have
      // different widths and fastening pitches.
      if(y>1.145){
        float seam=u-(u<0.?(u< -9.?-12.61:-5.17):(u<9.?5.36:13.28));
        float strap=part<2.5?(snow?.496:sand?.338:.414):(snow?.478:sand?.372:.394);
        if(abs(seam)<.35){
          float cut=abs(abs(seam)-strap*.5);
          delta=vec2(abs(seam)-strap*(part<2.5?.291:.317),y-(part<2.5?1.245:1.269));
          radius=.028;
          join+=.461*(1.-smoothstep(.008,.042,cut));
          bite+=.703*(1.-smoothstep(.003,.013+pixel,cut));
        }
      }
      // Shadow of the top shoe and the drip at the lower return.
      float top=abs(y-1.085);
      dirt+=(1.-smoothstep(.0,.166,top))*(.26+.27*drip);
      float drum=abs(y-.408);
      dirt+=.19*(1.-smoothstep(.0,.098,drum));
      run=snow?.223:sand?.174:.355;
    }else{
      // The drain seals follow the individual lid joints. This is
      // intentionally non-periodic, as are the castings themselves.
      vec4 left=sand?vec4(-16.3,-11.21,-7.09,-1.71):
        snow?vec4(-14.96,-10.44,-6.06,-2.49):vec4(-15.33,-10.78,-5.98,-1.38);
      vec4 right=sand?vec4(3.51,6.94,11.29,15.4):
        snow?vec4(2.01,6.51,10.21,14.68):vec4(3.84,8.64,13.94,99.);
      vec4 span=min(abs(u-left),abs(u-right));
      float gap=min(min(span.x,span.y),min(span.z,span.w));
      float anchor=y>.61?.689:.531;
      delta=vec2(gap,y-anchor);
      radius=y>.61?.021:.025;
      run=snow?.268:sand?.159:.329;
      float sill=abs(y-.486);
      float line=abs(y-.944);
      float recess=1.-smoothstep(.007,.133,min(sill,line));
      float drain=1.-smoothstep(.093,.278,gap);
      join=.308*drain+.384*recess;
      dirt+=drain*(.18+.677*drip)+.34*recess;
      dirt+=(.15+.492*drip)*(1.-smoothstep(.112,.374,y));
      if(onTop)wipe=.625*bare*smoothstep(.099,.233,z);
      bite=.342*(1.-smoothstep(.006,.026+pixel,abs(gap-.089)));
      // The two mill edges are either side of the 74 mm road seal.
      // Keep both sides uninterrupted across the height of the bed.
      float motion=abs(u+17.85);
      float railEdge=min(abs(motion-.037),abs(motion-.074));
      float land=1.-smoothstep(.002,.012+pixel,railEdge);
      join+=.45*(1.-smoothstep(.043,.135,motion));
      wipe+=.88*land*(.54+.46*bare);
      if(!onTop){
        // A real notch at the top of the removable rail catches water.
        // Dried fans run out along the ledge below it. Only the seam
        // and the drain supports carry a full vertical wash.
        float trickle=gap+(.022+.026*(1.-y))*(rain-.43);
        float cut=1.-smoothstep(.072,.248+pixel,trickle);
        float damp=smoothstep(.24,.79,rain+.196*oxide);
        float under=max(0.,.91-y);
        float trail=1.-smoothstep(.001,.044+pixel+.018*under,abs(trickle-.077));
        float returnLip=min(abs(y-.345),abs(y-.76));
        float catchment=1.-smoothstep(.008,.086+pixel,returnLip);
        float shadow=1.-smoothstep(.002,.046+pixel,abs(y-.521));
        dirt+=.398*cut*damp+.238*shadow+.314*catchment*drip;
        rust+=wet*under*(.483*trail+.241*cut)*(.376+.607*damp);
        join+=.23*catchment+.24*trail*cut;
        // A shallow slot under the sliding washer, with the bright
        // witness arc left by its last few millimetres of travel.
        if(gap<.054&&abs(y-.681)<.055){
          float r=length(vec2(gap,max(0.,abs(y-.681)-.016)));
          float guide=1.-smoothstep(.001,.006+pixel,abs(r-.019));
          float seat=1.-smoothstep(.012,.023+pixel,r);
          join+=.6*seat;
          indent+=.42*guide;
          bite+=.65*guide;
        }
        if(y<.535){
          // Rubber transfer follows the canted kick face. Slurry pools
          // at its toe. Vary actual exposure along the road so the same
          // rolled edge is never polished all the way along a viaduct.
          float scar=(y-.385)+.032*(sheet-.5)+.009*(drip-.51);
          float scrape=1.-smoothstep(.009,.048+pixel,abs(scar));
          float load=smoothstep(.28,.676,.63*exposure+.37*sheet);
          float polish=1.-smoothstep(.004,.012+pixel,abs(scar+.036));
          float runout=smoothstep(.17,.37,y)*(1.-smoothstep(.434,.51,y));
          float tyre=runout*load*(.31+.91*scrape);
          float crust=1.-smoothstep(.148,.306,y+.079*(rain-.5));
          albedo*=1.-.389*rangeFade*tyre;
          vec3 powder=snow?vec3(.202,.209,.207):sand?vec3(.164,.084,.031):vec3(.077,.069,.053);
          albedo=mix(albedo,powder,rangeFade*crust*(.034+.345*damp));
          wipe+=.688*polish*load;
          dirt+=.276*tyre+.341*crust*grit;
          slope.y+=.094*polish*sign(scar+.036)*fine;
        }
      }
    }
    // Dark compression print against a washer, first millimetres of
    // staining, and the broken capillary trail below it. Top faces
    // retain a fretted ring but do not carry vertical rain trails.
    if(!onTop&&abs(delta.x)<.173&&delta.y<.151&&delta.y> -run){
      float d=length(delta);
      float rim=d-radius;
      float seal=1.-smoothstep(-.006,.031+pixel,rim);
      float wash=1.-smoothstep(.0,.081,rim);
      join+=.591*seal;
      float t=max(-delta.y/run,0.);
      float shift=(.014+.019*t)*(rain-.43);
      float wisp=abs(delta.x+shift);
      float print=(1.-smoothstep(.005,.014+radius*(1.-t)+pixel,wisp));
      float trail=print*smoothstep(.0,.033,-delta.y)*(1.-smoothstep(.34,1.,t));
      float burn=1.-smoothstep(.003,.012+pixel,abs(rim-.006));
      rust+=(.186*seal+.298*wash+.71*trail)*(.357+.666*oxide);
      dirt+=.291*wash+.647*trail*(.341+.58*rain);
      slope+=delta/max(.012,d)*burn*.159*fine;
      bite+=burn*bare;
    }
    // Polished and nicked edges, specks of rolled-in mill scale.
    float hem=smoothstep(.904,.997,border);
    rub=wipe*.69+crown*(.22+.71*bare)+bite*bare*.863;
    flash=hem*(.26+.67*bare)+.716*wipe+.31*bite;
    dirt+=.13+.146*grit+.068*stain+.256*(1.-sheet)+oxide*.097;
    rust+=oxide*(.114+.233*crown+.142*bite);
    slope.y+=(.052*crown+.123*hem)*sign(v)*(.44+.56*fine);
    slope.x+=(.047*drip-.011)*sign(u)*bite;
    // The sun is a streak across the pressed edge, not a second
    // lamp. Subpixel hems and salt crystals must not become fully
    // polished highlights as a carriage crosses a vertical joint.
    if(part>1.5){
      float resolved=1.-smoothstep(.0019,.0094,pixel);
      float spread=.58+.42*resolved;
      flash*=spread;
      slope*=.61+.39*resolved;
      if(!onTop&&abs(n.z)>.48){
        // Cast-in sockets leave a sheltered line under the rubber.
        // Road grit is thrown up from below. The wiped top land and
        // the run-down tails use the real hood and keeper stations.
        bool middle=part>3.5;
        float c=middle?abs(u-12.*floor(u/12.+.5)):abs(abs(u)-9.);
        float limit=middle?.2045:snow?.634:sand?.488:.56;
        float foot=middle?.5675:.5475;
        float vGap=foot-y;
        float drop=1.-smoothstep(.024,.235,pixel+max(0.,vGap));
        float coverage=1.-smoothstep(limit-.024,limit+.023+pixel,c);
        float shade=coverage*(1.-smoothstep(.002,.049+pixel,abs(vGap)));
        float tail=(1.-smoothstep(.006,.041+pixel,abs(c-limit+.022*(rain-.34))))*
          smoothstep(-.025,.013,vGap)*drop;
        dirt+=.259*shade+.631*tail*(.263+.737*sheet);
        join+=.57*shade;
        rust+=tail*(sand?.479:snow?.18:.305);
      }
    }
    indent+=.31*join;
  }
  // Dry base slurries collect in the seams. Leave the chalk and
  // yellow torque paint matte, open the rubbed metal to side light.
  bool mineral=stock==74;
  float wear=clamp(rub,0.,1.);
  float loaded=clamp(dirt*(.697+.498*exposure)-.32*wear,0.,1.);
  float attack=clamp((wet*rust+.201*loaded*oxide)*(1.-.48*wear),0.,1.);
  float steel=mineral?0.:stock==65||stock==66?1.:.64;
  float exposed=min(flash,1.)*steel;
  float chalk=clamp(paintMark,0.,1.);
  float coat=1.-chalk;
  vec3 finishColour=albedo*(1.+(.34+.14*steel)*sparkle+.128*wear-.387*loaded-.241*min(1.,join));
  vec3 salts=snow?vec3(.141,.134,.109):sand?vec3(.151,.062,.026):vec3(.094,.036,.013);
  finishColour=mix(finishColour,salts,attack*.675);
  finishColour+=vec3(.145,.161,.16)*(.729*exposed+.098*wear+.061*bare*steel);
  finishColour=mix(finishColour,mark,chalk);
  albedo=mix(albedo,max(finishColour,vec3(.0017)),rangeFade);
  float tooth=rough+.202*loaded+.222*attack-.316*exposed-.21*sparkle-.077*wear;
  rough=mix(rough,clamp(mix(tooth,.748,chalk),.142,.962),rangeFade);
  metal=mix(metal,clamp(mix(metal,.9,exposed)*(1.-attack*.718-.178*loaded)*coat,0.,1.),rangeFade);
  ao*=1.-rangeFade*clamp(.412*join+.209*indent+.088*loaded,0.,.627);
  slope+=vec2(fleck+.25*(sheet-.5),.568*fleck+drip-.5)*(.061+.064*steel)*fine;
  vec3 localSlope=onTop?vec3(slope.x,0.,slope.y):w.z>w.x?vec3(slope,0.):vec3(0.,slope.y,slope.x);
  bump+=(localSlope-n*dot(n,localSlope))*rangeFade;
}
// Passive prismatic cassettes on the ordinary expressway. Local
// coordinates are measured at the mould, independent of skew and
// placement. The stainless top return is separate real geometry.
if(stock==77&&fitted.x>231.55&&fitted.x<237.45&&
    fitted.y> -141.01&&fitted.y< -138.99&&pixel<.041){
  float unitId=floor(fitted.x+.5);
  float climate=floor((unitId-232.)*.5);
  bool outboard=unitId>232.5+2.*climate;
  bool ice=climate==1.,ore=climate==2.;
  vec2 span=outboard?vec2(ice?.425:ore?.279:.351,ore?.113:.089):vec2(.311,.066);
  vec2 uv=.5+.5*vec2(fitted.y+140.,(fitted.x-unitId)*3.125);
  vec2 mould=span*uv;
  vec2 margin=min(mould,span-mould);
  float corner=min(min(margin.x,margin.y),.707*(margin.x+margin.y)-.0011);
  float aa=max(.00024,pixel*.615);
  float fade=1.-smoothstep(.009,.041,pixel);
  float lip=smoothstep(.003-aa,.003+aa,corner);
  float bevel=1.-smoothstep(.0008,.002+aa,abs(corner-.005));
  // Separately welded corner-cube strips on a common backing.
  float panels=outboard?(ice?5.:ore?3.:4.):4.;
  float seam=abs(fract(uv.x*panels+.5)-.5)*span.x/panels;
  float seal=(1.-smoothstep(.0007,.0018+aa,seam))*(1.-smoothstep(.002,.015,pixel));
  float fine=1.-smoothstep(.0008,.0047,pixel);
  vec2 slope=vec2(0.);
  float flare=0.;
  if(fine>0.){
    vec2 tile=mould/vec2(.00544,.00471);
    tile.x+=.5*mod(floor(tile.y),2.);
    vec2 prism=fract(tile)-.5;
    float ridge=max(abs(prism.x),.5*abs(prism.x)+.834*abs(prism.y));
    float wall=smoothstep(.281,.513,ridge);
    float tilt=step(abs(prism.x)*1.62,abs(prism.y));
    slope=fine*(.118+.272*wall)*mix(vec2(prism.x*2.,-.32),vec2(-.29,prism.y*2.),tilt);
    flare=fine*(.093+.292*prism.x-.416*wall);
  }
  float grime=1.-smoothstep(.002,.017+aa,mould.y);
  float top=1.-smoothstep(.001,.009+aa,margin.y);
  float tooth=1.-.441*seal-.238*grime;
  float crown=bevel*(1.-smoothstep(.003,.013,pixel));
  vec3 enamel=albedo*(1.04+flare)*tooth;
  vec3 resin=mix(vec3(.017,.019,.022),enamel,lip)+crown*vec3(.103,.086,.063);
  albedo=mix(albedo,resin,fade);
  rough=mix(rough,clamp(.337+.245*seal+.189*grime-.173*crown,.16,.74),fade);
  metal*=1.-.82*fade;
  ao*=1.-(.27*seal+.263*top+.117*grime)*fade;
  vec2 gradient=slope+vec2(sign(.5-uv.x)*seal*.088,sign(.5-uv.y)*crown*.146);
  vec3 bumpLocal=vec3(gradient,0.);
  bump+=fade*(bumpLocal-n*dot(n,bumpLocal));
}
#endif
${headFinish}
`
