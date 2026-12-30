import { litShare, roomLight } from '../../light/rooms.ts'
import { reach } from './windows.ts'

// Same work shifts as the occupied panes. This is the radiance of the
// lit fraction of a façade after blinds and room depth, in the same units
// as paneAt. Lens gain, atmospheric scattering and exposure happen later.
const windowLight = roomLight * litShare * .837 * .8

export const nightWindows = /* wgsl */ `
fn districtLamp(district: f32) -> vec3f {
  // Warm interior lighting and the colder task lamps are neighbours.
  // The two materials remain distinguishable beneath a shared exposure.
  return mix(vec3f(1.03,.586,.287),vec3f(.474,.821,1.06),smoothstep(.21,.79,district));
}
fn nightRecord(at: vec2i, width: i32) -> vec4i {
  return vec4i(textureLoad(citySurvey,at+vec2i(0,width*3),0)*255.+.5);
}
fn nightLevels(at: vec2i) -> vec2f {
  let encoded = textureLoad(citySurvey,at,0);
  return vec2f(dot(encoded.rg,vec2f(6528.,25.5)),dot(encoded.ba,vec2f(6528.,25.5)))-512.;
}

// Integrate each vertical strip over the horizon of the receiving plane.
// The sine difference is the solid angle on a vertical wall, the cosine
// difference on a pavement or soffit. Clip the interval first so a high
// blank storey or a suspended court cannot shine through the floor.
fn windowAngle(heights: vec3f, gap: f32, facing: f32, up: f32) -> vec2f {
  var z = heights;
  if (abs(up)>.001) {
    let horizon = -gap*facing/up;
    z=select(min(z,vec3f(horizon)),max(z,vec3f(horizon)),up>0.);
  }
  let k = (facing*z-up*gap)*inverseSqrt(z*z+gap*gap);
  return max(vec2f(0.),k.yz-k.xy);
}

fn borrowedLight(s: Finish, p: vec3f, n: vec3f, v: vec3f, cap: vec2f, edge: f32) -> vec3f {
  let dark = 1.-smoothstep(-.14,.102,uniforms.sun.y);
  let weight = dark*(1.-smoothstep(.315,.425,edge));
  if (weight<=.002 || uniforms.canopyNear.w<=0.) { return vec3f(0.); }
  let width = i32(textureDimensions(citySurvey).x);
  let pitch = uniforms.canopyNear.w;
  let cell = (p.xz-uniforms.canopyNear.xy)/pitch+.5*f32(width);
  // Step just out of inset reveals. Keep the actual receiver for all
  // metric distances to avoid quantized three-metre rings on the road.
  let atFloor = cell+.58*n.xz;
  let q = vec2i(floor(atFloor));
  let reach = nightRecord(q,width);
  if (reach.r>=128 || all(reach==vec4i(0))) { return vec3f(0.); }
  // Resolve the survey's 3 m stair steps at angled frontages in the
  // direction along the wall. Neighbouring runs may adjust the distance
  // and angular width, never illuminate a ray whose own path is shut.
  let local = fract(atFloor)-.5;
  let crossX = nightRecord(q+vec2i(select(1,-1,local.x<0.),0),width);
  let crossZ = nightRecord(q+vec2i(0,select(1,-1,local.y<0.)),width);
  let paint = s.base;
  let metal = s.metal;
  let polish = 1.-s.rough;
  let diffuse = paint*(1.-.82*metal);
  let rim = 1.-clamp(dot(n,v),0.,1.);
  let edgeLight = rim*rim*rim*rim;
  var reflectance = mix(vec3f(.037),paint,metal);
  reflectance=mix(reflectance,vec3f(.53),edgeLight*polish);
  let reflected = reflect(-v,n);
  let sideLength = max(.2,length(reflected.xz));
  var sum = vec3f(0.);
  for (var i=0; i<4; i++) {
    let steps = reach[i]&31;
    if (steps==0) { continue; }
    var delta = select(vec2i(0,1),vec2i(1,0),i<2);
    if ((i&1)!=0) { delta=-delta; }
    let axis = vec2f(delta);
    let facing = dot(n.xz,axis);
    if (facing < -.07 && abs(n.y)<.08) { continue; }
    let hit = q+delta*steps;
    let mask = nightRecord(hit,width);
    let lanes = (mask.g<<16u)|(mask.b<<8u)|mask.a;
    let bands = (lanes>>u32(i*6))&63;
    if (bands==0) { continue; }
    var span = f32(mask.r&127)/6.;
    span*=span;
    var head = nightLevels(hit).x-p.y;
    var foot = head-span;
    let sill = foot+min(9.,span*.48);
    let across = select(crossX,crossZ,i<2);
    let beside = select(across[i],0,across.r>=128);
    let shift = (beside&31)-steps;
    let fraction = abs(select(local.x,local.y,i<2));
    let f = select(0.,fraction,beside>0 && abs(shift)<=2);
    let distanceCells = dot(vec2f(hit)+.5-cell,axis)-.5+f32(shift)*f;
    let gap = max(1.35,distanceCells*pitch-1.25);
    // The horizontal sweeps already stop at walls. Check the air under
    // elevated bridges separately because the same asphalt can receive
    // a high row of lights while shielding the market underneath.
    if (cap.y>p.y+.25) { head=min(head,(cap.y-p.y)*max(1.,gap*.21)); }
    if (steps>=4) {
      let bridge = nightLevels(q+delta*(steps/2))-p.y;
      let along = gap/max(1.,(dot(vec2f(q)+.5-cell,axis)+f32(steps/2))*pitch);
      if (bridge.y>.24) { head=min(head,bridge.y*along); } else { foot=max(foot,bridge.x*along); }
    }
    if (head<=foot+.12 || foot>gap*1.1+5.) { continue; }
    let z = vec3f(foot,clamp(sill,foot,head),head);
    let open = vec2f(f32((bands>>3u)&7),f32(bands&7))*(1./7.);
    let lobes = windowAngle(z,gap,facing,n.y)*open*open;
    let power = dot(lobes,vec2f(1.26,1.));
    if (power<.0005) { continue; }
    // Finite width of this run in the cross direction. A long frontage
    // acts like an area source at the kerb and a point across the river.
    let size = 4.+6.4*mix(f32(reach[i]>>5u),f32(beside>>5u),f);
    var taper = 1.-smoothstep(${(reach*.58).toFixed(2)},${reach}.0,gap/pitch);
    if (beside==0) { taper*=1.-smoothstep(.02,.5,fraction); }
    let scale = size*inverseSqrt(size*size+gap*gap)*taper;
    let shop = lobes.x*1.26/power;
    let at = p.xz+axis*gap;
    let key = noise(at*.0057);
    let close = 1.-smoothstep(6.,31.,gap);
    var occupancy = .5;
    if (close>.001) { occupancy=noise(vec2f(dot(at,vec2f(.047,.054)),(p.y+clamp(0.,foot,head))*.139)+key*.53); }
    let colour = districtLamp(mix(key,occupancy,.37*shop*close));
    // Broad fields collect several rooms. Only a close pass resolves
    // individual circuits reflected in a glazed return or wet paving.
    let variation = .74+.37*key+.61*(occupancy-.5)*close;
    var finish = diffuse;
    if (polish>.05) {
      let rise = clamp(reflected.y*gap/sideLength,foot,head);
      let ray = vec3f(axis.x*gap,rise,axis.y*gap)*inverseSqrt(gap*gap+rise*rise);
      let error = 1.-clamp(dot(ray,reflected),0.,1.);
      let shine = polish*polish/(1.+error*(7.+63.*polish));
      finish+=reflectance*(2.9*shine);
    }
    sum+=finish*colour*(scale*variation*power);
  }
  // Direct snow reflection is less saturated than tinted glass. Keep
  // sharp catches in metal and contain the return to the city G-buffer.
  if (uniforms.portClimate==1.) {
    sum=mix(sum,vec3f(dot(sum,vec3f(.2126,.7152,.0722))),.40*max(0.,n.y)*(1.-metal));
  }
  sum*=weight*(.32+.68*s.sky)*${(.5*windowLight).toFixed(6)};
  return sum;
}
`
