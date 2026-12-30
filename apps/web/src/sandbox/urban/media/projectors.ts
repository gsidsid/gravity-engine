import type { PortTheme } from '../../berths/reserve'
import { nameplate } from '../../citykit/products/label'
import { product } from '../../citykit/products/model'
import { station, type Commission } from '../../citykit/products/survey'
import { Works } from '../../port/kit'
import type { V } from '../../vessel/geometry'
import type { Batch } from './optics'
import { ink } from './press'

import { figure, ribbon } from './figures.wgsl.ts'

// Both the surface and the selected luminous edges use the same motion.
// Signed travel is reserved for the fixed optical heads and their shafts.
const field = figure + /* wgsl */ `
fn turnAt(o: vec3f) -> mat2x2f {
  let phase = o.x*.0031+o.z*.0018;
  return rotation(phase+uniforms.air.x*(.093+.023*sin(phase)));
}
fn intensity(p: vec3f) -> f32 {
  return visibilityAt(p)*uniforms.air.w*smoothstep(9.,54.,distance(uniforms.eye,p));
}
`

const samples = /* wgsl */ `
varying tone: vec3f;
varying samplePoint: vec4f;
`

export const surfaceVertex = field + samples + /* wgsl */ `
@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  let spec = input.spec;
  let axis = input.axis;
  let dye = radiant(spec.z);
  var at = input.position;
  if (spec.w<0.) {
    let toEye = uniforms.eye-axis;
    let facing = dot(toEye,input.uv)/max(.01,length(toEye));
    if (facing<0.) { at = vec3f(2.*axis.x-at.x,at.y,2.*axis.z-at.z); }
    vertexOutputs.tone = dye*intensity(at)*spec.x*smoothstep(.09,.34,abs(facing));
    vertexOutputs.samplePoint = vec4f(0.,0.,0.,-1.);
  } else {
    let turn = turnAt(axis);
    let q = yaw(turn,input.position-axis);
    let n = yaw(turn,input.uv);
    at = axis+q;
    let ray = uniforms.eye-at;
    let f = dot(n,ray)/max(.02,length(ray));
    let edge = 1.-abs(f);
    let side = 1.-.78*smoothstep(.01,.16,-f);
    let light = .26+.38*max(0.,dot(n,vec3f(-.42,.79,.44)))+1.73*edge*edge;
    vertexOutputs.tone = dye*intensity(at)*side*spec.x*(light+spec.y);
    vertexOutputs.samplePoint = vec4f(q,spec.w);
  }
  vertexOutputs.position = uniforms.projection*inView(at);
}
`

export const surfaceFragment = samples + /* wgsl */ `
@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let y = input.samplePoint.y;
  let phase = input.samplePoint.w;
  let row = y*.83+phase*41.;
  let fine = 1.-smoothstep(.21,.63,fwidth(row));
  var tone = input.tone;
  if (phase>=0.) {
    let grating = 1.+fine*(.17*cos(6.283185*row)-.032*cos(12.56637*row));
    let readout = fract(uniforms.air.x*.101+phase);
    let trail = (readout-.5)*241.-y;
    let beam = exp(-abs(trail)*.19);
    let fade = 1.-.16*exp(-abs(trail-5.)*.49);
    tone = tone*grating*fade*(.88+.91*beam);
  }
  fragmentOutputs.color = vec4f(tone,1.);
}
`

export const projectorVertex = field + ribbon + /* wgsl */ `
varying beam: vec3f;
@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  let spec = input.spec;
  var q = input.position-input.axis;
  var t = input.uv;
  if (spec.w>=0.) {
    let turn = turnAt(input.axis);
    q = yaw(turn,q);
    t = yaw(turn,t);
  }
  let point = q+input.axis;
  let p = inView(point);
  let w = abs(spec.x);
  let span = max(w,min(14.,abs(p.z)*uniforms.pixel*1.58));
  let across = sign(spec.x);
  let flow = pow(max(0.,.5+.5*cos(6.283185*abs(spec.w)-uniforms.air.x*1.23)),8.);
  let power = intensity(point)*abs(spec.y)*w/span;
  vertexOutputs.across = across;
  vertexOutputs.beam = radiant(spec.z)*(.91+flow*.52)*power;
  vertexOutputs.position = uniforms.projection*(p+vec4f(perpendicular(p,t)*across*span,0.,0.));
}
`

export const projectorFragment = /* wgsl */ `
varying across: f32;
varying beam: vec3f;
@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let r = input.across*input.across;
  fragmentOutputs.color = vec4f(input.beam*(exp(-13.*r)+.128*exp(-3.2*r)),1.);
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

  function strand(points:V[],width:number,gain:number,tint:number,fixed=false){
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
        edges.axis.push(x,y,z)
        edges.spec.push(k*width,gain,rgb,fixed?-clock:clock)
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
