import type { PortTheme } from '../../berths/reserve'
import type { Batch } from '../../urban/media/optics'
import type { Addressed } from '../showrooms/survey'
import { windows } from '../showrooms/glass.ts'

// Keep the surveyed panes and draw unchanged. The unused y component of
// axis holds the building yaw, uv.z/spec.w its hall coordinates. Pack two
// shoe sizes and the climate in the four fractional bits of the hall id.
// The order and the primary post spacing follow showrooms/frame.glazing.
export function insulate(batch:Batch,site:Addressed,theme:PortTheme) {
  const [east,south,,,,,c,s]=site.lot
  const yaw=Math.atan2(s,c)
  const spacing=site.hall.id===5?4:3
  const climate=theme==='ice'?4:theme==='badlands'?8:0
  const first=batch.p.length/3
  windows(batch,site)
  const count=batch.p.length/3
  for(let i=first;i<count;i+=4) {
    const j=batch.spec[4*i+3]
    const left=j%spacing===0,right=(j+1)%spacing===0||i+4>=count||!batch.spec[4*(i+4)+3]
    const code=site.hall.id+(climate+(left?1:0)+(right?2:0))/16
    for(let k=i;k<i+4;k++){
      const x=batch.p[3*k]-east,z=batch.p[3*k+2]-south
      batch.axis[3*k+1]=yaw
      batch.uv[3*k+2]=x*s+z*c
      batch.spec[4*k+2]=code
      batch.spec[4*k+3]=x*c-z*s
    }
  }
}

export const curtainVertex=String.raw`
attribute vec3 position,axis,uv;
attribute vec4 spec;
varying vec3 normal,look,pane;
varying vec4 paneSize;
varying float attenuation;
void main(){
  gl_Position=projection*inView(position);
  float c=cos(axis.y),s=sin(axis.y);
  mat2 hall=mat2(c,s,-s,c);
  normal=vec3(axis.x,0.,axis.z);
  normal.xz=hall*normal.xz;
  look=eye-position;
  look.xz=hall*look.xz;
  pane=uv;
  paneSize=spec;
  attenuation=visibilityAt(position)*(1.-smoothstep(3600.,6100.,length(look)));
}
`

