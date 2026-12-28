import { tillGeometry } from './tillGeometry.ts'
import { tillBench } from './tillBench.ts'

// Shop types share a shell and lighting circuit. The profile is owned
// by the tenant, not the pane. Cabinet bounds are used both to hit the
// furniture and to place the stock on its real joinery.
export const tenantGLSL=String.raw`
float stockHeight(float y,vec2 id,int bank){
  float variation=paneHash(id+98.7);
  float ht=bank==0?1.897+.412*variation:bank==1?3.19+.42*variation:2.631+.46*variation;
  return min(y-.243,ht);
}
vec2 stockSpan(float w,int bank,float x){
  if(bank==1)return vec2(.346*w,w-.104);
  if(bank==2)return x<.5*w?vec2(.097,w*.324):vec2(w*.676,w-.127);
  return vec2(.106,w-.127);
}
vec3 shopColour(int trade){
  return trade==0?vec3(.09,.162,.145):trade==1?vec3(.22,.312,.312):vec3(.231,.092,.048);
}

void inventory(vec3 o,vec3 d,vec3 inv,vec3 room,int trade,int bank,vec3 oak,float high,inout Inside h){
  float w=room.x,z=room.z;
  vec3 trim=shopColour(trade);
  if(bank==0){
    // A long, low apothecary cupboard with three loose shelves. The
    // wall behind is left open for a glazed transom above its cornice.
    paneBox(o,inv,vec3(.106,0.,z-.51),vec3(w-.127,high,z),oak,12.+float(trade),h);
    paneBox(o,inv,vec3(.07,high,z-.613),vec3(w-.09,high+.103,z),oak*.5,1.,h);
  }else if(bank==1){
    // Tall pick bins finish against the roller cupboard. A light under
    // the leading edge washes the front of its drawing slides.
    float a=w*.346;
    paneBox(o,inv,vec3(a,0.,z-.51),vec3(w-.104,high,z),trim,12.+float(trade),h);
    paneBox(o,inv,vec3(.056,0.,z-.68),vec3(a,high-.386,z),trim,25.,h);
    paneBox(o,inv,vec3(.051,high-.401,z-.786),vec3(a,high-.286,z),trim*.57,26.,h);
  }else{
    // The central service hatch is flanked by two independent steel
    // shelving towers. Leave the returns clear for the door runners.
    paneBox(o,inv,vec3(.097,0.,z-.51),vec3(w*.324,high,z),trim,12.+float(trade),h);
    paneBox(o,inv,vec3(w*.676,0.,z-.51),vec3(w-.127,high,z),trim,12.+float(trade),h);
    paneBox(o,inv,vec3(w*.324,.0,z-.218),vec3(w*.676,high-.171,z),trim,27.,h);
    paneBox(o,inv,vec3(w*.317,high-.184,z-.563),vec3(w*.683,high+.027,z),trim*.47,26.,h);
  }
  if(w<3.35||abs(d.x)<.02)return;
  // No branch traces more than one return. Each occupies wall on one
  // flank only except in the deep stores with the central delivery door.
  if(bank==0&&d.x>0.||bank==1&&d.x<0.)return;
  float x=d.x>0.?w-.318:0.;
  paneBox(o,inv,vec3(x,.0,2.44),vec3(x+.318,high-.052,z-.556),oak,18.+float(trade),h);
}

${tillGeometry}
${tillBench}
`
