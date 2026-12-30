// Called immediately after paneAt() on the ordinary PortMetal path.
// The signed glass area, bay grouping, room seed, light sources, and
// visibility of the lod switch stay with the original ribbon survey.
export const millFinish=String.raw`
if(id==19&&vDiffuseUV.x>1.5&&vDiffuseUV.x<4.&&o.kind>1.5){
  float house=floor(vDiffuseUV.x);
  bool kiln=house<1.5,lock=house>2.5;
  bool cold=portClimate==1.,sand=portClimate==2.;
  vec2 pos=cell*span+f,margin=min(f,span-f);
  float px=max(.001,max(footprint.x,footprint.y));
  float nearFilm=1.-smoothstep(.024,.143,px);
  float grit=nearFilm*(paneNoise(pos*vec2(9.5,1.07)+paneFace.x)-.5);
  float seal=1.-smoothstep(.035,.263,min(margin.x,margin.y));
  float wet=paneFall.x*step(.01,paneFall.y);
  float lower=1.-smoothstep(.15,.9,f.y);
  float body=cold?.078:sand?.111:.035;
  float grime=body+seal*(cold?.227:sand?.146:.072)+(.068+.07*grit)*lower;
  grime=clamp(grime*(1.+.28*grit)*(1.-.41*wet),0.,.53);
  vec3 tint=cold?vec3(.779,.933,1.):sand?vec3(.988,.831,.623):vec3(.776,.982,.914);
  vec3 edge=cold?vec3(.251,.294,.316):sand?vec3(.153,.116,.079):vec3(.109,.15,.142);
  o.albedo=mix(o.albedo*tint,edge,grime);
  o.rough=clamp(o.rough+.31*grime+.09*abs(grit)*seal,.042,.53);
  o.metal*=1.-.49*grime;
  o.glow*=mix(vec3(1.),tint,.43)*(1.-.31*grime);
  float sheltered=1.-smoothstep(.055,.124,px);
  if(sheltered>0.){
    // The under-glass inspection bay. A water main crosses the filter
    // sight tubes; a kiln has ceramic fins, a load cell a sealed race.
    // Each projects from its own depth so the rows move behind the
    // mullions as the observer walks down the receiving deck.
    vec2 slope=dir.xy/max(.18,dir.z);
    float row=cell.y;
    float section=mod(row+house,3.);
    float depth=kiln?.736:lock?1.223:.857;
    vec2 at=vec2(pos.x,f.y)+slope*depth;
    float pitch=kiln?.412:lock?span.x*2.:span.x;
    float arm=fract(at.x/pitch)-.5;
    float u=abs(arm)*pitch;
    float radius=kiln?.106:lock?.153:.268;
    float fp=min(.431,px*(1.+.52*length(slope)));
    float bodyMask=1.-smoothstep(radius-fp,radius+fp,u);
    float top=min(span.y-.63,section<.5?1.813:section<1.5?2.18:1.429);
    bodyMask*=smoothstep(.08,.156+fp,at.y)*(1.-smoothstep(top-.04,top+.035+fp,at.y));
    float rim=1.-smoothstep(.019,.037+fp,min(abs(at.y-.32),abs(at.y-top+.198)));
    float shine=1.-smoothstep(.005,.049+fp,abs(arm*pitch+.37*radius));
    float form=1.-.75*smoothstep(0.,radius,u);
    vec2 front=vec2(pos.x,f.y)+slope*(depth-.33);
    float height=section<1.?1.328:1.022;
    float trunk=1.-smoothstep(.047,.076+fp,abs(front.y-height));
    trunk*=min(1.,.112/fp);
    float glowKey=dot(o.glow,vec3(.22,.688,.092));
    vec3 stockColour=kiln?vec3(.343,.178,.101):lock?vec3(.139,.173,.17):vec3(.128,.198,.211);
    vec3 metalColour=mix(stockColour*(.48+.49*form)+vec3(.163*shine+.09*rim),vec3(.066,.083,.082),trunk);
    float load=.043+day*.34+min(.93,glowKey*7.8);
    float bleed=min(1.,(bodyMask+trunk)*sheltered)*(.81+.14*seal);
    if(mod(row,4.)==2.)bleed*=.22;
    o.glow=mix(o.glow,metalColour*load*tint,bleed);
    // Restrained return from heat tape or a sun screen at the rebate.
    float trace=1.-smoothstep(.004,.012+fp,abs(margin.x-(cold?.134:.086)));
    o.glow+=tint*trace*min(1.,.018/fp)*(.013+.039*day);
  }
}
`
