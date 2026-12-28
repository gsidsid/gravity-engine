import { counterGLSL } from './counters.ts'
import { retailGLSL } from './rigRetail.ts'
import { merchGLSL } from './merchRack.ts'
import { tillSurface } from './tillSurface.ts'

// An ordinary unlit stock pane has no alpha pass. Reconstruct the entire
// sight line inward, then return transmitted radiance and independently
// shaded exterior glass to the existing material stage.
export const displayGLSL = (light: number, share: number) => String.raw`
#if defined(PORT_FACE) && defined(DIFFUSE) && !defined(CITY_SHAPES)
${merchGLSL}
${counterGLSL}
${retailGLSL}
${tillSurface}

// Fronts and trim are laid out in metres on the object that the ray hit.
// A handle stays attached to its drawer even at a grazing incidence.
vec3 displayFinish(Inside h,vec3 q,vec3 d,vec3 room,vec2 marker,vec2 id,vec4 task,int bank,float px,out vec3 lamp){
  int code=int(h.shine+.5);
  vec3 paint=h.paint;
  lamp=vec3(0.);
  float along=abs(h.n.x)>.5?q.z:q.x;
  bool face=abs(h.n.y)<.5;
  if(code>=31){
    paint=tillFinish(code,paint,q,h.n,d,room,marker,bank,px,lamp);
  }else if(code>=22){
    paint=counterFinish(code,paint,q,h.n,room,marker,task,px,lamp);
  }else if(code==11){
    float louvre=baySpan(along/.107,.028,.144,px/.107);
    float strip=h.n.y<-.5?.934-.362*louvre:roomLine(fract(q.y*7.)-.46,.057,px*7.)*.162;
    lamp=vec3(3.37,3.26,3.01)*strip;
  }else if(face){
    vec2 p=vec2(along,q.y);
    if((code>=12&&code<=14)||(code>=18&&code<=20)){
      paint=merchBay(q,h.n,d,room,id,code,bank,px,lamp);
    }else if(code>=15&&code<=17){
      paint=shopCase(code-12,p-vec2(.09,.078),id,px,lamp);
    }else if(code==3){
      float band=fract(q.y/.193)*.193;
      paint*=.72+.36*band/.193-.53*roomLine(band-.015,.011,px);
      paint+=vec3(.177,.169,.154)*roomLine(band-.14,.012,px);
    }else if(code==4){
      float buckle=baySpan(along/.39,.061,.149,px/.39);
      paint=mix(paint,vec3(.265,.244,.215),buckle);
    }else if(code==5&&h.n.z<-.5){
      // Paired glass elements, rolled bronze rim and a coated reflection.
      vec2 v=p-marker;
      v.x=abs(v.x)-.114;
      float radius=length(v);
      paint+=vec3(.29,.187,.098)*roomLine(radius-.087,.011,px);
      float lens=1.-smoothstep(.065-px,.065+px,radius);
      paint=mix(paint,vec3(.004,.017,.023)+vec3(.061,.147,.149)*smoothstep(.016,.068,radius),lens);
      paint+=vec3(.59,.61,.57)*roomLine(length(v-vec2(.026,.038)),.013,px);
    }else if(code==6){
      float grille=bayStrip(q.y,.276,.476,px)*baySpan(q.y/.037,.13,.52,px/.037);
      // A door seam darkens the remaining finish of the louvre. Adding
      // the two shadow fractions made their intersection negative.
      paint*=(1.-.82*grille)*(1.-.48*baySpan(along/.743,0.,.027,px/.743));
    }else if(code==7){
      paint=mix(paint,vec3(.284,.15,.069),.43*baySpan(along/.265,.28,.84,px/.265));
      paint*=1.-.57*baySpan(along/.265,0.,.081,px/.265);
    }else if(code==8&&h.n.z<-.5){
      float u=q.x-marker.x;
      float compartment=smoothstep(.042,.042+px,u)*bayStrip(q.y,1.061,1.844,px);
      paint=mix(paint,roomGoods(p-vec2(marker.x+.057,1.041),id,px,0.),compartment);
      float edge=roomLine(u-.037,.014,px)*compartment;
      lamp+=vec3(.49,.62,.68)*edge;
    }else if(code==9&&h.n.z<-.5){
      vec2 v=p-marker;
      float r=length(v),spoke=min(min(abs(v.x),abs(v.y)),.7071*abs(abs(v.x)-abs(v.y)));
      paint*=1.-.68*(1.-smoothstep(.238,.238+px,r));
      float ring=max(roomLine(r-.233,.028,px),roomLine(spoke,.017,px)*step(r,.234));
      paint=mix(paint,vec3(.316,.275,.214),max(ring,1.-smoothstep(.052,.055+px,r)));
    }else if(code==10&&h.n.z<-.5){
      vec2 v=p-marker;
      float mask=bayStrip(v.x,-.382,.382,px)*bayStrip(v.y,-.195,.195,px);
      float line=baySpan(v.y/.063,.18,.53,px/.063);
      float end=.16+.14*paneHash(vec2(floor(v.y/.063),id.x));
      lamp=vec3(.276,.463,.487)*mask*(.23+.68*line*bayStrip(v.x,-.34,end,px));
    }
  }else if(code==1){
    paint*=.97+.064*paneNoise(q.xz*vec2(3.,51.));
  }
  return paint;
}

vec3 displayView(vec3 o,vec3 d,vec3 room,vec2 id,int tag,vec4 sun,vec3 glow,float day,float px){
  vec3 inv=(step(vec3(0.),d)*2.-1.)/max(abs(d),vec3(.000001));
  vec3 end=(mix(vec3(0.),room,step(vec3(0.),d))-o)*inv;
  float reach=min(end.x,min(end.y,end.z));
  Inside h;
  h.t=reach;
  h.n=-sign(d)*vec3(reach==end.x,reach==end.y&&reach!=end.x,reach==end.z&&reach!=end.x&&reach!=end.y);
  h.paint=vec3(.334,.318,.286);
  h.shine=0.;
  float stock=paneHash(id+29.1);
  int climate=tag%3;
  // A room higher in the same light well houses a different programme.
  // Rotate the three floors around a common survey seed, so narrow
  // stacked offices never duplicate the street-level counter.
  int upper=3+(int(floor(id.y))+climate+int(floor(3.*paneHash(vec2(id.x,19.2)))))%3;
  int trade=tag>=3?upper:(stock<.62?tag:stock<.87?(tag+1)%3:(tag+2)%3);
  vec3 oak=mix(vec3(.225,.131,.076),vec3(.425,.296,.179),paneHash(id+17.2));
  vec3 wall=tag==0||tag==3?vec3(.48,.46,.41):tag==1||tag==4?vec3(.412,.438,.427):vec3(.468,.339,.24);
  vec2 marker;
  vec4 task;
  int lease=int(3.*paneHash(id+55.2));
  int bank=(lease+trade)%3;
  displayFit(o,d,inv,room,id,trade,climate,lease,bank,oak,px,h,marker,task);
  vec3 q=o+d*h.t;
  vec3 lamp=vec3(0.);
  // Light now comes from the direction of a fixture, the available
  // window and the floor return. Contact shadows fall beneath the cases.
  float down=.58+.39*h.n.y;
  vec3 paint=wall;
  float along=abs(h.n.x)>.5?q.z:q.x;
  if(h.t<reach){
    paint=displayFinish(h,q,d,room,marker,id,task,bank,px,lamp);
    if(h.n.y<-.5)paint*=.52;
    if(h.n.z<-.5&&h.shine>=12.&&h.shine<=20.)down+=.168;
  }else if(h.n.y<-.5){
    paint=retailSoffit(q.xz,room.xz,trade<3?bank:climate,stock,px,trade<3,lamp);
  }else if(h.n.y>.5){
    vec2 joint=abs(fract(q.xz/.622)-.5)*.622;
    paint=mix(vec3(.127,.118,.099),vec3(.246,.239,.224),stock);
    paint*=1.-.52*roomLine(min(joint.x,joint.y),.007,px);
    float under=trade<3?task.z:1.47;
    if(trade<3&&lease==2)paint*=tillShadow(q.xz-marker,min(room.x*.348,1.95),trade);
    else paint*=.42+.58*smoothstep(.341,.88,abs(q.z-under));
    paint*=.55+.45*smoothstep(.46,1.18,room.z-q.z);
  }else{
    if(trade<3){
      paint=tenantWall(q,room,h.n,trade,bank,stockHeight(room.y,id,bank),oak,px,lamp);
    }else{
      paint*=1.-.48*baySpan(along/1.477,.003,.014,px/1.477);
      paint=mix(paint,oak*.49,1.-smoothstep(1.031,1.041+px,q.y));
      float channel=bayStrip(q.y,2.117,2.201,px);
      paint*=1.-.53*channel;
      lamp=.39*vec3(.362,.407,.395)*channel;
    }
    down*=.66+.64*smoothstep(.18,1.91,q.y);
  }
  vec3 edge=max(vec3(0.),min(q,room-q));
  edge+=abs(h.n)*5.;
  float contact=min(min(edge.x,edge.y),edge.z);
  float ao=(.49+.51*smoothstep(.0,.371,contact))*(.69+.31*smoothstep(0.,.36,q.y+abs(h.n.y)));
  float sky=(.246+.47*max(0.,-h.n.z)+.39*max(0.,h.n.y))/(1.+.201*q.z*q.z);
  vec3 indirect=vec3(down);
  if(trade<3){
    float stockFace=step(12.,h.shine)*step(h.shine,20.);
    indirect=counterIrradiance(q,h.n,task,bank,down,stockFace);
  }
  vec3 incoming=glow*indirect+day*vec3(.832,.933,1.094)*sky;
  if(sun.z>.04&&sun.w>.0){
    vec2 at=q.xy+sun.xy/sun.z*q.z;
    vec2 inside=min(at,room.xy-at);
    float direct=smoothstep(.04,.126+px,min(inside.x,inside.y));
    incoming+=vec3(1.,.855,.691)*min(1.63,sun.w)*direct*max(0.,dot(h.n,vec3(sun.xy,-sun.z)));
  }
  return paint*incoming*ao+lamp*glow;
}

Pane displayWindow(vec2 p,vec2 span,vec2 cell,vec2 cells,float seed,int tag,float lift,vec3 d,
                   vec4 sun,vec2 px,float wet,float day){
  Pane glass;
  vec2 face=vec2(seed,mod(seed*7.,97.));
  float group=span.y>2.6?2.+floor(3.*paneHash(vec2(cell.y,seed))):3.;
  float first=floor(cell.x/group),count=min(group,cells.x-first*group);
  vec2 id=face+vec2(first,cell.y);
  float width=span.x*count;
  float line=max(.001,sqrt(px.x*px.y));
  float farFade=smoothstep(.048,.135,max(line,.45*max(px.x,px.y)));
  p.x+=(cell.x-first*group)*span.x;
  // Trim internal partitions, not every pane. Built-up mechanical
  // mullions are separate steel on the original frontage.
  vec2 edge=min(p,vec2(width,span.y)-p);
  float rail=tag<3?.035:.073;
  float head=tag<3?.041:.193;
  float clearX=bayStrip(p.x,rail,width-rail,px.x);
  float clearY=bayStrip(p.y,head,span.y-head,px.y);
  float visible=clearX*clearY;
  float guard=min(edge.x-rail,edge.y-head);
  float grime=paneHash(cell+face+9.43);
  vec3 rubber=vec3(.017,.019,.02);
  vec3 frame=mix(vec3(.057,.069,.07),vec3(.167,.157,.144),grime);
  if(visible<.5){
    float seal=roomLine(guard+.008,.013,line);
    glass.albedo=mix(frame,rubber,seal);
    glass.rough=.388+.25*seal;glass.metal=.496*(1.-seal);
    glass.glow=vec3(0.);glass.kind=1.;glass.sunlit=1.;
    glass.ao=.73;glass.normal=vec3(0.,0.,1.);
    return glass;
  }
  vec3 room=vec3(width,max(2.416,span.y+lift+.107),4.84+2.07*paneHash(id+2.12));
  vec2 o=clamp(p+vec2(0.,lift)+.07*d.xy/d.z,vec2(.002),room.xy-.002);
  float lit=step(${(1-share).toFixed(2)},paneHash(id+23.));
  float power=lit*paneLoad(paneHash(id+41.7))*(.65+.6*paneHash(id+61.));
  vec3 lamps=paneHue(paneHash(id+17.3))*power*${light.toFixed(3)};
  vec3 color=vec3(0.);
  if(farFade<1.)color=displayView(vec3(o,0.),d,room,id,tag,sun,lamps,day,line);
  if(farFade>0.){
    vec3 key=vec3(paneHash(id),paneHash(id+17.3),paneHash(id+41.7));
    vec3 soft=bayView(o,room,d,px,vec3(.86,.96,1.1)*day,lamps,key);
    color=mix(color,soft,farFade);
  }
  shopFilm(glass,p,edge,span,width,d,face,cell,tag,guard,visible,line,
           frame,wet,day,farFade,color,lamps);
  return glass;
}
#endif
`
