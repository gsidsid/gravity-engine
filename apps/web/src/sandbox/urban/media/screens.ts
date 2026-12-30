import { transmission } from '../../citykit/companies/transmission'
import { campaignRows,posterHeight,posterWidth } from '../../citykit/companies/aperture'
import { panelDepth } from '../../citykit/products/housing'
import { posters, type Commission } from '../../citykit/products/survey'
import type { UrbanLot } from '../../simulation/sites'
import type { Batch } from './optics'

import { stroke } from './figures.wgsl.ts'

const plate = /* wgsl */ `
varying film: vec3f;
varying printSpec: vec4f;
varying gain: f32;
`

export const screenVertex = plate + /* wgsl */ `
@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  let facing = dot(uniforms.eye-input.position,input.axis);
  vertexOutputs.gain = visibilityAt(input.position)*smoothstep(.005,.15,facing)*uniforms.air.w;
  vertexOutputs.film = input.uv;
  vertexOutputs.printSpec = input.spec;
  vertexOutputs.position = uniforms.projection*inView(input.position);
}
`

export const screenFragment = plate + stroke + transmission + /* wgsl */ `
var posters: texture_2d<f32>;
var postersSampler: sampler;
const sheetSize = vec2f(${posterWidth}.,${posterHeight}.);
fn inkAt(texel: vec2f, row: f32, dx: vec2f, dy: vec2f) -> vec4f {
  let uv = (texel+vec2f(0.,row*256.))/sheetSize;
  let scale = min(1.,5./max(.001,max(length(dx),length(dy))))/sheetSize;
  return textureSampleGrad(posters,postersSampler,uv,dx*scale,dy*scale);
}
fn arcade(p: vec2f, px: vec2f, id: f32, spec: vec4f, dx: vec2f, dy: vec2f) -> vec3f {
  // Letters keep a constant width. Bent tubes fill the remaining storefront.
  let x = abs(p.x);
  let span = min(10.2,.43*spec.x);
  let uv = vec2f(p.x/span,p.y*.81);
  let first = saturate(vec2f((uv.x+1.)/.95,uv.y+.5));
  let second = saturate(vec2f((uv.x-.05)/.95,uv.y+.5));
  let density = vec2f(496./(.95*span),88.*.81);
  let a = inkAt(vec2f(1544.,8.)+first*vec2f(496.,88.),id,density*dx,density*dy);
  let b = inkAt(vec2f(1544.,112.)+second*vec2f(496.,88.),id,density*dx,density*dy);
  let showA = step(-1.,uv.x)*step(uv.x,-.05);
  let showB = step(.05,uv.x)*step(uv.x,1.);
  let size = max(px.x*496./span,px.y*88.);
  let phase = spec.w;
  let lettering = neonType(a,first,id,0.,phase,uniforms.air.x,size,uniforms.air.y)*showA
    +.82*neonType(b,second,id,1.,phase,uniforms.air.x,size,uniforms.air.y)*showB;
  let tint = signInk(id);
  let time = reel(id,uniforms.air.x,phase);
  let u = max(0.,x-span-.31);
  let profile = clamp(id,0.,11.)%4.;
  let start = smoothstep(0.,.27,u);
  // Mercury tubing, slotted inverter, split fibre and jacketed bus duct.
  let join = select(select(-.23,.169,profile>2.5),select(0.,.31,profile>.5),profile<1.5);
  let trim = p.y-join*saturate(.93*u);
  let pitch = select(1.33,2.72,profile<1.5);
  let sleeve = abs(fract(u/pitch)-.5)*pitch;
  let socket = 1.-line(sleeve,.048,px.x);
  let travel = pow(.5+.5*cos(1.113*u-18.84956*time),5.);
  var wire = line(trim,.058,px.y);
  var lead = line(trim+.24,.019,px.y);
  if (profile>2.5) { wire*=.47+.53*line(sleeve,.43,px.x); }
  if (profile>1.5 && profile<2.5) { lead+=line(trim-.24,.023,px.y); }
  let tube = wire*(1.1+.31*travel)+lead*(.57+.28*travel);
  let hot = 1.27*line(trim,.014,px.y);
  let gas = tint*(tube+.23*exp(-7.1*abs(trim)))+vec3f(1.,.878,.683)*hot;
  return lettering+gas*start*socket+tint*.85*line(p.x,.044,px.x)*line(p.y,.46,px.y);
}
@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let spec = input.printSpec;
  let size = spec.xy;
  let p = (input.film.xy-.5)*size;
  let dx = dpdx(p);
  let dy = dpdy(p);
  let px = max(abs(dx)+abs(dy),vec2f(.0001));
  let id = floor(spec.z+.5);
  let phase = spec.w;
  var led: vec3f;
  let reflected = signInk(id);
  let tower = size.x<size.y;
  let uv = saturate(input.film.xy);
  let texel = select(vec2f(8.,8.)+vec2f(560.,240.)*uv,vec2f(584.+944.*uv.y,248.-240.*uv.x),tower);
  let tx = dpdx(texel);
  let ty = dpdy(texel);
  if (size.y<=3.) {
    led = arcade(p,px,id,spec,dx,dy);
  } else {
    let plate = inkAt(texel,id,tx,ty);
    led = ledReel(plate,uv,id,tower,phase,uniforms.air.x,max(length(tx),length(ty)),uniforms.air.y);
    let room = size*.5-abs(p);
    let cutback = .058*min(size.x,size.y);
    let d = min(min(room.x,room.y),room.x+room.y-cutback);
    let aa = clamp(.65*max(px.x,px.y),.015,cutback+.15);
    led *= .06+.94*smoothstep(-aa,aa,d);
    led += vec3f(.12,.15,.22)*line(d-.055,.031,aa);
  }
  // The steel return receives only spill from the glass.
  let fold = input.film.z;
  led = mix(led,led*.14+reflected*(.046+.11*uniforms.air.y),smoothstep(0.,.18,fold));
  led *= 1.-.96*fold;
  fragmentOutputs.color = vec4f(led*input.gain,1.);
}
`

