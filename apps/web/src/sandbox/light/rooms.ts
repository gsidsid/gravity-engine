import { interiorGLSL } from '../citykit/glazing/interior.ts'
import { displayCorners, shopPitch } from '../citykit/fitout/openings.ts'
import { joineryGLSL } from '../citykit/fitout/joinery.ts'
import { displayGLSL } from '../citykit/fitout/shop.ts'
import { screenGLSL } from '../citykit/fitout/screens.ts'

// Windows of buildings. A ray through the pane meets the reveal of the frame,
// the blind, and then a furnished room, all worked out in the shader from the
// number of the window. There are no room pictures and no extra geometry.

/** Share of rooms with their lights on. */
export const litShare = 0.67
/** Light of a lit room's white surfaces, in the units of the sun. */
export const roomLight = 0.254
// Occupied suites span task-only through fully lit. Keep the old mean
// of .95 so that block lights and the distant city retain their flux.
const lowPower = .225, powerRange = 1.45

/** Local axes: x along the face, y up, z into the building. Metres. */
export const furnitureGLSL = String.raw`
${interiorGLSL}
float paneHash(vec2 p){vec3 a=fract(p.xyx*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float paneNoise(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(paneHash(i),paneHash(i+vec2(1,0)),f.x),mix(paneHash(i+vec2(0,1)),paneHash(i+vec2(1,1)),f.x),f.y);
}
// The light identifies a room. Keep the same hue when the fixture is
// reduced to a strip, then to one value under a wide pixel footprint.
vec3 paneHue(float hue){
  return hue>.62?vec3(.71,.90,1.05):hue>.30?vec3(1.,.81,.62):vec3(1.03,.65,.34);
}
float panePower(vec2 id){
  return ${lowPower.toFixed(3)}+${powerRange.toFixed(3)}*paneHash(id+61.);
}
float paneLoad(float use){
  return use<.60?1.:use<.72?.55:use<.8?.32:use<.88?.70:1.;
}
struct Inside{float t;vec3 n,paint;float shine;};
void paneBox(vec3 o,vec3 inv,vec3 lo,vec3 hi,vec3 paint,float shine,inout Inside h){
  vec3 a=(lo-o)*inv,b=(hi-o)*inv,s=min(a,b),e=max(a,b);
  float i=max(s.x,max(s.y,s.z));
  if(i<min(e.x,min(e.y,e.z))&&i>0.&&i<h.t){
    h.t=i;h.paint=paint;h.shine=shine;
    h.n=-sign(inv)*vec3(i==s.x,i==s.y&&i!=s.x,i==s.z&&i!=s.x&&i!=s.y);
  }
}
${joineryGLSL}
${screenGLSL}
// One work place of a row along x. The row's middle is at depth z.
void paneDesk(vec3 o,vec3 inv,float cell,float wide,float z,vec2 id,vec3 wood,inout Inside h,inout vec4 panel){
  float r=paneHash(id+cell*3.7),q=paneHash(id+cell*5.1+9.),x=cell*wide,flip=q>.5?1.:-1.;
  vec3 dark=vec3(.022,.024,.027);
  if(r>.93)return;
  paneBox(o,inv,vec3(x+.04,.70,z-.36),vec3(x+wide-.04,.735,z+.36),wood,.3,h);
  paneBox(o,inv,vec3(x+.04,.0,z-.33),vec3(x+.075,.70,z+.33),wood*.7,.1,h);
  // Return leg or a load-bearing drawer cabinet.
  float leg=q>.35?.457:.053;
  paneBox(o,inv,vec3(x+wide-leg-.051,.0,z-.317),vec3(x+wide-.051,.70,z+.316),wood*.77,.24,h);
  // The screen faces the chair. Only the office side has an active
  // display. The reverse view shows the cooling slots and upright.
  float up=.855+.055*q;
  if(r<.78){
    float s=z-.12*flip;
    bool twin=q>.78||(q>.17&&q<.41);
    float m=x+wide*(twin?.264+.085*r:.393+.2*r);
    for(int screen=0;screen<2;screen++){
      if(screen==1&&!twin)break;
      float a=m+float(screen)*.594,prior=h.t;
      paneBox(o,inv,vec3(a-.287,up,s-.02),vec3(a+.287,up+.345,s+.02),dark,.9,h);
      if(h.t<prior)panel=vec4(a,up+.1725,-.287*flip,paneHash(id+cell*17.03+float(screen)*9.113));
      paneBox(o,inv,vec3(a-.03,.735,s-.023),vec3(a+.03,up+.047,s+.023),dark,.3,h);
      paneBox(o,inv,vec3(a-.118,.735,s-.105),vec3(a+.118,.759,s+.105),dark,.28,h);
    }
  }
  // Paper, a cup, a bag: small things break the empty top.
  paneBox(o,inv,vec3(x+.12,.735,z-.1),vec3(x+.12+.2+.1*q,.74+.09*r*r,z+.19),mix(vec3(.72,.71,.68),vec3(.3,.12,.08),step(.8,q)),.0,h);
  // Chair.
  float c=x+wide*(.32+.36*q),k=z+flip*(.58+.22*r);
  vec3 cloth=mix(vec3(.035,.037,.042),vec3(.05,.085,.12),step(.7,paneHash(id+2.2)));
  paneBox(o,inv,vec3(c-.24,.42,k-.23),vec3(c+.24,.5,k+.23),cloth,.0,h);
  paneBox(o,inv,vec3(c-.22,.474,k+flip*.21-.03),vec3(c+.22,1.0+.08*r,k+flip*.21+.03),cloth,.0,h);
  paneBox(o,inv,vec3(c-.03,.054,k-.03),vec3(c+.03,.42,k+.03),dark,.4,h);
  paneBox(o,inv,vec3(c-.239,0.,k-.206),vec3(c+.239,.065,k+.206),dark,.19,h);
}
// The colour of the room where a ray from the glass ends. 'sunward' points out
// of the window (negative z), and 'sill' and 'top' bound the opening.
vec3 paneRoomDetail(vec3 o,vec3 d,vec3 room,vec2 id,vec2 sill,vec2 top,float bay,vec4 sunward,float day,float lights,float px){
  vec3 inv=(step(vec3(0.),d)*2.-1.)/max(abs(d),vec3(1e-6));
  vec3 far=(mix(vec3(0.),room,step(vec3(0.),d))-o)*inv;
  Inside h;h.t=min(far.x,min(far.y,far.z));
  h.n=-sign(d)*vec3(h.t==far.x,h.t==far.y&&h.t!=far.x,h.t==far.z&&h.t!=far.x&&h.t!=far.y);
  h.shine=0.;h.paint=vec3(0.);
  float bare=h.t;
  float r1=paneHash(id),r2=paneHash(id+17.3),r3=paneHash(id+41.7),r4=paneHash(id+71.9);
  // 0 desks, 1 meeting, 2 lounge, 3 control room, 4 store, 5 apartment.
  int use=r3<.46?0:r3<.6?1:r3<.72?2:r3<.8?3:r3<.88?4:5;
  vec3 wood=mix(vec3(.62,.6,.56),mix(vec3(.34,.2,.11),vec3(.5,.36,.21),r1),step(.45,r2));
  vec3 wall=mix(vec3(.66,.64,.6),mix(vec3(.5,.53,.54),vec3(.63,.57,.47),r2),r4);
  float lamps=paneLoad(r3);
  vec4 monitor=vec4(0.);
  // Looking up from the street the overhead services and the returning
  // edge of a shelf are often all that can be seen of an upper room.
  if(room.y>2.43&&r4>.47){
    float z=.62+.78*r1,y=room.y-.17-.17*r2;
    paneBox(o,inv,vec3(.0,y,z-.123),vec3(room.x,room.y,z+.176),wood*.57,.13,h);
    if(use!=2&&use!=5&&room.x>1.3)
      paneBox(o,inv,vec3(.25,y-.033,z-.038),vec3(room.x-.25,y+.008,z+.045),vec3(.61,.617,.602),1.68,h);
  }
  if((use==1||use==2||use==0)&&room.x>3.7&&r1>.43){
    float a=d.x>0.?room.x-.284:0.;
    paneBox(o,inv,vec3(a,.084,1.436),vec3(a+.284,min(room.y-.266,2.231),room.z-.732),wood,.663,h);
  }
  if(use==0||use==3){
    float wide=1.5+.35*r1;
    for(int k=0;k<2;k++){
      float z=(k==0?1.25+.5*r2:3.55+.6*r2);
      if(z+.9>room.z)break;
      float a=floor((o.x+d.x*(z-.8)*inv.z)/wide),b=floor((o.x+d.x*(z+.8)*inv.z)/wide);
      vec2 tag=id+float(k)*13.;
      paneDesk(o,inv,a,wide,z,tag,use==3?vec3(.05,.055,.06):wood,h,monitor);
      if(b!=a)paneDesk(o,inv,b,wide,z,tag,use==3?vec3(.05,.055,.06):wood,h,monitor);
    }
    // Cabinets along the back wall.
    if(use==0&&r4>.3)paneBox(o,inv,vec3(room.x*.1,0.,room.z-.45),vec3(room.x*(.4+.4*r1),1.15+.9*step(.7,r1),room.z),mix(vec3(.5,.51,.5),wood,step(.6,r2)),.2,h);
  }else if(use==1){
    vec3 c=vec3(room.x*.5,0.,room.z*.52);float l=min(room.x*.32,1.9);
    paneBox(o,inv,vec3(c.x-l,.7,c.z-.55),vec3(c.x+l,.745,c.z+.55),wood,.45,h);
    paneBox(o,inv,vec3(c.x-l*.5,.0,c.z-.2),vec3(c.x+l*.5,.7,c.z+.2),wood*.6,.1,h);
    for(int k=0;k<2;k++){
      float s=k==0?-1.:1.,z=c.z+s*.86;
      float x=floor((o.x+d.x*z*inv.z-c.x)/.72);
      if(abs(x+.5)*.72<l&&paneHash(id+vec2(x,s))>.12){
        float m=c.x+(x+.5)*.72+.1*(paneHash(id+x+s)-.5);
        vec3 cloth=mix(vec3(.04),vec3(.22,.1,.05),step(.6,r1));
        paneBox(o,inv,vec3(m-.23,.43,z-.22),vec3(m+.23,.49,z+.22),cloth,.0,h);
        paneBox(o,inv,vec3(m-.22,.49,z+s*.2-.025),vec3(m+.22,.92,z+s*.2+.025),cloth,.0,h);
      }
    }
    paneBox(o,inv,vec3(room.x-.07,1.,c.z-.75),vec3(room.x,1.85,c.z+.75),vec3(.02),.7,h);
    paneBox(o,inv,vec3(c.x-l*.7,room.y-.95,c.z-.06),vec3(c.x+l*.7,room.y-.88,c.z+.06),vec3(1.),2.,h);
    for(int k=0;k<2;k++){
      float x=c.x+(k==0?-l:l)*.56;
      paneBox(o,inv,vec3(x-.011,room.y-.89,c.z-.011),vec3(x+.011,room.y,c.z+.011),vec3(.117),.18,h);
    }
  }else if(use==2){
    float x=room.x*(.2+.25*r1),z=room.z*.45;
    vec3 cloth=mix(vec3(.24,.21,.17),mix(vec3(.05,.09,.11),vec3(.3,.09,.04),step(.6,r2)),r4);
    paneBox(o,inv,vec3(x,.1,z),vec3(x+1.9,.43,z+.85),cloth,.0,h);
    paneBox(o,inv,vec3(x,.43,z+.62),vec3(x+1.9,.84,z+.87),cloth*.9,.0,h);
    paneBox(o,inv,vec3(x-.17,.1,z),vec3(x,.6,z+.87),cloth*.95,.0,h);
    paneBox(o,inv,vec3(x+1.9,.1,z),vec3(x+2.07,.6,z+.87),cloth*.95,.0,h);
    paneBox(o,inv,vec3(x+.35,.33,z-.95),vec3(x+1.4,.37,z-.4),wood,.4,h);
    paneBox(o,inv,vec3(x+.516,0.,z-.87),vec3(x+1.235,.338,z-.48),wood*.49,.3,h);
    paneBox(o,inv,vec3(x+2.33,.0,z+.38),vec3(x+2.36,1.45,z+.41),vec3(.05),.5,h);
    paneBox(o,inv,vec3(x+2.22,1.44,z+.27),vec3(x+2.47,1.64,z+.52),vec3(1.,.8,.55),1.5,h);
    paneBox(o,inv,vec3(room.x*.7,.9,room.z-.05),vec3(room.x*.7+1.1,1.7,room.z),mix(vec3(.5,.42,.3),vec3(.08,.16,.2),r1),.1,h);
  }else if(use==4){
    // Racks with boxes of many sizes on open shelves.
    for(int k=0;k<2;k++){
      float z=k==0?1.5+.6*r1:3.6+.6*r1;if(z+.6>room.z)break;
      for(int j=0;j<4;j++){
        float y=.12+.62*float(j);if(y>room.y-.5)break;
        paneBox(o,inv,vec3(.3,y-.05,z),vec3(room.x-.3,y,z+.6),vec3(.2,.23,.26),.3,h);
        float cell=floor((o.x+d.x*(z+.05)*inv.z)/.62),w=paneHash(vec2(cell,float(j)+7.*float(k))+id);
        if(w>.22&&cell>=1.&&(cell+1.)*.62<room.x-.3)paneBox(o,inv,vec3(cell*.62+.04,y,z+.05+.15*w),vec3(cell*.62+.3+.28*w,y+.16+.34*fract(w*7.),z+.55),mix(vec3(.38,.27,.16),mix(vec3(.08,.12,.17),vec3(.5,.5,.47),fract(w*13.)),step(.6,fract(w*31.))),.05,h);
      }
      float post=floor((o.x+d.x*z*inv.z)/1.9+.5)*1.9;
      paneBox(o,inv,vec3(post-.03,0.,z-.01),vec3(post+.03,2.2,z+.04),vec3(.42,.14,.04),.2,h);
    }
  }
  if(use==5)roomKitchen(o,inv,room,r1,h);
  vec2 chase=bayChase(r1,r3,room.x);
  if(chase.y>0.){
    vec3 sheet=mix(vec3(.133,.152,.169),wood*.341,r4);
    paneBox(o,inv,vec3(chase.x,.0,.273),vec3(chase.y,room.y,.491),sheet,.153,h);
  }
  vec3 q=o+d*h.t,u=q/room;
  vec3 warm=paneHue(r2);
  float power=lights*lamps*${roomLight.toFixed(3)}*panePower(id);
  vec3 glow=vec3(0.);
  if(h.t==bare){
    if(h.n.y>.5){
      // Carpet tiles, boards or screed.
      if(r1<.5){vec2 g=floor(q.xz/.5);h.paint=mix(vec3(.075,.08,.088),vec3(.16,.145,.125),r2)*(.86+.28*paneHash(g+id));}
      else if(r1<.8){float b=floor(q.x/.14);h.paint=vec3(.3,.19,.105)*(.75+.5*paneHash(vec2(b,floor(q.z/1.1+paneHash(vec2(b,3.))))));h.shine=.25;}
      else{h.paint=vec3(.27,.265,.255)*(.9+.2*paneNoise(q.xz*3.));h.shine=.3;}
      // Furniture stands in its own shade.
      if(use==0||use==3)h.paint*=1.-.55*(1.-smoothstep(.25,.75,min(abs(q.z-1.25-.5*r2),abs(q.z-3.55-.6*r2))));
      if(use==1)h.paint*=1.-.5*(1.-smoothstep(.3,1.,length(max(abs(q.xz-vec2(room.x*.5,room.z*.52))-vec2(1.2,.2),0.))));
    }else if(h.n.y<-.5){
      h.paint=roomSoffit(q.xz,px,r1);
      if(r4<.62){
        vec2 p=(fract(q.xz/vec2(2.4,1.8))-.5)*vec2(2.4,1.8);
        float surround=bayStrip(p.x,-.595,.595,px)*bayStrip(p.y,-.295,.295,px);
        float lit=bayStrip(p.x,-.541,.541,px)*bayStrip(p.y,-.235,.235,px);
        h.paint=mix(h.paint,vec3(.109,.117,.126),surround);
        glow=warm*lit*(5.9-1.47*baySpan(p.x/.192,.03,.107,px/.192));
      }else if(r4<.84){
        float p=(fract(q.z/1.7+.2)-.5)*1.7;
        h.paint*=1.-.67*roomLine(p,.091,px);
        glow=warm*roomLine(p,.036,px)*step(.25,q.x)*step(q.x,room.x-.25)*9.7;
      }else{
        // Open ceiling: ducts and small round lamps.
        h.paint=vec3(.16)*(.6+.8*step(.3,abs(fract(q.x/2.3)-.5)));
        vec2 p=(fract(q.xz/1.5)-.5)*1.5;
        h.paint+=vec3(.243)*roomLine(length(p)-.107,.017,px);
        glow=warm*roomLine(length(p),.076,px)*13.;
      }
      if(use==1||use==2)glow*=.5;
    }else{
      h.paint=h.n.z<-.5&&r1>.55?mix(wall,wood*.8,.8):wall;
      float along=h.n.z<-.5?q.x:q.z,span=h.n.z<-.5?room.x:room.z;
      float at=along-span*(.18+.5*r4);
      if(q.y<2.1&&abs(at)<.46){
        h.paint=mix(vec3(.3,.31,.32),wood*.75,step(.5,r2));
        if(abs(at)>.42||q.y>2.06)h.paint*=.45;
        if(abs(at-.36)<.03&&abs(q.y-1.02)<.02)h.paint=vec3(.6);
      }else{
        // Posters, boards and shelves of files.
        float slot=floor(along/1.45),v=paneHash(vec2(slot,id.x+id.y*3.));vec2 p=vec2(fract(along/1.45)*1.45-.72,q.y-1.5);
        if(v>.62&&abs(p.x)<.22+.34*fract(v*9.)&&abs(p.y)<.18+.3*fract(v*17.))
          h.paint=mix(vec3(.75),mix(vec3(.06,.1,.14),vec3(.42,.2,.08),fract(v*29.)),step(.72,v)*(.55+.45*paneNoise(p*9.+v*50.)));
        else h.paint*=1.-.35*step(q.y,.09);
      }
      if(use==3&&h.n.z<-.5&&abs(q.y-1.75)<.62&&abs(u.x-.5)<.42){
        vec2 cell=floor(vec2(q.x/1.3,(q.y-1.13)/.62)),f=fract(vec2(q.x/1.3,(q.y-1.13)/.62));
        float on=paneHash(cell+id+4.),trace=1.-smoothstep(.0,.05,abs(f.y-.5-.3*(paneNoise(vec2(f.x*9.,on*40.))-.5)));
        h.paint=vec3(.01);
        glow=step(.03,min(min(f.x,1.-f.x)*2.,min(f.y,1.-f.y)))*(vec3(.02,.06,.09)+trace*mix(vec3(.1,.55,.6),vec3(.7,.4,.1),step(.7,on))+.1*step(.55,paneHash(floor(f*vec2(14.,9.))+cell))*vec3(.2,.5,.7))*2.4;
      }
    }
  }
  if(h.shine>.66&&h.shine<.67&&abs(h.n.x)>.5){
    h.paint=roomGoods(q.zy-vec2(1.436,.084),id,px,0.);
  }else if(h.shine>.62&&h.shine<.64&&h.n.z<-.5){
    // Cabinet doors, grain and brushed pulls.
    float x=fract(q.x/.579);
    float inset=baySpan(x,.014,.985,px/.579);
    h.paint*=.46+.477*inset+.127*paneNoise(q.xy*vec2(63.,2.));
    float y=q.y>1.?1.587:.819;
    h.paint+=vec3(.17,.162,.153)*bayStrip(x,.53,.898,px/.579)*roomLine(q.y-y,.014,px);
  }
  if(h.shine>1.4)glow=h.paint*warm*(h.shine>1.9?12.:3.);
  else if(h.shine>.85&&h.shine<.95&&h.n.z<-.5){
    glow=deskDisplay(q.xy,monitor,px,h.paint);
  }
  // Lamps above: tops are bright, sides less, undersides only see the floor.
  float down=h.n.y>.5?1.:h.n.y<-.5?.36:.6;
  vec3 side=max(min(q,room-q),0.);
  // Two surfaces that meet hide part of the room from each other: a deep
  // crease at the joint, and a wide soft shade around it.
  vec3 near=vec3(abs(h.n.x)>.5?9.:side.x,abs(h.n.y)>.5?9.:side.y,abs(h.n.z)>.5?9.:max(0.,room.z-q.z));
  vec3 shade=1.-.42*exp(-near/.55)-.3*exp(-near/.09);
  float corner=shade.x*shade.y*shade.z;
  // Walls catch the lamps from the side: scallops under each row, brightest
  // a little below the ceiling and fading towards the floor.
  if(abs(h.n.y)<.5){
    float below=room.y-q.y,along=abs(h.n.z)>.5?q.x:q.z;
    float off=(fract(along/2.4)-.5)*2.4,far2=.9+off*off+(below-.2)*(below-.2);
    down*=.34+1.5*smoothstep(.05,.9,below)/far2;
  }else if(h.n.y>.5&&h.t==bare){
    vec2 off=(fract(q.xz/vec2(2.4,1.8))-.5)*vec2(2.4,1.8);
    down*=1.12-.16*dot(off,off);
  }
  if(h.t<bare&&q.y<.68&&h.n.y<.5)down*=.62;
  vec3 light=warm*power*down;
  // Daylight falls off with depth. The sun leaves the shape of the panes.
  light+=vec3(.86,.96,1.1)*day*(.25+.75*max(0.,-h.n.z)+.35*max(0.,h.n.y))/(1.+.55*q.z*q.z);
  float facing=dot(h.n,sunward.xyz);
  if(facing>0.&&sunward.z<-.03&&sunward.w>0.){
    vec2 w=q.xy-sunward.xy/sunward.z*q.z;
    float blur=.004+.0045*q.z,x=mod(w.x,bay);
    float hit=smoothstep(-blur,blur,min(x-sill.x,top.x-x))*smoothstep(-blur,blur,min(w.y-sill.y,top.y-w.y))*step(0.,w.x)*step(w.x,room.x);
    light+=vec3(1.,.9,.74)*sunward.w*facing*hit;
  }
  vec3 c=h.paint*light*corner;
  if(h.shine>.15&&h.shine<1.){
    // Polished tops mirror the ceiling lights a little.
    float f=.04+.96*pow(1.-clamp(-dot(d,h.n),0.,1.),5.);
    c+=warm*power*f*h.shine*1.6;
  }
  return c+glow*power;
}

// District skin callers have a separate, coarser sampling budget.
vec3 paneRoom(vec3 o,vec3 d,vec3 room,vec2 id,vec2 sill,vec2 top,float bay,vec4 sunward,float day,float lights){
  return paneRoomDetail(o,d,room,id,sill,top,bay,sunward,day,lights,.026);
}

`

