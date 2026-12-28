// Local cabinet coordinates. Each product has a real depth and rests on
// a shelf or another item. Only the one open compartment along the eye ray
// is evaluated, independently of the number of windows and cabinet cells.
export const goodsGLSL=String.raw`
// Finite cylinder on the shelf or rolled onto its end. Test the cap and
// side against the same backstop as paneBox. loc.xy is the end circle.
bool goodsRound(vec3 o,vec3 d,vec3 base,float r,float lengthM,bool endOn,
                inout Inside h,out vec3 loc){
  vec3 a=o-base,v=d;
  if(!endOn){a=a.xzy;v=v.xzy;}
  float u=max(.0000001,dot(v.xy,v.xy)),b=dot(a.xy,v.xy);
  float disc=b*b-u*(dot(a.xy,a.xy)-r*r);
  if(disc<=0.)return false;
  float side=(-b-sqrt(disc))/u;
  float cap=((v.z>0.?0.:lengthM)-a.z)*(v.z>0.?1.:-1.)/max(abs(v.z),.000001);
  float t=max(cap,side);
  if(t<=0.||t>=h.t)return false;
  loc=a+v*t;
  if(dot(loc.xy,loc.xy)>r*r+.000001||loc.z<-.000001||loc.z>lengthM+.000001)return false;
  vec3 n=cap>side?vec3(0.,0.,-sign(v.z)):vec3(loc.xy/r,0.);
  h.n=endOn?n:n.xzy;
  h.t=t;
  h.shine=1.;
  return true;
}

float goodsDisk(float d,float r,float px){return 1.-smoothstep(r-px,r+px,d);}

void stockUnit(vec3 o,vec3 v,vec3 inv,vec3 size,float style,int kind,float px,inout Inside h){
  float w=size.x,y=size.y,d=size.z;
  float x=.5*w;
  vec3 paper=vec3(.64,.566,.427),brass=vec3(.42,.288,.136);
  vec3 shell=vec3(.283,.302,.289),dark=vec3(.027,.034,.037),rubber=vec3(.013,.015,.016);
  vec3 rust=vec3(.323,.119,.049),teal=vec3(.046,.158,.151);
  vec3 dye=style<.25?rust:style<.5?teal:style<.75?vec3(.126,.172,.21):vec3(.46,.297,.098);
  vec3 p;
  if(kind==0){
    // Rolled route charts and documents. The top roll nests in the
    // valley of the two below. Show the open cardboard cores end-on.
    float r=min(.218*w,.218*y);
    paneBox(o,inv,vec3(x-2.15*r,.0,.074*d),vec3(x+2.15*r,.133*y,.932*d),brass,.43,h);
    for(int i=0;i<3;i++){
      float k=float(i);
      vec3 a=vec3(x+(k-1.)*r,.133*y+(i==1?2.73205:1.)*r,d*(.083+.078*mod(k+style,2.)));
      if(goodsRound(o,v,a,r,.701*d,true,h,p)){
        float rad=length(p.xy);
        vec3 wrap=i==1?dye:paper;
        float core=goodsDisk(rad,.289*r,px);
        float edge=roomLine(rad-r*.401,.009,px);
        float turn=baySpan(rad/.018,.221,.372,px/.018);
        h.paint=abs(h.n.z)>.5?mix(paper*(.96-.48*turn)-.21*edge,rubber,core):
          mix(wrap,dark,baySpan(p.z/(.38*d),.52,.68,px/(.38*d)));
      }
    }
  }else if(kind==1||kind==2){
    // Field optics with two concentric glass elements, or a ventilated
    // motor in a bracket. An actual barrel projects past the front die.
    bool optics=kind==1;
    float r=min(y*.304,w*.212),rise=y*.456;
    paneBox(o,inv,vec3(x-1.43*r,0.,d*.23),vec3(x+1.43*r,y*.231,d*.92),dark,.31,h);
    paneBox(o,inv,vec3(x-1.57*r,y*.116,d*.43),vec3(x+1.57*r,y*.774,d*.901),dye,.51,h);
    paneBox(o,inv,vec3(x-.683*r,y*.752,d*.532),vec3(x+.32*r,y*.86,d*.835),shell,.59,h);
    if(goodsRound(o,v,vec3(x,rise,.096*d),r,.46*d,true,h,p)){
      float u=length(p.xy),well=goodsDisk(u,r*.805,px);
      float bezel=roomLine(u-r*.887,.043*r,px);
      vec3 colour=optics?vec3(.01,.036,.043):rubber;
      if(optics){
        colour+=vec3(.043,.07,.064)*smoothstep(.147,.784,u/r);
        colour+=vec3(.22,.39,.426)*goodsDisk(length(p.xy-r*vec2(-.296,.379)),r*.135,px);
      }else{
        vec2 a=abs(p.xy);
        float vane=min(min(a.x,a.y),abs(a.x-a.y)*.7071);
        colour=mix(colour,shell,max(roomLine(vane,.057*r,px),goodsDisk(u,r*.271,px)));
        colour+=brass*roomLine(u-.664*r,.032*r,px);
      }
      h.paint=h.n.z<-.5?mix(dark+.68*brass*bezel,colour,well):
        dark+shell*.48*baySpan(p.z/.046,.16,.476,px/.046);
    }
  }else if(kind==3){
    // Wound wire on an upright spool with a through bore. The near
    // flange is lower than the windings, so the wire remains visible.
    float r=min(.411*d,.169*w);
    for(int k=0;k<2;k++){
      float a=x+(k==0?-1.2:1.2)*r;
      float top=min(.86*y,(k==0?2.28:2.86)*r);
      vec3 base=vec3(a,.0,.497*d);
      if(goodsRound(o,v,base,r,.076*top,false,h,p))h.paint=dark;
      if(goodsRound(o,v,base+vec3(0.,.073*top,0.),r*.812,.85*top,false,h,p)){
        float line=baySpan(p.z/.023,.021,.237,px/.023);
        h.paint=(k==0?rust:dye)*(.79-.436*line)+brass*.37;
      }
      if(goodsRound(o,v,base+vec3(0.,.92*top,0.),r,.08*top,false,h,p))
        h.paint=mix(shell,rubber,goodsDisk(length(p.xy),.26*r,px));
    }
  }else if(kind==4||kind==5||kind==6){
    // Lacquered flasks, cold cartridges and lidded ceramic crocks.
    // Keep clear of both walls even in a short side return.
    float r=min(.133*w,.402*d);
    for(int i=0;i<3;i++){
      if(i==2&&style<.316)break;
      float f=float(i),x1=x+2.332*(f-1.)*r;
      float tall=y*(kind==6?.449:.676)+y*.104*fract(style*8.1+f*.388);
      vec3 start=vec3(x1,.0,d*(.455+.111*fract(style+f*.333)));
      if(goodsRound(o,v,start,r,tall,false,h,p)){
        float mark=bayStrip(p.z,.394*tall,.702*tall,px);
        vec3 tint=kind==6?paper:kind==5?shell:mix(dye,teal,.26*f);
        h.paint=mix(tint,i==2?brass:dye,.76*mark);
        if(kind==5)h.paint*=1.-.53*baySpan(p.z/.041,.194,.531,px/.041)*(1.-mark);
        h.paint+=vec3(.31,.306,.247)*mark*bayStrip(p.x,-.54*r,.41*r,px)*
          baySpan(p.z/.043,.092,.39,px/.043)*step(.21,-h.n.z);
      }
      if(goodsRound(o,v,start+vec3(0.,tall,0.),r*(kind==6?1.046:.631),.063*y,false,h,p))
        h.paint=kind==6?dye:dark;
      if(kind==4&&goodsRound(o,v,start+vec3(0.,tall+.061*y,0.),.513*r,.099*y,false,h,p))
        h.paint=brass;
    }
  }else{
    // Two sizes of road case or one shelf of boxed parts. Key the
    // printed strip and latches to each case, including its real sides.
    int total=kind==7?1:3;
    for(int i=0;i<3;i++){
      if(i>=total)break;
      float stepX=.882*w/float(total);
      float u=.058*w+stepX*float(i),width=stepX*(kind==7?.96:.89);
      float rise=y*(.517+.32*fract(style*3.81+float(i)*.438));
      float front=d*(.089+.247*fract(style*7.35+float(i)*.687));
      float last=h.t;
      paneBox(o,inv,vec3(u,.0,front),vec3(u+width,rise,d*.947),dye,1.,h);
      if(h.t<last){
        vec3 a=o+v*h.t;
        float across=a.x-u;
        float top=roomLine(a.y-.772*rise,.008,px);
        vec3 base=kind==7?dye:mix(brass,paper,.383+.247*float(i));
        h.paint=base*(.636+.382*a.y/rise-.57*top);
        if(h.n.z<-.5){
          float l=abs(across-.5*width);
          float label=bayStrip(l,0.,.221*width,px)*bayStrip(a.y,.319*rise,.484*rise,px);
          float bars=baySpan(across/.022,.24,.54,px/.022);
          h.paint=mix(h.paint,paper*(1.-.574*bars),label);
          if(kind==7){
            float end=roomLine(l-.432*width,.026,px);
            float lock=roomLine(l-.369*width,.029,px)*roomLine(a.y-.771*rise,.039,px);
            h.paint=mix(h.paint,dark,end);
            h.paint=mix(h.paint,shell,lock);
          }
        }
      }
    }
  }
}
`
