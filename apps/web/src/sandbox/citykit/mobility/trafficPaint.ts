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
void cityCoat(float lot,vec3 p,vec3 n,float px,bool painted,inout vec3 colour,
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
    vec3 base,trim;
    float belt=.74;
    if(cab){
      // Hire cars share a dark roof rail and a two-line taximeter stripe.
      base=seed<.56?mix(brass,vec3(.287,.112,.028),grain*.65):dark*1.48;
      trim=seed<.56?dark:brass;belt=.696;
    }else if(coach){
      // Enclosed glass, warm upper shell, a continuous municipal skirt.
      base=mix(depot*(.73+.38*seed),shell,smoothstep(.925,.945,p.y));
      trim=yard==2?shell:vec3(.434,.309,.105);belt=.802;
    }else if(estate){
      // No service markings on private cars. Keep the clear coat stable
      // across every door instead of swapping colour behind the driver.
      base=seed<.19?vec3(.063,.095,.129):seed<.39?vec3(.118,.059,.048):
           seed<.55?vec3(.342,.366,.337):seed<.79?vec3(.194,.161,.115):dark;
      trim=vec3(.153,.157,.148);belt=.321;
    }else if(cold){
      // Insulated panels and a cold-chain seal run behind the cab.
      base=mix(shell*(.9+.19*seed),cool*.82,smoothstep(.334,.358,p.z));
      trim=vec3(.145,.323,.359);belt=.833;
    }else{
      base=cleaner?mix(brass,vec3(.35,.085,.024),seed):
        field?mix(vec3(.154,.137,.081),vec3(.225,.081,.041),seed):
        mix(depot,vec3(.171,.177,.157),seed);
      trim=cleaner?dark:vec3(.43,.29,.105);belt=field?.763:.819;
    }
    // Preserve the original dies' highlights and the biome undercoat.
    float face=smoothstep(.035,.161,dot(colour,vec3(.27,.61,.12)));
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
    float sun=max(n.y,0.)*(.04+.12*grain);
    float rub=lumenPick(vec2(p.z*4.2,p.y*113.)+unit)*roadRule(p.y-.461,.055,aa)*sides;
    colour=mix(panel,vec3(.197,.184,.154),sun+rub*readable*(field?.39:.14));
    rough=mix(rough,(estate?.316:coach?.475:.409)+.103*grain+.084*rub,face*.76);
  }
  // The stock vehicle film already collects at arches and low doors.
  // An even weather key leaves the whole vehicle on one service history.
  vec3 baseColour=colour;
  float before=rough;
  fleetWear(2.*(unit+1.),p,n,px,false,colour,rough,metal,ao);
  float dirt=field?.97:tractor||cleaner?.86:estate?.46:coach?.57:.65;
  colour=mix(baseColour,colour,dirt);
  rough=mix(before,rough,dirt);
}
#endif
`
