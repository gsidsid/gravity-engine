import { transmission } from '../../citykit/companies/transmission'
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

${transmission}
vec4 plateAt(vec2 texel,float row) {
  vec2 at=(texel+vec2(0.,row*256.))/vec2(${posterWidth}.,${posterHeight}.);
  // Limit the mip footprint to the gutter around this aperture.
  #ifdef WEBGL2
    vec2 dx=dFdx(texel),dy=dFdy(texel);
    float fit=min(1.,5./max(.001,max(length(dx),length(dy))));
    vec2 scale=fit/vec2(${posterWidth}.,${posterHeight}.);
    return textureGrad(posters,at,dx*scale,dy*scale);
  #else
    return texture2D(posters,at);
  #endif
}
float line(float d,float radius,float dx){
  return clamp(.5+(radius-abs(d))/dx,0.,1.)*min(1.,2.*radius/dx);
}
vec3 arcade(vec2 p,vec2 px,float id,float phase){
  // Glass letters occupy a fixed span over the doors. The longer the
  // storefront, the longer its two returns of bent luminous tubing.
  float x=abs(p.x);
  float span=min(10.2,.43*printSpec.x);
  vec2 typeUV=vec2(p.x/span,p.y*.81);
  vec2 first=clamp(vec2((typeUV.x+1.)/.95,typeUV.y+.5),0.,1.);
  vec2 second=clamp(vec2((typeUV.x-.05)/.95,typeUV.y+.5),0.,1.);
  vec4 a=plateAt(vec2(1544.,8.)+first*vec2(496.,88.),id);
  vec4 b=plateAt(vec2(1544.,112.)+second*vec2(496.,88.),id);
  float showA=step(-1.,typeUV.x)*step(typeUV.x,-.05);
  float showB=step(.05,typeUV.x)*step(typeUV.x,1.);
  float size=max(px.x*496./span,px.y*88.);
  vec3 lettering=neonType(a,first,id,0.,phase,air.x,size,air.y)*showA
    +.82*neonType(b,second,id,1.,phase,air.x,size,air.y)*showB;
  vec3 tint=signInk(id);
  float time=reel(id,air.x,phase);
  float u=max(0.,x-span-.31),v=clamp(id,0.,11.);
  float profile=mod(v,4.);
  float start=smoothstep(.0,.27,u);
  // A run of warm mercury glass, a slotted inverter, a split fibre
  // optic and a jacketed bus duct, all fed from the arcade's fascias.
  float join=profile<.5?0.:profile<1.5?.31:profile<2.5?-.23:.169;
  float trim=p.y-join*clamp(.93*u,0.,1.);
  float pitch=profile<1.5?2.72:1.33;
  float sleeve=abs(fract(u/pitch)-.5)*pitch;
  float socket=1.-line(sleeve,.048,px.x);
  float travel=pow(.5+.5*cos(1.113*u-18.84956*time),5.);
  float wire=line(trim,.058,px.y);
  float lead=line(trim+.24,.019,px.y);
  if(profile>2.5)wire*=.47+.53*line(sleeve,.43,px.x);
  if(profile>1.5&&profile<2.5)lead+=line(trim-.24,.023,px.y);
  float tube=wire*(1.1+.31*travel)+lead*(.57+.28*travel);
  float hot=1.27*line(trim,.014,px.y);
  vec3 gas=tint*(tube+.23*exp(-7.1*abs(trim)))+vec3(1.,.878,.683)*hot;
  gas*=start*socket;
  gas+=tint*.85*line(p.x,.044,px.x)*line(p.y,.46,px.y);
  return lettering+gas;
}
void main(){
  vec2 size=printSpec.xy;
  vec2 p=(film.xy-.5)*size;
  vec2 px=max(fwidth(p),vec2(.0001));
  float id=floor(printSpec.z+.5), phase=printSpec.w;
  float street=step(size.y,3.);
  vec3 led;
  vec3 reflected;
  if(street>.5) {
    reflected=signInk(id);
    led=arcade(p,px,id,phase);
  }else{
    bool tower=size.x<size.y;
    vec2 uv=clamp(film.xy,0.,1.);
    vec2 texel=tower?vec2(584.+944.*uv.y,248.-240.*uv.x):vec2(8.,8.)+vec2(560.,240.)*uv;
    vec4 plate=plateAt(texel,id);
    float sampleSize=max(length(dFdx(texel)),length(dFdy(texel)));
    led=ledReel(plate,uv,id,tower,phase,air.x,sampleSize,air.y);
    reflected=signInk(id);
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
