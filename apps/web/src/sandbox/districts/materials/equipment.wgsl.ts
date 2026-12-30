/** Signs and coatings follow the material and part codes baked into each
 * shell. Widths and pitches are in metres, including on moving equipment. */
export const equipment = /* wgsl */ `
fn stripe(phase: f32, width: f32, px: f32) -> f32 {
  return coverage(vec2f(phase+.5),vec2f(.5-width),vec2f(.5+width),vec2f(px)).x;
}

// Landing gear witness marks share their dimensions and clipped footprint
// with the physical octagonal district stand.
fn stand(q: vec2f, radius: f32, px: f32, s: ptr<function, Surface>) {
  let p = abs(q);
  let reach = max(p.x,p.y);
  let crosswise = min(p.x,p.y);
  let edge = max(reach,.70710678*(p.x+p.y))-radius;
  if (edge>0.) { discard; }
  let r = length(q);
  let soot = .56*exp(-r*r/75.);
  let apron = mix(vec3f(.293,.296,.291),fragmentInputs.coat.rgb,.42);
  var paint = apron*(.81+.366*smoothstep(-.281,.11,edge+.359*radius))*(1.-soot);
  let approach = smoothstep(.566*radius-px,.566*radius+px,q.y);
  let side = 1.-approach*(1.-smoothstep(2.39-px,2.48+px,p.x));
  paint *= 1.-.73*line(edge+2.365,.119,px)*side;
  let keel = line(q.x,.084,px)*line(q.y,.481*radius,px)*stripe(q.y/2.6,.36,px/2.6);
  let nose = max(line(q.y+radius*.341-.601*p.x,.195,px),line(q.y+radius*.442-.601*p.x,.195,px))
    *smoothstep(-px,px,.144*radius-p.x);
  let delta = p-radius*vec2f(.341,.439);
  let load = max(max(delta.x,delta.y),.707107*(delta.x+delta.y+1.826));
  let bracket = line(load,.168,px)*smoothstep(-4.28-px,-4.28+px,min(delta.x,delta.y));
  let bars = line(p.x-1.48,.152,px)*line(p.y,1.14,px);
  let stop = line(q.y-radius*.614,.131,px)*line(q.x,2.17,px);
  let arcs = line(r-radius*.558,.114,px)*smoothstep(1.38-px,1.38+px,crosswise);
  let white = max(max(keel,max(bars,nose)),max(bracket,max(arcs,stop)));
  let track = select(crosswise,abs(p.x-p.y)*.707107,reach*.4142136<crosswise);
  let hazard = stripe((track-.52*edge)*.76+.5,.23,px*.76);
  let keep = 1.-smoothstep(.41*radius-px,.41*radius+px,crosswise);
  let yellow = max(line(edge+3.09,.104,px),line(edge+1.19,.336,px)*hazard*keep)*side;
  paint = mix(paint,uniforms.signalPaint,.8*yellow);
  paint = mix(paint,vec3f(.921,.922,.851),.79*max(white,line(p.x-2.07,.096,px)*approach));
  let socket = vec2f(crosswise-radius*.231,reach-radius+1.617);
  let guard = rect(socket,vec2f(1.419,.382),vec2f(px));
  let strip = rect(socket,vec2f(1.022,.126),vec2f(px));
  let lamp = vec3f(.543,1.12,1.36)*strip*mix(.41,1.78,smoothstep(.025,.246,px))
            +vec3f(1.18,.66,.28)*line(r-radius*.534,.069,px)*line(p.x-3.2,1.31,px);
  (*s).base = pigment(mix(paint,vec3f(.114,.129,.136),guard));
  (*s).light = pow(lamp,vec3f(2.2));
  (*s).rough = .63;
}

fn equipment(surface: Surface, q: vec2f, px: vec2f, kind: i32, part: i32, paint: vec3f,
             chart: vec2f, footprint: f32) -> Surface {
  var s = surface;
  let wide = max(px.x,px.y);
  let seed = fragmentInputs.finish.z;
  let point = fragmentInputs.local;
  let y = fragmentInputs.profile.x;
  let normal = normalize(fragmentInputs.body);
  let uv = fragmentInputs.panel;
  let entry = part==17 || part==18;
  let gate = part==5 || part==9 || part==14;
  let vehicle = part==6;
  var lamp = vec3f(0.);
  if (kind==6) {
    let beat = fract(uniforms.clockSeconds*.76+seed*2.3);
    let flash = exp(-48.*beat)+exp(-117.*abs(beat-.156));
    lamp = paint*(1.09+flash*3.24);
  } else if (kind==7) {
    let strip = gate || part==4 || part==7 || part==8 || part==15 || part==16 || entry;
    let gain = select(select(1.,1.28,strip),select(1.45,1.71,vehicle),vehicle || part==13);
    lamp = paint*(1.18-.37*smoothstep(.04,.47,uniforms.sun.y))*gain;
  } else if (kind==18) {
    stand(point.xz,fragmentInputs.grade.z,wide,&s);
  } else if (kind==8) {
    let sides = fragmentInputs.grade.zw-abs(point.xz);
    let kerb = min(sides.x,sides.y);
    let along = select(point.x,point.z,sides.x<sides.y);
    let setback = chart.y*63.75;
    let street = (1.-fragmentInputs.profile.y)*(1.-smoothstep(7.,22.,setback));
    let stripeAt = line(kerb-8.32,.132,wide)+line(kerb-2.04,.142,wide)
                   +line(kerb-5.14,.101,wide)*stripe(along*.097,.237,wide*.097);
    let shoulder = line(setback-7.62,.27,wide);
    let marks = saturate(stripeAt*street+.74*shoulder);
    let loose = max(1.-smoothstep(.6,12.,kerb),smoothstep(10.,23.,setback));
    var soil = mix(vec3f(.39,.36,.21),vec3f(.746,.831,.89),uniforms.season.x);
    soil = mix(soil,vec3f(.524,.296,.161),uniforms.season.y);
    var bed = mix(paint,soil,loose*(1.-.84*line(setback-4.31,3.42,wide)));
    bed = mix(bed,vec3f(.887,.753,.459),marks);
    let transfer = stripe((along+uniforms.clockSeconds*(4.1+seed*4.))*.005,.021,wide*.005);
    lamp = vec3f(.41,.648,.92)*line(kerb-5.1,.84,wide)*transfer*street;
#ifdef STREETS
    let gap = roadGap(fragmentInputs.site.xz);
    if (normal.y<.64) {
      let door = 1.-smoothstep(-1.45,-1.19,gap);
      bed = mix(bed,vec3f(.029,.047,.059),door);
      bed = mix(bed,uniforms.signalPaint,line(gap+1.351,.36,wide)*stripe((q.x+q.y)*.79,.23,wide*.79));
    } else {
      let join = (1.-smoothstep(-.9,.67,gap))*(1.-smoothstep(8.94,16.26,kerb));
      bed = mix(bed,vec3f(.241,.239,.217),join);
      bed += join*line(gap+.794,.157,wide)*vec3f(.516,.34,.119);
    }
#endif
    s.base = pigment(bed);
    s.sun *= mix(1.,chart.x,max(normal.y,0.)*smoothstep(.1,6.7,kerb));
  } else if (kind==23) {
    let card = vec2f((uv.x-.005)/.99,(fract(uv.y*8.)-.01)/.98)-.5;
    let row = floor(uv.y*8.);
    s.rough = .21;
    s.base = vec3f(.006,.016,.021);
    if (entry) {
      let id = select(select(20.,21.,part==18),select(24.,25.,row>1.),row>0.);
      var hue = select(vec3f(1.09,.873,.54),vec3f(.272,.836,1.),part==18);
      if (uniforms.season.x>.5) { hue = select(vec3f(.569,.876,1.),vec3f(.324,1.,.881),part==18); }
      lamp = hue*(.036+1.31*ink(id,card,footprint));
    } else if (part==15 || part==16) {
      let inverter = part==15;
      let letter = ink(select(18.,16.,inverter)+step(.5,row),card,footprint);
      if (row>.5) {
        let zone = rect(card+vec2f(0.,.231),vec2f(.428,.149),px*7.);
        let level = smoothstep(-.036,.846,uniforms.sun.y)*(.56+.44*s.sun);
        let bars = stripe(card.x/.071,.408,wide*7./.071)*(.22+.79*step(.5-card.x,level));
        let trace = line(card.y+.232-.105*sin(card.x*14.1+uniforms.clockSeconds*2.46),.027,wide*7.);
        lamp = select(vec3f(.231,.718,1.073),vec3f(.17,.933,.736),inverter)*(.071+letter+zone*select(trace,bars,inverter));
      } else {
        let plate = select(vec3f(.982,.572,.156),vec3f(.81,.857,.842),inverter);
        s.base = pigment(mix(plate,vec3f(.041,.058,.052),letter));
      }
    } else {
      let letters = ink(select(4.,8.+floor(3.99*fragmentInputs.allocation),vehicle),card,footprint);
      lamp = select(vec3f(.328,.928,1.08)*(.042+letters),vec3f(.141,.126,.101)*letters,vehicle);
      s.base = pigment(mix(vec3f(.051,.122,.142),vec3f(.941,.958,.931),letters));
    }
  } else if (part==19 && normal.z>.94 && kind>=26 && kind<=28) {
    let size = select(vec2f(.732,.231),select(vec2f(.345,.162),vec2f(.404,.281),kind==28),kind!=26);
    let corner = select(vec2f(-.274,1.222),select(vec2f(-1.079,.601),vec2f(-1.083,1.072),kind==28),kind!=26);
    let at = (vec2f(point.x,y)-corner)*vec2f(-1.,1.)/size;
    let text = ink(select(28.,select(5.,29.,kind==28),kind!=26),at,wide/size.y);
    if (kind==28) { lamp = vec3f(.354,1.21,1.016)*(.063+.97*text); }
    s.base *= 1.-.94*text;
  } else if (kind==52 || kind==53) {
    let id = select(5.,8.+floor(fract(seed*21.74)*4.),kind==52);
    let lettering = ink(id,.5-uv*vec2f(1.,8.),footprint);
    s.base = mix(s.base,select(vec3f(.02),vec3f(.76,.73,.59),kind==52),lettering);
    s.rough = .39;
  } else if (kind==50 || kind==30 || kind==25 || (vehicle && (kind==1 || kind==2 || kind==13))) {
    let cap = select(0.,stripe(q.x/2.81,.012,px.x/2.81),kind==30);
    s.glass = 1.-cap;
    s.base = mix(vec3f(.02,.025,.028),vec3f(.11,.13,.15),cap);
    s.rough = .07+.29*cap;
    s.metal = .02;
  } else if (kind==31 || kind==32 || kind==33 || kind==19 || kind==57) {
    let vertical = kind==32 || kind==57;
    let axis = select(q.y,q.x,vertical);
    let pitch = select(select(.291,.159,kind==33),select(1.137,.161,kind==57),vertical);
    let section = fract((axis-select(.41,0.,vertical))/pitch+.5)-.5;
    let lip = select(.021,.043,kind==33);
    let fold = stripe(section,lip/pitch,wide/pitch);
    s.slope = select(vec2f(0.,-.68),vec2f(.79,0.),vertical)*sign(section)*fold*(1.-smoothstep(.02,.78*pitch,wide));
    s.base *= 1.-.38*fold;
    s.rough = .41;
  } else if (kind==51) {
    s.base *= 1.-.89*stripe((q.x+q.y)/.312,.228,wide/.312);
  } else if (kind==54 || kind==55) {
    let rib = seams(q/vec2f(.188,.044),vec2f(.044,.14),px/vec2f(.188,.044));
    s.base *= .44+.82*rib;
    s.metal = .39;
  } else if (kind==12 || kind==21 || kind==22 || kind==24) {
    s.metal = .39;
    s.rough = .26;
  } else if (kind==11 || kind==14 || kind==56 || kind==58) {
    s.metal = 0.;
    s.rough = .81;
  }
  if (gate && abs(point.x+1.67)<2.287 && normal.z < -.61 && point.z > -.98) {
    let at = vec2f(point.x+2.78,y-2.498)/vec2f(1.921,.877);
    let legend = ink(floor(fragmentInputs.allocation*3.99),at,wide);
    s.base = mix(s.base,vec3f(.61,.62,.57),.88*legend);
  }
  s.light += pow(max(lamp,vec3f(0.)),vec3f(2.2));
  return s;
}
`