export const glassGLSL = furnitureGLSL + String.raw`
struct Pane{vec3 glow,albedo,normal;float rough,metal,ao,sunlit,kind;};
/** f: place in this bay, metres from its lower left corner. sunward.z>0 is in
 * front of the face. line: width of a pixel. seed: number of the face. */
Pane paneExact(vec2 f,vec2 span,vec2 cell,float bays,float seed,vec3 d,vec4 sunward,vec3 paint,float line,vec4 fall,float day){
  Pane o;o.glow=vec3(0.);o.normal=vec3(0.,0.,1.);o.metal=0.;o.ao=1.;o.sunlit=1.;o.kind=1.;o.rough=.5;o.albedo=vec3(.05);
  vec2 face=vec2(seed,mod(seed*7.,97.));
  float s1=paneHash(face),s2=paneHash(face+3.1),s3=paneHash(face+8.7);
  vec2 tag=cell+face;
  bool tall=span.y>2.6;
  float recess=.1+.09*s1,rail=.032+.02*s2;
  vec2 a=vec2(rail,tall?.42*step(.35,s3)+.09:.06),b=vec2(span.x-rail,span.y-(tall?.5:.06));
  vec3 metal=s2<.5?vec3(.036,.038,.04):s2<.78?vec3(.34,.35,.35):vec3(.13,.095,.065);
  float brushed=s2<.5?0.:.85;
  float inFace=min(min(f.x-a.x,b.x-f.x),min(f.y-a.y,b.y-f.y));
  float small=smoothstep(.05,.18,line/min(span.x,span.y));
  float open=smoothstep(-.5*line,.5*line,inFace);
  vec3 slope=vec3(d.xy/d.z,0.);
  vec2 s=f+slope.xy*recess;
  if(open<.5){
    // Rail between panes, or the edge of the floor above and below.
    float floorEdge=max(a.y-f.y,f.y-b.y);
    if(tall&&floorEdge>.04){
      float joint=min(f.x,span.x-f.x),gap=1.-smoothstep(.005,.01+line,joint);
      o.albedo=mix(paint,metal,.35*step(.5,s3));o.rough=.42;o.metal=0.;
      o.albedo*=(1.-.75*gap)*(1.+.12*(paneHash(tag+2.)-.5));o.ao=1.-.5*gap;
      // Dust runs down below the glass.
      o.albedo*=1.-.3*(1.-smoothstep(0.,.35,a.y-f.y))*step(f.y,a.y)*paneNoise(vec2(f.x*23.+cell.x*7.,f.y*1.2+seed));
    }else{
      o.albedo=metal;o.metal=brushed;o.rough=.38;
      // Rounded edges catch the light.
      float lip=(1.-smoothstep(0.,.006,-inFace))*(1.-smoothstep(.002,.012,line));
      vec2 way=f.x<a.x?vec2(1.,0.):f.x>b.x?vec2(-1.,0.):f.y<a.y?vec2(0.,1.):vec2(0.,-1.);
      o.normal=normalize(vec3(way*lip,1.));
    }
    return o;
  }
  vec2 lo=s-a,hi=b-s;
  float inGlass=min(min(lo.x,lo.y),min(hi.x,hi.y));
  // The sun reaches the glass through the opening of the frame.
  float depth=recess;vec2 at=s;
  if(inGlass<0.){
    // The ray ends on a side of the reveal.
    vec2 t=mix(f-a,b-f,step(vec2(0.),d.xy))/max(abs(s-f),vec2(1e-6));
    bool side=t.x<t.y;depth=recess*min(t.x,t.y);at=f+(s-f)*min(t.x,t.y);
    o.normal=side?vec3(-sign(d.x),0.,0.):vec3(0.,-sign(d.y),0.);
    // Keep it turned a little to the viewer for the half-size passes.
    o.normal=normalize(o.normal+vec3(0.,0.,.15));
    o.albedo=metal;o.metal=brushed*.8;o.rough=.45;
    o.ao=.4+.6*(1.-depth/recess);
    if(!side&&d.y<0.)o.albedo=mix(o.albedo,vec3(.2,.185,.16),.5*paneNoise(vec2(at.x*14.,cell.x+seed)));
  }
  if(sunward.z>.02){
    vec2 w=at+sunward.xy/sunward.z*depth;
    float blur=.004+.6*line+.006*depth;
    o.sunlit=smoothstep(-blur,blur,min(min(w.x-a.x,b.x-w.x),min(w.y-a.y,b.y-w.y)));
    o.sunlit=mix(o.sunlit,.8,small);
  }
  if(inGlass<0.)return o;
  // Some windows have a bar, some a sash that opens.
  float bar=s3>.55&&tall?abs(s.y-mix(a.y,b.y,s3>.8?.3:.74))-.022:9.;
  bool sash=!tall?paneHash(tag+6.)<.25:paneHash(tag+6.)<.16;
  float seal=min(inGlass,bar)-(sash?.05:0.);
  if(seal<.0&&(bar<0.||sash)){
    o.albedo=metal;o.metal=brushed;o.rough=.36;o.ao=.75;
    float lip=(1.-smoothstep(0.,.007,-seal))*(1.-smoothstep(.002,.012,line));
    o.normal=normalize(vec3(0.,.7*lip,1.));
    return o;
  }
  if(seal<.011){o.albedo=vec3(.012);o.rough=.75;o.ao=.7;return o;}
  o.ao=.6+.4*smoothstep(0.,.22,inGlass);
  // Sheets of glass lean and bulge by fractions of a degree, which is what
  // breaks up the picture they reflect.
  vec2 mid=(s-a)/(b-a)-.5,lean=(vec2(paneHash(tag),paneHash(tag+5.3))-.5)*vec2(.009,.007);
  lean+=mid*(paneHash(tag+7.7)-.35)*.013;
  lean.y+=.0011*sin(s.y*19.+paneHash(tag)*40.);
  if(sash)lean.y-=.02*step(.6,paneHash(tag+9.));
  lean*=1.-small;
  // Rain: beads that stand still, and drops that run and leave a trail.
  vec2 bend=vec2(0.);float bead=0.;
  float wet=fall.x*step(.01,fall.y)*(1.-smoothstep(.002,.007,line));
  if(wet>.02){
    for(int k=0;k<2;k++){
      vec2 p=s*(k==0?85.:26.)+float(k)*17.+cell*3.;
      vec2 c=floor(p),r=vec2(paneHash(c),paneHash(c+7.)),v=fract(p)-.3-.4*r;
      float size=(.1+.3*r.y*r.y)*step(1.-.75*wet,paneHash(c+13.)),l=length(v*vec2(1.,.86));
      if(l<size){bend=v/size;bead=1.;}
    }
    float lane=s.x*17.+cell.x*5.,c=floor(lane),r=paneHash(vec2(c,seed));
    float y=s.y*.7+fall.w*(.1+.35*r)+r*9.,run=fract(y),wide=.1+.1*r;
    float x=fract(lane)-.5-.25*sin(s.y*11.+r*30.)*(.5+.5*sin(s.y*4.));
    if(r>1.-.8*wet&&abs(x)<wide){
      float head=length(vec2(x/wide,(run-.06)*17.));
      if(head<1.){bend=vec2(x/wide,(run-.06)*14.);bead=1.;}
      else if(run>.06&&run<.5){bend=vec2(x/wide,0.)*.6;bead=.6*(1.-run*2.);}
    }
  }
  // Light through two sheets: what each surface sends back is lost, and the
  // body of the glass colours a longer way more.
  float c=clamp(d.z,.02,1.),inner=sqrt(1.-(1.-c*c)/2.31);
  float mirror=.04+.96*pow(1.-c,5.);
  vec3 tint=s1<.4?vec3(.84,.91,.87):s1<.62?vec3(.62,.76,.7):s1<.82?vec3(.56,.6,.62):vec3(.5,.61,.69);
  float coat=s1<.4?.07:s1<.62?.08:.12;
  vec3 clear=pow(tint,vec3(1./inner))*pow(1.-mirror,3.)*(1.-coat*.6);
  // Rooms take a few bays.
  float wideBays=tall?2.+floor(3.*paneHash(vec2(cell.y,seed))):3.;
  float first=floor(cell.x/wideBays),here=cell.x-first*wideBays;
  float count=min(wideBays,bays-first*wideBays);
  vec2 roomId=vec2(first,cell.y)+face;
  float lift=tall?0.:.85,tallness=span.y+(tall?-.32:1.35);
  float lamp=paneHash(roomId+23.);
  float on=step(${(1 - litShare).toFixed(2)},lamp);
  vec3 seen=vec3(0.);
  {
    vec3 e=normalize(vec3(d.xy+bend*.55*bead,d.z));
    // The pair of panes moves the picture sideways like one thick sheet.
    vec2 shift=e.xy*.012*(1./e.z-1./(1.52*inner));
    vec3 from=vec3(s.x+here*span.x+shift.x,s.y+lift+shift.y,.0);
    vec3 room=vec3(span.x*count,tallness,4.2+3.2*paneHash(roomId+2.));
    from.xy=clamp(from.xy,vec2(.002),room.xy-.002);
    vec4 light=vec4(sunward.xy,-sunward.z,sunward.w*step(.02,sunward.z));
    // Blinds and shades. Neighbours in a room mostly match.
    float kind=paneHash(roomId+31.),drop=paneHash(roomId+37.);
    if(paneHash(tag+3.3)>.7)drop=paneHash(tag+4.4);
    drop=kind>.42?drop*drop*1.05:0.;
    float down=(b.y-s.y-shift.y)/(b.y-a.y);
    vec3 inside=seen;
    // A shade that is down hides the room.
    if(!(drop>.03&&down<drop&&kind<=.72))inside=paneRoomDetail(from,e,room,roomId,vec2(a.x,a.y+lift),vec2(b.x,b.y+lift),span.x,light,day,on,line);
    vec3 back=vec3(1.,.93,.8)*on*${(roomLight * 0.3).toFixed(4)},front=vec3(.9,.97,1.05)*day*.55+vec3(1.,.9,.74)*sunward.w*max(0.,sunward.z)*o.sunlit;
    if(drop>.03&&down<drop){
      vec3 cloth=mix(vec3(.42,.385,.34),vec3(.19,.215,.24),step(.7,paneHash(roomId+43.)));
      if(kind>.72){
        // Slats: whether the ray passes between two depends on its slope.
        float turn=mix(.15,1.25,paneHash(roomId+47.)),pitch=.045,k=s.y/pitch;
        float cover=clamp(abs(sin(turn)-e.y/e.z*cos(turn)),.05,1.);
        float edge=fract(k),slat=step(edge,cover);
        float soft=smoothstep(.2,.6,line/pitch);
        float shade=.55+.45*edge/cover;
        vec3 strip=cloth*(front*mix(shade,.78,soft)+back*1.1);
        inside=mix(inside,strip,mix(slat,cover,soft));
        float cord=min(abs(s.x-a.x-.2*(b.x-a.x)),abs(s.x-a.x-.8*(b.x-a.x)));
        inside=mix(inside,cloth*front,(1.-smoothstep(.001,.002+line,cord))*.8);
      }else{
        float weave=1.+.05*(paneNoise(s*vec2(330.,330.))-.5)*(1.-smoothstep(.001,.004,line));
        inside=cloth*(front+back*1.6)*weave*(.94+.06*sin(s.x*7.+lamp*9.));
        inside*=1.-.4*(1.-smoothstep(.0,.012+line,drop*(b.y-a.y)-down*(b.y-a.y)));
      }
    }
    seen=inside;
  }
  // The bright spacer between the sheets shows at the rim.
  float spacer=smoothstep(.011,.013,seal)*(1.-smoothstep(.022,.024,seal))*(1.-smoothstep(.004,.02,line));
  seen=mix(seen,vec3(.5,.51,.5)*(day*.7+.02),spacer*.8);
  o.glow=seen*clear*mix(1.,.8,bead);
  // The cut edge of the sheet is green.
  o.glow+=vec3(.012,.034,.025)*day*1.4*(1.-smoothstep(.0,.03,seal-.011))*(1.-smoothstep(.004,.02,line));
  // Dirt gathers in the corners and below, and rain draws it down in streaks.
  float streak=paneNoise(vec2(s.x*26.+cell.x*9.,s.y*.9+seed))*paneNoise(vec2(s.x*7.,s.y*3.+cell.y));
  float dirt=.03+.3*streak*streak+.3*exp(-inGlass*16.)*(.5+paneNoise(s*9.+tag))+.14*(1.-smoothstep(0.,.5,s.y-a.y))*paneNoise(vec2(s.x*40.,s.y*5.));
  dirt=mix(dirt*(.3+.6*s2),.09,small)*(1.-.75*wet);
  o.metal=1.-dirt;
  o.albedo=mix(coat*mix(vec3(1.),tint,.4),vec3(.24,.225,.2),dirt);
  o.rough=mix(.028+.12*dirt*dirt,.09,small);
  o.normal=normalize(vec3(lean+bend*bead*.5,1.));
  o.kind=2.;
  return o;
}

// Integrate the reveal, sash and slab over the footprint. As a room
// becomes narrower than one pixel its electrical load is averaged first.
// Larger groups of rooms still differ in use and temperature.
Pane paneFiltered(vec2 f,vec2 span,vec2 cell,float bays,float seed,vec3 d,vec4 sunward,
                  vec3 paint,vec2 px,float day){
  vec2 face=vec2(seed,mod(seed*7.,97.)),tag=cell+face;
  float s1=paneHash(face),s2=paneHash(face+3.1),s3=paneHash(face+8.7);
  bool tall=span.y>2.6;
  float rail=.032+.02*s2;
  vec2 a=vec2(rail,tall?.42*step(.35,s3)+.09:.06);
  vec2 b=span-vec2(rail,tall?.5:.06);
  float recess=.1+.09*s1;
  vec2 slope=d.xy/max(.025,d.z),shift=recess*slope;
  vec2 u=f/span,foot=px/span;
  float bayFade=smoothstep(.29,.91,max(foot.x,foot.y));
  float sash=tall?.16:.25;
  if(bayFade<1.)sash=mix(step(paneHash(tag+6.),sash),sash,bayFade);
  float seal=.011+.05*sash;
  vec2 low=max(a,a+seal-shift),high=min(b,b-seal-shift);
  float openX=baySpan(u.x,low.x/span.x,high.x/span.x,foot.x);
  float openY=baySpan(u.y,low.y/span.y,high.y/span.y,foot.y);
  if(tall&&s3>.55){
    float split=mix(a.y,b.y,s3>.8?.3:.74)-shift.y;
    openY-=baySpan(u.y,max(low.y,split-.022-seal)/span.y,
                    min(high.y,split+.022+seal)/span.y,foot.y);
  }
  float visible=clamp(openX*openY,0.,1.);
  float spandrel=1.-baySpan(u.y,a.y/span.y,b.y/span.y,foot.y);
  vec3 frame=s2<.5?vec3(.035,.042,.044):s2<.78?vec3(.17,.19,.197):vec3(.121,.086,.062);
  vec3 panel=mix(vec3(.043,.05,.056),paint,.25+.18*s3);
  vec3 exterior=mix(frame,panel,clamp(spandrel/max(.001,1.-visible),0.,1.));
  float cosine=max(.02,d.z);
  float inner=sqrt(1.-(1.-cosine*cosine)/2.31),mirror=.04+.96*pow(1.-cosine,5.);
  float coat=s1<.4?.07:s1<.62?.08:.12;
  vec3 tint=s1<.4?vec3(.84,.91,.87):s1<.62?vec3(.62,.76,.7):s1<.82?vec3(.56,.6,.62):vec3(.5,.61,.69);
  vec3 clear=pow(tint,vec3(1./inner))*pow(1.-mirror,3.)*(1.-coat*.6);
  vec3 inside=vec3(0.);
  if(visible>0.){
    // A footprint covering even the widest suite only needs the wing
    // circuit and mean blind coverage. Do not look up individual desks,
    // blind positions or room depths at skyline distance.
    float height=span.y+(tall?-.32:1.35);
    bool block=max(foot.x/min(bays,4.),px.y/height)>=.93;
    float wide=tall&&!block?2.+floor(3.*paneHash(vec2(cell.y,seed))):3.;
    float first=floor(cell.x/wide),here=cell.x-first*wide;
    float count=max(1.,min(wide,bays-first*wide));
    vec3 extent=vec3(span.x*count,height,5.8);
    float tiny=smoothstep(.27,.93,max(px.x/extent.x,px.y/extent.y));
    vec3 source=vec3(0.),key=vec3(.5);
    float blind=.149,clothType=.3,plan=.5;
    if(tiny<1.){
      vec2 rid=vec2(first,cell.y)+face;
      extent.z=4.2+3.2*paneHash(rid+2.);
      key=vec3(paneHash(rid),paneHash(rid+17.3),paneHash(rid+41.7));
      plan=paneHash(rid+71.9);
      float lamp=step(${(1 - litShare).toFixed(2)},paneHash(rid+23.));
      source=paneHue(key.y)*(lamp*paneLoad(key.z)*panePower(rid));
      // Blind travel and sun access use the same rail as the detailed room.
      float kind=paneHash(rid+31.),drop=paneHash(rid+37.);
      if(paneHash(tag+3.3)>.7)drop=paneHash(tag+4.4);
      drop=kind>.42?drop*drop*1.05:0.;
      float shade=bayStrip(f.y+shift.y,b.y-drop*(b.y-a.y),b.y,px.y);
      blind=mix(shade*(kind>.72?.53:1.),blind,tiny);
      clothType=mix(step(.7,paneHash(rid+43.)),clothType,tiny);
    }
    if(tiny>0.){
      float usage=bayCircuit(cell+u,foot,vec2(s1,s2));
      vec3 district=mix(vec3(1.,.68,.41),vec3(.76,.9,1.03),.19+.61*s3);
      source=mix(source,district*(${litShare.toFixed(2)}*.837*usage),tiny);
    }
    vec2 from=f+shift+vec2(here*span.x,tall?0.:.85)+d.xy*.012*(1./cosine-1./(1.52*inner));
    inside=baySuite(from,extent,d,px,vec3(.86,.96,1.1)*day,source*${roomLight.toFixed(3)},key,plan);
    float sunshine=sunward.w*max(0.,sunward.z);
    vec3 cloth=mix(vec3(.42,.385,.34),vec3(.19,.215,.24),clothType);
    inside=mix(inside,cloth*(source*.109+day*vec3(.35,.39,.43)+sunshine*.48),blind);
  }
  Pane o;
  o.glow=inside*clear*visible;
  o.albedo=mix(exterior,coat*mix(vec3(1.),tint,.4)+vec3(.007,.01,.011),visible);
  o.rough=mix(.49,.058+.052*bayFade,visible);
  o.metal=mix(.24,.942,visible);
  o.ao=mix(.79,.953,visible);
  o.sunlit=1.;
  if(sunward.z>.02){
    float sun=.8;
    if(bayFade<1.){
      vec2 toward=f+shift+recess*sunward.xy/sunward.z;
      float spot=bayStrip(toward.x,a.x,b.x,px.x)*bayStrip(toward.y,a.y,b.y,px.y);
      sun=mix(spot,.8,bayFade);
    }
    o.sunlit=mix(1.,sun,visible);
  }
  o.normal=vec3(0.,0.,1.);
  if(bayFade<1.){
    vec2 lean=(vec2(paneHash(tag),paneHash(tag+5.3))-.5)*vec2(.009,.007);
    o.normal=normalize(vec3(lean*visible*(1.-bayFade),1.));
  }
  o.kind=visible>.5?2.:1.;
  return o;
}

Pane paneAt(vec2 f,vec2 span,vec2 cell,float bays,float seed,vec3 d,vec4 sunward,
            vec3 paint,vec2 footprint,vec4 fall,float day){
  vec2 px=max(footprint,vec2(.00001));
  float line=max(px.x,px.y),fade=smoothstep(.054,.123,line);
  Pane o;
  if(fade<1.){
    o=paneExact(f,span,cell,bays,seed,d,sunward,paint,line,fall,day);
    if(fade<=0.)return o;
  }
  Pane v=paneFiltered(f,span,cell,bays,seed,d,sunward,paint,px,day);
  if(fade>=1.)return v;
  o.glow=mix(o.glow,v.glow,fade);
  o.albedo=mix(o.albedo,v.albedo,fade);
  o.normal=normalize(mix(o.normal,v.normal,fade));
  o.rough=mix(o.rough,v.rough,fade);
  o.metal=mix(o.metal,v.metal,fade);
  o.ao=mix(o.ao,v.ao,fade);
  o.sunlit=mix(o.sunlit,v.sunlit,fade);
  o.kind=fade<.5?o.kind:v.kind;
  return o;
}
${displayGLSL(roomLight,litShare)}
`

