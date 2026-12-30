import type { PortTheme } from '../../berths/reserve'

import { salesStages } from '../garages/salesStages.ts'
import sizes from '../../urban/fronts/sizes.json' with { type: 'json' }

// Generate static reflection geometry from the layout the mesh uses.
// The launch finish supplies the model key. No lookup sampler, scene
// traversal or new material variants are needed at draw time.
function displayBays(){
  const stages=new Map<number,string>()
  const tuple=(...xs:number[])=>'vec'+xs.length+'('+xs.map(x=>x.toFixed(7)).join(',')+')'
  for(const family of [99,100,101]){
    const u=sizes[family-90][0]
    for(const programme of [false,true]){
      const {cars,mullions}=salesStages(family,programme,u)
      cars.forEach(({id,x,d,y,c,s,u:half,v},i)=>{
        if(id<10||stages.has(id))return
        const axis=tuple(c,-s,s,c).replace('vec4','mat2')
        const run=tuple(half,v,mullions[i]-x,mullions[i+1]-x)
        stages.set(id,'if(id=='+id+'){basis='+axis+';platform='+run+
          ';datum='+tuple(x,y,d,u)+';}')
      })
    }
  }
  return [...stages.values()].join('\n  else ')
}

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
#if defined(LUMEN) && defined(THIN_INSTANCES) && defined(UV1) && defined(PORT_FACE) && defined(DIFFUSE) && defined(VERTEXCOLOR) && !defined(PROFILE_PANES) && !defined(CITY_SHAPES)
  #define DEALER_FLOOR
