// Fittings at the glass side of a bench. Coordinates stay on the
// selected body through the turn from the sill to the shop entrance.
export const tillBenchFinish=String.raw`
vec3 coldCell(vec2 at,vec2 size,vec3 d,float px,bool tall,inout vec3 lamp){
  // One bottle or wrapped carton on a recessed tray. Cap the ray at
  // its actual shelf walls so that it cannot sample through a jamb.
  vec2 gap=min(at,size-at);
  float stop=min(gap.x,gap.y);
  vec3 body=vec3(.182,.214,.214);
  if(stop<.015)return body*(.391+.612*roomLine(stop-.006,.004,px));
  at-=.015;
  vec3 cell=vec3(size-.03,tall?.322:.19);
  vec3 o=vec3(at,0.),inv=(step(vec3(0.),d)*2.-1.)/max(abs(d),vec3(.000001));
  vec3 end=(mix(vec3(0.),cell,step(vec3(0.),d))-o)*inv;
  Inside hit;
  hit.t=min(end.x,min(end.y,end.z));
  hit.paint=body*.343;hit.shine=0.;
  hit.n=-sign(inv)*vec3(hit.t==end.x,hit.t==end.y&&hit.t!=end.x,hit.t!=end.x&&hit.t!=end.y);
  vec3 paper=vec3(.583,.548,.407);
  float r=min(.372*cell.x,.384*cell.z),height=cell.y*.724;
  vec3 tint=tall?vec3(.271,.383,.359):vec3(.458,.371,.211);
  if(tall){
    vec3 start=vec3(.5*cell.x,.0,.529*cell.z),loc;
    if(goodsRound(o,d,start,r,height,false,hit,loc))
      hit.paint=goodsBottle(loc,hit.n,r,height,paper,tint,6,px);
    if(goodsRound(o,d,start+vec3(0.,height,0.),.762*r,.064,false,hit,loc))
      hit.paint=tint*.497;
  }else{
    vec3 q=vec3(.139*cell.x,.0,.016);
    vec3 dim=vec3(.718*cell.x,.83*cell.y,.129);
    paneBox(o,inv,q,q+dim,paper,1.,hit);
    if(hit.shine==1.)hit.paint=goodsBox(o+hit.t*d-q,hit.n,dim,paper,false,px);
  }
  vec3 p=o+d*hit.t;
  float light=.347+.579*max(-hit.n.z,0.)+.72*max(hit.n.y,0.);
  light*=.767+.228*smoothstep(.0,.042,p.y);
  vec3 paint=hit.paint*(light*(1.-1.051*p.z));
  lamp+=paint*vec3(.512,.693,.764)*smoothstep(.048,cell.y,p.y);
  lamp+=vec3(.531,.763,.747)*roomLine(size.y-.054-at.y,.006,px)*float(tall);
  return paint+.043*roomLine(at.y-at.x*.26-.091-.061*d.x,.022,px);
}

vec3 benchFinish(int code,vec3 paint,vec3 point,vec3 n,vec3 d,vec3 room,vec2 marker,
                 float px,inout vec3 lamp){
  float fade=1.-smoothstep(.024,.043,px);
  if(fade<=.0)return paint;
  vec3 q=point-vec3(marker.x,0.,marker.y);
  float x=q.x,y=q.y,z=q.z,r=min(.348*room.x,1.95);
  float line=min(.047,px/max(.348,abs(dot(d,n))));
  vec3 steel=vec3(.361,.391,.375),dark=vec3(.023,.028,.029),brass=vec3(.392,.241,.103);
  bool front=n.z<-.5;
  vec3 base=paint;
  if(code==61||code==68||code==69){
    vec3 low=code==61?vec3(-.86*r,.906,-.211):code==68?vec3(.277*r,1.02,-.197):vec3(.498*r,.937,-.217);
    vec3 box=code==61?vec3(.716*r,.291,.488):code==68?vec3(.543*r,.076,.571):vec3(.292*r,.264,.428);
    paint=goodsBox(q-low,n,box,base,true,line);
  }else if(code==62){
    float band=roomLine(abs(x+.514*r)-.227*r,.021,line);
    paint*=.351+.648*smoothstep(-1.,.414,n.y);
    paint=mix(paint,dark,band);
  }else if(code==63||code==64){
    vec2 v=vec2(abs(x-.47*r)-.119,y-1.371);
    if(code==64&&front)paint=tillWheel(v*1.31,d,line*1.31,true);
    else paint*=.733-.346*baySpan(z/.039,.172,.433,line/.039);
  }else if(code==65&&front){
    float wide=z<0.?.494*r:1.202*r;
    float local=z<0.?abs(x)-.697*r:x-.271*r;
    paint=tillStorage(paint,local,y,wide,line,true);
  }else if(code==66&&front){
    float u=x+.6215*r;
    float a=mod(y,.218);
    float stop=roomLine(a-.01,.006,line);
    float pull=tillRect(vec2(u,a-.132),vec2(.083,.021),line);
    float id=tillRect(vec2(u-.192*r,a-.118),vec2(.043,.026),line);
    paint*=.497+.48*smoothstep(.012,.161,a);
    paint*=1.-.739*stop;
    paint=mix(paint,dark,pull);
    paint+=pull*brass*roomLine(a-.144,.009,line);
    paint+=id*vec3(.397,.339,.201)*(.39+.52*baySpan(x/.015,.16,.619,line/.015));
  }else if(code==67&&front){
    paint*=1.-.731*roomLine(y-1.061,.011,line);
    paint+=brass*tillRect(vec2(x,y-1.402),vec2(.057,.024),line);
  }else if(code==70&&front){
    float slot=baySpan(x/.044,.14,.657,line/.044)*bayStrip(y,.286,.479,line);
    float seam=baySpan(x/.691,.143,.164,line/.691);
    paint*=1.-.793*max(slot,seam);
    paint+=steel*.411*roomLine(y-.519,.009,line);
    paint*=.628+.34*smoothstep(.0,.176,y);
    float digit=baySpan(x/.042,.071,.671,line/.042)*bayStrip(x,.63*r,.862*r,line);
    lamp+=vec3(.27,.583,.544)*digit*roomLine(y-1.945,.013,line);
  }else if((code==71||code==72)&&front){
    bool tall=code==72;
    float edge=tall?.427*r:y>1.149?-r+.045:-r+.032;
    float width=(tall?r-.025:y>1.149?.321*r:.34*r)-edge;
    float height=tall?min(room.y-.39,2.01)-.944:y>1.149?.299:.31;
    vec2 origin=vec2(edge,tall||y<1.149?.839:1.149);
    vec2 stepM=vec2(width/max(1.,floor(width/(tall?.284:.223)+.5)),height/(tall?2.:1.));
    vec2 cell=mod(q.xy-origin,stepM);
    if(y<origin.y+height)paint=coldCell(cell,stepM,d,line,tall,lamp);
  }else if(code>=73&&code<=77){
    bool large=x<0.;
    float u=x-(large?-.454:.396)*r;
    if(code==73){
      float band=roomLine(y-1.167,.018,line);
      float sight=roomLine(u+.149,.018,line)*bayStrip(y,1.241,large?1.757:1.512,line);
      float tick=baySpan(y/.038,.21,.46,line/.038);
      paint=mix(paint,dark,.83*band);
      paint=mix(paint,brass*(1.-.781*tick),sight);
      paint*=.382+.612*smoothstep(1.09,1.284,y);
      float lampEye=goodsDisk(length(vec2(u-.145,y-1.48)),.023,line);
      paint=mix(paint,dark,lampEye);
      lamp+=vec3(.517,.821,.557)*lampEye;
    }else if(code==74){
      paint+=.846*steel*roomLine(y-(large?1.84:1.63),.011,line);
    }else if(code==75){
      paint*=1.-.694*roomLine(y-1.219,.012,line);
      if(n.y>.5&&y<1.261)paint=mix(paint,dark,goodsDisk(length(vec2(u,z+.226)),.062,line));
    }else if(code==76){
      paint+=.678*steel*baySpan(u/.029,.19,.714,line/.029)*step(.5,n.y)*step(z,-.148);
      paint+=.528*steel*roomLine(y-1.062,.008,line);
    }else if(front)paint=tillDial(vec2(u,y-1.601)*2.03,d,line*2.03);
  }else if(code>=81&&code<=89){
    if(code==81&&front){
      float grille=bayStrip(x,-.398*r,-.208*r,line)*bayStrip(y,.921,1.207,line);
      paint*=1.-.732*grille*baySpan(y/.034,.054,.536,line/.034);
      paint*=1.-.512*roomLine(y-1.344,.009,line);
      paint+=brass*tillRect(vec2(x+.309*r,y-1.267),vec2(.107,.026),line);
    }else if(code==82){
      paint+=steel*.63*roomLine(n.y-.512,.168,line/.067);
      paint*=1.-.591*baySpan(x/.047,.217,.461,line/.047)*step(x,0.);
    }else if((code==83||code==85)&&front){
      bool hand=code==83;
      vec2 v=q.xy-(hand?vec2(-.593*r,1.122):vec2(.349*r,.968));
      paint=hand?goodsDrive(v,.207,line,false):tillWheel(v*1.66,d,line*1.66,false);
    }else if(code==84&&front){
      float rib=baySpan(x/.071,.062,.229,line/.071);
      paint*=1.-.57*max(rib,roomLine(y-1.092,.01,line));
    }else if(code==86&&front){
      float s=abs(x-(x<-.23*r?-.654:.211)*r);
      float head=roomLine(y-1.916,.023,line)*baySpan(x/.039,.071,.451,line/.039);
      paint*=1.-.417*head;
      paint+=.745*steel*roomLine(s-.068,.011,line)*step(y,1.837);
      paint+=brass*goodsDisk(length(vec2(s,y-1.915)),.037,line);
    }else if(code==88){
      paint*=1.-.781*baySpan(y/.053,.087,.521,line/.053);
    }else if(code==89&&front){
      float u=x-.326*r-.037;
      float wide=.115*r-.037;
      float grille=tillRect(vec2(u,y-1.604),vec2(min(.081,.74*wide),.049),line);
      paint=mix(paint,dark,grille);
      lamp+=vec3(.356,.615,.567)*grille*baySpan(u/.034,.18,.598,line/.034);
      paint=mix(paint,vec3(.512,.069,.024),goodsDisk(length(vec2(u,y-1.383)),min(.048,.61*wide),line));
    }
  }else if(code>=91){
    if(n.y>.5){
      if(code==91)paint*=min(tillSeat(q.xz-vec2(-.502*r,.03),vec2(.358*r,.247),.084),
                             tillSeat(q.xz-vec2(.47*r,.029),vec2(.183,.172),.089));
      else if(code==94)paint*=tillSeat(vec2(x-(x<0.?-.454:.396)*r,z-.026),vec2(.292,.367),.068);
      else paint*=.47+.53*smoothstep(.226,.391,abs(z));
    }else{
      paint*=.779+.216*baySpan(y/.054,.283,.896,line/.054);
      paint+=steel*.267*roomLine(z+.197,.018,line);
    }
  }
  float shine=roomLine(n.x+.491,.116,line/.062);
  lamp*=fade;
  return max(vec3(.001),mix(base,paint+.397*shine*steel,fade));
}
`
