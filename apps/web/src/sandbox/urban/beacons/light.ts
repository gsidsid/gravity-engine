// Positions are in the same survey frame as the metalwork. One quad per
// illuminated plate and one small ray plane for each kinetic sculpture.
export const lightsVertex = String.raw`
attribute vec3 position,axis,uv;
attribute vec4 spec; // installation scale, mount, artwork, clock offset
varying vec2 paper;
varying vec4 print;
varying vec3 ray, toward;
varying float gain;
void main(){
  vec3 up=vec3(0.,1.,0.);
  vec3 right=vec3(axis.z,0.,-axis.x);
  vec3 p=position;
  vec2 f=vec2(uv.x-.5,.5-uv.y);
  paper=uv.xy;
  print=spec;
  ray=vec3(0.);
  toward=axis;
  if(spec.y>2.5){
    // Keep the projected globe fixed in the emitter cradle. Only the
    // sampling plane turns. Intersect its rays with the globe and rings.
    p+=axis*1.956*spec.x;
    vec3 view=eye-p;
    toward=view/max(.01,length(view));
    vec3 along=cross(up,toward);
    if(dot(along,along)<.0001)along=right;
    along=normalize(along);
    ray=2.*(along*f.x+cross(toward,along)*f.y);
    p+=ray*1.747*spec.x;
  }else{
    vec3 offset=spec.y<.5?vec3(3.20*f.x,9.6*f.y,.574):
      spec.y<1.5?vec3(10.*f.x,.886*f.y,.158):
      vec3(4.*f.x,.354*f.y-2.403,3.817);
    p+=(right*offset.x+up*offset.y+axis*offset.z)*spec.x;
  }
  float facing=dot(eye-position,axis);
  gain=smoothstep(.06,.31,facing)*air.w*visibilityAt(p)*
    (1.-smoothstep(308.,395.,length(eye-position)));
  gl_Position=projection*worldView*vec4(p,1.);
}
`

const luminous = String.raw`
precision highp float;
uniform vec4 air;
varying vec2 paper;
varying vec4 print;
varying vec3 ray,toward;
varying float gain;
float line(float d,float width,float px){
  return clamp(.5+(width-abs(d))/px,0.,1.)*min(1.,2.*width/px);
}

`

export const orreryFragment = luminous + String.raw`
// An inclined armillary sphere. The half of a ring behind the globe is
// dimmer, so the orbital plane is apparent from both ends of the street.
vec3 observatory(float t){
  vec3 cold=vec3(.091,.74,1.);
  vec3 hot=vec3(1.,.32,.118);
  float px=max(.0001,length(fwidth(ray))*.62);
  float radius=length(ray);
  vec3 pole=normalize(vec3(.52*cos(t*.22),.84,.52*sin(t*.22)));
  float s=dot(pole,toward);
  vec3 hit=ray-toward*(dot(ray,pole)*sign(s)/max(.064,abs(s)));
  float r=length(hit);
  float bank=dot(hit,toward);
  float dr=max(px,fwidth(r));
  float front=1.-smoothstep(.59-px,.59+px,radius);
  float orbit=.83*line(r-.787,.008,dr)+.26*line(r-.838,.032,dr);
  orbit+=line(r-.886,.006,dr)+.64*line(r-.735,.003,dr);
  orbit*=mix(1.,mix(.16,.75,smoothstep(-.04,.04,bank)),front);
  vec3 ring=(cold*.63+hot*.8)*orbit;
  vec3 lat=normalize(cross(pole,vec3(1.,0.,0.)));
  vec3 lon=cross(lat,pole);
  vec3 moon=.787*(lat*sin(t)+lon*cos(t));
  float bead=length(ray+dot(moon,toward)*toward-moon);
  ring+=hot*(.51+.49*step(0.,dot(moon,toward)))*
    (1.26*(1.-smoothstep(.039-px,.039+px,bead))+.82*exp(-bead*17.));
  float z=sqrt(max(0.,.59*.59-dot(ray,ray)));
  vec3 normal=(ray+toward*z)/.59;
  float u=dot(normal,lat)*cos(t*.46)+dot(normal,lon)*sin(t*.46);
  float v=dot(normal,pole);
  float curl=sin(7.3*v+3.17*u+2.*sin(4.*u-v*8.7));
  float stripe=v+.037*curl+.043*u;
  float color=.5+.5*sin(21.*stripe+sin(3.*u));
  float band=sin(stripe*46.);
  float layers=.32*line(band,.084,max(.01,fwidth(band)))+.18*color;
  float sun=.5+.5*dot(normal,normalize(vec3(-.83,.58,.21)));
  vec3 world=mix(cold,hot,smoothstep(.51,.72,stripe)*.84);
  world*=front*(.16+.57*sun+layers);
  world+=cold*(line(radius-.59,.012,px)+.49*exp(-abs(radius-.59)*15.));
  world+=vec3(.26,.34,.49)*exp(-3.*radius);
  float scan=1.-smoothstep(.005,.027,px);
  float falloff=1.-smoothstep(.9,.995,radius);
  return (ring+world)*falloff*(1.-.125*scan*(1.+cos(ray.y*215.-t*4.)));
}

void main(){
  gl_FragColor=vec4(observatory((air.x+print.w*47.)*.49)*gain,1.);
}
`

export const lightsFragment = luminous + String.raw`
uniform sampler2D ink;
void main(){
  float t=air.x+print.w*47.;
  vec3 rgb;
  vec2 p=paper, texel;
  vec2 pix=max(fwidth(p),vec2(.000001));
  float id=floor(print.z+.5);
  bool upright=print.y<.5;
  float bezel;
  if(upright){
    // The emblems bob slightly. Keep the type and border pinned to the
    // glass, including the tightly spaced two-line railway lettering.
    bool low=abs(id-1.)<.25 || abs(id-4.)<.25;
    vec2 center=vec2(.5,low?.792:.192);
    vec2 q=(p-center)*vec2(1.,3.);
    float k=1.-smoothstep(.31,.516,length(q));
    float wave=sin(t*.94+q.x*3.);
    p+=(center-p)*(.045*k*sin(t*.73));
    p.y+=.014*k*wave;
    texel=vec2(16.+624.*p.y,224.-208.*p.x);
    vec2 room=min(p,1.-p)*vec2(1.,3.);
    bezel=min(min(room.x,room.y),room.x+room.y-.025);
  }else{
    texel=vec2(16.,236.)+p*vec2(972.,86.);
    vec2 room=min(p,1.-p)*vec2(11.29,1.);
    bezel=min(min(room.x,room.y),room.x+room.y-.044);
  }
  vec3 color=texture2D(ink,(texel+vec2(0.,336.*id))/vec2(1024.,2048.)).rgb;
  rgb=color*color;
  float pixel=max(.0001,fwidth(bezel));
  float dots=1.-smoothstep(.002,.014,max(pix.x,pix.y));
  vec2 grid=p*(upright?vec2(104.,312.):vec2(324.,29.));
  rgb*=1.+.088*dots*(cos(6.283*grid.y)+cos(6.283*grid.x));
  float pass=fract(t*.105)*2.23-1.43+(upright?p.y-.061*p.x:p.x+.056*p.y);
  rgb*=1.+.36*exp(-abs(pass)*17.);
  rgb=rgb*smoothstep(-pixel,pixel,bezel)+vec3(.067,.092,.122)*line(bezel-.011,.002,pixel);
  gl_FragColor=vec4(rgb*gain,1.);
}
`