#endif
float roadRule(float d,float w,float aa){
  return 1.-smoothstep(w-aa,w+aa,abs(d));
}
// Two stamped depot digits. Use the same die on a repaired panel.
float roadDie(vec2 p,int digit,float aa,float bias){
  int mask=digit==0?63:digit==1?6:digit==2?91:digit==3?79:digit==4?102:
           digit==5?109:digit==6?125:digit==7?7:digit==8?127:111;
  int bits=p.y>0.?(p.x>0.?2:32):(p.x>0.?4:16);
  int bars=abs(p.y)<.017?64:(p.y>0.?1:8);
  vec2 a=abs(p);
  float upright=roadRule(a.x-.017,.0039+bias,aa)*roadRule(a.y-.017,.0148,aa);
  float crossbar=roadRule(min(a.y,abs(a.y-.034)),.0038+bias,aa)*roadRule(a.x,.016,aa);
  return max((mask&bits)!=0?upright:0.,(mask&bars)!=0?crossbar:0.);
}
float roadDie(vec2 p,int digit,float aa){
  return roadDie(p,digit,aa,0.);
}
// The two depot numbers keep their original seats. The surrounding
// letters identify the issuing office, vehicle class and series. Draw a
// continuous outline in millimetres, with round tool ends at the joins.
// This is evaluated only inside the rear registration pan.
float pressStroke(vec2 v,vec2 a,vec2 b){
  vec2 e=b-a;
  return length(v-a-e*clamp(dot(v-a,e)/dot(e,e),0.,1.));
}
float pressLetter(vec2 q,int key){
  vec2 A=vec2(-17.,34.),B=vec2(17.,34.),C=vec2(17.,-34.),D=vec2(-17.,-34.);
  vec2 E=vec2(-17.,1.),G=vec2(17.,1.);
  float stem=pressStroke(q,A,D);
  float cap=pressStroke(q,A,B);
  if(key==0||key==1){ // R / P
    float arc=q.x< -17.?length(vec2(q.x+17.,abs(q.y-17.5)-16.5)):
                abs(length(vec2(max(q.x-1.,0.),q.y-17.5))-16.5);
    float foot=pressStroke(q,vec2(-6.,1.),C);
    return min(stem,min(arc,key==0?foot:99.));
  }
  if(key==2)return min(stem,min(cap,pressStroke(q,E,vec2(11.,1.)))); // F
  if(key==3)return min(stem,pressStroke(q,C,D)); // L
  if(key==4)return min(cap,pressStroke(q,vec2(0.,34.),vec2(0.,-34.))); // T
  if(key==5){ // C
    vec2 p=vec2(q.x,max(0.,abs(q.y)-17.));
    float bowl=abs(length(p)-17.);
    return q.x>0.&&abs(q.y)<23.?length(vec2(q.x-15.9,abs(q.y)-23.)):bowl;
  }
  if(key==6)return min(stem,min(pressStroke(q,E,B),pressStroke(q,vec2(-8.,10.),C))); // K
  if(key==7)return min(pressStroke(q,A,C),min(stem,pressStroke(q,B,C))); // N
  if(key==8)return min(stem,min(pressStroke(q,E,G),pressStroke(q,B,C))); // H
  if(key==9)return min(pressStroke(q,B,D),min(cap,pressStroke(q,C,D))); // Z
  if(key==10){ // U
    if(q.y>34.)return length(vec2(abs(q.x)-17.,q.y-34.));
    return abs(length(vec2(q.x,min(q.y+17.,0.)))-17.);
  }
  return min(pressStroke(vec2(abs(q.x),q.y),vec2(17.,-34.),vec2(0.,34.)),
             pressStroke(q,vec2(-10.,-9.),vec2(10.,-9.))); // A
}
float pressNumeral(vec2 p,int d){
  // The shoulder and base of a zero follow a single rolled bolster.
  if(d==0)return abs(length(vec2(p.x,max(0.,abs(p.y)-17.)))-17.);
  if(d==1){
    // Narrow digits have more side bearing at full inscription size.
    return min(pressStroke(p,vec2(16.,34.),vec2(16.,-34.)),
               pressStroke(p,vec2(16.,34.),vec2(4.,21.)));
  }
  // A 6.8 mm forming radius joins the straight runs. The middle
  // crossbar meets the spines tangentially where both continue.
  vec2 r=abs(p);
  if(r.x>10.2&&r.y>27.2){
    bool corner=p.y>0.?(p.x>0.?d!=4&&d!=5&&d!=6:d==5||d==6||d==8||d==9):
      (p.x>0.?d==3||d==5||d==6||d==8||d==9:d==2||d==6||d==8);
    if(corner)return abs(length(r-vec2(10.2,27.2))-6.8);
  }
  int die=d==2?91:d==3?79:d==4?102:d==5?109:d==6?125:d==7?7:d==8?127:111;
  vec2 a=abs(p);
  int upright=p.y>0.?(p.x>0.?2:32):(p.x>0.?4:16);
  int level=a.y<17.?64:(p.y>0.?1:8);
  float spine=length(vec2(a.x-17.,max(a.y-34.,0.)));
  float crossbar=length(vec2(max(a.x-17.,0.),min(a.y,abs(a.y-34.))));
  return min((die&upright)!=0?spine:99.,(die&level)!=0?crossbar:99.);
}
vec3 registrationInk(vec2 point,float px,int yard,int job,float unit,out float gleam){
  vec2 q=1000.*point;
  vec2 edge=abs(q);
  float width=clamp(px*681.,.49,18.);
  vec3 ink=vec3(.009,.014,.018);
  vec3 backing=yard==2?vec3(.531,.405,.236):yard==1?vec3(.504,.544,.535):vec3(.526,.491,.381);
  vec3 enamel=yard==2?vec3(.368,.059,.019):yard==1?vec3(.034,.132,.227):vec3(.024,.152,.122);
  float seat=min(207.-edge.x,67.-edge.y);
  float sheet=smoothstep(-width,width,seat);
  vec3 result=mix(vec3(.026,.032,.039),backing,sheet);
  float rim=1.-smoothstep(1.-width,1.+width,abs(seat-4.5));
  float stamp=1.-smoothstep(7.-width,7.+width,abs(q.x+192.));
  result=mix(result,ink,.57*rim*sheet);
  result=mix(result,enamel,stamp*sheet);
  // Six characters, nominal 8 mm stroke and 68 mm cap height. Compute
  // a single nearest punch at each pixel and filter across its edge.
  float press;
  if(edge.x<60.){
    int number=int(q.x<0.?floor(unit*.1):mod(unit,10.));
    press=pressNumeral(vec2(q.x<0.?q.x+30.:q.x-30.,q.y),number);
  }else{
    bool outer=edge.x>=121.;
    int depot=yard==0?0:yard==1?2:5;
    int serial=int(mod(3.*unit+float(job)+7.*float(yard),12.));
    int key=q.x<0.?(outer?depot:(job==0?11:job==4?3:job==3?4:job==5?2:7)):
                   (outer?serial:int(mod(7.*unit+float(job*3)+2.,12.)));
    press=pressLetter(vec2(q.x-sign(q.x)*(outer?150.:92.),q.y),key);
  }
  float halfStroke=4.37+3.53*smoothstep(.004,.012,px);
  float relief=1.-smoothstep(halfStroke-width,halfStroke+width,press);
  float clarity=1.-smoothstep(.012,.026,px);
  float border=1.-smoothstep(halfStroke+.8-width,halfStroke+.8+width,press);
  result=mix(result,backing*1.75,max(0.,border-relief)*clarity);
  result=mix(result,ink,relief*clarity);
  // Swaged-in bushes, validation strip, registration foil and locating
  // slots remain outside the characters' live area.
  if(px<.013){
    float d=length(vec2(edge.x-169.,edge.y-53.));
    float pin=smoothstep(5.7+width,6.8+width,d);
    float boss=smoothstep(2.3-width,4.6+width,d);
    vec3 bush=mix(ink,vec3(.247,.256,.251),boss);
    result=mix(result,bush,(1.-pin)*clarity);
    float tag=roadRule(q.x-190.,7.,width)*roadRule(q.y-27.,15.,width);
    float proof=roadRule(q.x+192.,4.7,width)*roadRule(q.y-29.,6.,width);
    result=mix(result,enamel,.94*tag);
    result=mix(result,backing,proof);
    float rule=roadRule(q.y+51.,1.67,width)*roadRule(q.x,59.,width);
    result=mix(result,enamel,.78*rule*clarity);
  }
  gleam=sheet*(1.-relief*clarity);
  return result;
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
  #ifdef DEALER_FLOOR
    bool displayWheel=motorLights.x>3.5&&motorLights.y<0.;
    if(displayWheel)dust*=.043;
  #endif
  if(rubber){
    // Two fine witness bands and the mould texture break up a polished
    // shoulder. A clean tread on the contact strip, dirt around the bead.
    float rib=max(roadRule(rho-.866,.006,aa),roadRule(rho-.732,.009,aa));
    float grain=.46;
    if(nearTyre>0.)grain=mix(grain,lumenPick(offset*74.+slot),nearTyre);
    float scuff=smoothstep(.73,.947,rho)*(1.-smoothstep(.953,1.003,rho));
    vec3 compound=colour;
    vec3 gum=mix(vec3(.009,.011,.012),min(colour,vec3(.031)),.36);
    gum*=.9+.18*grain+.19*rib*nearTyre;
    colour=mix(gum,powder,dust*(.03+(.081+.188*grain)*scuff));
    metal=0.;rough=clamp(.795-.132*scuff-.037*grain-.112*rib*nearTyre,.46,.89);
    #ifdef DEALER_FLOOR
      // Retain the tooling rings and dry grooves, buff only the cheek.
      if(displayWheel){
        float land=smoothstep(.677,.792,rho)*(1.-smoothstep(.878,.96,rho));
        rough-=.089*land;
        colour*=.973+.054*rib;
      }
    #endif
    // Only the 343 mm turbine and GT tyres on their two road axles.
    // The compact service fleet shares that gauge but keeps its own
    // mould and age. Preserve the distant draw and every fixed seal.
    int casing=int(floor((-lot-1.)/64.));
    bool compact=(casing==10||casing==17)&&abs(axle.x-.08575)<.0004&&
      min(abs(axle.y+30.49),abs(axle.y+33.49))<.004;
    if(compact&&nearTyre>0.){
      // Groove floors are pigmented separately in the mould. Use the
      // measured stock to shelter them from the radial dust treatment.
      float value=dot(compound,vec3(.3,.6,.1));
      float groove=1.-smoothstep(.0016,.0058,value);
      float tread=smoothstep(.885,.934,rho)*(1.-smoothstep(.973,1.+aa,rho));
      float rise=smoothstep(.012,.027,value);
      float relief=1.-smoothstep(.028,.085,abs(rho-.839));
      float cure=roadRule(rho-.794,.005,aa);
      float grit=grain;
      float shoulder=(.043+.099*grit)*tread;
      float print=nearTyre*rise*relief;
      // Only the raised lugs scrub against the road. Keep the recessed
      // collector rough even where its radial coordinate spans the crown.
      float exposed=1.-.94*groove;
      float scatter=dust*(.012+.011*grit+shoulder)*exposed;
      vec3 carbon=mix(vec3(.0084,.0095,.0101),min(compound,vec3(.034)),.39);
      carbon*=.97+.085*grit+.237*print-.12*cure;
      colour=mix(colour,mix(carbon,powder,scatter),nearTyre);
      float cured=clamp(.818+.043*groove-.114*tread*exposed-.086*print-.061*grit-.09*cure,.57,.89);
      ao*=1.-nearTyre*(.387*groove+.11*cure);
      #ifdef DEALER_FLOOR
        if(displayWheel)cured=max(.54,cured-.075*relief);
      #endif
      rough=mix(rough,cured,nearTyre);
    }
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
      #ifdef DEALER_FLOOR
        if(displayWheel){
          float edge=smoothstep(.5,.59,rho);
          float turned=fitted.z>65.5?1.:0.;
          rough=mix(rough,.249-.062*turned-.027*edge+.043*bed,.79);
          metal=mix(metal,.871+.082*turned,.77);
          colour*=1.05+.151*edge+.082*lathe;
        }
      #endif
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
  #ifdef DEALER_FLOOR
    if(motorLights.x>3.5&&motorLights.y<0.){
      // The road atlas contains chipped paint at a truck scale. Filter
      // its slopes BEFORE adding long press lines and machining grain.
      // Keep the substrate, stamped number die and ceramic badges.
      bool enamel=stock==69&&lacquer.x>9.5&&lacquer.x<17.5;
      bool alloy=stock==65||stock==66;
      bool trim=stock==67||stock==68||stock==73;
      if(enamel||trim||alloy){
        float k=enamel?.052:trim?.087:.158;
        slope*=k*(.53+.47*grain);
        vec3 source=pow(max(vColor.rgb,vec3(0.)),vec3(2.2));
        colour=mix(source,colour,enamel?.197:trim?.136:.421);
      }
    }
  #endif
  // 65/66 are deliberately exposed satin and lathe-cut metal. A service
  // lip should carry a narrow glint against a dark socket, even in shade.
  if(stock==65||stock==66){
    bool turned=stock==66;
    float grainLine=0.;
    if(grain>0.)grainLine=grain*(lumenPick(uv*vec2(3.7,153.)+slot)-.5);
    vec3 tool=top?vec3(1.,0.,0.):vec3(0.,1.,0.);
    slope=slope*(turned?.24:.39)+tool*(.016*grainLine);
    // The turned edge falls below a pixel before the milled landing.
    // Transfer unresolved tool marks into the specular lobe.
    float unresolved=(1.-grain)*(turned?.063:.042);
    float polish=(turned?.177:.265)+.42*specularAge+.047*grainLine+unresolved;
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
    // A carbon-loaded return has a broad dielectric reflection. Keep
    // the whole moulding above the .45 narrow reflection crossover,
    // including its rubbed high spots. This avoids a changing pattern of
    // pinprick reflections in the recess on successive frames.
    metal=hard?.037*clean:0.;
    rough=hard?.481+.087*opening+.147*film:stock==67?.748+.079*opening:.667+.094*film;
    slope*=mix(hard?.267:.316,.439,film)*(.72+.28*grain);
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
  bool topcoat=stock==69&&lacquer.x>9.5&&lacquer.x<17.5&&abs(lacquer.x-16.)>.5;
  bool demonstration=false;
  #ifdef DEALER_FLOOR
    demonstration=motorLights.x>3.5&&motorLights.y<0.;
  #endif
  if(topcoat){
    // The measured die includes the pigmented base. Resolve the much
    // smoother air/varnish interface across clean close panels only.
    // A municipal body keeps its powder coat. Show cars use the calibrated
    // gallery response and a vehicle rolling into the distance converges
    // to its original (filtered) scatter width.
    target=lacquer.y;
    if(saloon&&!demonstration)target*=1.-.275*clean*read;
  }
  float cover=clamp(film*1.85,0.,.84);
  float wash=0.;
  if(read>0.)wash=read*(lumenPick(uv*vec2(2.16,4.71)+slot)-.5);
  target+=.061*wash+specularAge-damp*.33*clean;
  float clearFilm=topcoat&&saloon&&!demonstration?clean*read:0.;
  rough=clamp(mix(target,rough,(.12-.063*clearFilm)+.56*cover),
    .181-.041*clearFilm,.795);
  metal=mix(metal,(saloon&&enamel?.046:.006)*clean,.94);
  float low=1.-smoothstep(.18,.64,p.y);
  colour*=1.-.113*low-.069*cover+.104*wash;
  ao*=1.-low*(.083+.109*max(0.,-n.y));
  // Preserve long, stable press lines on the hard surface. Avoid a
  // high-frequency normal that would turn moving reflections to glitter.
  slope*=mix(topcoat?.13:saloon?.206:.319,.55,cover);
  if(topcoat){
    // The flake is buried under the clear film. Use panel-scale flake
    // alignment in the base colour and leave the top coat uninterrupted.
    float flow=clamp(.61*w.y+.29*w.x+.1*exposed,0.,1.);
    vec3 pigment=mix(vec3(.87,.86,.87),vec3(1.053,1.073,1.081),flow);
    colour*=mix(vec3(1.),pigment,clean*read);
    // Flake alignment rolls from the hood to the flanks. A drip cuts
    // the reflection but never has a bright specular edge on the tread.
    metal=mix(metal,.073+.026*flow+clearFilm*(.072+.037*flow),clean);
    float fall=clearFilm*(1.-flow);
    colour*=1.-.154*fall;
    if(grain>.0&&clearFilm>.0){
      float pearl=lumenPick(uv*vec2(227.,143.)+unit)-.5;
      colour*=1.+.046*pearl*grain*clearFilm;
    }
    #if defined(VERTEXCOLOR) && defined(THIN_INSTANCES) && defined(PORT_FACE) && defined(DIFFUSE)
    // Road varnish. A dyed panel shares the port's chipped enamel atlas,
    // but the texture lies below a continuous clear layer. Resolve the
    // registered pigment with its baked shading through the clean areas.
    // Leave the charted exhibition finish and both work bodies alone.
    if(lot<0.&&motorLights.x<=3.5&&read>0.&&(lacquer.x<14.5||lacquer.x>16.5)){
      // The varnish covers the corrosion and tool marks in the common
      // enamel tile even when there is road dirt on top of the car.
      float haze=smoothstep(.055,.24,film);
      float spray=clamp(1.31*film+.047*haze,0.,.7);
      float seal=read*(1.-.18*spray);
      vec3 base=pow(max(vColor.rgb,vec3(0.)),vec3(2.2));
      float face=smoothstep(-.29,.83,n.y);
      // A metal flake base under tinted resin. Flakes laid parallel
      // to the panel take the widest part of the sky on a bonnet.
      // The sides see less of it and reveal more of the dark ground.
      // The broad reflection then travels over a continuous air film.
      float grainLight=smoothstep(-.195,.74,n.y+.17*w.z);
      float chroma=max(base.r,max(base.g,base.b))-min(base.r,min(base.g,base.b));
      float pearl=smoothstep(.018,.209,chroma);
      vec3 flop=mix(vec3(.63,.61,.63),vec3(.94,.97,1.),grainLight);
      vec3 dye=base*mix(vec3(.902),flop,.48+.52*pearl)*(1.+.013*wash-.135*low);
      // Deposit on top of the actual pigment. Revealing the underlying
      // chipped atlas here made dirt look like patches of missing paint.
      vec3 grit=yard==0?vec3(.051,.046,.036):yard==1?vec3(.197,.21,.216):vec3(.154,.079,.034);
      float dust=min(.37,film*(yard==0?.64:yard==1?.84:.93));
      vec3 skin=mix(dye,grit,dust);
      colour=mix(colour,skin,read*(.991-.072*dust));
      slope*=1.-read*(.976-.115*spray);
      float spread=.562*lacquer.y+.009+.014*variation+.007*wash-.052*damp;
      if(lacquer.x>12.5&&lacquer.x<14.5)spread+=.026;
      rough=mix(rough,clamp(spread+spray*(yard==0?.389:.557),.138,.695),read);
      // Dark finishes keep an almost dielectric surface. Orient the
      // bright flake in a lighter base without tinting the clear highlight
      // entirely. The light pass supplies both Fresnel and the sun lobe.
      float value=dot(base,vec3(.235,.692,.073));
      float fleck=smoothstep(.026,.188,value);
      float binder=.091+.153*fleck+.033*face;
      metal=mix(metal,binder*(1.-spray),seal);
      // Taller bodies and the short sport door leave the tool at
      // different heights. Blend each reveal into the physical shoulder
      // and wheel wings. A moving roofline should track along the die.
      bool coupe=lacquer.x>16.5;
      float rail=coupe?.721:lacquer.x<10.5?.727:lacquer.x<12.5?.79:.91;
      // Hold a single highlight across the shut gaps. A short ridge
      // through the door centre would tilt the return down again a
      // second time before the raised edge of the actual stamping.
      float hip=smoothstep(rail-.194,rail-.036,p.y)*(1.-smoothstep(rail+.053,rail+.199,p.y));
      float door=smoothstep(.75,.947,w.x)*(1.-smoothstep(.81,1.721,abs(p.z)));
      slope.y+=door*hip*seal*(coupe?.151:saloon?.088:.114);
      // A gently barrelled tool carries reflected posts along the
      // sill instead of compressing the whole scene at the door centre.
      slope.z+=door*seal*.029*clamp(p.z,-.92,.92);
    }
    #endif
  }
  #if defined(VERTEXCOLOR) && defined(THIN_INSTANCES) && defined(PORT_FACE) && defined(DIFFUSE)
  // Passenger enamel. Ordo shares its chassis and paint schedule with
  // the service pickup. Only the raw pressed skins carry this width.
  // Preserve the existing fleet colour and every stamped registration.
  if(enamel&&saloon&&lot<0.&&motorLights.x<=3.5&&read>0.&&abs(lacquer.x-(220.+float(job)))<.5){
    bool hire=job==0;
    float aa=clamp(px*.74,.001,.064);
    float number=max(abs(p.x)-.273,abs(p.y-(hire?.452:.558))-.148);
    float skin=p.z< -1.87?smoothstep(0.,.037,number):1.;
    float band=hire?min(abs(p.y-.696)-.027,abs(p.y-.599)-.011):abs(p.y-.321)-.009;
    if(w.x>.75)skin*=smoothstep(aa,aa+.019,band);
    float weight=skin*read;
    float grit=smoothstep(.028,.214,film);
    float spray=clamp(.93*film+.111*grit,0.,.88);
    // The private wagon uses a baked aluminium base and a polished
    // top layer. The hire car's harder wearing fleet finish has a
    // broader highlight, especially after repeated machine washes.
    float value=dot(colour,vec3(.235,.692,.073));
    float flake=smoothstep(.027,.231,value);
    float gauge=(hire?.19:.156)+.017*variation+.012*wash-.072*damp;
    float satin=hire?.068+.07*flake:.087+.169*flake;
    rough=mix(rough,clamp(gauge+spray*(yard==0?.332:.517),.146,.716),weight);
    metal=mix(metal,satin*(1.-spray),weight);
    colour*=1.-weight*(.069*wash+(hire?.053:.092)*(1.-smoothstep(-.23,.77,n.y)));
    slope*=1.-weight*((hire?.921:.966)-.28*grit);
    // Resolve the broad pressure face between the swage and the sill.
    // Stop the crown on the metal wing before the opening to the wheel.
    float door=smoothstep(.74,.96,w.x)*(1.-smoothstep(.856,1.408,abs(p.z)));
    float cut=hire?.559:.676;
    float rise=smoothstep(cut-.137,cut+.041,p.y)*(1.-smoothstep(cut+.076,cut+.191,p.y));
    slope.y+=door*rise*weight*(hire?.093:.163);
  }
  #endif
  if(read>0.){
    float topBend=saloon?.038:.017;
    vec3 press=vec3(clamp(p.x,-1.,1.)*topBend,
      clamp((p.y-(saloon?.82:1.12))*.043,-.017,.022),
      clamp(p.z*.0078,-.016,.016));
    float lip=roadRule(p.y-(saloon?.794:.911),.063,clamp(px,.001,.072));
    press.y+=lip*.013*w.x;
    press.y+=.006*wash;
    if(topcoat&&saloon){
      // Tension below the belt and the rolled hem. Keep the central
      // panel nearly planar. The normal changes at both drawn edges,
      // where actual stamped skins leave the flat tool.
      float shoulder=lacquer.x>16.5?.724:lacquer.x<10.5?.721:.784;
      float roll=smoothstep(shoulder-.162,shoulder+.026,p.y);
      float lower=1.-smoothstep(.239,.382,p.y);
      float flank=smoothstep(.69,.942,w.x)*(1.-smoothstep(.82,1.83,abs(p.z)));
      press.y+=flank*clean*(.076*roll-.056*lower+.017*(p.y-.457));
    }
    press-=n*dot(n,press);
    slope+=press*(cargo?.19:enamel||topcoat?1.:.47)*read;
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
      float bright;
      vec3 plate=registrationInk(q,px,yard,job,unit,bright);
      float imprint=tray*tail*(1.-smoothstep(.031,.058,px));
      // The clear protective film breaks at the raised numerals. Keep
      // its sheen restrained even beneath a dealer's transverse lights.
      rough=mix(rough,.462-.14*bright,imprint);
      panel=mix(panel,plate,imprint);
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
  // Coalesced spray follows the trailing edge of the actual wheel.
  // Stretch the drainage down the doors, break the drying tide mark
  // once per panel and lose individual specks before they shimmer.
  float hood=1.-smoothstep(.48,.98,p.y);
  float tide=hood*running*(.11+.89*fan);
  float grit=readable*tide*(.19+.34*stripe+.71*flecks);
  float roadFilm=clamp(dirt*(wash+.21*stripe+.58*fan+grit),0.,.62);
  vec3 deposit=yard==0?vec3(.054,.053,.043):yard==1?vec3(.159,.163,.162):vec3(.161,.089,.046);
  if(yard==1){
    roadFilm*=.64;
    roadFilm+=.17*duty*readable*saltLine*(flecks+.36*drops);
  }
  if(yard==2)roadFilm+=dirt*(.096*max(0.,n.y)*(.66+drops)+
    low*(.32*saltLine+.21*seam)*running*readable);
  if(yard==0)roadFilm+=dirt*.24*stripe*low;
  // Passenger cars throw a thin cone from each tyre. Keep the top
  // halves of the doors and the bonnet clean. The work fleet retains
  // its broad unwashed streaks. Both fade into the same distant paint.
  if((cab||estate)&&readable>0.){
    float side=smoothstep(.4,.79,abs(n.x));
    float height=smoothstep(.17,.57,p.y);
    float rear=1.-smoothstep(.14,.55,p.y);
    float bottom=1.-smoothstep(.215,.34+.07*seam,p.y);
    float wet=yard==0?.71:yard==1?.84:1.18;
    // Unsteered chassis coordinates. Contact spray stretches along
    // the launch tangent, the much thinner run-off falls vertically.
    float salt=roadRule(p.y-.291-.048*seam-.009*(drops-.5),.007,aa);
    float jets=.0,grainMask=.107;
    if(px<.019&&p.y<.82){
      float form=1.-smoothstep(.0016,.019,px);
      vec2 wake=vec2(skin.x+.81*skin.y,skin.y-.78*skin.x);
      jets=form*smoothstep(.568,.893,lumenPick(wake*vec2(18.6,151.3)+unit));
      grainMask=mix(grainMask,smoothstep(.675,.838,lumenPick(skin*vec2(192.,309.)+vec2(unit,.31*unit))),form);
    }
    float dustBand=running*bottom*(.11+.32*seam+.21*stripe);
    float spatter=fan*side*(1.-.52*height)*(.219+.18*flecks+.76*jets+.65*grainMask);
    float streaks=(bottom+.23*rear)*stripe*(.14+.37*grainMask);
    float depositLine=salt*running*(.27+.43*flecks+.30*drops)*(yard==1?.36:.13);
    float sky=.016*max(n.y,0.)*(yard==2?1.49:.32);
    float residue=.033*low+.056*tail*rear+sky+dustBand+spatter+streaks+depositLine;
    float coat=wet*(.174+.212*grain)*residue;
    roadFilm=mix(roadFilm,coat,readable);
  }
  // Keep the black gasket black and the edge of a turned lip legible.
  roadFilm=clamp(roadFilm,0.,.78)*(painted?1.:.54);
  colour=mix(colour,deposit,roadFilm);
  rough=mix(rough,yard==0?.631:.872,roadFilm);
  metal*=1.-.71*roadFilm;
  ao*=1.-.123*fan-.075*low;
  return roadFilm;
}
#ifdef DEALER_FLOOR
// The only surfaces carrying a fixture chart are the factory clear
// coats. The drawing is indexed by model, never by the rolling chassis
// it shares with another body. Distances are from the tyre datum.
float ceilingReturn(int id,vec2 hit,float blur,out vec3 source){
  // Vesper's hoop is concentric with its rotating plinth.
  source=vec3(1.,.689,.411);
  float lengthwise=0.,crosswise=0.,radius=.164,span=2.57;
  if(id==10)crosswise=abs(length(hit)-1.757);
  else if(id==13){
    // Consul. Two longitudinal 362 mm extrusions, each with a pair
    // of narrow diffusers. The display faces 23 degrees off the rail.
    vec2 p=mat2(.920505,-.390731,.390731,.920505)*hit;
    crosswise=abs(abs(p.x)-1.923);
    lengthwise=abs(p.y);
    radius=.1064;span=2.5875;
  }else if(id==11||id==17||id==14){
    source=vec3(.804,.924,.823);
    // The narrow electric van has longitudinal blades. The glassback
    // and Sumi are both under the long transverse trays at -31 degrees.
    vec2 p=id==14?hit:mat2(.857167,.515038,-.515038,.857167)*hit;
    crosswise=id==14?abs(abs(p.x)-.8656):abs(abs(p.y)-1.758286);
    lengthwise=abs(id==14?p.y:p.x);
    radius=id==14?.13277:.23257;span=id==14?2.496:2.572;
  }else{
    // D7 and D2 have a clear hoistway between crane crossmembers.
    source=vec3(1.,.851,.592);
    vec2 p=(id==12?mat2(.45399,.891007,-.891007,.45399):
                        mat2(.829038,-.559193,.559193,.829038))*hit;
    // Centre of each crossmember is .778 times its actual half-bay.
    crosswise=abs(abs(p.y)-.778*(id==12?2.718:3.273));
    lengthwise=abs(p.x);
    radius=id==12?.1014:.09526;span=id==12?2.5535:2.3845;
    if(id==12)source*=smoothstep(.229-blur,.229+blur,lengthwise);
  }
  // Integrate a softened slit rather than sharpening a point at its
  // centre. At a grazing angle a wider highlight has less peak energy.
  vec2 cone=blur*vec2(.824,1.59);
  vec2 line=smoothstep(-cone,cone,vec2(radius-crosswise))-smoothstep(-cone,cone,vec2(-radius-crosswise));
  vec2 terminus=1.-smoothstep(-cone,cone,vec2(lengthwise-span));
  return dot(line*terminus,vec2(.663,.337));
}

float showSourceHeight(int id){
  return id==10?3.101:id==13?3.099:id==12?2.845:id==15?2.988:id==14?3.084:3.061;
}

// Local, first-bounce room return. Only for a visible, close display
// panel below the ceiling reflection. Trace in the surveyed bay rather
// than assuming a horizon or projecting a stripe across the entire door.
vec3 displayReturn(int id,vec3 p,vec3 ray,float rough,float px){
  // Datum: distance from the side wall, tyre rise, frontage depth,
  // lease width. Platform: half extents and signed glazing jambs.
  vec4 datum=vec4(0.),platform=vec4(0.);
  mat2 basis=mat2(1.);
  ${displayBays()}
  else return vec3(0.);
  vec2 origin=basis*p.xz,dir=basis*ray.xz;
  float y=p.y+datum.y;
  bool bridge=id==12||id==15;
  bool atelier=id==11||id==14||id==17;
  bool roundTable=id==10;
  vec3 lamp=atelier?vec3(.804,.924,.823):bridge?vec3(1.,.851,.592):vec3(1.,.689,.411);
  float cone=.012+.97*rough*rough;
  float footprint=.013+min(.083,1.75*px);
  vec3 room=vec3(0.);
  // First hit on the raised wheel stage. Its edge moves across the
  // reflected floor as the viewer moves. Harrow uses a car-aligned
  // treadway. The other stages are fixed in the room coordinate frame.
  if(ray.y<-.025){
    float down=-ray.y,t=p.y/down;
    vec2 q=origin+t*dir;
    float bevel=atelier?(id==14?.424:1.209):.012;
    vec2 e=abs(q)-platform.xy+bevel;
    float land=roundTable?length(q)-platform.x:
      length(max(e,vec2(0.)))+min(max(e.x,e.y),0.)-bevel;
    if(bridge){
      e=abs(p.xz+t*ray.xz)-vec2(1.2415,id==12?2.788:2.939);
      land=max(e.x,e.y);
    }
    float width=min(.87,footprint+cone*t/max(.19,down));
    float stage=1.-smoothstep(-width,width,land);
    float range=(y-.039)/down;
    vec2 tile=origin+dir*range+vec2(datum.x,-datum.z);
    float inside=min(min(tile.x-3.38,datum.w-1.014-tile.x),min(-.674-tile.y,14.826+tile.y));
    float floorHit=smoothstep(-width,width,inside);
    // The two brass thresholds and the less reflective field around
    // the dais are resolved only while the cone can distinguish them.
    float brass=min(abs(tile.x-7.998),abs(tile.x-10.655));
    float strip=smoothstep(-width,width,.023-brass)-smoothstep(-width,width,-.023-brass);
    vec3 stone=lamp*.092+vec3(.21,.149,.086)*strip;
    float shade=smoothstep(.94,1.872,length((p.xz+t*ray.xz)*vec2(1.,.54)));
    vec3 deck=lamp*(bridge?.122:atelier?.422:.298)*(.29+.71*shade);
    room=mix(stone*floorHit,deck,stage)*smoothstep(.025,.135,down);
  }
  if(abs(dir.y)>.17){
    bool street=dir.y>0.;
    float reach=(datum.z-origin.y-(street?.461:13.299))/dir.y;
    if(reach>.07){
      float x=origin.x+dir.x*reach,h=y+ray.y*reach;
      float width=clamp(footprint+cone*reach/max(.29,abs(dir.y)),.035,.961);
      float span=1.-smoothstep(platform.x-.19-width,platform.x-.19+width,abs(x));
      if(street){
        // A pane is open to the street. The opaque mullion and the
        // frit and sill at the foot interrupt the reflected street sky.
        float jamb=min(x-platform.z,platform.w-x);
        float pane=smoothstep(-width,width,min(jamb-.071,min(h-.193,2.954-h)));
        float s=clamp((h-.193)/2.761,0.,1.);
        room+=vec3(.112,.172,.183)*pane*(.45+.55*s);
      }else{
        // 67 mm grazing luminaire at the back, blurred in solid angle.
        float a=abs(h-3.312);
        float slit=smoothstep(-width,width,.0335-a)-smoothstep(-width,width,-.0335-a);
        room+=lamp*4.87*slit*span;
      }
    }
  }
  return room;
}

void presentationPress(float lot,vec3 p,vec3 n,float px,int stock,float film,vec2 lacquer,
    inout vec3 colour,inout vec3 slope,inout float rough,inout float metal,inout float ao,
    vec3 toEye,inout vec3 reflected,float gain){
  roadPress(lot,p,n,px,stock,film,lacquer,colour,slope,rough,metal,ao);
  if(motorLights.x<=3.5||motorLights.y>=0.)return;
  if(stock==65||stock==66){
    rough=mix(rough,stock==65?.243:.173,.52);
    return;
  }
  if(stock==67||stock==68||stock==73){
    // Black cast return, elastomer seal and woven insert are different
    // parts. Keep the moulded tooth on a return at close range.
    float carbon=stock==68?1.:0.;
    float tooth=clamp(rough-(stock==67?.791:stock==73?.667:.519),-.051,.061);
    rough=(stock==67?.739:stock==73?.649:.505)+tooth*.681;
    metal=carbon*.025;
    return;
  }
  if(stock!=69||lacquer.x<9.5||lacquer.x>17.5)return;
  int id=int(floor(lacquer.x+.5));
  if(id==16)return;
  // Freshly burnished display panels keep the difference between
  // the thin sports lacquer and the commercial polyurethane coat.
  float close=1.-smoothstep(.015,.069,px);
  bool polished=id==10||id==11||id==12||id==17;
  float show=polished?clamp(.531*lacquer.y+.009,.129,.198):
    clamp(.697*lacquer.y+.018,.159,.26);
  rough=mix(rough,show,.81+.134*close);
  metal=.058+.066*(id==13||id==17?1.:0.);
  if(close<.001||abs(componentP.y)>.02)return;
  vec2 forward=componentP.xz;
  float axis=dot(forward,forward);
  if(axis<.91||axis>1.09)return;
  forward*=inversesqrt(axis);
  vec3 eye=vec3(dot(toEye.xz,vec2(forward.y,-forward.x)),toEye.y,dot(toEye.xz,forward));
  vec3 normal=normalize(n+slope-n*dot(n,slope));
  float nv=clamp(dot(normal,eye),0.,1.);
  // Pigmented metal flakes return less saturated light edge-on.
  // Bind that change to the sheet, including a turning display table.
  float edge=(1.-nv)*(1.-nv)*close;
  colour=mix(colour,vec3(dot(colour,vec3(.235,.692,.073))),.158*edge);
  colour*=1.-.173*edge;
  // A tinted deep base below the clear film. The flake returns the
  // brightest face towards the light and loses value across the roll
  // of the wing. Low vertical panels receive only the diffuse spill.
  float faceLight=smoothstep(-.25,.84,normal.y);
  float flop=smoothstep(.12,.79,normal.y+.51*eye.y);
  vec3 core=mix(vec3(.516,.491,.555),vec3(.871,.939,.993),flop);
  colour*=mix(vec3(1.),core*(.827+.173*faceLight),close);
  if(nv<.018)return;
  vec3 ray=reflect(-eye,normal);
  if(abs(normal.y)<.825&&ray.y<.765){
    float f=.039+.751*pow(1.-nv,5.);
    float window=(1.-smoothstep(.65,.825,abs(normal.y)))*(1.-smoothstep(.57,.765,ray.y));
    vec3 room=displayReturn(id,p,ray,rough,px);
    reflected+=room*min(.247,f)*close*window*(.29+.71*ao)/max(1.,gain);
  }
  if(ray.y<.11)return;
  float height=showSourceHeight(id);
  float d=(height-p.y)/ray.y;
  if(d<.074||d>8.2)return;
  float width=clamp(.024+d*(.011+.867*rough*rough)+px*3.05,.081,.347);
  vec3 source;
  float strip=ceilingReturn(id,p.xz+d*ray.xz,width,source);
  float f=.039+.583*pow(1.-nv,5.);
  float weight=smoothstep(.11,.39,ray.y)*smoothstep(.018,.16,nv)*close;
  // This is a reflection, not another self-luminous tube. The lighting
  // pass scales the entire emission target by the scene lamp gain. Divide
  // out exactly that factor so a night-time bonnet keeps its colour.
  // Work in incident radiance here. Treating the strip as unit
  // white gave a 4% return even where the emitter fills the lobe.
  vec3 incident=source*(id==11||id==17?6.73:5.61);
  reflected+=incident*strip*weight*min(.092,f)*(.36+.64*ao)/max(1.,gain);
}
// Only the deferred surface scope has the current eye and outgoing
// light. Keep the stock call, moving paths and isolated GL interfaces.
#ifdef PORT_FINISH
  #define DISPLAY_GAIN citySun.w
#else
  #define DISPLAY_GAIN 1.
#endif
#define roadPress(L,P,N,X,S,F,C,A,B,R,M,O) presentationPress(L,P,N,X,S,F,C,A,B,R,M,O,viewDirectionW,glow,DISPLAY_GAIN)
#endif
#endif
`
