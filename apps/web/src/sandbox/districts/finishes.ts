// All sampling is in local metres. A cache of world-space textures would
// swim under the camera when the surface parent rebases.
export const weather = `
float grain(vec2 p){
  vec2 q=floor(p), w=fract(p);
  w=w*w*(3.-2.*w);
  return mix(mix(randomAt(q),randomAt(q+vec2(1.,0.)),w.x),
             mix(randomAt(q+vec2(0.,1.)),randomAt(q+vec2(1.)),w.x),w.y);
}
float dust(vec2 p, float px){
  float broad=grain(p*vec2(.026,.055));
  float ridges=mix(grain(p*vec2(.071,.343)+broad*1.23),.5,smoothstep(.64,3.21,px));
  float grit=mix(randomAt(floor(p*1.91)),.5,smoothstep(.11,.58,px));
  return .48*broad+.34*ridges+.18*grit;
}
`

// Expose the local ground between the graded lots. At remote sites the
// freight apron gives way to native material after the unloading strips.
// The field prevents spoil or painted boxes from crossing a building.
export const ground = `
  vec2 edge=grade.zw-abs(local.xz);
  float kerb=min(edge.x,edge.y);
  float along=edge.x<edge.y?local.z:local.x;
  float drop=profile.y-profile.x;
  vec2 survey=texture2D(contact,grade.xy).rg;
  float setback=survey.g*63.75;
  float px=length(fwidth(local.xz));
  vec2 wind=vec2(.917*plot.x+.399*plot.y,.917*plot.y-.399*plot.x);
  float bank=dust(wind,px);
  float bed=grain(wind*.017+bank);
  vec3 gravel=mix(vec3(.338,.324,.172),vec3(.44,.396,.263),bed);
  gravel=mix(gravel,vec3(.746,.831,.89),frost);
  gravel=mix(gravel,vec3(.524,.296,.161),oxide);
  gravel*=.71+.58*bank;
  shade=mix(1.,survey.r,sky*smoothstep(.1,6.7,kerb));
  if(n.y<.64){
    // A separate wall finish at each region, with service accesses only
    // at actual route arrivals. Outpost walls carry no fake traffic.
    float shutter=band(along*.091,.19);
    float reveals=band(along*.351,.032);
    float sill=stroke(drop-.372,.153);
    float tray=stroke(drop-.951,.181);
    float spill=band(along*.047,.062)*stroke(drop-.42,.125);
    base=mix(vec3(.292,.304,.298),vec3(.385,.468,.51),frost);
    base=mix(base,vec3(.476,.292,.174),oxide);
    base*=.79+.18*shutter-.23*reveals-.33*band(drop*.741,.043);
    base=mix(base,signalPaint,sill*band(along*.063,.227)*.72);
    base*=1.-tray*(.41+.23*band(along*2.74,.172))*sharp;
    glow=vec3(1.,.679,.297)*spill*(1.-.6*remote);
    base=mix(base,gravel,smoothstep(2.94-1.41*bank,4.14,drop));
  }else{
    // Wear follows the building setbacks, not a second rectangular grid.
    float chase=stroke(setback-4.31,3.42);
    float shoulder=stroke(setback-7.62,.27);
    // Follow the building entrances rather than tracing a continuous
    // rectangular rail around every foundation. Only the busiest loading
    // fronts receive a second passing strip beside the recessed channel.
    float frontage=(1.-remote)*(1.-smoothstep(7.,16.+13.*bed,setback));
    float street=stroke(kerb-5.2,3.23)*frontage;
    float protectedLane=max(chase,street);
    base*=.92-.19*protectedLane+.12*(bank-.5)*sharp;
    float boundary=1.-smoothstep(.6,6.3+13.1*bank,kerb);
    float garden=smoothstep(6.43+5.77*bed,13.91+15.73*bank,setback);
    float cover=max(boundary,garden);
    float powder=smoothstep(.41,.78,bank+.148*bed-.377*protectedLane);
    cover=max(cover,.81*frost*powder+.46*oxide*powder);
    float swept=1.-.84*protectedLane;
    base=mix(base,gravel,cover*swept);
    float treads=stroke(abs(kerb-5.21)-1.33,.38)*street;
    base*=1.-.17*treads*sharp-.127*stroke(setback-1.23,.5);
    float stripe=stroke(kerb-8.32,.132)+stroke(kerb-2.04,.142);
    stripe+=stroke(kerb-5.14,.101)*band(along*.097,.237);
    stripe*=frontage;
    base=mix(base,vec3(.887,.753,.459),sat(stripe+shoulder*.747)*sharp);
    // Stop bars and transfer-box corners are painted once beyond the
    // apron. The diagonal strip is a cargo exclusion area, never a pad.
    vec2 dock=(uv+variety*21.)/vec2(12.,19.);
    float openBay=smoothstep(7.8,9.1,setback)*smoothstep(.64,4.1,kerb);
    float stop=band(dock.y,.014)*band(dock.x-.5,.43);
    float bars=band(dock.x,.016)*band(dock.y,.23);
    float hatch=band((uv.x+uv.y)*.47,.096)*band(dock.y,.047);
    float mark=max(max(stop,bars),hatch);
    float receiving=openBay*sharp*detail*(1.-smoothstep(19.,39.,setback));
    base=mix(base,signalPaint,mark*receiving*(.32+.67*remote));
    float loops=band(along*.037,.073)*stroke(kerb-8.02,.33);
    float tram=stroke(kerb-5.1,.84)*band((along+clockSeconds*(4.1+variety*4.))*.005,.021);
    glow+=(vec3(.41,.648,.92)*tram+vec3(.884,.603,.31)*loops)*frontage;
    glow+=remote*vec3(.83,.55,.29)*receiving*band(dock.x,.021)*band(dock.y,.016);
  }
#if defined(STREETS) && defined(WEBGL2)
  // A gate, only where a surveyed road meets a retaining wall.
  if(remote<.5){
    vec4 road=roadAt(plot);
    float span=road.x;
    if(n.y<.64){
      float door=(1.-smoothstep(-.126,.126,span+1.32))*smoothstep(.17,.31,drop);
      float line=stroke(span+1.351,.36);
      base=mix(base,vec3(.029,.047,.059)*(.81+.86*band(uv.x*.37,.294)),door);
      base=mix(base,signalPaint,line*band((uv.x+uv.y)*.79,.23));
      glow=mix(glow,vec3(.863,.487,.129)*stroke(drop-.614,.113),door);
    }else{
      float join=(1.-smoothstep(-.9,.67,span))*(1.-smoothstep(8.94,16.26,kerb));
      base=mix(base,vec3(.241,.239,.217),join);
      base+=join*stroke(span+.794,.157)*vec3(.516,.34,.119);
    }
  }
#endif
`

