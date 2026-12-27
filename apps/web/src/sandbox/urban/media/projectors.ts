import type { PortTheme } from '../../berths/reserve'
import { nameplate } from '../../citykit/products/label'
import { product } from '../../citykit/products/model'
import { station, type Commission } from '../../citykit/products/survey'
import { Works } from '../../port/kit'
import type { V } from '../../vessel/geometry'
import type { Batch } from './optics'
import { ink } from './press'

// Both the surface and the selected luminous edges use the same motion.
// A full turn reads the internal section from either end of the drive.
// Signed travel is reserved for the fixed optical heads and their shafts.
const field=String.raw`
attribute vec3 position,axis,uv;
attribute vec4 spec;
vec3 dye(float rgb) {
  vec3 code=mod(floor(rgb/vec3(65536.,256.,1.)),256.)/255.;
  return code*code;
}
mat2 rotation(vec3 o) {
  float phase=o.x*.0031+o.z*.0018;
  float a=phase+air.x*(.093+.023*sin(phase));
  return mat2(cos(a),sin(a),-sin(a),cos(a));
}
float intensity(vec3 p){
  return visibilityAt(p)*air.w*smoothstep(9.,54.,distance(eye,p));
}
`

export const surfaceVertex=field+String.raw`
varying vec3 tone;
varying vec4 samplePoint;
void main(){
  if(spec.w<0.){
    vec3 toEye=eye-position;
    float facing=dot(toEye,uv)/max(.01,length(toEye));
    tone=dye(spec.z)*intensity(position)*spec.x*smoothstep(.09,.34,facing);
    samplePoint=vec4(0.,0.,0.,-1.);
    gl_Position=projection*inView(position);
    return;
  }
  mat2 turn=rotation(axis);
  vec3 q=position-axis,n=uv;
  q.xz=turn*q.xz;
  n.xz=turn*n.xz;
  vec3 at=axis+q,ray=eye-at;
  float f=dot(n,ray)/max(.02,length(ray));
  float edge=1.-abs(f);
  float side=1.-.78*smoothstep(.01,.16,-f);
  float light=.26+.38*max(0.,dot(n,vec3(-.42,.79,.44)))+1.73*edge*edge;
  tone=dye(spec.z)*intensity(at)*side*spec.x*(light+spec.y);
  samplePoint=vec4(q,spec.w);
  gl_Position=projection*inView(at);
}
`

export const surfaceFragment=String.raw`
precision highp float;
uniform vec4 air;
varying vec3 tone;
varying vec4 samplePoint;
void main(){
  if(samplePoint.w<0.){gl_FragColor=vec4(tone,1.);return;}
  float y=samplePoint.y,phase=samplePoint.w;
  float row=y*.83+phase*41.;
  float fine=1.-smoothstep(.21,.63,fwidth(row));
  float grating=1.+fine*(.17*cos(6.283185*row)-.032*cos(12.56637*row));
  float readout=fract(air.x*.101+phase);
  float trail=(readout-.5)*241.-y;
  float beam=exp(-abs(trail)*.19);
  float fade=1.-.16*exp(-abs(trail-5.)*.49);
  gl_FragColor=vec4(tone*grating*fade*(.88+.91*beam),1.);
}
`

export const projectorVertex=field+String.raw`
uniform float pixel;
varying float across;
varying vec3 beam;
void main(){
  vec3 q=position-axis,t=uv;
  if(spec.w>=0.) {
    mat2 turn=rotation(axis);
    q.xz=turn*q.xz;
    t.xz=turn*t.xz;
  }
  vec4 p=inView(q+axis);
  vec3 d=mat3(worldView)*t;
  vec2 ray=d.xy-p.xy*d.z/(abs(p.z)<.01?-.01:p.z);
  vec2 normal=vec2(ray.y,-ray.x)/max(.0001,length(ray));
  float w=abs(spec.x);
  float span=max(w,min(14.,abs(p.z)*pixel*1.58));
  across=sign(spec.x);
  p.xy+=normal*across*span;
  float flow=pow(max(0.,.5+.5*cos(6.283185*abs(spec.w)-air.x*1.23)),8.);
  float power=intensity(q+axis)*abs(spec.y)*w/span;
  if(spec.y<0.) {
    vec3 toEye=eye-position;
    power*=smoothstep(.036,.31,dot(toEye,axis)/max(.01,length(toEye)));
  }
  beam=dye(spec.z)*(.91+flow*.52)*power;
  gl_Position=projection*p;
}
`