/** Sheets of the port's atlas that are walls of windows, and the size of one
 * bay in metres. */
export const bays: Record<number, readonly [width: number, height: number]> = {
  3: [2.4, 3.6],
  11: [2.4, 3.6],
  18: [1.7, 3.5],
  19: [1.35, 3.3],
  27: [1.6, 2.6],
}
export const paneIds = Object.keys(bays).map(Number)

/** A wall of windows, in the axes of its mesh. */
export type Face = {
  id: number
  shop?: boolean
  /** Corner at the lower left seen from outside, then the edges from there. */
  corner: [number, number, number]
  across: [number, number, number]
  up: [number, number, number]
  seed: number
}
/** Find the walls of windows of a mesh, and tag their vertices with the two
 * edges and a seed. Sheets are always four vertices in a fixed order. */
export function facesOf(position: ArrayLike<number>, uv: ArrayLike<number>) {
  const count = position.length / 3,
    faces: Face[] = []
  let edges: Float32Array | undefined, rises: Float32Array | undefined
  for (let i = 0; i + 3 < count; i++) {
    const u = uv[i * 2],
      v = uv[i * 2 + 1]
    const display = u < -6.5 && u > -7.5 && v > 7 ? displayCorners(uv, i) : undefined
    if (!display && (u < 0 || v < 0)) continue
    const id = display ? 3 : Math.floor(u * 4) + 4 * Math.floor(v * 8)
    if (!bays[id]) continue
    const wide = uv[i * 2 + 2] - u,
      high = uv[i * 2 + 5] - v
    if (!display && (
      wide < 0.2 ||
      high < 0.02 ||
      Math.abs(uv[i * 2 + 6] - u) > 1e-3 ||
      Math.abs(uv[i * 2 + 3] - v) > 1e-3
    ))
      continue
    const at = (k: number) =>
      [0, 1, 2].map((j) => position[(i + k) * 3 + j]) as [number, number, number]
    const top = at(display?.ul ?? 0),
      right = at(display?.ur ?? 1),
      low = at(display?.ll ?? 3)
    const across = right.map((x, j) => x - top[j]) as Face['across'],
      up = top.map((x, j) => x - low[j]) as Face['up']
    // Adding another facade earlier in a streamed prototype must not
    // renumber all remaining rooms. Anchor to its surveyed lower corner.
    // The close drawing raises the shop sill to receive the top cap.
    // Its lintel and centreline survive that change of scale. A rider
    // approaching a shop should retain the same merchandise and lamps.
    const idAt = display?.shop
      ? Math.round(low[0]+.5*across[0])*181 + Math.round(top[1])*89 +
        Math.round(low[2]+.5*across[2])*113 + Math.round(across[0])*47 + Math.round(across[2])*59
      : Math.round(low[0] * 4) * 181 + Math.round(low[1] * 4) * 89 +
        Math.round(low[2] * 4) * 113 + Math.round(across[0]) * 47 + Math.round(across[2]) * 59
    const seed = 1 + (((idAt + id * 97) % 997) + 997) % 997
    const face: Face = { id, corner: low, across, up, seed }
    if (display?.shop) face.shop = true
    faces.push(face)
    edges ??= new Float32Array(count * 4)
    rises ??= new Float32Array(count * 3)
    for (let k = 0; k < 4; k++) {
      edges.set([...across, seed], (i + k) * 4)
      rises.set(up, (i + k) * 3)
    }
    i += 3
  }
  return { faces, edges, rises }
}