// The silhouette and the rain screen already carry their joints in 3D.
// Finish choice changes the substrate, exposure and flake scale. It never
// subdivides the facade into a second grid unrelated to the construction.
export const envelope = `
  float uprightWall=1.-abs(n.y);
  float atBase=1.-smoothstep(.2,1.91+wearMap.a,profile.x);
  float drift=grain(vec2(uv.x*.33,uv.y*.059)+variety*119.);
  float tarnish=smoothstep(.19,.65,.52*wearMap.b+.38*drift+.1*fineMap.a);
  if(type==10){
    // Powder-coated insulation. Melt traces descend the vertical returns.
    base*=1.043-.18*tarnish*uprightWall;
    rough=.385+.203*wearMap.a;
    gloss=.147;
  }else if(type==11){
    // The local soil forms wavy sediment bands in rammed earth.
    float fold=grain(vec2(uv.x*.082,uv.y*.167)+variety*39.);
    float layer=grain(vec2(uv.x*.081,uv.y*1.47+drift*.46+fold*1.31));
    base*=.968+.083*layer+.106*(fold-.5)-.128*atBase-.053*tarnish;
    rough=.862;gloss=.013;
  }else if(type==12){
    // Exposed phosphor bronze shows directional patina under the shelter.
    float salt=smoothstep(.46,.861,.57*drift+.42*wearMap.a+.11*grit);
    base=mix(base,vec3(.147,.349,.321),salt*.43*uprightWall);
    rough=.327+.284*salt;gloss=.661;
  }else if(type==3){
    base*=.946-.087*drift;
    rough=.511+.167*fineMap.a;
  }else if(type==9){
    base*=.745-.26*atBase-.14*tarnish;
    rough=.496;gloss=.153;
  }else if(type==14||type==15){
    bool concrete=type==14;
    base*=1.03-.273*tarnish*uprightWall-.144*atBase;
    rough=concrete?.73:.42;
    gloss=concrete?.054:.239;
  }else if(type==0){
    // Leave the vertex enamel intact on machined fittings and pipework.
    bool enamelled=abs(base.x-base.z)>.196||base.g>.708;
    rough=clamp(rough+.107*drift-.045,.246,.796);
    gloss=enamelled?.123:.391;
    base*=1.048-.127*tarnish*uprightWall;
  }
`

