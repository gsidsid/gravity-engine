/** Shared by all building surfaces, including opaque window impostors. */
export const facadeDetails = /* wgsl */ `
fn hash(q: vec2f) -> f32 {
  var a = fract(q.xyx*.1031);
  a += dot(a,a.yzx+33.33);
  return fract((a.x+a.y)*a.z);
}

// Integrate a repeated interval over a pixel. As the pitch goes below
// a pixel even a grazing view converges to the correct area of glass.
fn primitive(x: vec2f, a: vec2f, b: vec2f) -> vec2f {
  return floor(x)*(b-a)+clamp(fract(x)-a,vec2f(0.),b-a);
}
fn coverage(x: vec2f, a: vec2f, b: vec2f, width: vec2f) -> vec2f {
  let w = clamp(width,vec2f(.0001),vec2f(6.));
  return saturate((primitive(x+.5*w,a,b)-primitive(x-.5*w,a,b))/w);
}
fn stripe(phase: f32, width: f32, px: f32) -> f32 {
  return coverage(vec2f(phase+.5),vec2f(.5-width),vec2f(.5+width),vec2f(px)).x;
}
fn seams(q: vec2f, halfWidth: vec2f, px: vec2f) -> f32 {
  let pair = coverage(q+.5,.5-halfWidth,.5+halfWidth,px);
  return max(pair.x,pair.y);
}
fn rect(delta: vec2f, extent: vec2f, px: vec2f) -> f32 {
  let c = saturate((extent-abs(delta))/px+.5);
  return c.x*c.y;
}
fn line(offset: f32, radius: f32, px: f32) -> f32 {
  return min(1.,radius*2./px)*saturate(.5+(radius-abs(offset))/px);
}
`

/** One metric room projection for upper floors, glazed entrances and
 * individual pressure bays. The aperture supplies the camera position
 * on the pane and the full footprint of the room behind it. */
