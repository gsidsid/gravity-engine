import { pigments, transfer } from '../../citykit/mobility/workshop/palette.ts'
import { compactPane, completePane } from '../../renderer/profile.ts'
import { curveWGSL } from '../../land/curve.ts'
import { frames, steerLock } from '../../motorpool/chassis.ts'
import { belts } from '../../motorpool/traction.ts'

/** The same chassis dimensions and physical track offsets as the simulation. */
const bogies = belts.map((role) => {
  const { wheel, axles } = frames[role]
  return `vec3f(${wheel.toFixed(6)},${axles[0].toFixed(6)},${axles.at(-1)!.toFixed(6)})`
})

// The plant has already shaded the launch pigment. Reuse that occlusion
// by applying the selected pigment's RGB ratio only to tagged panels.
const adjustments = [...Object.values(pigments), transfer].flatMap(run =>
  run.slice(1).map(rgb => {
    const gain = [16,8,0].map(k => (((rgb>>>k)&255)/((run[0]>>>k)&255)).toFixed(7))
    return `vec3f(${gain.join(',')})`
  }),
)

export const varyings = /* wgsl */ `
varying eye: vec3f;
varying normalWS: vec3f;
varying site: vec3f;
#ifdef INSPECTION
varying siteNormal: vec3f;
#ifdef SURVEYED_PARTS
varying component: vec3f;
#endif
#endif
varying paint: vec3f;
varying uv: vec2f;
#ifndef CITY_SHAPES
varying local: vec3f;
varying body: vec3f;
#ifdef PORT_FACE
varying fitted: vec4f;
#if defined(CITY_COVER) && !defined(MOTOR_TRACTION)
varying elevationUV: vec2f;
#endif
#endif
#ifdef MOTOR_TRACTION
flat varying motorLights: vec3f;
#endif
#ifdef PANES
flat varying paneFace: vec3f;
#ifdef PROFILE_PANES
flat varying paneDirection: vec2f;
#else
flat varying paneAxes: vec4f;
#endif
#endif
#else
varying level: f32;
#endif
`

