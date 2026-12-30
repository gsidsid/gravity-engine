/** One metric room projection for upper floors, glazed entrances and
 * individual pressure bays. The aperture supplies the camera position
 * on the pane and the full footprint of the room behind it. */
export const rooms = /* wgsl */ `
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

fn glazing(surface: Surface, p: vec2f, size: vec2f, eye: vec3f, sun: vec3f, px: vec2f,
           kind: i32, part: i32, seed: f32, look: vec4f, clear: bool) -> Surface {
  var s = surface;
  let local = fragmentInputs.local;
  let storey = fragmentInputs.profile.x;
  let wide = max(px.x,px.y);
  var room: Room;
  var view = eye;
  var beam = sun;
  var transmission = .49+.156*look.w;
  if (clear) {
    // Individual bays and door models are authored from left to right
    // in the opposite direction to the continuous wall coordinates.
    view.x = -eye.x;
    beam.x = -sun.x;
    let entry = part==17 || part==18;
    let lobby = (entry || part==5 || part==9 || part==14) && normalize(fragmentInputs.body).z < -.75;
    let grid = vec2f(dot(local,normalize(cross(fragmentInputs.body,vec3f(0.,1.,0.)))),storey-.42)/vec2f(3.2,3.6);
    var point = (fract(grid)-.5)*vec2f(3.2,3.6)-vec2f(0.,.11);
    var ext = vec2f(1.269,1.15);
    if (kind==20) { point = local.xy-vec2f(0.,.11); }
    if (lobby) {
      point = vec2f(local.x-3.98,storey-1.59);
      ext = vec2f(1.404,1.384);
      if (entry) {
        let door = abs(local.x)<1.961;
        point = vec2f(local.x,storey)-select(vec2f(sign(local.x)*4.621,1.911),vec2f(0.,1.604),door);
        ext = select(vec2f(2.436,1.671),vec2f(1.581,1.36),door);
      }
    }
    var pane = 1.;
    if (!lobby && kind!=20) {
      let frame = max(line(point.x,.036,px.x),line(point.y-.651,.026,px.y));
      pane = mix(rect(point,ext,px)*(1.-frame),.492,smoothstep(.55,1.51,wide));
    }
    let id = select(floor(grid),vec2f(0.),lobby || kind==20)+fragmentInputs.finish.z*79.;
    let day = smoothstep(-.072,.24,uniforms.sun.y);
    let lamp = select(smoothstep(.53,.69,hash(id+11.)+.217*(1.-day)),1.,lobby);
    let extent = select(vec2f(1.537,1.51),ext,lobby);
    room = Room(point+extent+vec2f(0.,select(.1,0.,lobby)),vec3f(extent*2.,select(4.72,6.8,lobby)),
                id,lamp,mix(vec3f(1.,.62,.31),vec3f(.64,.87,1.),hash(id)));
    let gap = min(ext.x-abs(point.x),ext.y-abs(point.y));
    let edge = 1.-smoothstep(.011,.05+.09*uniforms.season.x+wide,gap);
    let frost = edge*uniforms.season.x*(1.-smoothstep(.05,.35,wide));
    transmission = (.73-.31*edge)*(1.-.62*frost);
    s.base = mix(s.base,vec3f(.02,.025,.028)+.13*frost,pane);
    s.rough = mix(s.rough,.07+.29*frost,pane);
    s.metal = .09*(1.-pane);
    s.glass = pane;
  } else {
    let shop = kind==9;
    let style = select(i32(look.x*4.),1,kind==2);
    let styles = array<vec2f,4>(vec2f(1.5,3.9),vec2f(3.1,3.5),vec2f(1.8,3.7),vec2f(4.2,3.8));
    let sill = array<vec2f,4>(vec2f(.025,.235),vec2f(.2,.24),vec2f(.018,.35),vec2f(.085,.13));
    let head = array<vec2f,4>(vec2f(.975,.985),vec2f(.8,.8),vec2f(.982,.86),vec2f(.915,.93));
    let reveal = array<f32,4>(.07,.34,.14,.62);
    let rim = select(min(vec2f(.45,.7),size*.08),vec2f(0.),shop);
    let pitch = select(styles[style]*(.92+.2*look.zw),vec2f(7.2,5.4),shop);
    let count = max(vec2f(1.),round((size-2.*rim)/pitch));
    let bay = (size-2.*rim)/count;
    let uv = (p-rim)/bay;
    let id = clamp(floor(uv),vec2f(0.),count-1.);
    let street = id.y<.5;
    let lo = select(sill[style],vec2f(.075,select(.14,0.,street)),shop);
    let hi = select(head[style],vec2f(.925,select(.86,.84,street)),shop);
    let depth = select(reveal[style],select(.5,1.1,street),shop);
    let focus = 1.-smoothstep(.3,1.1,wide/depth);
    let foot = px/bay;
    let resolved = 1.-smoothstep(.35,1.1,max(foot.x,foot.y));
    let frame = rect(p-.5*size,.5*size-rim,px);
    let interval = coverage(uv,lo,hi,foot);
    let opening = frame*interval.x*interval.y;
    let relative = (uv-id)*bay-eye.xy/max(eye.z,.18)*depth*focus;
    let centre = (hi+lo)*bay*.5;
    let ext = (hi-lo)*bay*.5;
    let point = relative-centre;
    let pane = opening*mix(1.,rect(point,ext,px),focus);
    let incident = point+sun.xy/max(sun.z,.12)*depth;
    s.sun *= mix(1.,rect(incident,ext,px+.02),focus*opening);
    s.sky *= (1.-.4*(opening-pane))*(1.-.45*pane*focus*exp(-.9*max(0.,ext.y-point.y)/depth));
    let alloy = mix(vec3f(.055,.05,.046),vec3f(.177,.187,.19),step(.45,look.y));
    if (shop || style==1 || style==3) {
      s.base = mix(s.base,vec3f(.31,.30,.28),select(.62,.35,style==3));
      s.metal = 0.;
      s.rough = .78;
    } else if (style==0) {
      let lower = coverage(uv,vec2f(.025,.02),vec2f(.975,.22),foot);
      s.base = mix(alloy,vec3f(.075,.085,.09),lower.x*lower.y);
      s.metal = .85;
      s.rough = .37;
    } else {
      s.base = mix(s.base,vec3f(.33,.34,.345),.4);
      s.metal = .35;
      s.rough = .42;
    }
    s.base *= (1.-.55*seams(uv,vec2f(.005,.003),foot))*(1.-.28*(opening-pane));
    let name = id+seed*vec2f(13.,29.);
    let h = vec3f(hash(name),hash(name+41.),hash(name+83.));
    let slat = point.y-.118*eye.y/max(eye.z,.08);
    let drop = smoothstep(select(.56,.7,style==0),.976,h.z);
    let fabric = saturate(.5+(slat-ext.y*(1.-2.*drop))/px.y);
    let blind = mix(.146,fabric*coverage(vec2f(slat/.068),vec2f(0.),vec2f(.73),vec2f(px.y/.068)).x,resolved);
    let bars = select(select(0.,2.,style==1),select(3.,4.,shop),style==3 || shop);
    let countX = max(1.,bars);
    let bar = coverage((point/ext*.5+.5)*countX+.5,vec2f(.482),vec2f(.518),px*countX/(2.*ext)).x;
    let mullion = select(0.,bar,bars>0.);
    let tint = select(vec3f(.052,.076,.087),select(vec3f(.073,.085,.085),vec3f(.089,.074,.061),look.y>.66),look.y>.33);
    let glass = mix(tint*(.8+.35*look.w)*(1.+(h.x-.5)*.12*resolved),vec3f(.10,.09,.08),.64*blind);
    s.base = mix(s.base,mix(glass,alloy,mullion),pane);
    s.rough = mix(s.rough,mix(.055+.03*h.y+.05*(1.-resolved)+.104*blind,.4,mullion),pane);
    s.metal = mix(s.metal,.92-.28*blind,pane);
    s.slope = ((h.yz-.5)*.014+clamp(point/ext,vec2f(-1.),vec2f(1.))*.0045)*resolved*pane;
    s.glass = pane*(1.-mullion);
    transmission *= 1.-.79*blind;

    // Group adjoining windows into one suite, anchored at its first
    // physical bay. Looking around a mullion keeps the same furniture.
    let group = select(select(4.,2.,style==1),1.,style==3 || shop);
    let start = floor(group*hash(vec2f(id.y,seed)));
    let number = floor((id.x+start)/group);
    let first = max(0.,number*group-start);
    let columns = max(1.,min(count.x,(number+1.)*group-start)-first);
    let suite = vec2f(number+seed*3.,id.y+(seed*7.)%97.);
    let activity = hash(vec2f(number+seed*7.,id.y+11.));
    let busy = hash(vec2f(id.y+seed*5.,17.));
    let lamp = smoothstep(.507,.606,activity*.61+busy*.39);
    room = Room(relative+vec2f((id.x-first)*bay.x,0.),
                vec3f(columns*bay.x,max(hi.y*bay.y+.014,bay.y-.21),4.2+3.2*hash(suite+2.)),
                suite,lamp,mix(vec3f(1.,.68,.41),vec3f(.76,.9,1.03),.7*hash(suite+7.)+.3*look.y));
  }
  if (s.glass>.0001) {
    let throughput = 1.-pow(1.-saturate(view.z),5.);
    s.light = interior(room,view,beam,px)*transmission*throughput*throughput*s.glass;
  }
  return s;
}
`
