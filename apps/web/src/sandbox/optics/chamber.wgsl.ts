/** Analytic reflection in the moving table, including lamps behind the
 * camera. Cost is independent of the number of dock meshes. */
export const chamber = /* wgsl */ `
uniform clearanceM: f32;
fn sq(x: f32) -> f32 { return x*x; }
fn bell(delta: vec2f, r: f32) -> f32 { return exp(-dot(delta,delta)/(r*r)); }

// The diffuse contact footprint grows and loses solid angle as the craft climbs.
fn contactMask(p: vec2f) -> f32 {
  let h = max(0.,uniforms.clearanceM);
  let falloff = 1./(1.+sq(h*.195));
  let belly = uniforms.belly;
  if (dot(belly.zw,belly.zw)>.001) {
    // Gear shades its pads. Keep the belly fixed as the exhaust vanes rotate.
    let front = normalize(belly.zw);
    let local = vec2f(dot(p-belly.xy,front),dot(p-belly.xy,vec2f(-front.y,front.x)));
    let footprint = local/(vec2f(8.1,3.75)+.68*h);
    return 1.-.51*falloff*exp(-dot(footprint,footprint));
  }
  let delta = p-uniforms.nozzles;
  let outer = nearest(delta,uniforms.jets.xy);
  let hull = bell(delta,6.87+.72*h);
  let bells = .59*bell(delta,1.69+.59*h)+.48*bell(outer,1.39+.59*h);
  return 1.-falloff*(.26*hull+bells/(1.+.51*h));
}

// An elongated lobe follows the view direction at grazing angles.
fn lensPool(d: vec2f, ray: vec3f) -> f32 {
  let r2 = dot(d,d);
  let ahead = max(0.,dot(d,ray.xz));
  let radial = max(0.,r2-ahead*ahead*.96);
  return .146*exp(-.21*r2)+.30*exp(-2.42*radial);
}
fn markers(p: vec2f, ray: vec3f) -> vec3f {
  let amber = vec3f(1.,.453,.129);
  if (uniforms.ducts.x == 0.) {
    let sector = floor(atan2(p.x,p.y+1e-6)*3.81971863+.5);
    let a = sector*.261799388;
    let d = 49.94*vec2f(sin(a),cos(a))-p;
    let color = select(amber,vec3f(.981,.938,.773),sector%3.==0.);
    return color*lensPool(d,ray);
  }
  // Only the nearest lamp of each row can contribute at this radius.
  let side = select(1.,-1.,p.x<0.);
  let stepZ = vec3f(19.,47.,54.);
  let z = stepZ*clamp(floor(p.y/stepZ+.5),vec3f(-9.),vec3f(9.))-p.y;
  let x = side*vec3f(41.5,69.,uniforms.extent.x-78.)-p.x;
  return vec3f(.356,.795,1.)*lensPool(vec2f(x.x,z.x),ray)
    +amber*(lensPool(vec2f(x.y,z.y),ray)+lensPool(vec2f(x.z,z.z),ray));
}

// Intersect the reflected ray with the walls and sliding roof. As the
// roughness lobe crosses a corner, blend the neighboring planes.
fn stripReflection(p: vec3f, r: vec3f, rough: f32) -> vec3f {
  let extent = uniforms.extent;
  let shutter = uniforms.shutter;
  let room = uniforms.room;
  let t = (extent-sign(r)*p)/max(abs(r),vec3f(.0001));
  let hit = min(t.x,min(t.y,t.z));
  let width = max(1.,rough*hit);
  let weights = 1.-smoothstep(vec3f(0.),vec3f(1.8*width),t-hit);
  let coverage = weights/dot(weights,vec3f(1.));
  var light = vec3f(0.);
  if (coverage.y > 0.) {
    let ceiling = p+t.y*r;
    var offset: vec2f;
    if (uniforms.ducts.x > 0.) {
      let along = fract(ceiling.z/shutter.z)-.5;
      offset = vec2f(abs(ceiling.x)-shutter.x,max(0.,abs(along)*shutter.z-10.));
    } else {
      let x = abs(ceiling.x);
      let leaf0 = 16.5+67.5*room.z;
      let leaf1 = 49.5+34.5*room.z;
      let rail = min(abs(abs(x-leaf0)-11.),abs(abs(x-leaf1)-11.));
      offset = vec2f(rail,max(0.,abs(ceiling.z-24.*clamp(floor(ceiling.z/24.+.5),-2.,2.))-4.));
    }
    let led = bell(offset,width);
    let sky = (1.-smoothstep(-width,width,abs(ceiling.x)-extent.x*room.z))
      *smoothstep(0.,.12,room.z)*smoothstep(-.074,.12,uniforms.sun.y);
    light += coverage.y*(vec3f(.084,.142,.195)*sky+vec3f(.375,.509,.631)*led*min(1.,4.7/width));
  }
  if (uniforms.ducts.x > 0.) { return light; }
  if (coverage.z > 0.) {
    let wall = p+t.z*r;
    let strip = 42.*clamp(floor(wall.x/42.+.5),-1.,1.);
    let gap = vec2f(max(0.,abs(wall.x-strip)-15.1),wall.y+room.x-41.68);
    light += coverage.z*vec3f(.476,.386,.25)*bell(gap,width)*min(1.,3.34/width);
  }
  if (coverage.x > 0.) {
    let wall = p+t.x*r;
    let strip = 38.6*clamp(floor(wall.z/38.6+.5),-1.,1.);
    let y = wall.y+room.x;
    let end = max(0.,abs(wall.z-strip)-13.55);
    let warm = bell(vec2f(end,y-30.73),width);
    let cool = bell(vec2f(end,min(abs(y-60.54),abs(y-88.53))),width);
    let lamp = mix(vec3f(.496,.254,.107),vec3f(.19,.37,.531),room.w);
    light += coverage.x*(vec3f(.546,.268,.111)*warm+lamp*cool)*min(1.,3.34/width);
  }
  return light;
}

// Return additive light and transmittance. Never cast a deck shadow on the sky.
fn chamberLight(p: vec3f, ray: vec3f) -> vec4f {
  let room = uniforms.room;
  let border = uniforms.extent.xz-abs(p.xz);
  let edge = min(border.x,border.y);
  let clear = vec4f(0.,0.,0.,1.);
  if (p.y < -.34 || p.y > uniforms.extent.y || edge < -1.5) { return clear; }
  var light = vec3f(0.);
  var trans = 1.;
  if (uniforms.ducts.x == 0.) {
    let above = p.y+room.x;
    let x = p.x-42.*clamp(floor(p.x/42.+.5),-1.,1.);
    let z = p.z-38.6*clamp(floor(p.z/38.6+.5),-1.,1.);
    let end = exp(-sq(max(0.,border.y-3.)*.047)-sq(x*.057)-sq((above-24.)*.041));
    let side = exp(-sq(max(0.,border.x-3.)*.05)-sq(z*.061)-sq((above-17.)*.055));
    light += vec3f(.135,.095,.057)*end+vec3f(.126,.059,.022)*side;
    trans -= .23*exp(-max(edge,0.)*.27-max(0.,p.y)*.235);
  }
  if (p.y < .42 && ray.y < 0. && edge > 0.) {
    let wear = turbulenceAt(vec3f(.026*p.x,.023*p.z,.61));
    let grit = turbulenceAt(vec3f(p.xz*.147,.31));
    let reflected = reflect(ray,normalize(vec3f((grit.x-.5)*.014,1.,(grit.z-.5)*.014)));
    let rough = .034+.036*wear.g+.009*grit.y;
    let sheen = .391+.438*wear.r+.136*(grit.a-.5);
    let spec = stripReflection(p,reflected,rough)*(.48+.52*sq(1.+ray.y));
    light += sheen*(spec+markers(p.xz,ray));
    let visible = contactMask(p.xz);
    trans *= visible*(.935+.097*grit.g+.12*(wear.b-.5));
    light *= visible;
  }
  return mix(clear,vec4f(light,trans),room.y);
}
`
