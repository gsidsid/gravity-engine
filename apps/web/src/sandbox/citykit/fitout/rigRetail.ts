// Interior finishes for stock 71 display windows only. Every coordinate
// here is a measured distance into the room or along the surface hit by
// displayFit. The exterior and the interior have independent normals.
export const retailGLSL=String.raw`
// Rear cabinets. The 0.51 m case, top return and side cupboards are
// separate ray hits. Carry the same joinery around a visible end.
vec3 shopCase(int trade,vec2 p,vec2 id,float px,inout vec3 lamp){
  vec3 black=vec3(.022,.026,.029),steel=vec3(.242,.266,.269);
  float pitch=trade==0?.946:trade==1?.738:trade==2?1.179:trade==4?.588:1.351;
  float u=p.x/pitch,x=fract(u),y=p.y;
  float seam=baySpan(u,.029,.971,px/pitch);
  float seed=paneHash(vec2(floor(u),id.x)+id.y);
  float cap=baySpan(u,.018,.037,px/pitch);
  float toe=bayStrip(y,.062,.128,px);
  vec3 paint;
  if(trade==0){
    // Supply counter. Rubber catch rail, fitted flight cases with corner
    // clasps, and a clear band of negative space above the rolled handles.
    float row=y/.516;
    float small=paneHash(floor(vec2(u,row))+id);
    float height=.541+.252*small;
    float fill=baySpan(row,.12,height,px/.516)*baySpan(u,.074,.926,px/pitch);
    float rib=baySpan(u*8.,.27,.42,px*8./pitch);
    float band=baySpan(row,height-.206,height-.152,px/.516);
    float clasp=baySpan(abs(x-.5),.278,.336,px/pitch)*baySpan(row,height-.216,height-.084,px/.516);
    float pull=baySpan(u,.402,.598,px/pitch)*baySpan(row,height-.279,height-.202,px/.516);
    vec3 jacket=mix(vec3(.089,.157,.144),vec3(.365,.204,.084),step(.7,small));
    jacket=mix(jacket,vec3(.226,.234,.211),step(.736,seed));
    paint=mix(black,jacket*(1.-.38*band+.17*rib),fill);
    paint=mix(paint,steel,max(clasp,pull)*fill);
    paint+=steel*baySpan(row,.0,.081,px/.516);
  }else if(trade==1){
    // Gasketed cold rooms. Numbered glass drawers inside each upright
    // enclosure, condensation collector below and a shielded status LED.
    float panel=baySpan(u,.094,.906,px/pitch)*bayStrip(y,.431,2.196,px);
    float tray=baySpan(y/.224,.061,.224,px/.224);
    float label=baySpan(u,.176,.346,px/pitch)*baySpan(y/.224,.121,.264,px/.224);
    float vent=bayStrip(y,.158,.314,px)*baySpan(y/.039,.08,.51,px/.039);
    paint=mix(vec3(.272,.319,.309),vec3(.077,.126,.127),seed);
    paint=mix(paint,vec3(.039,.076,.073)+steel*(.43*tray+label),panel);
    paint*=1.-.69*vent;
    lamp=vec3(.38,.54,.58)*(panel*(.071+.12*tray)+
      baySpan(u,.73,.84,px/pitch)*bayStrip(y,2.251,2.29,px));
  }else if(trade==2){
    // Pressure panel over a rolling tool chest. Unused stations have
    // blind covers in place of the analogue regulator and bypass.
    float drawer=bayStrip(y,.116,.973,px),draw=baySpan(y/.184,.036,.119,px/.184);
    float rail=baySpan(u,.141,.196,px/pitch)+baySpan(u,.782,.833,px/pitch);
    vec2 a=vec2((x-.491)*pitch,y-1.734);
    float d=length(a);
    float dial=step(.218,seed)*(1.-smoothstep(.176,.176+px,d));
    vec2 dir=normalize(vec2(seed-.448,.219));
    float needle=roomLine(dot(a,dir.yx*vec2(-1.,1.)),.012,px)*step(.0,dot(a,dir));
    paint=mix(vec3(.096,.078,.061)+steel*rail,vec3(.321,.117,.037)*(1.-.74*draw),drawer);
    paint=mix(paint,steel+vec3(.289,.218,.128)-.34*needle,dial);
    paint+=steel*(roomLine(d-.207,.021,px)+roomLine(y-1.024,.028,px));
    paint+=vec3(.228,.129,.071)*bayStrip(y,2.018,2.129,px)*baySpan(u*9.,.12,.627,px*9./pitch);
  }else if(trade==4){
    // Vertical cable managers between air-cooled dispatch frames.
    float stack=baySpan(u,.131,.924,px/pitch)*bayStrip(y,.169,2.201,px);
    float tray=baySpan(y/.166,.064,.869,px/.166);
    float slots=baySpan(u*16.,.18,.59,16.*px/pitch);
    float live=step(.32,paneHash(floor(vec2(u,y/.166))+id));
    lamp=vec3(.483,.731,.632)*baySpan(u,.748,.817,px/pitch)*baySpan(y/.166,.344,.581,px/.166)*stack*live;
    paint=mix(vec3(.141,.146,.142),black+steel*.35*tray*(1.-.7*slots),stack);
  }else{
    // Acoustic partition with an inset schedule behind the drafting desk
    // or a dark framed viewing panel at the end of the conference room.
    float frame=baySpan(u,.061,.939,px/pitch)*bayStrip(y,1.016,2.084,px);
    float panel=baySpan(u,.094,.906,px/pitch)*bayStrip(y,1.058,2.042,px);
    float list=baySpan(y/.106,.21,.448,px/.106)*baySpan(u,.181,.672+.157*seed,px/pitch);
    float reed=baySpan(u*23.,.067,.314,23.*px/pitch);
    paint=trade==3?vec3(.265,.286,.27):vec3(.287,.176,.101)*(1.-.58*reed);
    float mask=step(.31,seed);
    paint=mix(paint,black,mask*frame);
    paint+=vec3(.046,.082,.089)*mask*panel;
    if(trade==3)lamp=mask*panel*vec3(.253,.392,.402)*(.064+.531*list);
  }
  return mix(black,paint,seam)+steel*(.72*cap+.5*toe);
}

// The lamp wells follow the ceiling structure. No generic square tiles
// behind a suspended light. Centre the transverse members within the
// occupied room to keep their end bearing in the side-wall channel.
vec3 retailSoffit(vec2 p,vec2 room,int climate,float style,float px,inout vec3 lamp){
  vec3 paint;
  float beam;
  vec2 q=p-.5*room;
  if(climate==0){
    // Timber baffles on a perforated acoustic liner. Cross rails turn
    // around each service gap, leaving two downward slots for inspection.
    float stepM=.097+.033*style;
    float flute=baySpan(q.y/stepM,.191,.917,px/stepM);
    float rail=baySpan(q.x/1.84+.5,.452,.548,px/1.84);
    float kick=baySpan(q.y/stepM,.794,.911,px/stepM);
    paint=mix(vec3(.352,.266,.173),vec3(.507,.467,.417),style);
    paint*=.239+.74*flute+.19*kick;
    paint=mix(paint,vec3(.106,.122,.129),rail);
    beam=baySpan(q.x/1.84+.5,.485,.515,px/1.84)*baySpan(q.y/2.37,.094,.837,px/2.37);
  }else if(climate==1){
    // Flush insulated air plenum. The wide diffuser shares a coffer
    // with the return grille but has its own stepped weather seal.
    vec2 a=q/vec2(1.547,1.852)+vec2(.5,style*.31);
    float panel=baySpan(a.x,.023,.977,px/1.547)*baySpan(a.y,.021,.979,px/1.852);
    float ribs=baySpan(p.x/.051,.087,.551,px/.051)*baySpan(a.y,.663,.811,px/1.852);
    float skirt=baySpan(a.x,.164,.836,px/1.547)*baySpan(a.y,.236,.462,px/1.852);
    paint=vec3(.407,.47,.487)*(.39+.61*panel)*(1.-.51*ribs-.7*skirt);
    beam=.32*baySpan(a.x,.19,.81,px/1.547)*baySpan(a.y,.26,.435,px/1.852);
  }else{
    // Copper service vault with a pair of traced pipe runs alongside a
    // welded carrier. A few deep recesses reveal the sheltered lamp.
    float z=q.y/(1.228+.19*style);
    float corrugation=baySpan(q.x/.114,.163,.72,px/.114);
    float line=baySpan(z,.38,.603,px/1.25);
    float crown=baySpan(z,.416,.449,px/1.25)+baySpan(z,.532,.558,px/1.25);
    paint=vec3(.179,.146,.123)*(.84+.31*corrugation);
    paint=mix(paint,vec3(.226,.131,.083)*(.51+1.37*crown),line);
    float collar=baySpan(q.x/1.23,.094,.127,px/1.23);
    paint+=vec3(.242,.216,.192)*line*collar;
    beam=baySpan(z,.277,.321,px/1.25)*baySpan(q.x/2.46,.214,.824,px/2.46);
  }
  lamp+=vec3(2.92,2.86,2.61)*beam;
  return paint;
}

// Exterior pressure glazing. Reflect the local return of the glazing
// pocket at the angle of the eye ray. The image moves down the glass
// as a pedestrian approaches. Full scene reflections stay with PortMetal.
void shopFilm(out Pane glass,vec2 p,vec2 edge,vec2 span,float width,vec3 d,
              vec2 face,vec2 cell,int tag,float guard,float visible,float line,
              vec3 frame,float wet,float day,float fade,vec3 color,vec3 lamps){
  bool cold=tag%3==1,hot=tag%3==2;
  float grit=paneHash(cell+face+9.43);
  float stop=1.-smoothstep(.011,.145,min(edge.x,edge.y));
  float low=1.-smoothstep(.012,.434,p.y);
  float film=(cold?.035:hot?.063:.019)+stop*(.067+.082*grit)+low*(hot?.154:.063);
  float raw=.5;
  if(line<.066){
    float f=1.-smoothstep(.023,.066,line);
    raw=mix(raw,paneNoise(p*vec2(hot?6.:15.,1.94)+face),f);
    film+=raw*raw*(cold?.118:hot?.143:.079)*f;
  }
  film*=1.-.56*wet;
  float torque=stop*(.36+.64*baySpan((p.y+.243)/.84,.131,.414,line/.84));
  vec2 tilt=(vec2(grit,paneHash(cell+face+11.1))-.5)*.009;
  tilt+=sign(p-.5*vec2(width,span.y))*vec2(.007,.004)*torque;
  tilt.y+=.004*(raw-.5);
  float z=clamp(d.z+dot(d.xy,tilt),.025,1.);
  float one=cold?.044:hot?.036:.04;
  float fr=one+(1.-one)*pow(1.-z,5.);
  vec3 clear=cold?vec3(.856,.913,.949):hot?vec3(.951,.899,.808):vec3(.873,.937,.916);
  vec3 transmitted=clear*((1.-fr)*(1.-fr)*(1.-film));
  vec3 coat=cold?vec3(.026,.034,.041):hot?vec3(.038,.033,.026):vec3(.027,.036,.036);
  float rough=(hot?.137:cold?.109:.096)+.164*film+.025*grit+.018*torque-.027*wet;
  vec3 image=vec3(0.);
  if(fade<1.){
    // Each folded return projects a soft strip with a weaker secondary
    // ghost off the inside laminate. A light well has deeper transoms
    // than a shop and no backlit publicity band above the window.
    vec2 slope=(d.xy+2.*tilt*z)/z;
    float depth=tag<3?.432:.258;
    vec2 hit=p+slope*depth;
    float top=span.y-(tag<3?.529:.249);
    float ds=depth*(.029+.141*rough)+.62*line;
    float crossbar=roomLine(hit.y-top,.028,ds)+.31*roomLine(hit.y-top+.062,.014,ds);
    float reveal=roomLine(min(hit.x,width-hit.x)-.067,.048,ds);
    float rail=roomLine(hit.y-.11,.038,ds);
    float mask=bayStrip(hit.x,.08,width-.08,ds);
    float openSky=smoothstep(-.16,.523,d.y);
    vec3 sky=vec3(.108,.157,.202)*day*openSky;
    image=sky+(.21*sky+.39*lamps)*(rail+.42*reveal);
    image+=(lamps*(tag<3?3.13:1.39)+sky)*crossbar*mask;
    image*=fr*(1.-fade)*(1.-.65*stop);
  }
  glass.glow=visible*(transmitted*color+image);
  glass.albedo=mix(frame,mix(coat,vec3(.181,.153,.118),film),visible);
  glass.rough=clamp(rough+.041*fade,.078,.341);
  glass.metal=.937-.566*film;
  glass.ao=.81+.19*smoothstep(0.,.13,guard);
  glass.sunlit=1.;glass.kind=2.;
  glass.normal=normalize(vec3(tilt*(1.-fade),1.));
}
`
