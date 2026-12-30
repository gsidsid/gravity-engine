// The glazing is on vertical, +Z-facing leaves. All port transforms are
// rotations about Y. Both panes have the same metric origin on the sill,
// including the blind area behind the meeting stiles. This lets the hand
// rail and back wall carry across both panes as the passenger walks past.
export const cabinSurface=String.raw`
#ifdef PORT_FACE
if(stock==71 && abs(vDiffuseUV.x+7.)<.4 && vDiffuseUV.y>13. && vDiffuseUV.y<19.){
  bool compactCar=vDiffuseUV.y>=16.;
  float band=vDiffuseUV.y-(compactCar?3.:0.);
  float halfWidth=compactCar?1.308:1.611;
  float halfHeight=compactCar?1.258:1.418;
  float centre=compactCar?1.591:1.751;
  vec3 across=normalize(vec3(N.z,0.,-N.x));
  vec3 d=vec3(-dot(viewDirectionW,across),-viewDirectionW.y,max(.025,dot(viewDirectionW,N)));
  vec3 o=vec3((-vDiffuseUV.x-7.)/.3,centre+(fract(band)-.5)/.545,0.);
  vec2 pixel=vec2(length(vec2(duv.x,duw.x))/.3,length(vec2(duv.y,duw.y))/.545);
  float px=clamp(.72*max(pixel.x,pixel.y),.001,.083);
  bool ice=band>=14. && band<15.;
  bool dry=band>=15.;
  vec3 lamp=ice?vec3(1.,.74,.47):dry?vec3(1.,.81,.62):vec3(.88,1.,.93);
  vec3 wall=ice?vec3(.53,.61,.65):dry?vec3(.41,.34,.29):vec3(.63,.59,.48);
  vec3 trim=ice?vec3(.084,.18,.21):dry?vec3(.22,.093,.049):vec3(.046,.17,.15);
  // Polished rear wall, cabin lining and recessed door returns.
  float tx=(halfWidth-sign(d.x)*o.x)/max(.00001,abs(d.x));
  float ty=(halfHeight-sign(d.y)*(o.y-halfHeight-.023))/max(.00001,abs(d.y));
  float tz=(compactCar?2.024:dry?2.913:2.562)/d.z;
  float farT=min(tx,min(ty,tz));
  vec3 p=o+farT*d;
  vec3 light=vec3(0.);
  if(ty<=min(tx,tz)){
    if(d.y>0.){
      float slot=abs(abs(p.x)-.891);
      float rim=1.-smoothstep(.171-px,.171+px,slot);
      float tube=1.-smoothstep(.113-px,.113+px,slot);
      light=lamp*(.163-.116*rim+.812*tube);
    }else{
      vec2 grip=abs(fract(p.xz*13.)-.5);
      light=lamp*(.022+.019*(1.-smoothstep(.11,.37,length(grip)))*(1.-smoothstep(.008,.036,px)));
    }
  }else{
    bool side=tx<tz;
    float u=side?p.z:p.x;
    float pitch=dry?.52:ice?.771:1.061;
    float seam=abs(fract(u/pitch)-.5)*pitch;
    float gasket=(1.-smoothstep(.009-px,.009+px,seam))*min(1.,.013/px);
    float rim=1.-smoothstep(.16-px,.16+px,abs(p.y-1.192));
    float reveal=smoothstep(.013,.347,side?min(p.z,abs(p.z-tz*d.z)):halfWidth-abs(p.x));
    vec3 lining=mix(wall,trim,rim);
    lining=mix(lining,trim,.88*(1.-smoothstep(.382,.416,p.y)));
    if(dry&&side)lining*=.89+.11*smoothstep(.03,.14,abs(fract(p.y*4.72)-.5));
    float nearEnd=min(abs(p.x-.91),abs(p.x+.91));
    float wash=.075+.228*smoothstep(.814,2.413,p.y)+.139*exp(-nearEnd*nearEnd*9.);
    light=lamp*lining*wash*(side?.66:1.)*(.55+.45*reveal)*(1.-.79*gasket);
    // The inspection cove sits above the protective rail. Its light
    // falls back down each individual sheet of enamel.
    float cornice=abs(p.y-(compactCar?2.079:2.296));
    float lens=1.-smoothstep(.044-px,.044+px,cornice);
    float housing=1.-smoothstep(.119-px,.119+px,cornice);
    light=light*(1.-.74*housing)+lamp*(.51*lens*min(1.,.054/px)+.074*exp(-cornice*6.));
    float rubber=1.-smoothstep(.025-px,.025+px,abs(p.y-.991));
    light*=1.-.61*rubber;
  }
  // Project a second shell 11 cm in front of the liner for the
  // cylindrical grab rail. The rear rail returns into the side walls.
  float railT=min((halfWidth-.114-sign(d.x)*o.x)/max(.00001,abs(d.x)),tz-.114/d.z);
  vec3 hand=o+d*railT;
  if(railT<farT && hand.z>.28){
    float h=hand.y-1.265;
    float grip=1.-smoothstep(.047-px,.047+px,abs(h));
    float gleam=1.-smoothstep(.017-px,.017+px,abs(h-.019));
    light=mix(light,(dry?vec3(.91,.57,.3):vec3(.85,.88,.87))*(.053+.401*gleam),grip);
  }
  float fresnel=.04+.96*pow(1.-clamp(d.z,.0,1.),5.);
  vec2 mask=(compactCar?vec2(.432,.569):vec2(.516,.696))-
      abs(vec2(abs(o.x)-(compactCar?.572:.674),o.y-centre));
  float clear=smoothstep(-.022,.036,min(mask.x,mask.y));
  glow=light*(1.-fresnel)*(.62+.38*clear)*vec3(.79,.91,.88);
  albedo=vec3(.036,.046,.047);metal=.87;rough=.076+.112*(1.-clear);
  stockRough=-1.;kindOut=2.;bump=vec3(0.);
}
#endif
`