// Hardware-sized details. Keep kick plates, busbars and hazard stencils on
// the actual parts instead of projecting a wall treatment on every face.
export const equipment = `
 }else if(type==16||type==4){
   bool bank=type==16&&m.y>.7;
   vec2 deck=bank?vec2(local.x,local.z/.942755):uv;
   vec2 module=bank?vec2(3.54,2.064):vec2(1.73,2.01);
   vec2 pitch=bank?module/vec2(20.,12.):module/vec2(10.,12.);
   deck.y+=bank?3.096:0.;
   vec2 cells=deck/pitch;
   vec2 corner=abs(fract(cells)-.5);
   float clip=smoothstep(.886-aa,.921+aa,corner.x+corner.y);
   float line=max(seam(deck.x,pitch.x,.00171,aa),seam(deck.y,pitch.y,.00169,aa));
   float frame=max(seam(deck.x,module.x,.018,aa),seam(deck.y,module.y,.019,aa));
   float tabs=seam(deck.x-pitch.x/6.,pitch.x/3.,.0018,aa);
   float ribbons=seam(deck.y,.00362,.00041,aa);
   float grain=randomAt(floor(cells)+variety)*2.-1.;
   float blend=1.-smoothstep(.019,.128,aa);
   base=vec3(.045,.109,.171)*(.94+.254*grain*blend);
   base+=vec3(.134,.177,.241)*ribbons;
   base=mix(base,vec3(.48,.521,.55),sat(.344*clip*blend+.613*line+.811*tabs));
   base=mix(base,vec3(.59,.65,.67),frame);
   rough=.133+.26*frame;gloss=.62;
 }else if(type==19){
   if(gate&&normalModel.z<-.6){
     vec2 q=vec2(local.x+1.67,profile.x);
     // This is the same 291 mm roll pitch as the extruded pressure rails.
     float roll=(q.y-.41)/.291;
     float lip=seam(q.y-.41,.291,.028,aa);
     float edge=thin(abs(q.x)-3.08,.084,aa);
     float ribs=seam(q.y-.416,.291/4.,.007,aa);
     float panel=thin(abs(q.x)-2.372,.076,aa);
     float rail=thin(abs(q.x)-2.376,.017,aa);
     float clip=thin(q.y-.637,.079,aa);
     float heading=thin(q.y-3.949,.082,aa);
     float safety=max(heading,clip)*seam(q.x+q.y,.211,.051,aa);

     float permit=ink(5.,(q-vec2(2.021,1.57))/vec2(.5,.25),aa*3.);
     base=vec3(.329,.389,.42)*(.95+.067*fract(roll)-.56*lip-.36*edge-.14*ribs-.29*panel+.36*rail);
     base=mix(base,vec3(.924,.501,.124),sat(safety*.91+permit));

     relief.y+=.081*sin(roll*6.28318)*(1.-smoothstep(.021,.159,aa));
     occlusion*=.46+.54*smoothstep(.0,.428,min(3.201-abs(q.x),4.21-q.y));
     rough=.427+.089*ribs;gloss=.24;
   }else{
     float crop=seam(uv.x,1.28,.046,aa);
     float rolls=seam(uv.y,.176,.034,aa);
     base*=.872+.642*rolls+.44*crop;
     relief.y+=.122*(rolls-.4);rough=.49;
   }
 }else if(type==21||type==22){
   bool rubber=type==22;

   float draw=.031*(fineMap.z-.5);
   base*=1.+draw*2.1;
   rough=clamp(rough+draw+.132*(wearMap.a-.5),.211,.831);
   gloss=rubber?.051:.78;
   if(!rubber&&panel){
     // The raised sill and stile edges catch the sky even in shade.
     float rail=abs(local.x)-1.461;
     float edge=max(thin(abs(rail)-.127,.007,aa),thin(local.y+1.18,.006,aa));
     float drain=thin(local.y+1.136,.016,aa)*thin(abs(local.x)-.791,.076,aa);
     base*=1.+edge*.252-drain*.692;
     rough=mix(rough,.219,edge);
     relief.x+=.173*edge*sign(rail);
   }
 }else if(type==24){
   // Clearcoat over a painted service vehicle. Chips expose primer near
   // the rockers where sand strikes, never uniformly across the hood.
   float splash=1.-smoothstep(.216,.987+.438*wearMap.a,profile.x);
   float chip=smoothstep(.71,.92,.71*fineMap.a+.24*wearMap.a+.21*splash);
   base=mix(base,vec3(.192,.161,.131),chip*.81);
   rough=.219+.172*splash+.22*chip;gloss=.417;
   relief*=.51;
 }else if(type==25){
   // Solar film over the windscreen and side glazing. Fine dirt
   // accumulates on the lower edge where it meets the scuttle.
   float gritLine=smoothstep(.423,.897,wearMap.a)*(1.-smoothstep(1.339,1.739,profile.x));
   if(vehicle&&local.z< -1.649&&normalModel.z<-.531){
     // One swept arc per blade. A dust ridge collects just outside it.
     vec2 blade=vec2(abs(local.x)-.686,(local.y-.135)*1.358);
     float arc=length(blade);
     float swept=thin(arc-.386,.232,aa)*smoothstep(.026,.108,blade.y);
     float rim=thin(arc-.623,.008,aa)*smoothstep(.023,.11,blade.y);
     gritLine=sat(gritLine*(1.-swept)+.39*rim+.247*(1.-swept)*wearMap.b);
   }
   base=mix(vec3(.037,.078,.083),vec3(.264,.218,.169),gritLine);
   rough=.091+.152*gritLine;gloss=.684;
   relief*=.071;
 }else if(type==23){
   vec2 card=vec2((panelUV.x-.005)/.99,(fract(panelUV.y*8.)-.01)/.98)-.5;
   if(publicEntry){
     float row=floor(panelUV.y*8.);
     float legend=ink(transfer?21.:20.,card,aa);
     vec3 ivory=vec3(1.09,.873,.54),blue=vec3(.272,.836,1.);
     vec3 pigment=transfer?blue:ivory;
     if(frost>.5)pigment=transfer?vec3(.324,1.,.881):vec3(.569,.876,1.);
     float joint=thin(abs(card.x)-.492,.003,aa);
     float diodes=.969+.047*seam(local.y,.008,.002,aa);
     base=vec3(.043,.078,.091)*(1.-.58*joint);
     glow=pigment*(.036+legend*1.31*diodes);
     rough=.217;gloss=.417;
     if(row>.5){
       bool reader=row>1.5;
       float mark=ink(reader?25.:24.,card,aa*(reader?8.:4.));
       float polarizer=.848+.152*sat(dot(n,v))-.077*seam(local.y,.003,.00074,aa);
       float sweep=.376*sin(clockSeconds*1.167+allocation*7.318);
       float scan=thin(card.y-sweep,.006,aa*5.);
       float choice=step(card.x,-.212)*step(card.y,-.016);
       vec3 hue=reader?vec3(.269,.971,.804):mix(vec3(.201,.815,.996),ivory,choice);
       base=vec3(.014,.054,.067);
       glow=(hue*1.081*mark+vec3(.021,.052,.049)+hue*(reader?.191:.019)*scan)*polarizer;
       rough=.167;
     }
   }else if(inverter||transformer){
     bool meter=panelUV.y>.125;
     float printId=(inverter?16.:18.)+(meter?1.:0.);
     float letter=ink(printId,card,aa*7.);
     if(meter){
       // The DC bar follows available sunlight. The AC bus shows a
       // moving synchronisation trace independent of the solar input.
       float a=max(.001,aa*7.);
       float zone=thin(card.x,.428,a)*thin(card.y+.231,.149,a);
       float level=smoothstep(-.036,.846,sun.y)*(.56+.44*settlement.x);
       float bar=seam(card.x,.071,.029,a);
       float filled=step(.5-card.x,level);
       float trace=thin(card.y+.232-.105*sin(card.x*14.1+clockSeconds*2.46),.027,a);
       float meterInk=inverter?bar*(.216+.793*filled):(.107+.893*trace);
       base=vec3(.028,.061,.069);
       glow=(inverter?vec3(.17,.933,.736):vec3(.231,.718,1.073))*(.071+letter+.97*zone*meterInk);
       rough=.144;gloss=.439;
     }else{
       float worn=.89+.15*grit;
       vec3 plate=inverter?vec3(.81,.857,.842):vec3(.982,.572,.156);
       base=mix(plate*worn,vec3(.041,.058,.052),letter);
       rough=.359;gloss=.239;
     }
   }else{
     float lettering=ink(vehicle?8.+floor(3.99*allocation):4.,card,aa*3.);
     float screw=thin(length(abs(card)-vec2(.433,.391)),.019,aa*3.);
     base=mix(vec3(.051,.122,.142),vehicle?vec3(.941,.958,.931):vec3(.183,.317,.337),lettering);
     base=mix(base,vec3(.59,.604,.611),screw);
     glow+=vehicle?vec3(.141,.126,.101)*lettering:vec3(.328,.928,1.08)*(.042+lettering);
     rough=.268;gloss=.47;
   }
`

