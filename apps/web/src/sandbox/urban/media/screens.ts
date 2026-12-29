import { campaignRows,posterHeight,posterWidth } from '../../citykit/companies/aperture'
import { panelDepth } from '../../citykit/products/housing'
import { posters, type Commission } from '../../citykit/products/survey'
import type { UrbanLot } from '../../simulation/sites'
import type { Batch } from './optics'

export const screenVertex = String.raw`
attribute vec3 position,axis,uv;
attribute vec4 spec;
varying vec3 film;
varying vec4 printSpec;
varying float gain;
void main(){
  float facing=dot(eye-position,axis);
  gain=visibilityAt(position)*smoothstep(.005,.15,facing)*air.w;
  film=uv;
  printSpec=spec;
  gl_Position=projection*inView(position);
}
`

export const screenFragment = String.raw`
precision highp float;
uniform vec4 air;
uniform sampler2D posters;
varying vec3 film;
varying vec4 printSpec; // physical width, height, house, phase
varying float gain;

const vec2 sheetSize=vec2(${posterWidth}.,${posterHeight}.);
vec3 inkAt(vec2 texel,float row,vec2 dx,vec2 dy){
  vec3 c=textureGrad(posters,(texel+vec2(0.,row*256.))/sheetSize,dx/sheetSize,dy/sheetSize).rgb;
  return c*c;
}
vec3 swatch(vec2 texel,float row){
  vec3 c=textureLod(posters,(texel+vec2(0.,row*256.))/sheetSize,0.).rgb;
  return c*c;
}
float line(float d,float radius,float dx){
  return clamp(.5+(radius-abs(d))/dx,0.,1.)*min(1.,2.*radius/dx);
}
vec3 arcade(vec2 p,vec2 px,float id,float phase,vec2 dx,vec2 dy){
  // Glass letters occupy a fixed span over the doors. The longer the
  // storefront, the longer its two returns of bent luminous tubing.
  float x=abs(p.x);
  float span=min(10.2,.43*printSpec.x);
  vec2 typeUV=vec2(p.x/span,p.y*.81);
  vec2 first=clamp(vec2((typeUV.x+1.)/.95,typeUV.y+.5),0.,1.);
  vec2 second=clamp(vec2((typeUV.x-.05)/.95,typeUV.y+.5),0.,1.);
  vec2 density=vec2(496./(.95*span),88.*.81);
  vec3 a=inkAt(vec2(1544.,8.)+first*vec2(496.,88.),id,density*dx,density*dy);
  vec3 b=inkAt(vec2(1544.,112.)+second*vec2(496.,88.),id,density*dx,density*dy);
  float showA=step(-1.,typeUV.x)*step(typeUV.x,-.05);
  float showB=step(.05,typeUV.x)*step(typeUV.x,1.);
  vec3 lettering=a*showA+.72*b*showB;
  vec3 tint=swatch(vec2(1640.,230.),id);
  tint/=max(.16,max(tint.r,max(tint.g,tint.b)));
  float trim=p.y-.28*clamp((x-span-.4)*1.65,0.,1.);
  float tube=line(trim,.049,px.y)+.45*line(trim+.28,.024,px.y);
  float ends=smoothstep(span+.13,span+.42,x);
  float ripple=.83+.17*sin(x*.64-air.x*1.28+phase);
  float light=ends*(tube*1.8+.28*exp(-4.1*abs(trim)))*ripple;
  light+=.85*line(p.x,.044,px.x)*line(p.y,.46,px.y);
  return lettering+tint*light;
}
void main(){
  vec2 size=printSpec.xy;
  vec2 p=(film.xy-.5)*size;
  vec2 dx=dFdx(p),dy=dFdy(p),px=max(abs(dx)+abs(dy),vec2(.0001));
  float id=floor(printSpec.z+.5), phase=printSpec.w;
  float street=step(size.y,3.);
  vec3 led;
  vec3 reflected;
  bool tower=size.x<size.y;
  vec2 uv=clamp(film.xy,0.,1.);
  // Keep the lettering registered while the illustration gently travels.
  vec2 hero=tower?vec2(.5,.20):vec2(.76,.5);
  vec2 delta=(uv-hero)*size/min(size.x,size.y);
  float breathe=.5+.5*sin(air.x*.64+phase*6.283);
  uv+=(hero-uv)*(.018*breathe*(1.-smoothstep(.10,.43,length(delta))));
  vec2 texel=tower?vec2(584.+944.*uv.y,248.-240.*uv.x):vec2(8.,8.)+vec2(560.,240.)*uv;
  vec2 tx=dFdx(texel),ty=dFdy(texel);
  if(street>.5) {
    reflected=swatch(vec2(1640.,230.),id);
    led=arcade(p,px,id,phase,dx,dy);
  }else{
    // Each concession keeps the same manufacturer as its airborne
    // product. A periodic refresh rolls across the individual carriers.
    float play=air.x/(15.+7.*phase)+phase;
    float cut=tower?uv.y+.13*uv.x:uv.x+.13*uv.y;
    if(phase>.5)cut=1.13-cut;
    float edge=(fract(play)-.92)*19.-.15-cut;
    led=inkAt(texel,id,tx,ty);
    reflected=swatch(vec2(1880.,230.),id);
    led*=1.11+.41*exp(-abs(edge)*46.);
    led*=1.-.13*exp(-abs(edge-.048)*29.);
    // The LED carrier is resolved only at pedestrian distance.
    float cells=1.-smoothstep(.015,.053,max(px.x,px.y));
    led*=1.+cells*.095*(cos(p.x*58.)+cos(p.y*58.));
    // Shallow chamfers cut into the glass, with anti-aliased edge light.
    vec2 room=size*.5-abs(p);
    float cutback=.058*min(size.x,size.y);
    float d=min(min(room.x,room.y),room.x+room.y-cutback);
    float aa=clamp(.65*max(px.x,px.y),.015,cutback+.15);
    led*=.06+.94*smoothstep(-aa,aa,d);
    led+=vec3(.12,.15,.22)*line(d-.055,.031,aa);
  }
  // The physical return folds from the glazing down onto the steel frame.
  // Only the spill reaches it. Keep bright pixels from wrapping the casing.
  float fold=film.z;
  led=mix(led,led*.14+reflected*(.046+.11*air.y),smoothstep(0.,.18,fold));
  led*=1.-.96*fold;
  gl_FragColor=vec4(led*gain,1.);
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