export const curtainFragment=String.raw`
precision highp float;
uniform vec4 air;
varying vec3 normal,look,pane;
varying vec4 paneSize;
varying float attenuation;

// Filter by the area of the projected pixel. A 12 mm line does not grow
// to the width of a rail as the camera leaves the building.
float threadAt(float d,float halfWidth,float blur){
  return (1.-smoothstep(max(0.,halfWidth-blur),halfWidth+blur,abs(d)))*min(1.,1.72*halfWidth/blur);
}
float temper(vec2 p) {
  vec3 k=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
  k+=dot(k,k.yzx+19.19);
  return fract((k.x+k.y)*k.z);
}

// Signed distance to the luminous track in showrooms/lights.ts. Mirror the
// two sides in hall space. The long axis is N/S in one ship room and E/W
// in the other two. The third has returns and a gap at the fire passage.
float trackDistance(vec2 p,bool pg,bool arc){
  vec2 q=abs(pg?p.yx:p);
  float r=pg?17.68:arc?17.23:16.67;
  float reach=pg?14.23:arc?19.44:12.85;
  float cut=pg?3.891:arc?3.87:9.312;
  vec2 d=q-vec2(reach,r);
  float across=d.y+max(0.,d.x);
  float shape=mix(across,across*.707107,smoothstep(-.22,.22,d.x));
  if(pg||arc)return max(abs(shape),(d.x-d.y)*.707107-cut*1.414214+.623);
  return max(abs(max(shape,d.x-cut)),2.743-q.y);
}

void main(){
  float id=floor(paneSize.z);
  float code=floor(fract(paneSize.z)*16.+.5);
  bool pg=id<4.,arc=id==5.,cold=code>=4.&&code<8.,dust=code>=8.;
  vec3 tint=pg?vec3(.59,.9,.826):arc?vec3(.74,.73,.974):vec3(1.,.694,.364);
  vec3 v=normalize(look);
  float cosine=dot(v,normal),incidence=clamp(abs(cosine),.02,1.);
  vec2 shoe=vec2(mod(code,2.),mod(floor(code*.5),2.))*.255+.145;
  vec2 edge=vec2(pane.x,paneSize.x-pane.x)-shoe;
  float jamb=min(edge.x,edge.y);
  float head=paneSize.y-1.945;
  float transom=paneSize.y-(pg?6.9:arc?5.46:4.32);
  float bottom=cold?1.13:.81;
  float lower=pane.y-bottom;
  float bend=pane.y-transom;
  float rail=min(min(lower,head-pane.y),abs(bend)-.215);
  float joint=min(jamb,rail);
  vec2 px=clamp(fwidth(pane.xy),.001,2.);
  float fp=max(px.x,px.y);
  float near=1.-smoothstep(.035,.285,fp);

  // The pressure plate at each clamping station bows the outer ply.
  // The deformation is signed on opposite sides of the fixing, bounded
  // at the screw axis, and relaxes along the cantilever of the pane.
  float stations=cold?4.:3.;
  float stepY=transom/stations;
  float y=pane.y-stepY*clamp(floor(pane.y/stepY+.5),1.,stations-1.);
  float spring=1./(1.+4.35*jamb*jamb+2.84*y*y);
  float face=edge.x<edge.y?1.:-1.;
  vec2 tangent=vec2(normal.z,-normal.x);
  float orifice=1.-smoothstep(.009,.072+.43*fp,joint);
  float seal=orifice*min(1.,.153/fp);
  float frost=1.-smoothstep(.02,.45+.28*fp,joint);
  vec2 strips=vec2(dot(vec2(paneSize.w,pane.z),tangent),pane.y);
  float grain=(temper(floor(strips*vec2(58.,11.)))-.5)*near;
  float drips=(temper(floor(strips*vec2(11.,.38)))-.5)*near;
  float sill=(1.-smoothstep(.075,.61,lower))*(.73+.22*drips);
  float film=frost*(.39+.39*grain+.21*drips)+sill*.38;
  float soil=film*(cold?.88:dust?1.:.56);
  float rough=.0029+.006*spring+.016*soil+.003*frost;
  float stress=(jamb+.07)*spring;
  vec3 coat=normal;
  coat.y+=.012*y*spring+.00058*drips;
  coat.xz+=tangent*(.014*stress*face+.00076*grain);
  vec3 ray=reflect(-v,normalize(coat));

  // Fresnel of the hard outer skin with the weaker second reflection
  // from the low-e inner skin. Keep night absorption and reflected
  // radiance distinct so clear glass over a black sky stays black.
  float grazing=1.-incidence;
  float r=.04+.96*grazing*grazing*grazing*grazing*grazing;
  float back=.49*r*(1.-r)*(1.-r);
  float scatter=.032+.019*spring+.092*soil;
  float loss=(1.-r-back)*scatter;
  float opacity=min(.88,r+back+loss);
  float horizon=smoothstep(-.28,.29,ray.y);
  vec3 sky=cold?vec3(.481,.605,.74):dust?vec3(.591,.434,.329):vec3(.424,.552,.673);
  vec3 ground=cold?vec3(.271,.316,.354):dust?vec3(.181,.111,.068):vec3(.123,.142,.126);
  vec3 outdoors=mix(ground,sky,horizon)*mix(1.,.051,air.y);
  outdoors+=vec3(.074,.055,.038)*air.y*(1.-smoothstep(.023,.198,abs(ray.y+.112)));
  vec3 room=mix(.038*vec3(.6,.59,.547),.086*tint,horizon);
  vec3 env=mix(room,outdoors,smoothstep(-.035,.035,cosine));
  vec3 filmTone=mix(vec3(.153,.173,.176),tint,.14);
  if(cold)filmTone+=vec3(.121,.136,.148)*film;
  if(dust)filmTone+=vec3(.087,.042,.016)*film;
  vec3 radiance=env*(r+back)+filmTone*(loss*(1.-.69*air.y));

  // Ray intersection with the actual illuminated underside of the track,
  // including the local mitres and cutoffs. Reproject a second time for
  // the weaker ghost from the 32 mm insulating gap. All derivatives are
  // taken before the interior/exterior branch.
  vec2 p=vec2(paneSize.w,pane.z);
  float lightY=paneSize.y-(pg?7.17:arc?10.91:6.59)-.301;
  float reach=(lightY-pane.y)/max(.018,ray.y);
  vec2 lamp=p+ray.xz*reach;
  float spray=max(.015,max(0.,reach)*rough);
  vec2 footprint=fwidth(lamp);
  float blur=clamp(.55*max(footprint.x,footprint.y)+spray,.012,60.);
  vec2 floorHit=p+ray.xz*(pane.y-.14)/max(.018,-ray.y);
  vec2 floorStep=fwidth(floorHit);
  if(cosine<0.){
    if(ray.y>.018&&reach>0.){
      float halfLamp=(pg?1.938:arc?1.643:2.782)*.251;
      float ghost=.064*incidence*inversesqrt(1.31+incidence*incidence);
      float direct=threadAt(trackDistance(lamp,pg,arc),halfLamp,blur);
      float other=threadAt(trackDistance(lamp+normal.xz*ghost,pg,arc),halfLamp,blur+.019);
      float depthFade=1.-smoothstep(93.,147.,reach);
      radiance+=tint*((r*direct+back*other)*depthFade*1.55);
    }
    if(ray.y<-.018){
      // Recessed runway lights at x=±(hall half width - 1.79). The
      // luminaire ends inside the two returns and never crosses a door.
      float x=pg?61.:arc?102.:107.;
      float z=pg?35.:arc?50.:37.;
      float cut=pg?3.6:arc?4.8:3.2;
      float field=threadAt(abs(floorHit.x)-(x-1.79),.1305,max(.034,.55*floorStep.x));
      field*=1.-smoothstep(-.13,.13,abs(floorHit.y)-z+cut+2.146);
      radiance+=tint*((r+back)*field*.71);
    }
  }
  // Keep the contact strip visible at walking height without turning a
  // distant facade into stripes. Cold panes have an inner heated busbar
  // and a round guard mark. Desert glass has a finer frit at the header.
  float guards=threadAt(pane.y-1.56,.016,px.y);
  guards*=smoothstep(.12,.19,jamb);
  float dotX=abs(fract(strips.x/.236)-.5)*.236;
  float mark=threadAt(length(vec2(dotX,pane.y-1.626)),.021,fp)*near;
  float heat=cold?threadAt(joint-.118,.007,fp):0.;
  float net=dust?.19*(1.-smoothstep(.31,2.36,head-pane.y))*(.37+.47*grain):0.;
  float mask=clamp(guards*.21+mark*.305+heat*.52+net,0.,.7);
  vec3 enamel=mix(vec3(.448,.445,.406),tint,.29)*mix(.81,.15,air.y);
  float layer=mask*(1.-opacity);
  radiance+=enamel*layer;
  opacity+=layer;
  float packing=seal*(1.-opacity)*.86;
  radiance+=vec3(.031,.034,.036)*(packing*(1.-air.y*.58));
  opacity+=packing;
  gl_FragColor=vec4(radiance/max(.001,opacity),clamp(opacity*attenuation,0.,.953));
}
`