export const projectorFragment=String.raw`
precision highp float;
varying float across;
varying vec3 beam;
void main(){
  float r=across*across;
  gl_FragColor=vec4(beam*(exp(-13.*r)+.128*exp(-3.2*r)),1.);
}
`

function colour(theme:PortTheme,row:number){
  const colors=ink(theme,row)
  const cool=parseInt(colors.cool.slice(1),16)
  const warm=parseInt(colors.warm.slice(1),16)
  // Single-precision attributes carry all 24 bits exactly. This keeps one
  // shader and two immutable meshes for all six clients in the city.
  return (weight:number)=>{
    const octet=(q:number)=>Math.round(((cool>>q)&255)*(1-weight)+((warm>>q)&255)*weight)
    return (octet(16)<<16)|(octet(8)<<8)|octet(0)
  }
}

// Relative density, face luminance and the fraction of the second ink.
const transmission:Record<number,[number,number,number]>={
  64:[.33,.17,.11],
  65:[.21,.07,.07],
  66:[.32,.12,.21],
  68:[.092,.06,0],
  70:[.68,.62,1],
  71:[.103,.09,.04],
  72:[.38,.19,.94],
}

export function project(surfaces:Batch,edges:Batch,site:Commission,theme:PortTheme) {
  const {lot,aperture:[left,right,d,drop],scale,row,phase}=site
  const center=(left+right)*.5,top=lot[5]
  const works=new Works()
  const lines=product(works,theme,row)
  const {pos,norm,finish}=works.g.content()
  let bottom=0
  for(let i=1;i<pos.length;i+=3)bottom=Math.min(bottom,pos[i])
  const base=top+11+scale*8
  const axis=station(lot,center,base-bottom*scale,d)
  const [x,y,z]=axis
  const dye=colour(theme,row)
  const start=surfaces.p.length/3
  const optics=new Map<number,[number,number,number]>()
  for(let i=0;i<pos.length;i+=3){
    const kind=finish[2*i/3+1]
    let entry=optics.get(kind)
    if(!entry){
      const [weight,brightness,tint]=transmission[kind]
      entry=[weight,brightness,dye(tint)]
      optics.set(kind,entry)
    }
    surfaces.p.push(x+pos[i]*scale,y+pos[i+1]*scale,z+pos[i+2]*scale)
    surfaces.axis.push(x,y,z)
    surfaces.uv.push(norm[i],norm[i+1],norm[i+2])
    surfaces.spec.push(entry[0],entry[1],entry[2],phase)
  }
  for(const i of works.g.idx)surfaces.index.push(start+i)

  function strand(points:V[],width:number,gain:number,tint:number,fixed=false,normal?:V){
    const rgb=dye(tint)
    const last=points.length-1
    for(let j=0;j<=last;j++){
      const a=points[Math.max(0,j-1)],b=points[Math.min(last,j+1)]
      const q=points[j],i=edges.p.length/3
      const clock=phase+j/last+.13
      for(const k of [-1,1]){
        if(fixed)edges.p.push(q[0],q[1],q[2])
        else edges.p.push(x+q[0]*scale,y+q[1]*scale,z+q[2]*scale)
        edges.uv.push(b[0]-a[0],b[1]-a[1],b[2]-a[2])
        if(normal)edges.axis.push(normal[0],normal[1],normal[2])
        else edges.axis.push(x,y,z)
        edges.spec.push(k*width,normal?-gain:gain,rgb,fixed?-clock:clock)
      }
      if(j)edges.index.push(i-2,i-1,i,i,i-1,i+1)
    }
  }
  for(const line of lines)strand(line.points,line.thickness*scale,line.power*1.38,line.tint)
  // Only the heads are fixed. Their optical paths end under the lowest
  // point of the specific image, independent of its angle of rotation.
  for(const a of [left,right]){
    const sign=a<center?-1:1
    const foot=top-drop+.024
    const head=station(lot,a,foot,d)
    const neck=station(lot,a,top+2.56,d)
    const seat=station(lot,center+sign*.39,base-.25,d)
    const aim=[head,neck,seat]
    strand(aim,.41,1.06,.13,true)
    strand(aim,1.33,.134,.07,true)
    const half=lot[8]<46?.39:lot[8]<52?.17:.43
    strand([station(lot,a-half,foot,d),station(lot,a+half,foot,d)],.31,1.86,1,true)
  }
  if(lot[8]>=52)nameplate(site,surfaces)
  return {axis,base,scale}
}
