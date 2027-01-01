import { figure } from '../../urban/media/figures.wgsl.ts'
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

const panes = /* wgsl */ `
varying normal: vec3f;
varying look: vec3f;
varying pane: vec3f;
varying paneSize: vec4f;
varying attenuation: f32;
`

export const curtainVertex = panes + figure + /* wgsl */ `
@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  let hall = rotation(input.axis.y);
  let sight = uniforms.eye-input.position;
  vertexOutputs.position = uniforms.projection*inView(input.position);
  vertexOutputs.normal = yaw(hall,vec3f(input.axis.x,0.,input.axis.z));
  vertexOutputs.look = yaw(hall,sight);
  vertexOutputs.pane = input.uv;
  vertexOutputs.paneSize = input.spec;
  vertexOutputs.attenuation = visibilityAt(input.position)*(1.-smoothstep(3600.,6100.,length(sight)));
}
`

export const curtainFragment = panes + /* wgsl */ `
// Filter by the area of the projected pixel. A 12 mm line does not grow
// to the width of a rail as the camera leaves the building.
fn threadAt(d: f32, halfWidth: f32, blur: f32) -> f32 {
  return (1.-smoothstep(max(0.,halfWidth-blur),halfWidth+blur,abs(d)))*min(1.,1.72*halfWidth/blur);
}
fn temper(p: vec2f) -> f32 {
  var k = fract(vec3f(p.xyx)*vec3f(.1031,.11369,.13787));
  k+=dot(k,k.yzx+19.19);
  return fract((k.x+k.y)*k.z);
}

// Signed distance to the luminous track in showrooms/lights.ts. Mirror the
// two sides in hall space. The long axis is N/S in one ship room and E/W
// in the other two. The third has returns and a gap at the fire passage.
fn trackDistance(p: vec2f, pg: bool, arc: bool) -> f32 {
  let q = abs(select(p,p.yx,pg));
  let r = select(select(16.67,17.23,arc),17.68,pg);
  let reach = select(select(12.85,19.44,arc),14.23,pg);
  let cut = select(select(9.312,3.87,arc),3.891,pg);
  let d = q-vec2f(reach,r);
  let across = d.y+max(0.,d.x);
  let shape = mix(across,across*.707107,smoothstep(-.22,.22,d.x));
  if (pg||arc) { return max(abs(shape),(d.x-d.y)*.707107-cut*1.414214+.623); }
  return max(abs(max(shape,d.x-cut)),2.743-q.y);
}

@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let paneSize = input.paneSize;
  let pane = input.pane;
  let normal = input.normal;
  let night = uniforms.air.y;
  let id = floor(paneSize.z);
  let code = floor(fract(paneSize.z)*16.+.5);
  let pg = id<4.;
  let arc = id==5.;
  let cold = code>=4. && code<8.;
  let dust = code>=8.;
  let tint = select(select(vec3f(1.,.694,.364),vec3f(.74,.73,.974),arc),vec3f(.59,.9,.826),pg);
  let v = normalize(input.look);
  let cosine = dot(v,normal);
  let incidence = clamp(abs(cosine),.02,1.);
  let shoe = vec2f(code%2.,floor(code*.5)%2.)*.255+.145;
  let edge = vec2f(pane.x,paneSize.x-pane.x)-shoe;
  let jamb = min(edge.x,edge.y);
  let head = paneSize.y-1.945;
  let transom = paneSize.y-(select(select(4.32,5.46,arc),6.9,pg));
  let bottom = select(.81,1.13,cold);
  let lower = pane.y-bottom;
  let bend = pane.y-transom;
  let rail = min(min(lower,head-pane.y),abs(bend)-.215);
  let joint = min(jamb,rail);
  let px = clamp(fwidth(pane.xy),vec2f(.001),vec2f(2.));
  let fp = max(px.x,px.y);
  let near = 1.-smoothstep(.035,.285,fp);

  // The pressure plate at each clamping station bows the outer ply.
  // The deformation is signed on opposite sides of the fixing, bounded
  // at the screw axis, and relaxes along the cantilever of the pane.
  let stations = select(3.,4.,cold);
  let stepY = transom/stations;
  let y = pane.y-stepY*clamp(floor(pane.y/stepY+.5),1.,stations-1.);
  let spring = 1./(1.+4.35*jamb*jamb+2.84*y*y);
  let face = select(-1.,1.,edge.x<edge.y);
  let tangent = vec2f(normal.z,-normal.x);
  let orifice = 1.-smoothstep(.009,.072+.43*fp,joint);
  let seal = orifice*min(1.,.153/fp);
  let frost = 1.-smoothstep(.02,.45+.28*fp,joint);
  let strips = vec2f(dot(vec2f(paneSize.w,pane.z),tangent),pane.y);
  let grain = (temper(floor(strips*vec2f(58.,11.)))-.5)*near;
  let drips = (temper(floor(strips*vec2f(11.,.38)))-.5)*near;
  let sill = (1.-smoothstep(.075,.61,lower))*(.73+.22*drips);
  let film = frost*(.39+.39*grain+.21*drips)+sill*.38;
  let soil = film*(select(select(.56,1.,dust),.88,cold));
  let rough = .0029+.006*spring+.016*soil+.003*frost;
  let stress = (jamb+.07)*spring;
  let slope = tangent*(.014*stress*face+.00076*grain);
  let coat = normal+vec3f(slope.x,.012*y*spring+.00058*drips,slope.y);
  let ray = reflect(-v,normalize(coat));

  // Fresnel of the hard outer skin with the weaker second reflection
  // from the low-e inner skin. Keep night absorption and reflected
  // radiance distinct so clear glass over a black sky stays black.
  let grazing = 1.-incidence;
  let r = .04+.96*grazing*grazing*grazing*grazing*grazing;
  let back = .49*r*(1.-r)*(1.-r);
  let scatter = .032+.019*spring+.092*soil;
  let loss = (1.-r-back)*scatter;
  var opacity = min(.88,r+back+loss);
  let horizon = smoothstep(-.28,.29,ray.y);
  let sky = select(select(vec3f(.424,.552,.673),vec3f(.591,.434,.329),dust),vec3f(.481,.605,.74),cold);
  let ground = select(select(vec3f(.123,.142,.126),vec3f(.181,.111,.068),dust),vec3f(.271,.316,.354),cold);
  var outdoors = mix(ground,sky,horizon)*mix(1.,.051,night);
  outdoors+=vec3f(.074,.055,.038)*night*(1.-smoothstep(.023,.198,abs(ray.y+.112)));
  let room = mix(.038*vec3f(.6,.59,.547),.086*tint,horizon);
  let env = mix(room,outdoors,smoothstep(-.035,.035,cosine));
  var filmTone = mix(vec3f(.153,.173,.176),tint,.14);
  if (cold) { filmTone+=vec3f(.121,.136,.148)*film; }
  if (dust) { filmTone+=vec3f(.087,.042,.016)*film; }
  var radiance = env*(r+back)+filmTone*(loss*(1.-.69*night));

  // Ray intersection with the actual illuminated underside of the track,
  // including the local mitres and cutoffs. Reproject a second time for
  // the weaker ghost from the 32 mm insulating gap. All derivatives are
  // taken before the interior/exterior branch.
  let p = vec2f(paneSize.w,pane.z);
  let lightY = paneSize.y-(select(select(6.59,10.91,arc),7.17,pg))-.301;
  let reach = (lightY-pane.y)/max(.018,ray.y);
  let lamp = p+ray.xz*reach;
  let spray = max(.015,max(0.,reach)*rough);
  let footprint = fwidth(lamp);
  let blur = clamp(.55*max(footprint.x,footprint.y)+spray,.012,60.);
  let floorHit = p+ray.xz*(pane.y-.14)/max(.018,-ray.y);
  let floorStep = fwidth(floorHit);
  if (cosine<0.) {
    if (ray.y>.018&&reach>0.) {
      let halfLamp = (select(select(2.782,1.643,arc),1.938,pg))*.251;
      let ghost = .064*incidence*inverseSqrt(1.31+incidence*incidence);
      let direct = threadAt(trackDistance(lamp,pg,arc),halfLamp,blur);
      let other = threadAt(trackDistance(lamp+normal.xz*ghost,pg,arc),halfLamp,blur+.019);
      let depthFade = 1.-smoothstep(93.,147.,reach);
      radiance+=tint*((r*direct+back*other)*depthFade*1.55);
    }
    if (ray.y < -.018) {
      // Recessed runway lights at x=±(hall half width - 1.79). The
      // luminaire ends inside the two returns and never crosses a door.
      let x = select(select(107.,102.,arc),61.,pg);
      let z = select(select(37.,50.,arc),35.,pg);
      let cut = select(select(3.2,4.8,arc),3.6,pg);
      var field = threadAt(abs(floorHit.x)-(x-1.79),.1305,max(.034,.55*floorStep.x));
      field*=1.-smoothstep(-.13,.13,abs(floorHit.y)-z+cut+2.146);
      radiance+=tint*((r+back)*field*.71);
    }
  }
  // Keep the contact strip visible at walking height without turning a
  // distant facade into stripes. Cold panes have an inner heated busbar
  // and a round guard mark. Desert glass has a finer frit at the header.
  var guards = threadAt(pane.y-1.56,.016,px.y);
  guards*=smoothstep(.12,.19,jamb);
  let dotX = abs(fract(strips.x/.236)-.5)*.236;
  let mark = threadAt(length(vec2f(dotX,pane.y-1.626)),.021,fp)*near;
  let heat = select(0.,threadAt(joint-.118,.007,fp),cold);
  let net = select(0.,.19*(1.-smoothstep(.31,2.36,head-pane.y))*(.37+.47*grain),dust);
  let mask = clamp(guards*.21+mark*.305+heat*.52+net,0.,.7);
  let enamel = mix(vec3f(.448,.445,.406),tint,.29)*mix(.81,.15,night);
  let layer = mask*(1.-opacity);
  radiance+=enamel*layer;
  opacity+=layer;
  let packing = seal*(1.-opacity)*.86;
  radiance+=vec3f(.031,.034,.036)*(packing*(1.-night*.58));
  opacity+=packing;
  fragmentOutputs.color=vec4f(radiance/max(.001,opacity),clamp(opacity*input.attenuation,0.,.953));
}
`
