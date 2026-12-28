import { tillPanel } from './tillPanel.ts'

// Shade the selected part once, after occlusion by the worktop, glass
// and other parts. Lamp energy is multiplied by the real occupancy
// circuit in displayView, including for the front-panel indicators.
export const tillSurface=String.raw`
${tillPanel}
float tillSeat(vec2 p,vec2 size,float radius){
  vec2 q=max(vec2(0.),abs(p)-size);
  return .381+.619*smoothstep(0.,radius,length(q));
}
float tillShadow(vec2 p,float r,int trade){
  float desk=tillSeat(p-vec2(-.022*r,.575),vec2(.616*r,.357),.374);
  float casework=tillSeat(p-vec2(tillHand(trade)*.47*r,-.403),vec2(.427*r,.294),.299);
  return min(desk,casework);
}

vec3 tillStorage(vec3 paint,float u,float y,float width,float px,bool front){
  float toe=smoothstep(.069,.089,y),slot=.273;
  float steps=front?2.:3.;
  float center=(u/width+.5)*steps;
  float x=(fract(center)-.5)*width/steps;
  vec2 v=vec2(x,mod(y-.086,slot)-.5*slot);
  float shadow=roomLine(abs(v.y)-.13,.009,px);
  float seam=roomLine(abs(x)-.497*width/steps,.012,px);
  float halfGrip=min(.103,.317*width/steps);
  float latch=tillRect(v-vec2(0.,.047),vec2(halfGrip,.031),px);
  float lip=tillRect(v-vec2(0.,.063),vec2(halfGrip-.008,.008),px);
  paint*=.94-.64*max(shadow,seam);
  paint*=1.-.826*latch;
  paint+=lip*vec3(.317,.283,.203);
  // Rolled return and a short punched stock label per drawer.
  paint*=.741+.258*smoothstep(.0,.052,.13-v.y);
  paint+=vec3(.137,.126,.099)*roomLine(v.y+.117,.006,px);
  if(px<.026&&width/steps>.461){
    vec2 at=v+vec2(.363*width/steps,.026);
    float id=tillRect(at,vec2(.046,.027),px);
    float letter=baySpan(at.x/.013,.187,.571,px/.013)*roomLine(at.y,.014,px);
    float pad=tillRect(at,vec2(.053,.033),px);
    paint=mix(paint,vec3(.067,.062,.051),pad);
    paint=mix(paint,vec3(.463,.393,.257)*(1.-.654*letter),id);
    float pin=goodsDisk(length(abs(v-vec2(0.,.046))-vec2(halfGrip+.017,.0)),.007,px);
    paint*=1.-.628*pin;
  }
  return paint*mix(.154,1.,toe)*(.36+.64*smoothstep(.0,.13,.934-y));
}

vec3 tillFinish(int code,vec3 pigment,vec3 point,vec3 n,vec3 d,vec3 room,vec2 marker,int bank,
                float px,inout vec3 lamp){
  int trade=(bank+1)%3;
  float r=min(.348*room.x,1.95),side=tillHand(trade),m=.47*r*side;
  vec3 q=point-vec3(marker.x,0.,marker.y);
  vec3 dark=vec3(.021,.026,.028),steel=vec3(.315,.347,.327);
  vec3 brass=vec3(.443,.288,.127);
  vec3 paint=pigment;
  bool front=n.z<-.5;
  float fine=1.-smoothstep(.021,.042,px);
  if(fine==0.){
    if(code==37&&front)lamp=vec3(.054,.089,.082);
    return paint;
  }
  float line=min(.053,px/max(.409,abs(dot(d,n))));
  if(code==31||code==33){
    if(front)paint=tillStorage(paint,q.x-(code==33?m:-.022*r),q.y,
      (code==33?.854:1.23)*r,line,code==33);
    else paint*=.66+.18*smoothstep(.0,.387,q.y);
  }else if(code==32||code==34){
    bool island=code==34;
    vec2 local=q.xz-(island?vec2(m,-.403):vec2(.0,.603));
    if(n.y>.5){
      float shade;
      if(island)shade=tillSeat(local,min(.68*r,1.)*vec2(.606,.233),.091);
      else{
        float s=min(.83*r,1.);
        shade=min(tillSeat(local-vec2(-side*.204*r,-.092),vec2(.371*s,.261),.124),
                  tillSeat(local-vec2(side*.273*r,-.059),vec2(.146*s,.223),.108));
      }
      paint*=shade;
    }else{
      float u=abs(n.z)>.5?local.x:local.y;
      float y=q.y-(island?.991:.964);
      float edge=roomLine(y-.028,.008,line);
      float bead=roomLine(y+.027,.006,line);
      float socket=goodsDisk(length(vec2(abs(u)-.388*r,y)),.009,line);
      paint=mix(paint,steel*(.89+.36*edge),edge);
      paint*=1.-.823*max(bead,socket);
      paint*=.79+.21*min(1.,abs(y)*39.);
    }
  }else if(code<42){
    vec3 a=q-vec3(0.,1.008,.603);
    float s=min(.83*r,1.);
    float x=(a.x+side*.204*r)/s,printer=(a.x-side*.273*r)/s;
    if(code==37){
      vec3 local=tillPitch(vec3(x,a.yz-vec2(.417,-.119)),.177153);
      if(front)paint=tillMonitor(local.xy,trade,d,line,lamp);
      else paint*=.737+.247*roomLine(local.z-.034,.007,line);
    }else if(code==35&&front){
      float lip=tillRect(vec2(x,a.y-.066),vec2(.316,.026),line);
      paint=mix(paint,dark,lip);
      paint+=.61*steel*roomLine(a.y-.077,.008,line)*bayStrip(x,-.309,.309,line);
      float key=goodsDisk(length(vec2(x,a.y-.055)),.017,line);
      paint=mix(paint,brass*(1.-.73*roomLine(x,.004,line)),key);
    }else if(code==36){
      paint*=.46+.42*smoothstep(.107,.194,a.y);
    }else if(code==38){
      if(front){
        float mouth=tillRect(vec2(printer,a.y-.157),vec2(.116,.019),line);
        paint=mix(paint,dark,mouth);
        lamp+=vec3(.365,.773,.469)*tillRect(vec2(printer-.093,a.y-.056),vec2(.019,.008),line);
      }else paint*=1.-.771*baySpan(a.z/.023,.182,.582,line/.023)*bayStrip(a.y,.052,.15,line);
      paint*=.636+.365*smoothstep(.0,.043,abs(a.y-.198));
    }else if(code==39){
      float receipt=baySpan(a.y/.016,.17,.534,line/.016)*bayStrip(printer,-.064,.021,line);
      paint*=1.-.828*receipt;
    }else if(code==40){
      if(front){
        float sensor=tillRect(vec2(x,a.y-.141),vec2(.133,.014),line);
        paint=mix(paint,dark*.4,sensor);
        lamp+=vec3(.892,.184,.061)*roomLine(a.y-.141,.004,line)*sensor;
      }else if(n.y>.5){
        float keys=baySpan(x/.053,.09,.836,line/.053)*baySpan(a.z/.043,.11,.789,line/.043);
        paint+=keys*mix(steel,brass,step(.157,x))*.64;
      }
    }
  }else{
    float s=min(.68*r,1.);
    vec3 a=(q-vec3(m,1.046,-.403))/s;
    line/=s;
    if(code==42){
      float u=front?a.x:a.z;
      float heel=smoothstep(.0,.052,a.y);
      paint*=.46+.53*heel;
      paint*=1.-.693*roomLine(a.y-.082,.007,line);
      if(front){
        float clasp=tillRect(vec2(abs(u)-.437,a.y-.077),vec2(.041,.047),line);
        float screw=goodsDisk(length(vec2(abs(u)-.437,a.y-.084)),.011,line);
        paint=mix(paint,brass*(1.-.763*screw),clasp);
      }else if(n.y>.5){
        if(trade==1){
          float pin=abs(length(vec2(mod(a.x+.193,.386)-.193,a.z-(abs(a.x)<.193?.062:-.035)))-.165);
          paint*=.29+.71*smoothstep(.0,.048,pin);
        }else paint*=tillSeat(a.xz,vec2(.444,.154),.091);
      }
    }else if(code==43&&front){
      vec2 e=abs(a.xy-vec2(.0,.417));
      float edge=min(.591-e.x,.273-e.y);
      paint=mix(paint,dark,.913*smoothstep(.022,.035,edge));
      paint+=steel*roomLine(edge-.017,.006,line);
      float foam=baySpan(a.x/.058,.17,.51,line/.058)*baySpan(a.y/.067,.16,.64,line/.067);
      paint+=.037*foam*step(.036,edge);
      paint=mix(paint,brass,tillRect(e-vec2(.381,.237),vec2(.044,.028),line));
    }else if(code==45||code==52){
      vec2 c=code==52?vec2(-.321,.367):vec2(a.x<-.13?-.308:.047,.346);
      if(front)paint=tillWheel(a.xy-c,d,line,code==45);
      else paint*=.752-.384*baySpan(a.z/.026,.18,.68,line/.026);
    }else if(code==46||code==47){
      float x=trade==0?a.x-.409:mod(a.x+.193,.386)-.193;
      float y=a.y-(trade==0?.312:abs(a.x)<.193?.389:.316);
      if(code==46){
        float wrap=bayStrip(y,-.088,.105,line);
        float bars=baySpan(x/.022,.176,.388,line/.022)*bayStrip(y,-.061,-.014,line);
        float label=bayStrip(x,-.092,.092,line)*bayStrip(y,.024,.061,line);
        paint=mix(paint,vec3(.603,.518,.356)*(1.-.712*max(bars,label)),wrap*.807);
        paint*=.46+.539*smoothstep(.112,.207,a.y);
      }else{
        float rib=baySpan((x+a.z*.317)/.026,.266,.822,line/.026);
        paint*=n.y>.5?1.:.531+.427*rib;
      }
      paint+=steel*.463*roomLine(n.x-.49,.086,.063+line);
    }else if(code==48&&front){
      float panel=tillRect(a.xy-vec2(.309,.212),vec2(.19,.062),line);
      paint=mix(paint,dark*.61,panel);
      float row=baySpan(a.x/.078,.122,.807,line/.078)*roomLine(a.y-.217,.019,line);
      lamp+=panel*row*mix(vec3(.129,.476,.321),vec3(.91,.254,.073),step(.376,a.x));
    }else if(code==49||code==50){
      if(front)paint=tillDial(a.xy-vec2(.299,.627),d,line);
      else{
        paint*=1.-.623*roomLine(a.z+.093,.009,line);
        paint+=steel*.53*roomLine(a.z+.132,.012,line);
      }
    }else if(code==51){
      paint*=.68+.22*n.y+.138*roomLine(a.y-.174,.008,line);
    }
  }
  // Rubbed edges and fine machining respond to the view. Keep the
  // engraving on the selected object, including during camera turns.
  float rim=1.-clamp(abs(dot(d,n)),0.,1.);
  if(px<.021){
    vec2 surface=abs(n.z)>.5?q.xy:abs(n.x)>.5?q.zy:q.xz;
    float grain=paneNoise(surface*vec2(12.7,96.1));
    paint*=.941+.118*grain;
  }
  lamp*=fine;
  return max(vec3(.001),mix(pigment,paint+steel*.127*rim*rim,fine));
}
`
