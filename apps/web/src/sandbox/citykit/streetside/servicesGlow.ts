import { workStrips } from '../market/taskOptics.ts'
import { serviceCircuits, serviceNames } from './servicesLight.ts'

// One short list per cabinet, shared with the mounting drawings. These
// are task lights *inside* the equipment, so they never get a slot in a
// district irradiance texture and cannot follow a rider down the street.
// The recessed letter flap has its own glazed ceiling bar. Its optical
// centre is at z=.138, far behind the rain hood and the parcel doors.
// The original glazed fitting supplies both distances.
const rows=serviceNames.map(id=>{
  const rail=serviceCircuits[id]
  return id==='wharf-parcels'?
    [...rail,{x:-.869,y:1.926,z:.145,width:.823,throw:.864,flux:.83}]:rail
})
// Side-mounted fixtures have their own rebate and work surface. Rotate
// the coordinates only for that lens. Use the same surveyed optical
// origin and falloff as the front of a switchboard.
const sockets=rows.map(row=>row.map(lamp=>({...lamp,floor:-1,end:false})))
for(const strip of workStrips){
  if(strip.number!==sockets.length||strip.number>15)throw Error('Task light circuit mismatch')
  sockets.push(strip.lamps.map(({u:x,h:y,d:z,width,reach,flux,end,floor})=>
    ({x,y,z,width,throw:reach,flux,end,floor,mount:0,recess:false})))
}
// Immutable cabinet data. A pixel visits only the lights belonging
// to its current switchboard, shelf or enclosure.
const colours: string[] = rows.map((_,i) => i < 3 ? '1.,.852,.654' : i < 6 ? '.868,.945,1.' : '1.,.791,.563')
colours.push(...workStrips.map(strip => strip.rgb))
const lamps = sockets.flat()
const spans = sockets.map(row => 'vec2i('+lamps.indexOf(row[0])+','+row.length+')')
const line = (...a:number[]) => 'vec4f('+a.map(v=>v.toFixed(5)).join(',')+')'
const emitters = lamps.map(({x,y,z,width}) => line(x,y,z-.007,width*.5-.029))
const cones = lamps.map(q => line(1/q.throw,q.flux,q.floor,q.end?1:0))

export const serviceTasks = /* wgsl */ `
const serviceSpan = array(${spans.join(',')});
const serviceLamp = array(${emitters.join(',')});
const serviceCone = array(${cones.join(',')});
const serviceTint = array(${colours.map(c=>'vec3f('+c+')').join(',')});

// A linear diffuser seen from the object, with a cut-off at the front
// of its hood. The reach is shortened at the next solid shelf. Use the
// broad residual of the reflector on near-vertical faces and let the
// machined lips catch the substantially narrower direct reflection.
fn serviceFall(p: vec3f, n: vec3f, lamp: vec4f, focus: vec2f) -> vec2f {
  var d = lamp.xyz-p;
  d.x-=clamp(d.x,-lamp.w,lamp.w);
  let dy = d.y*focus.x;
  if (dy<=0.||dy>=1.||d.z < -.018||d.z>.985) { return vec2f(0.); }
  let side = abs(d.x)/(.083+.436*d.y+.195*d.z);
  var mask = (1.-smoothstep(.21,1.,side))*(1.-smoothstep(.426,1.,dy));
  mask*=smoothstep(-.018,.021,d.z)*smoothstep(0.,.033,d.y);
  mask*=1.-smoothstep(.299+.35*d.y,.476+.45*d.y,d.z);
  if (mask<=.001) { return vec2f(0.); }
  let power = focus.y*mask/(1.+.33*d.y*d.y+.95*d.z*d.z);
  let ray = d*inverseSqrt(dot(d,d)+.0018);
  let incident = max(0.,dot(ray,n));
  // A low, broad return in the hood separates the dry edges of the
  // cast ribs from the shadow below. Keep downward faces sheltered.
  let wash = .73*incident+.392*max(0.,n.z)*smoothstep(-.93,-.31,n.y);
  var glint = max(0.,dot(n,normalize(ray+vec3f(0.,0.,1.))));
  glint*=glint;
  glint*=glint;
  glint*=glint;
  return vec2f(wash,incident*glint)*power;
}

fn serviceTask(s: Finish, uv: vec2f, face: f32) -> vec3f {
  let evening = (1.-smoothstep(-.106,.176,uniforms.sun.y))*uniforms.cityGain;
  let id = i32(fract(-uv.y)*16.);
  if (evening<=0. || id>=${spans.length}) { return vec3f(0.); }
  let tint = serviceTint[id];
  let normal = normalize(fragmentInputs.body);
  if (uv.y< -49.) {
    // The prism is brightest on its underside.
    return tint*((.756+.695*max(0.,-normal.y))*evening);
  }
  let local = fragmentInputs.local;
  if (id<${rows.length} && (local.z < -.19 || normal.z<0.)) { return vec3f(0.); }
  let row = serviceSpan[id];
  var field = vec2f(0.);
  for (var j=row.x; j<row.x+row.y; j++) {
    let cone = serviceCone[j];
    var p = local;
    var n = normal;
    if (id>=${rows.length}) {
      if (p.y<cone.z) { continue; }
      if (cone.w>.5) {
        p = vec3f(-p.z,p.y,p.x);
        n = vec3f(-n.z,n.y,n.x);
      }
      if (n.z<0.) { continue; }
    }
    field += serviceFall(p,n,serviceLamp[j],cone.xy);
  }
  if (field.x<.001) { return vec3f(0.); }
  let rim = 1.-saturate(face);
  let satin = (1.-s.rough)*(.17+.83*s.metal);
  let edge = satin*(.197*field.y+.061*rim*rim*field.x);
  let bounce = min(field.x,1.28)*s.base*mix(.69,1.16,s.sky)+edge;
  return evening*tint*bounce;
}
`
