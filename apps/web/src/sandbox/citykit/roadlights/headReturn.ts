// The installed capital supplies its own topocentric sun and the gain
// used for scene lamps. Only visit the span/underpass fixture chart.
// Apparent lens brightness is independent of the unit's six real sources.
export const headReturn=String.raw`
#if defined(CITY_COVER) && !defined(MOTOR_TRACTION) && !defined(CITY_SHAPES)
if(fitted.x>215.54&&fitted.x<227.46&&fitted.y> -124.&&fitted.y< -100.){
  float head=floor(fitted.x+.5);
  float belt=floor((head-216.)*.25);
  float role=head-216.-4.*belt;
  float alongBeam=112.+fitted.y;
  float transverse=(fitted.x-head)*3.125;
  bool snowHead=belt==1.,rustHead=belt==2.;
  float gainHere=max(1.,citySun.w);
  if(role==3.&&stock==70){
    // A diffuser over a wide bank of recessed cells. Keep the stamped
    // ribs and the existing seal. The silver cup behind each window
    // lights its centre more strongly than its iris, even at road scale.
    // The wide-angle cut-off is strongest towards the horizon.
    float cosine=clamp(abs(dot(N,viewDirectionW)),0.,1.);
    float radiance=.768;
    if(pixel<.218){
      float tier=floor(.5-alongBeam/3.);
      vec2 face=.5+.5*vec2(transverse,alongBeam+3.*tier);
      vec2 cells=rustHead?vec2(4.,1.):snowHead?vec2(2.,2.):vec2(3.,2.);
      vec2 pCell=abs(fract(face*cells)-.5);
      float slotEdge=max(pCell.x,pCell.y);
      float pupil=1.-smoothstep(.093,.553,length(pCell*vec2(.894,1.072)));
      float caustic=1.-smoothstep(.018,.083,abs(slotEdge-.325));
      float margin=1.-smoothstep(.403,.512,slotEdge);
      float windowEdge=1.-smoothstep(.37,.531,max(abs(face.x-.5),abs(face.y-.5)));
      float imageLight=.056+(.391+.553*pupil+.232*caustic)*margin*windowEdge;
      // Transition to a single resolved outer edge when the cell boundary
      // or the thin fresnel ribs cease to span a pixel. The mean stays lit.
      float outer=.814*(.286+.714*windowEdge);
      radiance=mix(mix(imageLight,outer,smoothstep(.039,.133,pixel)),radiance,
                   smoothstep(.087,.218,pixel));
    }
    float throwGain=.578+.53*smoothstep(.048,.686,cosine);
    // The stock reading already carries the 4.1 optics multiplier.
    glow*=(.244*throwGain/gainHere)*radiance;
  }else if(role<3.&&pixel<.174&&citySun.y<-.01745241){
    // Only the certain-on side of the roadway switch. Once the lamps
    // cut out, there must be no stored glint or false standby light.
    float cover=(1.-smoothstep(-.113,-.01745241,citySun.y))*
                (1.-smoothstep(.067,.174,pixel));
    float zHead=abs(alongBeam);
    float station=zHead<4.3075?2.48:zHead<8.061?6.135:9.987;
    float reach=abs(zHead-station);
    float poolHere=1./(1.+reach*reach*.831);
    // The glazed skirt illuminates the neighbouring rolled bead. The
    // beam and gearbox above it see primarily the long, diffuse return
    // of the lit lanes, with a cooler glint off the open side of a fold.
    float lensDeck=lumenP.y>12.?16.371:6.702;
    float rim=role==2.?1.-smoothstep(.046,.331,abs(lumenP.y-lensDeck)):0.;
    float under=max(0.,-n.y);
    float inside=role==1.?.694:role==2.?.81:1.;
    float edgeNear=1.-smoothstep(.008,.066,pixel);
    float bead=smoothstep(.786,1.,abs(transverse))*edgeNear;
    float zinc=stock==65||stock==66?1.:stock==74?.104:.506;
    float millScale=.851+.287*skin.height;
    float clean=1.-smoothstep(.275,.974,rough);
    float cut=clamp(ao*(.744+.244*clean+.266*bead)*millScale,0.,1.);
    float facingView=clamp(dot(N,viewDirectionW),0.,1.);
    float incidence=1.-facingView;
    float edgeF=incidence*incidence;
    edgeF*=edgeF;
    float horizon=2.*N.y*facingView-viewDirectionW.y;
    float broad=.105+.232*rough;
    float glint=1.-smoothstep(.019,broad,abs(horizon+.491+.059*(millScale-.96)));
    float sheen=1.-smoothstep(.027,broad,abs(horizon-.107));
    float lowSide=1.-smoothstep(-.487,.19,horizon);
    float plate=(.49+.51*poolHere)*inside;
    float scatter=(.013+.042*under+.039*rim)*plate*millScale;
    float brushed=zinc*(.326+.591*clean+.315*bead);
    float glancing=(.026*glint+.008*lowSide+.078*rim)*plate;
    float nightEdge=(.003+.024*sheen)*(.54+.74*bead+.465*edgeF);
    vec3 topTone=vec3(.526,.714,1.);
    vec3 laneTone=snowHead?vec3(1.,.767,.502):rustHead?vec3(1.,.704,.459):vec3(.739,.943,1.);
    vec3 tint=mix(vec3(.044),albedo,metal);
    vec3 specular=mix(tint,vec3(.696),edgeF)*brushed*cut;
    vec3 direct=laneTone*scatter*albedo*(1.-.64*metal)*ao;
    vec3 reflected=(laneTone*glancing+topTone*nightEdge)*specular;
    // The crosshead blocks direct spill. The saddles and the cheeks
    // just above it see the lane at a grazing angle on either side of
    // the post. An upturned flange sees only the cooler open sky.
    if(zHead<3.18){
      float bridge=1.-smoothstep(1.095,3.18,zHead);
      float underside=1.-smoothstep(-.81,.57,n.y);
      float neck=1.-smoothstep(.12,1.97,abs(lumenP.y-lensDeck));
      float louvre=smoothstep(.15,.95,abs(n.x))*(.44+.56*bead);
      float receiver=(.38+.49*underside+.25*louvre)*(.82+.25*neck);
      float faceSheen=1.-smoothstep(.039,.267+.30*rough,abs(horizon+.188));
      float brush=(.23+.35*bead+.21*glint+.23*faceSheen)*(.76+.32*clean);
      vec3 poolTint=laneTone*receiver+topTone*(.19+.34*max(n.y,0.));
      vec3 paint=mix(vec3(.014),albedo,.826);
      vec3 land=paint*(.044+.037*under)*(1.-.72*metal);
      vec3 gloss=(mix(vec3(.046),tint,.76)+vec3(.081)*edgeF)*brush*(.133+.186*bead);
      reflected+=poolTint*(land+gloss)*bridge*cut*(rustHead?1.28:snowHead?.733:1.);
    }
    glow+=(direct+reflected)*(cover/gainHere);
  }
}
#endif
`