export const roomProjection = /* wgsl */ `
struct Room {
  point: vec2f,
  size: vec3f,
  id: vec2f,
  lamps: f32,
  tint: vec3f,
}

fn interior(room: Room, eye: vec3f, sun: vec3f, px: vec2f) -> vec3f {
  let day = smoothstep(-.135,.33,uniforms.sun.y);
  let sky = (.066*vec3f(.82,.92,1.)+.114*pow(max(uniforms.mist,vec3f(0.)),vec3f(2.2)))*day;
  let foot = max(px.x/room.size.x,px.y/room.size.y);
  let fade = smoothstep(.045,.24,foot);
  // At a distance first integrate the furnishings within one room,
  // then the variation in occupancy across several rooms.
  let block = smoothstep(.25,1.,foot);
  let lamp = mix(room.lamps,.36,block);
  let bulb = mix(room.tint,vec3f(.87,.78,.71),block);
  let mean = .16*sky+.148*lamp*bulb;
  if (fade >= 1.) { return mean; }

  // Right/up point along the wall. Positive depth is into the room.
  let origin = clamp(room.point,vec2f(.001),room.size.xy-.001);
  let slope = -eye.xy/max(.025,eye.z);
  let wall = select(origin,room.size.xy-origin,slope>vec2f(0.))/max(vec2f(.00001),abs(slope));
  let z = min(room.size.z,min(wall.x,wall.y));
  let hit = origin+slope*z;
  let side = z == wall.x;
  let horizontal = z == wall.y;
  let ceiling = horizontal && slope.y>0.;
  let floorHit = horizontal && !ceiling;
  let uv = select(vec2f(select(hit.x,z,side),hit.y),vec2f(hit.x,z),horizontal);
  let size = select(vec2f(select(room.size.x,room.size.z,side),room.size.y),
                    room.size.xz,horizontal);
  let span = px*(1.+.18*z);
  let rel = uv/size;
  let edge = min(rel,1.-rel);
  let warm = hash(room.id+1.);
  let ambient = .35+.65*saturate(1.-z/room.size.z);
  let source = sky*ambient+(.31-.07*day)*bulb*lamp;
  let trim = seams(uv/vec2f(.68,1.24),vec2f(.009,.005),span/vec2f(.68,1.24));
  var material = mix(vec3f(.28,.34,.38),vec3f(.56,.45,.35),warm);
  var glow = vec3f(0.);
  if (floorHit) {
    let boards = seams(uv/vec2f(.19,1.43),vec2f(.026,.004),span/vec2f(.19,1.43));
    material *= .46-.21*boards;
    let tread = smoothstep(.03,.27,edge.x)*smoothstep(.1,.32,edge.y);
    material = mix(material,vec3f(.074,.108,.126),tread);
  } else if (ceiling) {
    material = vec3f(.54,.55,.52)*(1.-.68*trim);
    let panel = coverage(uv/size*vec2f(2.,3.),vec2f(.12,.32),vec2f(.88,.68),span/size*vec2f(2.,3.));
    let strips = panel.x*panel.y;
    material = mix(material,vec3f(.84),strips);
    glow = bulb*(1.16*lamp+.018*day)*strips;
  } else {
    material *= (1.-.53*trim)*(.5+.5*smoothstep(0.,.11,edge.y));
    let display = uv-size*vec2f(.49,.58);
    let art = size*vec2f(.206,.157);
    material = mix(material,vec3f(.063,.055,.048),rect(display,art,span));
    let glass = rect(display,art-.048,span);
    let ink = smoothstep(.42,.55,rel.y+.09*sin(rel.x*13.+warm*8.));
    material = mix(material,mix(vec3f(.07,.14,.17),vec3f(.58,.47,.31),ink),glass);
    if ((side && slope.x<0.) || warm>.85) {
      let shelves = vec2f(.41,.35);
      let divisions = seams(uv/shelves,vec2f(.042,.066),span/shelves);
      let storage = rect(uv-size*.5,size*vec2f(.395,.344),span);
      let bins = mix(.27,.11+.32*hash(floor(uv/shelves)+room.id),1.-smoothstep(.03,.16,span.x));
      let book = uv/vec2f(.057,.35);
      let spines = hash(floor(book)+room.id);
      let pigment = mix(vec3f(.38,.52,.71),vec3f(1.,.59,.21),spines);
      let shelf = .66*stripe(book.y,.031,span.y/.35);
      let fine = 1.-smoothstep(.009,.073,span.x);
      let books = pigment*step(fract(book.y),.48+.42*spines)+shelf;
      let clutter = mix(vec3f(.36),books,fine);
      material = mix(material,(clutter+.39)*mix(bins,.064,divisions),storage);
    }
  }
  let lightPatch = hit+z*sun.xy/max(.08,sun.z)-room.size.xy*.5;
  let projected = rect(lightPatch,.40*room.size.xy,span+.14)*smoothstep(.08,.4,sun.z);
  let lit = source+day*vec3f(.19,.154,.104)*projected;
  let corner = .66+.34*smoothstep(.015,.14,min(edge.x,edge.y));
  var colour = lit*material*corner+glow;

  // A second depth plane gives the desk, its legs and monitor distinct
  // parallax against the back wall. Never draw it beyond the near side.
  let desk = room.size.z*(.36+.29*hash(room.id+17.));
  if (z>desk) {
    let q = origin+slope*desk-vec2f(room.size.x*(.28+.4*warm),0.);
    let top = rect(q-vec2f(0.,.79),vec2f(.82,.055),px);
    let leg = rect(vec2f(abs(q.x)-.695,q.y-.39),vec2f(.038,.393),px);
    let cabinet = rect(q-vec2f(-.432,.391),vec2f(.273,.39),px);
    let pitch = q.y/.258;
    let drawer = (.31-.11*stripe(pitch,.023,px.y/.258))*vec3f(1.,.71,.48);
    let pull = rect(vec2f(q.x+.432,(fract(pitch)-.5)*.258),vec2f(.108,.016),px);
    let handle = drawer+.24*pull;
    colour = mix(colour,.09*source,leg);
    colour = mix(colour,handle*source,cabinet);
    let lampAt = q-vec2f(-.47,1.373);
    let stem = rect(lampAt+vec2f(0.,.24),vec2f(.021,.32),px);
    let shade = rect(lampAt,vec2f(.207-.31*lampAt.y,.136),px);
    colour = mix(colour,vec3f(.33,.21,.08)*source,stem);
    colour = mix(colour,vec3f(1.,.62,.28)*(.86*lamp+.098*day),shade);
    let support = rect(q-vec2f(.283,.95),vec2f(.048,.142),px);
    let screen = q-vec2f(.283,1.24);
    let bezel = rect(screen,vec2f(.36,.232),px);
    let lcd = rect(screen,vec2f(.331,.201),px);
    colour = mix(colour,.09*source,max(bezel,support));
    colour = mix(colour,vec3f(.41,.242,.128)*source,top);
    colour += vec3f(.063,.204,.239)*lcd*lamp;
  }
  return mix(colour,mean,fade);
}
`
