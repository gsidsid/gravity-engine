// Cutaway stock for the narrow instrument bins. Work in cubby metres
// and apply the stamping and wear only to the nearest selected piece.
export const tillGoods=String.raw`
vec3 goodsDrive(vec2 p,float radius,float px,bool fan){
  float u=length(p),r=u/radius;
  vec3 die=vec3(.338,.362,.344),ink=vec3(.021,.027,.032);
  float gloss=.723+.251*p.y/max(.003,u);
  if(fan){
    // The impeller is set behind two circular guard wires. Bent blades
    // pivot around their common bearing within a spun protective lip.
    float a=atan(p.x,p.y+.00001);
    float arc=baySpan(a*1.114085-.251*r,.075,.556,px/max(.01,u));
    vec3 finish=mix(ink,die*.47*gloss,arc);
    float wire=roomLine(min(abs(u-radius*.825),abs(u-radius*.57)),.005,px);
    float post=roomLine(min(abs(p.x),abs(p.y)),.006,px);
    finish=mix(finish,die*gloss,max(wire,post));
    finish=mix(finish,ink,goodsDisk(u,radius*.26,px));
    finish+=vec3(.379,.302,.191)*goodsDisk(u,radius*.138,px);
    return mix(die*gloss,finish,goodsDisk(u,radius*.889,px));
  }
  // A pressed cover plate and six retaining studs around the shaft.
  vec2 stud=abs(p);
  if(stud.x<.5*stud.y)stud.y-=.811*radius;
  else stud-=vec2(.70235,.4055)*radius;
  vec3 paint=die*gloss*(.612+.368*smoothstep(.105,.772,r));
  paint*=1.-.758*goodsDisk(u,.592*radius,px);
  paint+=.53*die*roomLine(u-.673*radius,.006,px);
  paint=mix(paint,ink,goodsDisk(length(stud),.014,px));
  return paint+die*goodsDisk(length(stud),.007,px);
}

void goodsMotor(vec3 o,vec3 v,vec3 inv,vec3 size,float style,vec3 dye,float px,inout Inside h){
  float w=size.x,y=size.y,d=size.z,limit=h.t;
  vec3 shell=vec3(.304,.331,.317),black=vec3(.024,.029,.03);
  vec3 brass=vec3(.452,.291,.117);
  int type=int(floor(3.*fract(style*13.72)));
  bool flip=style>.5;
  if(flip){o.x=w-o.x;v.x=-v.x;inv.x=-inv.x;}
  if(type==2){
    // Cast power pack. The empty hand space is visible through the
    // carrying handle, including when looking down a side return.
    paneBox(o,inv,size*vec3(.172,0.,.159),size*vec3(.813,.133,.913),black,.2,h);
    paneBox(o,inv,size*vec3(.207,.116,.181),size*vec3(.785,.642,.878),dye,.4,h);
    for(int k=0;k<2;k++){
      float x=k==0?.331:.612;
      paneBox(o,inv,size*vec3(x,.641,.423),size*vec3(x+.057,.829,.574),shell,.5,h);
    }
    paneBox(o,inv,size*vec3(.306,.816,.378),size*vec3(.694,.893,.618),black,.7,h);
    if(h.t<limit&&h.shine==.4){
      vec3 p=o+v*h.t;
      float u=h.n.z<-.5?p.x-.207*w:p.z-.181*d;
      float fins=baySpan(u/.033,.12,.576,px/.033)*bayStrip(p.y,.21*y,.416*y,px);
      float cap=roomLine(p.y-.58*y,.007,px);
      h.paint*=1.-.835*max(fins,cap);
      if(h.n.z<-.5){
        float strip=bayStrip(u,.057*w,.209*w,px)*bayStrip(p.y,.438*y,.561*y,px);
        float pad=baySpan(u/(.062*w),.108,.869,px/(.062*w));
        h.paint=mix(h.paint,mix(black,brass,pad),strip);
        h.paint+=shell*bayStrip(u,.312*w,.493*w,px)*roomLine(p.y-.507*y,.014,px);
      }
    }
  }else{
    bool fan=type==0;
    float x=(fan?.412:.507)*w,
      r=fan?min(.341*y,.205*w):min(.252*y,.169*w);
    float rise=fan?.475*y:.423*y;
    vec3 hit,pin;
    paneBox(o,inv,size*vec3(.132,0.,.141),size*vec3(.856,.143,.891),black,.2,h);
    paneBox(o,inv,size*vec3(.198,.125,.38),size*vec3(.792,fan?.713:.654,.872),dye,.4,h);
    if(fan){
      paneBox(o,inv,size*vec3(.602,.141,.209),size*vec3(.837,.742,.793),shell,.5,h);
    }else{
      paneBox(o,inv,size*vec3(.276,.641,.493),size*vec3(.576,.804,.791),black,.5,h);
    }
    if(goodsRound(o,v,vec3(x,rise,.153*d),r,.514*d,true,h,hit))h.paint=black;
    if(!fan&&goodsRound(o,v,vec3(x,rise,.047*d),.357*r,.147*d,true,h,pin)){
      h.paint=h.n.z<-.5?shell*(1.-.803*goodsDisk(length(pin.xy),r*.157,px)):brass;
    }else if(h.t<limit&&h.shine==1.){
      h.paint=h.n.z<-.5?goodsDrive(hit.xy,r,px,fan):
        black+.496*shell*baySpan(hit.z/.035,.098,.341,px/.035);
    }else if(h.t<limit&&h.shine>.35&&h.n.z<-.5){
      vec2 q=(o+v*h.t).xy;
      float label=bayStrip(q.x,.679*w,.783*w,px)*bayStrip(q.y,.488*y,.663*y,px);
      h.paint*=1.-.737*roomLine(q.y-.253*y,.008,px);
      h.paint=mix(h.paint,brass*(1.-.682*baySpan(q.y/.024,.23,.528,px/.024)),label);
    }
  }
  if(h.t<limit){
    if(flip)h.n.x=-h.n.x;
    h.shine=1.;
  }
}

// A front label follows the bottle wall, including the curvature at
// its sides. Crimps, fill marks and unglazed feet use actual millimetres.
vec3 goodsBottle(vec3 p,vec3 n,float r,float rise,vec3 paint,vec3 band,int kind,float px){
  float h=p.z/rise,across=p.x/r;
  float edge=min(p.z,rise-p.z);
  vec3 foil=vec3(.531,.489,.402),ink=vec3(.046,.052,.047);
  float sole=roomLine(p.z-.012,.01,px);
  paint*=.681+.318*smoothstep(.0,.065,edge);
  paint+=.469*foil*roomLine(edge-.024,.006,px);
  if(kind==5){
    float rib=baySpan(p.z/.033,.133,.513,px/.033);
    paint*=1.-.461*rib*step(.169,abs(h-.585));
    float tab=bayStrip(p.x,.421*r,.704*r,px)*bayStrip(h,.134,.877,px/rise);
    paint=mix(paint,ink,tab);
  }else if(kind==4){
    paint*=1.-.524*roomLine(p.z-rise*.76,.012,px);
    paint+=.438*foil*roomLine(p.z-rise*.807,.007,px);
  }
  float wrap=bayStrip(h,kind==6?.302:.401,kind==6?.62:.717,px/rise);
  float field=bayStrip(across,-.706,.41,px/r)*step(.108,-n.z);
  float ticket=field*bayStrip(h,.469,.592,px/rise);
  vec3 mark=mix(band,foil,ticket);
  float stroke=baySpan(p.x/.023,.17,.431,px/.023);
  mark*=1.-.803*ticket*stroke;
  float accent=roomLine(p.z-.637*rise,.007,px)*field;
  paint=mix(paint,mark+accent*.61*foil,.914*wrap);
  float spec=roomLine(n.x+.583,.058,.031+px/r);
  return paint*(1.-.34*sole)+.354*foil*spec;
}

vec3 goodsBox(vec3 q,vec3 n,vec3 dim,vec3 base,bool trunk,float px){
  vec3 heavy=vec3(.034,.041,.042),stainless=vec3(.387,.406,.375);
  float w=dim.x,h=dim.y;
  vec2 u=abs(q.xy-.5*dim.xy);
  float edge=min(.5*w-u.x,.5*h-u.y);
  vec3 paint=base*(.629+.371*q.y/h);
  float strip=roomLine(q.y-.772*h,.008,px);
  if(trunk){
    // Extruded corner trims. A sprung folding handle stows in a
    // recessed cup. Both locks straddle the join in the lid.
    paint*=1.-.821*strip;
    float rail=roomLine(edge-.019,.014,px);
    float lock=roomLine(u.x-.369*w,.031,px)*roomLine(q.y-.771*h,.039,px);
    float shoe=bayStrip(u.x,.407*w,.507*w,px)*step(.324*h,u.y);
    paint=mix(paint,heavy,.839*shoe);
    paint=mix(paint,stainless,.746*max(rail,lock));
    float cup=bayStrip(u.x,-1.,.147*w,px)*roomLine(q.y-.604*h,.036,px);
    paint=mix(paint,heavy,cup);
    paint+=stainless*cup*roomLine(q.y-.637*h,.009,px);
  }else{
    float tape=roomLine(q.x-.36*w,.027,px);
    if(abs(n.x)>.5)tape=roomLine(q.z-.492*dim.z,.023,px);
    float seam=roomLine(q.y-.88*h,.006,px);
    paint*=1.-.721*seam;
    paint=mix(paint,vec3(.309,.189,.086),.641*tape);
  }
  float label=bayStrip(q.x,.444*w,.773*w,px)*bayStrip(q.y,.16*h,.389*h,px)*step(.5,-n.z);
  float bars=baySpan(q.x/.021,.208,.587,px/.021)*step(q.y,.293*h);
  return mix(paint,vec3(.624,.579,.461)*(1.-.76*bars),label);
}
`
