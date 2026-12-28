import type { PortTheme } from '../../berths/reserve'

// Reserve negative lots for public-road models. The port keeps every
// non-negative lot, including the bit assigning a separate trailer coat.
// The existing brake decoder y-2*floor(.5*y+.25) still returns brake.
// Bound the magnitude to 1024, so even a mediump interpolator can carry
// an on/off brake and every model, depot and finish without an alias.
export function roadLot(theme:PortTheme,model:number){
  return 1+64*model+(theme==='alpine'?0:theme==='ice'?21:42)
}
export function roadDemand(lot:number,number:number,brake:number){
  return brake-2*(lot+Math.abs(Math.trunc(number)%21))
}

// One paint schedule per body. Keep sheet metal, tyres, decals, lamps
// and the glass response independent. All coordinates are vehicle-local
// metres, including in the small motorway silhouettes.
export const trafficPaint=String.raw`
#ifdef MOTOR_TRACTION
float roadRule(float d,float w,float aa){
  return 1.-smoothstep(w-aa,w+aa,abs(d));
}
// Two stamped depot digits. Use the same die on a repaired panel.
float roadDie(vec2 p,int digit,float aa){
  int mask=digit==0?63:digit==1?6:digit==2?91:digit==3?79:digit==4?102:
           digit==5?109:digit==6?125:digit==7?7:digit==8?127:111;
  int bits=p.y>0.?(p.x>0.?2:32):(p.x>0.?4:16);
  int bars=abs(p.y)<.017?64:(p.y>0.?1:8);
  vec2 a=abs(p);
  float upright=roadRule(a.x-.017,.0039,aa)*roadRule(a.y-.017,.0148,aa);
  float crossbar=roadRule(min(a.y,abs(a.y-.034)),.0038,aa)*roadRule(a.x,.016,aa);
  return max((mask&bits)!=0?upright:0.,(mask&bars)!=0?crossbar:0.);
}
// UV is the articulated axle (radius * .25, -32 - station). Evaluate
// in wheel coordinates before steering so the sidewall cures, bead and
// deposits stay with the metal on tight bends and during wheelspin.
void roadHub(float lot,vec2 axle,vec3 p,float px,bool rubber,inout vec3 colour,
    inout float rough,inout float metal,inout float ao){
  float slot=mod(-lot-1.,64.);
  int yard=int(floor(slot/21.));
  vec2 offset=p.yz-vec2(axle.x*4.,-32.-axle.y);
  float r=max(axle.x*4.,.08),rho=length(offset)/r;
  float nearTyre=1.-smoothstep(.008,.045,px);
  float aa=clamp(px*.68/r,.002,.065);
  float dust=yard==0?.36:yard==1?.47:.84;
  vec3 powder=yard==0?vec3(.058,.055,.046):yard==1?vec3(.085,.097,.101):vec3(.113,.067,.041);
  if(rubber){
    // Two fine witness bands and the mould texture break up a polished
    // shoulder. A clean tread on the contact strip, dirt around the bead.
    float rib=max(roadRule(rho-.866,.006,aa),roadRule(rho-.732,.009,aa));
    float grain=.46;
    if(nearTyre>0.)grain=mix(grain,lumenPick(offset*74.+slot),nearTyre);
    float scuff=smoothstep(.73,.947,rho)*(1.-smoothstep(.953,1.003,rho));
    vec3 gum=mix(vec3(.009,.011,.012),min(colour,vec3(.031)),.36);
    gum*=.9+.18*grain+.19*rib*nearTyre;
    colour=mix(gum,powder,dust*(.03+(.081+.188*grain)*scuff));
    metal=0.;rough=clamp(.795-.132*scuff-.037*grain-.112*rib*nearTyre,.46,.89);
  }else{
    // Oxidised bell and a cut lip. Distinguish the hub from the tyre
    // even on small silhouettes. Preserve painted centre caps.
    float lip=roadRule(rho-.589,.056,aa);
    float bed=(1.-smoothstep(.424,.65,rho))*smoothstep(.18,.263,rho);
    float grime=dust*(.037+.13*bed);
    colour=mix(colour,powder,grime);
    rough=mix(rough,.79,grime);
    if(metal>.45){
      float lathe=nearTyre*roadRule(rho-.564,.008,aa);
      rough=mix(rough,.27,.54*lip+.37*lathe);
      colour*=1.+.14*lip+.25*lathe;
      ao*=1.-.27*bed;
    }
  }
}

// Mark the actual side hatch and insulated cassettes. The transfer
// firm's split U and inward arrow share proportions with its 100-unit
// casting. Clinical loads get a fine countercut in a pair of leaves.
float freightSeal(vec2 q,bool medical,float aa){
  vec2 a=abs(q);
  if(!medical){
    float flange=roadRule(a.x-.365,.094,aa)*roadRule(q.y,.389,aa);
    float bar=roadRule(a.y-.30,.091,aa)*roadRule(a.x-.251,.211,aa);
    float arrow=roadRule(q.y,.088,aa)*roadRule(q.x+.09,.113,aa);
    float nose=smoothstep(.01-aa,.01+aa,q.x)*(1.-smoothstep(.194-aa,.194+aa,q.x+a.y));
    return max(max(bar,flange),max(nose,arrow));
  }
  vec2 v=q*sign(q.x+.15*q.y);
  float outer=length((v-vec2(-.093,.005))*vec2(1.16,.935));
  float inner=length((v-vec2(-.183,.114))*vec2(1.086,.821));
  float cut=roadRule(v.x-.072+.133*v.y+.147*v.y*v.y,.017,aa);
  return max(cut,(1.-smoothstep(.487-aa,.487+aa,outer))*smoothstep(.497-aa,.497+aa,inner))*
         (1.-smoothstep(.423-aa,.49+aa,a.y));
}
void coldChain(vec3 p,float unit,float aa,float side,inout vec3 panel){
  float station=round((p.z+2.599)/.489);
  bool medical=mod(unit,3.)<1.;
  vec3 ink=medical?vec3(.103,.033,.057):vec3(.072,.064,.124);
  vec3 stamp=medical?vec3(.665,.459,.379):vec3(.539,.474,.709);
  if(abs(p.x-1.169)<.0025&&p.z> -1.05&&p.z< -.205){
    vec2 q=vec2(-p.z-.614,p.y-2.031);
    float plaque=roadRule(q.x,.29,aa)*roadRule(q.y,.067,aa);
    float sig=freightSeal((q+vec2(.167,0.))/.127,medical,aa/.127);
    float id=max(roadDie((q-vec2(.109,0.))/1.56,int(floor(unit*.1)),aa/1.56),
                 roadDie((q-vec2(.203,0.))/1.56,int(mod(unit,10.)),aa/1.56));
    vec3 seal=mix(ink,stamp,max(sig,id));
    panel=mix(panel,seal,plaque*side);
  }
  if(station>=0.&&station<(p.x>0.?3.:6.)&&abs(abs(p.x)-1.118)<.0025){
    vec2 q=vec2(-(p.z+2.599-.489*station)*sign(p.x),p.y-1.466);
    float lock=roadRule(q.x,.166,aa)*roadRule(q.y,.044,aa);
    float barcode=1.-smoothstep(.142-aa,.142+aa,abs(q.x));
    float check=max(smoothstep(.09-aa,.09+aa,q.x),max(roadRule(q.x+.085,.034,aa),roadRule(q.x-.012,.009,aa)));
    panel=mix(panel,mix(ink,stamp,barcode*check),side*lock);
  }
}

// A single directed spray fan per real axle. Use the same wheelbase as
// the motion schedule and the two field equipment chassis. The plume
// trails the arch, breaking into thin drips towards the sill.
float roadPlume(vec3 p,int job,float grain){
  vec4 h=job==1?vec4(.406,-1.22,1.18,1.18):
         job==2||job==5?vec4(.477,-2.23,-1.01,2.05):
         job==3?vec4(.402,-1.88,1.88,1.88):
         job==6?vec4(.456,-1.69,1.736,1.736):
         job==7?vec4(.548,-2.525,-.94,2.335):vec4(.343,-1.51,1.49,1.49);
  vec3 stations=vec3(p.z)-h.yzw;
  float back=h.x+.12+.85*max(0.,p.y-h.x);
  vec3 delta=abs(stations+back);
  float span=min(delta.x,min(delta.y,delta.z));
  float fan=1.-smoothstep(.052,.32+grain*.27,span);
  float low=1.-smoothstep(.68*h.x,h.x*2.39,p.y+.19*(grain-.5));
  return fan*low;
}
// Both pressing and finish live in unsteered chassis metres. Keep the
// adjacent doors on one crown so a building slides along an entire side.
// The coarse bend of a bonnet is about 12 mm across a 0.78 m half-span.
// Tool marks die out first. The broad crown remains at traffic scale.
void roadPress(float lot,vec3 p,vec3 n,float px,int stock,float film,vec2 lacquer,
    inout vec3 colour,inout vec3 slope,inout float rough,inout float metal,inout float ao){
  float code=-lot-1.,slot=mod(code,64.);
  int job=int(floor(code/64.)),yard=int(floor(slot/21.));
  float unit=mod(slot,21.);
  bool saloon=job==0||job==4;
  vec3 w=abs(n);
  bool top=w.y>max(w.x,w.z),side=w.x>w.z;
  vec2 uv=top?p.zx:side?p.zy:p.xy;
  float read=1.-smoothstep(.025,.145,px);
  float grain=1.-smoothstep(.0025,.018,px);
  float exposed=smoothstep(.045,.16,p.y);
  float damp=yard==0?.062:yard==1?.031:0.;
  float clean=1.-smoothstep(.08,.47,film);
  float variation=lumenHash(vec2(unit,17.))-.5;
  float specularAge=.032*variation+.24*film;
  // 65/66 are deliberately exposed satin and lathe-cut metal. A service
  // lip should carry a narrow glint against a dark socket, even in shade.
  if(stock==65||stock==66){
    bool turned=stock==66;
    float grainLine=0.;
    if(grain>0.)grainLine=grain*(lumenPick(uv*vec2(3.7,153.)+slot)-.5);
    vec3 tool=top?vec3(1.,0.,0.):vec3(0.,1.,0.);
    slope=slope*(turned?.32:.53)+tool*(.025*grainLine);
    float polish=(turned?.162:.252)+.42*specularAge+.074*grainLine;
    rough=clamp(mix(polish,rough,.17)+.19*film,.143,.595);
    metal=mix(metal,turned?.957:.868,.8*clean+.16);
    colour*=1.+(.058*grainLine+.09*clean)*(turned?1.:.68);
    return;
  }
  // Moulded boots and flexible backs of the air inlets should return
  // less sky than the powder-coated vanes in front of them.
  if(stock==67||stock==73||stock==68){
    bool hard=stock==68;
    float graphite=dot(colour,vec3(.25,.66,.09));
    float opening=1.-smoothstep(.019,.066,graphite);
    float bay=smoothstep(.61,.95,w.z)*(1.-smoothstep(.79,1.55,p.y));
    float recess=opening*(.21+.33*bay+.12*(1.-exposed));
    colour*=1.-recess;
    ao*=1.-.59*recess;
    metal=hard?.088*clean:0.;
    rough=hard?.43+.12*opening+.17*film:stock==67?.76+.107*opening:.679+.104*film;
    slope*=hard?.61:.48;
    return;
  }
  if(stock!=64&&stock!=72&&stock!=69)return;
  bool enamel=stock==72;
  // Insulation flanks, municipal cabs and a private clear coat are
  // finished by different processes. Freight keeps a low gloss.
  bool cargo=job==5&&p.z<.321&&p.y>1.03;
  float target=cargo?.414:stock==69?.337:!enamel?.357:
    job==4?.212:job==0?.237:job==3?.297:job==1?.346:.323;
  // The production clear coat is registered on the bare panel. Preserve
  // its measured gloss while applying normal yard film and washing.
  if(stock==69&&lacquer.x>9.5&&lacquer.x<12.5)target=lacquer.y;
  float cover=clamp(film*1.85,0.,.84);
  float wash=0.;
  if(read>0.)wash=read*(lumenPick(uv*vec2(2.16,4.71)+slot)-.5);
  target+=.061*wash+specularAge-damp*.33*clean;
  rough=clamp(mix(target,rough,.12+.56*cover),.181,.795);
  metal=mix(metal,(saloon&&enamel?.046:.006)*clean,.94);
  float low=1.-smoothstep(.18,.64,p.y);
  colour*=1.-.113*low-.069*cover+.104*wash;
  ao*=1.-low*(.083+.109*max(0.,-n.y));
  // Preserve long, stable press lines on the hard surface. Avoid a
  // high-frequency normal that would turn moving reflections to glitter.
  slope*=mix(saloon?.24:.37,.58,cover);
  if(read>0.){
    float topBend=saloon?.038:.017;
    vec3 press=vec3(clamp(p.x,-1.,1.)*topBend,
      clamp((p.y-(saloon?.82:1.12))*.043,-.017,.022),
      clamp(p.z*.0078,-.016,.016));
    float lip=roadRule(p.y-(saloon?.794:.911),.063,clamp(px,.001,.072));
    press.y+=lip*.013*w.x;
    press.y+=.006*wash;
    press-=n*dot(n,press);
    slope+=press*(cargo?.19:enamel?1.:.47)*read;
  }
}

float cityCoat(float lot,vec3 p,vec3 n,float px,bool painted,inout vec3 colour,
    inout float rough,inout float metal,inout float ao){
  float code=-lot-1.,slot=mod(code,64.),unit=mod(slot,21.);
  int job=int(floor(code/64.)),yard=int(floor(slot/21.));
  bool cab=job==0,cleaner=job==1,tractor=job==2,coach=job==3,estate=job==4;
  bool cold=job==5,field=job>5;
  float seed=lumenHash(vec2(unit+floor(code/64.)*23.,5.8));
  float grain=lumenHash(vec2(unit,lot));
  float aa=clamp(px*.74,.001,.064),readable=1.-smoothstep(.024,.139,px);
  if(painted){
    vec3 dark=vec3(.031,.039,.044),shell=vec3(.46,.455,.391);
    vec3 brass=vec3(.445,.218,.044),cool=vec3(.092,.208,.223);
    vec3 depot=yard==0?vec3(.042,.125,.114):yard==1?vec3(.084,.138,.218):vec3(.249,.083,.033);
    // Seven production runs, each with three ages in the existing
    // depot register. Keep the paint identity independent of detail,
    // steer angle and simulated time. These are linear reflectances.
    int line=int(mod(5.*unit+float(yard),7.));
    vec3 zinc=vec3(.337,.364,.362),slate=vec3(.056,.093,.147);
    vec3 claret=vec3(.218,.043,.026),pine=vec3(.047,.108,.076);
    vec3 sand=vec3(.359,.259,.149),base,trim;
    float belt=.74;
    if(cab){
      // Hire cars share a dark roof rail and a two-line taximeter stripe.
      base=line<3?mix(brass,vec3(.287,.112,.028),grain*.65):
           line==3?shell:line==4?slate:dark*1.48;
      trim=line<4?dark:brass;belt=.696;
    }else if(coach){
      // Municipal skirt and enamel waist, with a pale sun roof even
      // on express coaches fitted with a dark wrap at window height.
      vec3 skirt=line<3?depot:line==3?slate:line==4?claret:line==5?pine:dark*1.63;
      vec3 upper=line==1||line==3?zinc:line==2?mix(depot,cool,.42):line==6?sand:shell;
      base=mix(skirt*(.81+.32*seed),upper,smoothstep(.925,.945,p.y));
      base=mix(base,shell,smoothstep(2.28,2.35,p.y));
      trim=yard==2||line==2?shell:vec3(.434,.309,.105);belt=.802;
    }else if(estate){
      // No service markings on private cars. Keep the clear coat stable
      // across every door instead of swapping colour behind the driver.
      base=line==0?slate:line==1?claret:line==2?zinc:line==3?sand:
           line==4?pine:line==5?vec3(.169,.235,.257):dark;
      trim=vec3(.153,.157,.148);belt=.321;
    }else if(cold){
      // Insulated panels and a cold-chain seal run behind the cab.
      vec3 tractorPaint=line<3?cool*.82:line<5?depot:line==5?zinc:claret;
      base=mix(shell*(.9+.19*seed),tractorPaint,smoothstep(.334,.358,p.z));
      trim=vec3(.145,.323,.359);belt=.833;
    }else{
      if(field){
        base=mix(vec3(.154,.137,.081),vec3(.225,.081,.041),seed);
      }else if(cleaner){
        base=line<3?mix(brass,vec3(.35,.085,.024),seed):
             line==3?depot:line==4?shell:line==5?claret:slate;
      }else{
        base=line<3?mix(depot,vec3(.171,.177,.157),seed):
             line==3?pine:line==4?brass:line==5?zinc:vec3(.278,.064,.025);
      }
      trim=cleaner?(line<3||line==4?dark:shell):vec3(.43,.29,.105);belt=field?.763:.819;
    }
    // Preserve the original dies' highlights and the biome undercoat.
    // The dark cobalt estate and pickup primer reaches about .04
    // linear luminance after the upload's rocker shadow. Graphite and
    // rubber are separate stock, so retain dye on that shaded primer.
    float face=smoothstep(estate?.009:.035,estate?.052:.161,dot(colour,vec3(.27,.61,.12)));
    vec3 panel=mix(colour,base*(.89+.17*grain),.77*face);
    vec3 w=abs(n);
    float sides=smoothstep(.75,.96,w.x);
    float stripe=roadRule(p.y-belt,coach?.056:estate?.009:.027,aa);
    if(cab||coach)stripe=max(stripe,roadRule(p.y-belt+.097,.011,aa));
    if(cab)panel=mix(panel,dark,smoothstep(1.31,1.383,p.y)*.81);
    panel=mix(panel,trim,stripe*readable*sides*face);
    // A small reflective pair low on the rear corners only. Never
    // stretch warning chevrons over a saloon or the entire windscreen.
    float tail=smoothstep(.86,.978,-n.z);
    if((cleaner||tractor||field||cold)&&p.z< -1.8&&tail>.0){
      float width=field?.91:cleaner?.736:.834;
      float reflector=roadRule(abs(p.x)-width,.155,aa)*roadRule(p.y-.456,.067,aa);
      float split=roadRule(abs(p.x)+p.y-width-.456,.031,aa);
      panel=mix(panel,mix(brass,shell,split),reflector*readable*tail);
    }
    if(tail>.2&&p.z< -1.87&&abs(p.x)<.273&&px<.059){
      vec2 q=vec2(-p.x,p.y-(field?.621:estate?.558:cab?.452:.498));
      float tray=roadRule(q.x,.219,aa)*roadRule(q.y,.084,aa);
      float stamp=roadRule(q.x,.202,aa)*roadRule(q.y,.058,aa);
      vec3 plate=mix(dark,vec3(.477,.467,.389),stamp);
      if(px<.014&&stamp>0.){
        float glyph=roadDie(vec2(q.x+.03,q.y),int(floor(unit*.1)),aa);
        glyph=max(glyph,roadDie(vec2(q.x-.03,q.y),int(mod(unit,10.)),aa));
        plate=mix(plate,dark,glyph*(1.-smoothstep(.004,.014,px)));
      }
      panel=mix(panel,plate,tray*tail*(1.-smoothstep(.031,.058,px)));
    }
    if(cold&&p.y>1.387&&p.y<2.473&&p.z<.259&&sides>.01&&px<.043)
      coldChain(p,unit,aa,sides*(1.-smoothstep(.014,.042,px)),panel);
    float sun=max(n.y,0.)*(.04+.12*grain);
    float rub=lumenPick(vec2(p.z*4.2,p.y*113.)+unit)*roadRule(p.y-.461,.055,aa)*sides;
    colour=mix(panel,vec3(.197,.184,.154),sun+rub*readable*(field?.39:.14));
    rough=mix(rough,(estate?.316:coach?.475:.409)+.103*grain+.084*rub,face*.76);
  }
  // Avoid reapplying the apron dust to a moving chassis. Local broad
  // streaks remain visible at traffic scale. Salt, sand and wet road
  // debris have different falloffs and different specular response.
  float duty=field?.91:tractor||cleaner?.78:coach?.56:estate?.29:.45;
  vec2 skin=(abs(n.y)>.72?p.xz:abs(n.x)>.7?p.zy:p.xy)+unit;
  float low=1.-smoothstep(.22,.97,p.y);
  float seam=lumenPick(skin*vec2(3.7,1.32));
  float dirt=(.31+.46*grain)*duty;
  float running=max(0.,1.-abs(n.y));
  float drops=.43,flecks=.17,fan=0.;
  if(readable>0.){
    float hair=1.-smoothstep(.006,.032,px);
    drops=mix(.43,lumenPick(skin*vec2(31.,2.3)),readable);
    if(hair>0.){
      float grains=lumenPick(skin*vec2(92.,67.));
      flecks=mix(.17,smoothstep(.58,.792,grains),hair);
    }
    fan=roadPlume(p,job,seam)*smoothstep(.5,.79,abs(n.x))*readable;
  }
  float tail=smoothstep(.71,.93,-n.z)*(1.-smoothstep(.387,1.63,p.y));
  float stripe=running*smoothstep(.44,.873,drops)*(.25+.75*seam);
  float saltLine=roadRule(p.y-.374-.08*(seam-.5),.027,aa)*running;
  float wash=low*(.31+.33*seam+.27*flecks)+.19*tail+.12*max(n.y,0.)*seam;
  float roadFilm=clamp(dirt*(wash+.21*stripe+.58*fan),0.,.62);
  vec3 deposit=yard==0?vec3(.054,.053,.043):yard==1?vec3(.159,.163,.162):vec3(.161,.089,.046);
  if(yard==1){
    roadFilm*=.64;
    roadFilm+=.17*duty*readable*saltLine*(flecks+.36*drops);
  }
  if(yard==2)roadFilm+=dirt*.096*max(0.,n.y)*(.66+drops);
  if(yard==0)roadFilm+=dirt*.24*stripe*low;
  // Keep the black gasket black and the edge of a turned lip legible.
  roadFilm*=painted?1.:.54;
  colour=mix(colour,deposit,roadFilm);
  rough=mix(rough,yard==0?.631:.872,roadFilm);
  metal*=1.-.71*roadFilm;
  ao*=1.-.123*fan-.075*low;
  return roadFilm;
}
#endif
`