// Copper supply and return lines are paired. Put the flow arrow and
// hydrostatic test stamp on the actual metal tags, rotated with the pipe.
export const riserFinish = `
   float dx=abs(local.x)-.29;
   float radius=length(vec2(dx,local.z+.37));
   float collar=abs(local.y)-1.12;
   if(type==21&&abs(dx)<.067&&abs(local.y-.27)<.144&&local.z<-.544){
     vec2 id=vec2(local.y-.27,-(local.x-sign(local.x)*.29))/vec2(.278,.129);
     float arrow=ink(local.x<0.?6.:12.,id,aa*6.);
     base=mix(vec3(.886,.869,.777),vec3(.058,.082,.086),arrow);
     rough=.36;
   }else if(radius<.219&&local.z<-.194&&abs(normalModel.y)<.62){
     bool collarRing=type==21;
     float seat=1.-smoothstep(.079,.156,abs(collar));
     float worn=smoothstep(.237,.824,.52*fineMap.a+.46*wearMap.a);
     float reaction=seat*(1.-worn)*step(.0,-collar*sign(local.y));
     float channel=thin(abs(collar)-.071,.005,aa);
     float stripes=max(thin(local.y-.27,.046,aa),thin(abs(local.y-.27)-.097,.012,aa));
     vec3 paint=local.x<0.?vec3(.693,.277,.116):vec3(.087,.421,.519);
     if(!collarRing){
       base=mix(base,paint,stripes*(.619+.37*worn));
       base=mix(base,vec3(.282,.171,.115),reaction*.61);
       base*=1.-.293*seat;
     }else{
       base*=1.04-.498*channel;
       relief.y+=.163*channel*sign(collar);
     }
     rough=collarRing?.222:.273+.078*reaction;
     gloss=collarRing?.827:.731;
   }
`
