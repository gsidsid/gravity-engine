import { headReturn } from './headReturn'

// Existing six-lane heads only. The dedicated negative span and positive
// width range leave all deck, vehicle, tower base and sign charts alone.
export const headFinish=String.raw`
#if !defined(MOTOR_TRACTION) && !defined(CITY_SHAPES)
if(fitted.x>215.54&&fitted.x<227.46&&fitted.y> -124.&&fitted.y< -100.&&pixel<.089){
  float hpId=floor(fitted.x+.5);
  float regionId=floor((hpId-216.)*.25);
  float part=hpId-216.-4.*regionId;
  bool polar=regionId==1.,ore=regionId==2.;
  float u=112.+fitted.y,v=(fitted.x-hpId)*3.125;
  if(part==3.&&stock==70){
    // A split stamped support behind the same continuous protective
    // optic. The dark rebates, silvered bowls and internal ribs affect
    // its appearance only. Day glass bypasses this block entirely.
    float row=floor(.5-u/3.);
    vec2 span=vec2(.762*((ore?2.568:polar?2.322:2.484)+(row>1.5?.619:0.)),
                   .724*(row<.5?1.393:row<1.5?1.69:2.02));
    vec2 uv=.5+.5*vec2(v,u+3.*row);
    vec2 count=ore?vec2(4.,1.):polar?vec2(2.,2.):vec2(3.,2.);
    vec2 cell=fract(uv*count)-.5;
    vec2 outer=(.5-abs(uv-.5))*span;
    vec2 inset=(.5-abs(cell))*span/count;
    float aa=clamp(.59*pixel,.001,.048);
    float frame=min(outer.x,outer.y);
    // Filleted aperture corners under the gasket, measured in metres.
    vec2 radius=vec2(.059)-inset;
    float rim=.059-length(max(radius,vec2(0.)))-min(max(radius.x,radius.y),0.);
    float lip=min(rim,frame-.022);
    float seal=smoothstep(.009-aa,.018+aa,lip);
    float well=smoothstep(.018-aa,.041+aa,lip);
    float edgeTint=1.-smoothstep(.034,.123+aa,lip);
    float x=(ore?cell.y:cell.x)*(ore?12.:polar?9.:6.);
    float pitch=abs(fract(x+.5)-.5);
    float ribs=(1.-smoothstep(.007,.032,pixel))*(1.-smoothstep(.031,.146+aa*3.,pitch));
    float focus=1.-smoothstep(.28,.53,length(cell*vec2(.93,1.)));
    // A restrained peak in the hot centre compensates for the area
    // occupied by the dark seam. Fade to the measured emitter when a
    // rib or seam ceases to span more than a pixel on the road.
    float clarity=1.-smoothstep(.026,.083,pixel);
    float bulb=(.98+.37*focus)*(1.-.736*ribs)*(1.-.47*edgeTint);
    float profile=.003+.037*seal+well*bulb;
    glow*=mix(1.,profile,clarity);
    float border=clarity*(1.-well);
    albedo=mix(albedo,vec3(.025,.029,.03)+.083*seal,border);
    rough=mix(rough,.315,border);
    metal=mix(metal,.574,border);
    ao*=1.-.37*border;
  }else if(part<=2.&&pixel<.057){
    float h=(lumenP.y>12.?18.93:8.91)-lumenP.y;
    float side=lumenP.x<0.?-1.:1.;
    float s=abs(u),xx=abs(lumenP.x);
    float nearFace=1.-smoothstep(.013,.057,pixel);
    float chip=1.-smoothstep(.0014,.012,pixel);
    float aa=max(pixel,.0012);
    float facing=abs(n.x);
    // Stable exposure per mounted face. Drawing coordinates keep
    // seams exactly on the clips even with nonuniform instance scale.
    float seed=lumenPick(siteP.xz*.085+siteP.y*.159);
    vec2 coord=onTop?vec2(lumenP.x,u):vec2(facing>.68?u:lumenP.x,h);
    float pad=lumenPick(coord*vec2(3.81,2.115)+vec2(.631,3.422)*seed);
    float damp=lumenPick(coord*vec2(27.15,3.87)+vec2(seed,.273*pad));
    float oxide=lumenPick(coord*vec2(73.51,19.37)+damp*.21);
    float flake=smoothstep(.28,.814,.73*oxide+.27*pad);
    float flow=smoothstep(.278,.812,.61*damp+.26*pad+.13*flake);
    float fold=smoothstep(.861,.998,abs(v));
    float scuff=fold*(.22+.719*flake);
    float trough=0.,leach=0.,printLine=0.,bite=0.,stepEdge=0.;
    // Four rain straps on the channel, insulated cover hooks on
    // Frost, pin plates at alternate nodes of the ore belt truss.
    if(part==0.){
      float anchor=polar?1.893+2.416*clamp(floor((s-1.893)/2.416+.5),0.,3.):
                   ore?1.904+1.882*clamp(floor((s-1.904)/1.882+.5),0.,4.):
                   s<2.753?1.328:s<6.037?4.178:s<9.29?7.896:10.684;
      float gap=s-anchor;
      float down=h-(polar?.645:ore?.339:1.03);
      float across=abs(gap);
      float halfClip=polar?.119:ore?.1585:.084;
      float footprint=1.-smoothstep(halfClip,halfClip+.069+aa,across);
      float fall=smoothstep(-.08,.035,down)*(1.-smoothstep(.11,polar?.476:.562,down));
      float streak=1.-smoothstep(.017,.074+aa,abs(across-halfClip+.033*(damp-.372)));
      float pressure=1.-smoothstep(.085,.271,abs(down));
      float margin=across-halfClip;
      trough=footprint*pressure*.694;
      leach=(.56*footprint+.791*streak)*fall;
      // The folded returns are secured with a shallow jog just
      // downstream of a clamp. The visible short polished edge is on
      // its leading side. It does not continue over the end casting.
      float lap=gap-halfClip-.031;
      if(abs(lap)<.124&&facing>.62&&s<10.92){
        float wide=1.-smoothstep(.01,.056,aa);
        float recess=1.-smoothstep(.003,.011+aa,abs(lap));
        stepEdge=sign(lap)*recess*wide;
        trough+=.917*recess*wide;
        printLine+=wide*(1.-smoothstep(.002,.009+aa,abs(lap-.016)));
      }
      if(s>10.985){
        // Salt and abrasive dust gather behind the pressed outer cap.
        float end=s-(polar?11.1635:ore?11.2255:11.129);
        float darkLine=1.-smoothstep(.006,.127+aa,abs(end));
        trough+=.722*darkLine;
        leach+=.286*darkLine+.146*flow;
        scuff+=smoothstep(.117,.299,end)*(.187+.571*fold)*flake;
      }
    }else if(part==1.){
      // Washer marks and oxidised runs from the pressure inlet,
      // defroster clasps or rain-belt shaft. Never on a lamp lens.
      vec2 p=vec2(u*side,h);
      vec2 q=polar?vec2(abs(p.x)-.611,p.y-.754):
             ore?vec2(p.x-.686,p.y-(p.y>1.267?1.385:1.149)):
                 vec2(p.x-.537,p.y-1.047);
      float r=polar?.056:ore?.064:.283;
      float rim=length(q)-r;
      float outer=1.-smoothstep(.006,.098+aa,abs(rim));
      float cut=1.-smoothstep(.002,.018+aa,abs(rim-.008));
      float tail=smoothstep(-.006,.062,q.y)*(1.-smoothstep(.117,.484,q.y));
      float drip=1.-smoothstep(.013,.074+aa,abs(abs(q.x)-r+.026*(damp-.5)));
      float face=smoothstep(.814,1.098,xx)*smoothstep(.56,.934,facing);
      trough=.74*face*outer;
      leach=face*(.44*outer+.974*tail*drip);
      printLine=face*(.59*cut+.157*tail*drip);
      float edgeDistance=polar?abs(abs(p.x)-.799):ore?abs(p.x+.327):abs(p.x+.417);
      leach+=face*(1.-smoothstep(.021,.193,edgeDistance))*.214;
    }else{
      // Compression print at the retaining rails. Abrasion migrates
      // outwards from the head clip into its sacrificial rim.
      float inset=s<4.?2.48:s<8.?6.135:9.987;
      float depth=s<4.?1.393:s<8.?1.69:2.02;
      float lip=abs(s-inset);
      float rise=(lumenP.y>12.?2.559:2.208)-h;
      float mount=polar?.361:ore?.233:.288;
      float keeper=1.-smoothstep(.014,.076+aa,abs(lip-depth*.427));
      float seal=1.-smoothstep(.009,.093+aa,abs(rise-mount));
      float bed=1.-smoothstep(.051,.226+aa,rise);
      float close=1.-smoothstep(.01,.128+aa,abs(rise-(mount-.053)));
      trough=.674*seal+.21*bed;
      bite=.71*keeper*bed+.342*close;
      leach=(.213*flow+.282*keeper)*smoothstep(-.047,.048,rise);
    }
    float raw=stock==65||stock==66?.96:stock==74?.036:.637;
    float smear=clamp(.11+.29*pad+.14*flow+.64*leach+.32*trough,0.,1.);
    float rust=clamp((.231*flow+.508*leach+.133*trough)*(.342+.776*flake),0.,1.);
    float rub=clamp(scuff+.56*printLine+.38*bite,0.,1.);
    float polish=rub*raw;
    vec3 deposit=polar?vec3(.197,.185,.159):ore?vec3(.176,.065,.022):vec3(.087,.061,.041);
    vec3 finishTone=albedo*(1.075+.214*(pad-.5)+.21*(damp-.5)+.163*chip*(oxide-.5)-.484*smear);
    finishTone=mix(finishTone,deposit,.529*rust);
    finishTone+=vec3(.122,.135,.147)*(polish+.16*bite);
    finishTone*=1.-.34*clamp(trough,0.,1.);
    albedo=mix(albedo,max(vec3(.001),finishTone),nearFace);
    ao*=1.-nearFace*clamp(.565*trough+.139*smear,0.,.627);
    rough=mix(rough,clamp(rough+.242*smear+.102*rust-.417*polish-.174*printLine,.132,.947),nearFace);
    metal=mix(metal,clamp(mix(metal,.927,polish)*(1.-.628*rust-.202*smear),0.,1.),nearFace);
    float rake=.214*stepEdge*sign(u)+.058*chip*(oxide-.5);
    float shear=.106*scuff*sign(v)+.058*chip*(damp-.5);
    vec3 slope=onTop?vec3(shear,0.,rake):facing>.68?vec3(0.,shear,rake):vec3(rake,shear,0.);
    bump+=(slope-n*dot(n,slope))*nearFace;
  }
}
#endif
${headReturn}
`