// The same numbers as paneHash, so that both sides agree on which rooms are lit.
const f32 = Math.fround,
  part = (x: number) => f32(x - Math.floor(x))
export function paneHash(x: number, y: number) {
  const k = f32(0.1031)
  const a = part(f32(f32(x) * k)),
    b = part(f32(f32(y) * k))
  const d = a * (b + 33.33) + b * (a + 33.33) + a * (a + 33.33)
  return part((a + d + b + d) * (a + d))
}

/** Lit windows seen as a source: glow and fog can treat it as a lamp. */
export type WindowLight = {
  /** Middle of the source and the way it faces, in the axes of the site. */
  at: [number, number, number]
  normal: [number, number, number]
  /** Lit glass, square metres. */
  area: number
  /** Mean linear light of that glass, in the units of the sun: a white wall in
   * full sun would be sun / pi. */
  color: [number, number, number]
}
/** Lights of one wall of windows, room by room. `offset` is what the shader
 * adds to the seed of an instance. */
export function roomLights(face: Face, offset = 0): WindowLight[] {
  const length = (v: readonly number[]) => Math.hypot(v[0], v[1], v[2])
  const { across, up, corner } = face,
    width = length(across),
    height = length(up),
    [bw, bh] = face.shop ? [shopPitch, 3.6] : bays[face.id]
  const columns = Math.max(1, Math.floor(width / bw + 0.5)),
    storeys = Math.max(1, Math.floor(height / bh + 0.5))
  const seed = face.seed + offset,
    other = (seed * 7) % 97,
    tall = height / storeys > 2.6
  // Seen from outside, across crossed with up points out of the wall.
  const normal = [0, 1, 2].map(
    (i) =>
      (across[(i + 1) % 3] * up[(i + 2) % 3] - across[(i + 2) % 3] * up[(i + 1) % 3]) /
      Math.max(1e-6, width * height),
  ) as WindowLight['normal']
  const lights: WindowLight[] = []
  for (let y = 0; y < storeys; y++) {
    const wide = tall ? 2 + Math.floor(3 * paneHash(y, seed)) : 3
    for (let first = 0; first * wide < columns; first++) {
      const id = [first + seed, y + other] as const,
        hash = (k: number) => paneHash(f32(id[0] + f32(k)), f32(id[1] + f32(k)))
      if (hash(23) < 1 - litShare) continue
      const from = first * wide,
        count = Math.min(wide, columns - from),
        u = (from + count / 2) / columns,
        v = (y + 0.5) / storeys
      const hue = hash(17.3),
        use = hash(41.7)
      const warm = hue > 0.62 ? [0.71, 0.90, 1.05] : hue > 0.3 ? [1, 0.81, 0.62] : [1.03, 0.65, 0.34]
      const lamps = use < 0.6 ? 1 : use < 0.72 ? 0.55 : use < 0.8 ? 0.32 : use < 0.88 ? 0.7 : 1
      const strength = roomLight * 0.42 * lamps * (lowPower + powerRange * hash(61)) * 0.6
      lights.push({
        at: [0, 1, 2].map((i) => corner[i] + across[i] * u + up[i] * v) as WindowLight['at'],
        normal,
        area: ((width / columns) * count * height * (tall ? 0.8 : 0.9)) / storeys,
        color: warm.map((c) => c * strength) as WindowLight['color'],
      })
    }
  }
  return lights
}
/** Join sources of one wall that lie in the same cube of `size` metres. */
export function gatherLights(lights: readonly WindowLight[], size: number) {
  const cells = new Map<string, WindowLight>()
  for (const l of lights) {
    const key = [
      ...l.at.map((x) => Math.floor(x / size)),
      ...l.normal.map((x) => Math.round(x * 4)),
    ].join()
    const c = cells.get(key)
    if (!c) {
      cells.set(key, { at: [...l.at], normal: l.normal, area: l.area, color: [...l.color] })
      continue
    }
    const area = c.area + l.area,
      k = l.area / area
    for (let i = 0; i < 3; i++) {
      c.at[i] += (l.at[i] - c.at[i]) * k
      c.color[i] += (l.color[i] - c.color[i]) * k
    }
    c.area = area
  }
  return [...cells.values()]
}
