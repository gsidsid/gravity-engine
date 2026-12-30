// Shared by the district and the full shell material. Positions are in a
// single room's metres, never screen- or camera-relative coordinates.
export const joineryGLSL = String.raw`
float roomLine(float d,float radius,float px){
  return clamp(.5+(radius-abs(d))/max(px,.0005),0.,1.)*min(1.,2.*radius/max(px,.0005));
}

// Box files, returnable crates and stores. Each cubby has a setback,
// standing stock and a marker on the rail below. Shorter goods leave
// the back of the shelving visible. Frame lines integrate to pixel width.
vec3 roomGoods(vec2 p, vec2 id, float px, float bulk){
  vec2 pitch=mix(vec2(.169,.345),vec2(.463,.51),bulk);
  float row=floor(p.y/pitch.y);
  vec2 grid=p/pitch+vec2(floor(row*.5)*.25,0.);
  vec2 cell=floor(grid),at=fract(grid);
  float r=paneHash(id+cell),k=paneHash(cell.yx+id+13.57);
  float panel=paneHash(vec2(floor(grid.x/4.),row)+id);
  vec3 jacket=mix(vec3(.088,.145,.154),vec3(.38,.25,.156),panel);
  jacket=mix(jacket,vec3(.61,.555,.435),smoothstep(.51,.57,k));
  jacket=mix(jacket,vec3(.21,.083,.042),smoothstep(.81,.87,k));
  float foot=px/pitch.y;
  float top=.35+.54*r;
  float stock=bayStrip(at.y,.07,top,foot)*bayStrip(at.x,.055,.945,px/pitch.x)*step(.12,r);
  float label=bayStrip(at.y,top-.226,top-.112,foot)*bayStrip(at.x,.15,.63,px/pitch.x);
  vec3 goods=mix(jacket,vec3(.73,.71,.62),label);
  goods*=.63+.48*at.y;
  float shelf=baySpan(grid.y,.003,.072,foot);
  float lip=roomLine(fract(grid.y)-.057,.009,foot);
  float upright=baySpan(p.x/1.2,.005,.043,px/1.2);
  vec3 rack=mix(vec3(.028,.032,.035),goods,stock);
  rack=mix(rack,vec3(.195,.184,.155)+.23*lip,max(shelf,upright));
  return mix(rack,vec3(.153,.137,.113),smoothstep(.16,.63,foot));
}

// A ceiling cassette is set back in a folded black liner. The slot and
// fastener lines continue under the fixture, masked by its flange.
vec3 roomSoffit(vec2 p,float px,float style){
  vec2 cell=fract(p/vec2(1.2,.6));
  vec2 edge=min(cell,1.-cell)*vec2(1.2,.6);
  float tile=min(edge.x,edge.y);
  float reveal=roomLine(tile,.014,px), lip=roomLine(tile-.021,.007,px);
  float runner=baySpan(p.y/1.8,.016,.083,px/1.8);
  float holes=baySpan(p.x/.074,.18,.47,px/.074);
  vec3 board=mix(vec3(.61,.595,.56),vec3(.42,.436,.451),style);
  board*=(1.-.77*reveal+.16*lip)*(1.-runner*(.36+.41*holes));
  return board;
}

// Fitted galley and island for the residential rooms. Depth separates the
// raised worktop, wall cupboards, lower cabinets and the island stool.
void roomKitchen(vec3 o,vec3 inv,vec3 size,float wood, inout Inside h){
  float w=size.x,z=size.z,d=.54*z;
  vec3 oak=mix(vec3(.225,.137,.079),vec3(.445,.305,.178),wood);
  paneBox(o,inv,vec3(.04,.08,z-.61),vec3(w-.04,.881,z),oak,.63,h);
  paneBox(o,inv,vec3(.018,.881,z-.666),vec3(w-.018,.941,z),vec3(.57,.548,.5),.37,h);
  if(size.y>2.21)
    paneBox(o,inv,vec3(.04,1.51,z-.36),vec3(w-.04,min(2.24,size.y-.15),z),oak*1.16,.63,h);
  if(w<2.4)return;
  float x=w*.56,r=min(.99,w*.31);
  paneBox(o,inv,vec3(x-r+.11,.015,d-.37),vec3(x+r-.11,.87,d+.28),vec3(.079,.091,.097),.11,h);
  paneBox(o,inv,vec3(x-r,.87,d-.478),vec3(x+r,.918,d+.35),oak,.42,h);
  paneBox(o,inv,vec3(x-.3,.57,d-.907),vec3(x+.093,.66,d-.522),vec3(.166,.076,.037),.1,h);
  paneBox(o,inv,vec3(x-.139,.04,d-.76),vec3(x-.08,.57,d-.694),vec3(.25),.3,h);
  paneBox(o,inv,vec3(x-.31,.0,d-.9),vec3(x+.115,.045,d-.55),vec3(.12),.1,h);
}
`