// Physical face and four sloping metal returns, one box per recess. The UV
// origin is at the top left from the street, including on the rear façade.
function frame(
  batch: Batch,
  lot: UrbanLot,
  x: number,
  y: number,
  z: number,
  side: number,
  width: number,
  height: number,
  id: number,
  phase: number,
) {
  const [east, south, , , base, , c, s] = lot
  const start = batch.p.length / 3
  const trim = height < 3 ? 0.125 : Math.min(0.75, 0.036 * Math.min(width, height))
  const w = width - 2 * trim,
    h = height - 2 * trim
  for (let lip = 0; lip <= 1; lip++) {
    const offset = z + side * (lip ? 0.018 : height < 3 ? 0.17 : 0.34)
    for (let j = 0; j < 4; j++) {
      const left = j === 0 || j === 3
      const along = x + side * (left ? -1 : 1) * (w * 0.5 + trim * lip)
      const level = y + (j < 2 ? 1 : -1) * (h * 0.5 + trim * lip)
      batch.p.push(east + c * along + s * offset, base + level, south - s * along + c * offset)
      batch.axis.push(s * side, 0, c * side)
      batch.uv.push(left ? 0 : 1, j < 2 ? 0 : 1, lip)
      batch.spec.push(w, h, id, phase)
    }
  }
  batch.index.push(start, start + 1, start + 2, start, start + 2, start + 3)
  for (let j = 0; j < 4; j++) {
    const a = start + j,
      b = start + ((j + 1) % 4)
    batch.index.push(a, b, b + 4, a, b + 4, a + 4)
  }
}


// Match the concession on the metal cabinet to the glass it carries.
export function campaignRow(site:Commission,index:number) {
  const row=site.scale>0?site.row:Math.floor(campaignRows*site.phase)
  if(!index)return row
  return site.scale>0?(row+3)%6:(row+5)%campaignRows
}

export function display(batch: Batch,site: Commission,metal: boolean) {
  const {lot,phase}=site
  const row=campaignRow(site,0),alternate=campaignRow(site,1)
  const [, , u, v, , h, , , family] = lot
  if(family===5||family===6){
    const mast = family === 5 ? 1 : -1
    const w = Math.min(0.32 * u, (0.17 * h) / 3.5)
    frame(batch, lot, 0, 8, v - 0.6, 1, 0.72 * u, 2.34, row, phase)
    frame(batch,lot,mast*.48*u,.225*h,v-.85,1,w,Math.min(.17*h,4.45*w),row,phase)
    frame(batch,lot,0,Math.max(.08*h,14+.25*u),-v+.84,-1,1.1*u,.5*u,alternate,1-phase)
    return
  }
  for(const [i,[x,y,z,w,h]] of (posters[family]??[]).entries()){
    frame(batch,lot,x,y,z-(metal?panelDepth:0),-1,w,h,i?alternate:row,phase)
  }
}