export const vertexSource = /* wgsl */ `
${curveWGSL}
${varyings}
uniform world: mat4x4f;
uniform viewProjection: mat4x4f;
uniform projection: mat4x4f;
uniform cameraPosition: vec3f;
uniform portTime: f32;
attribute normal: vec3f;
#ifdef CITY_SHAPES
attribute cityDrawing: f32;
uniform cityEye: vec4f;
var cityShapes: texture_2d<f32>;
#else
attribute position: vec3f;
attribute color: vec4f;
attribute uv: vec2f;
#ifdef PORT_FACE
attribute portFace: vec4f;
#endif
#ifdef PANES
#ifdef PROFILE_PANES
attribute profilePane: vec4f;
#else
attribute pane: vec4f;
attribute paneRise: vec3f;
#endif
#endif
#endif
#ifdef INSTANCES
attribute world0: vec4f;
attribute world1: vec4f;
attribute world2: vec4f;
attribute world3: vec4f;
#endif
#if defined(PANES) && !defined(PROFILE_PANES)
// Two flat octahedral directions fit in one location. Their lengths and
// the room seed travel separately in paneFace at full precision.
fn paneAxis(n: vec3f) -> vec2f {
  let p = n.xy / max(1e-8,dot(abs(n),vec3f(1.)));
  let signs = select(vec2f(-1.),vec2f(1.),p>=vec2f(0.));
  return select(p,(1.-abs(p.yx))*signs,n.z<0.);
}
#endif
fn rotation(angle: f32) -> mat2x2f {
  let s = sin(angle);
  let c = cos(angle);
  return mat2x2f(c,s,-s,c);
}
#ifdef MOTOR_TRACTION
attribute motorPhase: vec4f;
attribute motorDemand: vec4f;
#ifndef INSPECTION
uniform motorSubject: vec4f;
#endif
struct Pose { point: vec2f, angle: f32 }
fn belt(bogie: vec3f, travel: f32) -> Pose {
  let r = bogie.x;
  let run = bogie.z-bogie.y;
  let halfTurn = 3.14159265*r;
  let lengthMetres = 2.*(run+halfTurn);
  let m = travel-lengthMetres*floor(travel/lengthMetres);
  if (m < halfTurn) {
    let a = 3.14159265+m/r;
    return Pose(vec2f(r,bogie.y)+r*vec2f(cos(a),sin(a)),a);
  }
  if (m < halfTurn+run) { return Pose(vec2f(2.*r,bogie.y+m-halfTurn),0.); }
  if (m < 2.*halfTurn+run) {
    let a = (m-halfTurn-run)/r;
    return Pose(vec2f(r,bogie.z)+r*vec2f(cos(a),sin(a)),a);
  }
  return Pose(vec2f(0.,bogie.z-(m-2.*halfTurn-run)),3.14159265);
}
#endif

@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  var parcel = mat4x4f(vec4f(1.,0.,0.,0.),vec4f(0.,1.,0.,0.),vec4f(0.,0.,1.,0.),vec4f(0.,0.,0.,1.));
  var model = uniforms.world;
#ifdef INSTANCES
  parcel = mat4x4f(input.world0,input.world1,input.world2,input.world3);
  model = parcel;
#ifdef THIN_INSTANCES
  model = uniforms.world*parcel;
#endif
#endif
  let frame = mat3x3f(model[0].xyz,model[1].xyz,model[2].xyz);
  let basis = mat3x3f(parcel[0].xyz,parcel[1].xyz,parcel[2].xyz);
  var n = input.normal;
#ifdef CITY_SHAPES
  // Both sides of a surveyed wall pair share four vertex slots. Select the
  // original side at its true setback using the active camera at this draw.
  let row = i32(input.cityDrawing+.5);
  let strip = i32(textureDimensions(cityShapes).x)*2/3;
  let v = i32(input.vertexIndex);
  let middle = textureLoad(cityShapes,vec2i(v+strip,row),0).z;
  let axis = parcel[0].xz*n.x+parcel[2].xz*n.z;
  let opposite = dot(axis,uniforms.cityEye.xy-parcel[3].xz*uniforms.cityEye.z) < middle*uniforms.cityEye.z;
  let at = 2*select(v,v+8,opposite);
  n = select(n,-n,opposite);
  let corner = textureLoad(cityShapes,vec2i(at,row),0);
  let ink = textureLoad(cityShapes,vec2i(at+1,row),0);
  let p = corner.xyz;
  vertexOutputs.uv = vec2f(corner.w,ink.w);
  vertexOutputs.paint = ink.rgb;
  vertexOutputs.level = p.y;
  vertexOutputs.normalWS = frame*n;
#else
  var p = input.position;
  let uv = input.uv;
#ifdef MOTOR_TRACTION
  let phase = input.motorPhase;
  let demand = input.motorDemand;
  var subject = 0.f;
#ifndef INSPECTION
  // The visible slots in this batch are repacked each frame. Match the
  // origin in the same local chart as the assigned vehicle's placement.
  let tracked = uniforms.motorSubject;
  if (tracked.w > 0. && all(abs(parcel[3].xyz - tracked.xyz) < vec3f(.01))) {
    subject = tracked.w;
  }
#endif
  vertexOutputs.motorLights = vec3f(demand.zw, subject);
  if (uv.y < -23.5) {
    let left = p.x < 0.;
    var at = vec2f(uv.x*4.,-32.-uv.y);
    var to = at;
    var angle = select(phase.y,phase.x,left);
    if (uv.y < -84.) {
      at.y = -90.-uv.y;
      to = at;
      angle = select(demand.y,-demand.x,left);
    } else if (uv.y < -43.) {
      let bogies = array<vec3f,${bogies.length}>(${bogies.join(',')});
      let bogie = bogies[clamp(i32(uv.x*20.+.5)-1,0,${bogies.length - 1})];
      let start = belt(bogie,-uv.y-52.);
      let end = belt(bogie,-uv.y-52.+select(phase.w,phase.z,left));
      at = start.point;
      to = end.point;
      angle = end.angle-start.angle;
    }
    let spin = rotation(angle);
    p = vec3f(p.x,to+spin*(p.yz-at));
    n = vec3f(n.x,spin*n.yz);
    if (uv.y >= -43. && demand.x > 0. && abs(demand.y) > 1.e-7) {
      let pivot = vec2f(sign(p.x)*demand.x,at.y);
      let limit = ${Math.tan(steerLock).toFixed(8)};
      let t = clamp(pivot.y*demand.y/max(.01,1.-pivot.x*demand.y),-limit,limit);
      let steer = mat2x2f(1.,-t,t,1.)*inverseSqrt(1.+t*t);
      let offset = pivot+steer*(p.xz-pivot);
      let outward = steer*n.xz;
      p = vec3f(offset.x,p.y,offset.y);
      n = vec3f(outward.x,n.y,outward.y);
    }
  }
#endif
#ifdef THIN_INSTANCES
#ifndef PROFILE_PANES
  // Ground crew animate in metres around their elbow and neck sockets.
  if (uv.y < -1.87 && uv.y > -3.45) {
    let phaseAt = dot(parcel[3].xz,vec2f(.751,.523));
    let scan = sin(phaseAt+.987*uniforms.portTime);
    let breath = sin(.591*phaseAt+1.371*uniforms.portTime);
    if (uv.y < -3.17) {
      let pivot = vec2f(1.436,.033);
      let swing = rotation(.306*sin(phaseAt+uniforms.portTime*3.37)*smoothstep(.02,.81,scan));
      p = vec3f(p.x,pivot+swing*(p.yz-pivot));
      n = vec3f(n.x,swing*n.yz);
    } else if (uv.y < -2.32) {
      let pan = rotation(.56*scan+.21*sin(phaseAt+.426*uniforms.portTime));
      let offset = pan*p.xz;
      let outward = pan*n.xz;
      p = vec3f(offset.x,p.y,offset.y);
      n = vec3f(outward.x,n.y,outward.y);
    }
    p += vec3f(.011*scan,.007*breath,.017*breath)*smoothstep(.81,1.23,p.y);
  }
#endif
#endif
  let scale = max(vec3f(.00001),vec3f(length(basis[0]),length(basis[1]),length(basis[2])));
  vertexOutputs.local = p*scale;
  vertexOutputs.body = n/scale;
  vertexOutputs.normalWS = frame*(n/(scale*scale));
#ifdef INSPECTION
  vertexOutputs.siteNormal = basis*(n/(scale*scale));
#ifdef SURVEYED_PARTS
  vertexOutputs.component = p;
#endif
#endif
  vertexOutputs.uv = uv;
  vertexOutputs.paint = input.color.rgb;
#ifdef PORT_FACE
  var panel = input.portFace;
#if defined(CITY_COVER) && !defined(MOTOR_TRACTION)
  // chartWalls stores two atlas coordinates in the spare opaque alpha.
  // Decode before interpolation. Ordinary and optical alpha stay positive.
  let tag = -input.color.a;
  let wall = vec2f(fract(tag/4096.),.25+floor(tag/4096.)/8192.);
  vertexOutputs.elevationUV = select(vec2f(0.),wall,tag>0.);
#endif
#ifdef MOTOR_TRACTION
  if (demand.w<0. && phase.z>.5 && panel.z==69. && uv.y> -1.5) {
    const gain = array<vec3f,${adjustments.length}>(${adjustments.join(',')});
    let row = select(i32(panel.x)-10,8,panel.x==213.);
    if (row>=0 && row<=8) {
      vertexOutputs.paint *= gain[4*row+clamp(i32(phase.z)-1,0,3)];
    }
  }
#endif
  if (panel.z>.5 && panel.z<32.) {
    let side = normalize(vec3f(input.normal.z,0.,-input.normal.x)+vec3f(1e-7,0.,0.));
    panel = vec4f(panel.xy*vec2f(length(basis*side),scale.y),panel.zw);
  }
  vertexOutputs.fitted = panel;
#endif
#ifdef PANES
#ifdef PROFILE_PANES
${compactPane}
#else
${completePane}
#endif
#endif
#endif
  let offset = frame*p;
  var eye = (uniforms.cameraPosition-model[3].xyz)-offset;
  eye.y += fall(model[3].xz+offset.xz);
  vertexOutputs.position = uniforms.viewProjection*vec4f(-eye,0.)+uniforms.projection[3];
  vertexOutputs.site = basis*p+parcel[3].xyz;
  vertexOutputs.eye = eye;
}
`
