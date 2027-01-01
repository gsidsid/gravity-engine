import { lowerDeck } from './lower.wgsl.ts'

// One budget covers both intervals of a grazing ray and both halves of
// the handoff from individual middle cloud heads to their distant sheet.
export const clouds = /* wgsl */ `
${lowerDeck}
struct Deck {
  bottom: f32, top: f32, cover: f32, heaps: f32, cutoff: f32,
  cell: f32, part: f32, fade: f32, forward: f32, sunStep: vec2f,
}
struct Fold { cover: f32, wide: vec4f, fold: vec4f }
fn headsAt(q: vec2f, lod: f32, pattern: f32) -> f32 {
  var a = 0.;
  if (pattern<1.) { a=chart(q,lod).r; }
  if (pattern>0.) { a=mix(a,chart(mat2x2f(.36,.933,-.933,.36)*q*1.13+.37,lod).r,pattern); }
  return a;
}
fn placeAt(q: vec2f, deck: Deck) -> Fold {
  let wide = chart(q*.0061+.17,2.);
  let fold = chart(mat2x2f(.6,.8,-.8,.6)*q*.021,2.);
  return Fold(smoothstep(-.16,.2,.62*wide.g+.38*fold.g-deck.cutoff),wide,fold);
}
fn waterOver(m: Fold, q: vec2f, lod: f32, deck: Deck) -> f32 {
  let wide = m.wide;
  let fold = m.fold;
  let bent = q+.35*vec2f(fold.g,wide.r)+7.*(vec2f(wide.a,wide.r)-.5);
  let row = .5+.5*sin(dot(bent,lee)*5.984+5.*fold.g);
  let pattern = smoothstep(.44,.56,fold.r);
  let cell = bent/deck.cell;
  var grain = headsAt(cell,lod,pattern);
  if (deck.part>.004) { grain=mix(grain,headsAt(cell*.5,lod,pattern),deck.part); }
  grain += .16*(row-.5)*smoothstep(.35,.6,wide.g);
  let mackerel = smoothstep(.30,.62,grain-.28*(1.-m.cover))*m.cover;
  let sheet = m.cover*(.62+.5*fold.g+.25*(grain-.4));
  return mix(sheet,mackerel,deck.heaps);
}
fn middleAt(q: vec2f, lod: f32, deck: Deck) -> f32 { return waterOver(placeAt(q,deck),q,lod,deck); }
fn lensAt(q: vec2f) -> f32 {
  let w = vec2f(dot(q,lee),dot(q,vec2f(-lee.y,lee.x)));
  let a = chart(w*vec2f(.019,.0085)+.43,3.);
  let wave = .3*uniforms.cloudKind.w;
  return smoothstep(.72-wave,1.02-wave,a.b+.25*(a.g-.5));
}

fn heapLight(air: SkyLight, wet: f32, forward: f32, wide: f32, ambient: f32, below: f32) -> vec3f {
  let beam = mix(air.beam,vec3f(dot(air.beam,vec3f(.3,.5,.2))),.7);
  let direct = .62*forward*exp(-wet*.9)+mix(1.25,.55,wide)*exp(-wet*.24)+mix(.5,.16,wide)/(1.+.4*wet);
  let light = uniforms.cloudLook.z*beam*direct+mix(1.25,.95,wide)*air.sky*ambient+.35*air.floor*below;
  return settled(light,air.sky);
}
fn sheetLight(water: f32, sunside: f32, thick: f32, heaps: f32, air: SkyLight, deck: Deck, t: f32) -> vec4f {
  if (water<=.002) { return clearAir; }
  let wet = mix(water,sunside,.7)*thick;
  let light = heapLight(air,wet,deck.forward,1.-heaps,1.,1.);
  let body = (1.-exp(-water*thick))*exp(-t*deck.fade);
  return vec4f(body*light,1.-body);
}

fn sculpt(head: vec3f, walk: f32, t: f32) -> vec4f {
  var n = billow(head*vec3f(.42,.5,.42),clamp(log2(max(walk*12.,t*.25)),0.,5.));
  if (walk<.7) {
    let f = wisp(head*1.5,clamp(log2(walk*5.),0.,3.));
    n.b = mix(n.b,.55*f.r+.45*f.g,.75*(1.-smoothstep(.3,.7,walk)));
  }
  return n;
}

// Trace a middle cloud over the nearest twenty kilometres. Interpolate
// the regional folds over three strides and retake an overshot edge.
fn middleLight(origin: vec3f, d: vec3f, interval: vec2f, used: ptr<function,i32>,
    shift: f32, deck: Deck, air: SkyLight) -> Column {
  let y = origin.y;
  let bend = (1.-d.y*d.y)*uniforms.cloudBend;
  let start = interval.x;
  let finish = min(interval.y,start+20.);
  let count = clamp((finish-start)*80.,1.,18.);
  let grow = pow((finish+.25)/(start+.25),1./count);
  if (grow<=1.) { return emptyColumn(0.); }
  let deep = deck.top-deck.bottom;
  let heaps = deck.heaps;
  let thick = mix(5.5,2.6,heaps)*1.9/deep;
  let full = smoothstep(.55,.94,deck.cover)*(1.-smoothstep(.22,.8,heaps));
  let surround = .82*full*smoothstep(0.,.075,min(y-deck.bottom,deck.top-y));
  let depth = vec2f(mix(.05,.25,full),mix(.05,.24,full));
  let cell = uniforms.cloudCell;
  // Match the two fixed chart octaves in waterOver. Scaling absolute
  // positions by an evolving cell size moves both erosion and shading
  // across the sky, faster with distance from the chart origin.
  let fine = clamp(deck.cell/9.,.5,1.4);
  let coarse = clamp(deck.cell*(2./9.),.5,1.4);
  let size = select(fine,coarse,deck.part==1.);
  let between = fine<coarse && deck.part>0. && deck.part<1.;
  let sun = air.sun;
  var ahead = (start+.25)*grow*grow*grow-.25;
  var here = placeAt(origin.xz+d.xz*start,deck);
  var next = placeAt(origin.xz+d.xz*ahead,deck);
  var trans = 1.;
  var mean = 0.;
  var cursor = start;
  var begin = start;
  var idle = 9;
  var first = 1e3;
  var sum = vec3f(0.);
  for (var i=0; *used<44 && cursor<finish; i++) {
    *used += 1;
    if (cursor>=ahead) {
      here=next;
      begin=ahead;
      ahead=(ahead+.25)*grow*grow*grow-.25;
      next=placeAt(origin.xz+d.xz*ahead,deck);
    }
    var walk = min(finish-cursor,(cursor+.25)*(grow-1.));
    let nearStep = .07+.035*cursor;
    let close = idle<3 && i<32;
    if (close) { walk=min(walk,nearStep); }
    let t = cursor+walk*mix(shift,.5,.8*smoothstep(4.,14.,cursor));
    if (max(here.cover,next.cover)<=.002) { cursor+=walk; continue; }
    let m = saturate((t-begin)/(ahead-begin));
    let place = Fold(mix(here.cover,next.cover,m),mix(here.wide,next.wide,m),mix(here.fold,next.fold,m));
    let q = vec3f(origin.xz+d.xz*t,y+d.y*t+bend*t*t).xzy;
    let lod = clamp(log2(max(t*.0022,.2*walk)/max(.1,cell)*56.),0.,7.);
    let w = waterOver(place,q.xz,lod,deck);
    if (w<=.01) { cursor+=walk; idle++; continue; }
    if (!close && i<32 && walk>1.3*nearStep) { idle=0; continue; }
    cursor+=walk;
    idle=0;

    let lift = (.34*smoothstep(.3,.7,place.fold.b)+.12*(1.-w))*(1.-full);
    let h = ((q.y-deck.bottom)/deep-lift)/(1.-lift);
    if (h<=0.) { continue; }
    let curl = vec3f(place.fold.r,place.fold.b,place.wide.a)-.5;
    let head = q/size+1.25*curl;
    let broad = q/coarse+1.25*curl;
    var n = sculpt(head,walk,t);
    if (between) { n = mix(n,sculpt(broad,walk,t),deck.part); }
    let lumps = saturate((.55*n.r+.45*n.g-.38)*3.2);
    let crown = mix(.45+.5*lumps,.2+.45*w+.42*lumps,heaps);
    let foot = mix(.22-.2*lumps*w,.42-.18*w-.42*lumps*w,heaps);
    let room = select((.35-h)/max(depth.y,.35-foot),(h-.35)/max(depth.x,crown-.35),h>.35);
    let body = 1.1*w+.05-.45*(1.-w)*heaps-mix(.7,.5,full)*room*room
      -(1.-n.b)*mix(.5*(1.-.5*w),1.15*(1.-.35*w),heaps)+.3*heaps;
    let near = 1.-smoothstep(5.,18.,t);
    let edge = mix(mix(.45,.3,heaps)*(1.-.4*near),mix(.68,.52,heaps),full);
    let rho = smoothstep(-.25*full,edge,body)*smoothstep(0.,mix(.22,.45,full),h)*(1.-smoothstep(mix(.85,.5,full),1.,h));
    if (rho<=.003) { continue; }

    // A continuous deck has an optically thick cap even when the
    // nearest billow is sparse. Preserve the vertical gradient and ease
    // only the fine variations while moving through that cap.
    let cap = max(0.,.96-h);
    let column = mix(rho*max(0.,crown-h),min(.22,.87*cap*cap),full);
    let over = column*deep/max(.3,sun.y);
    let side = waterOver(place,q.xz+sun.xz/max(.22,sun.y)*min(.5*deep,.3*cell),lod,deck);
    let wet = 1.5*thick*(.5*over*w+.35*side*column*deep);
    let ambient = .55+.6*saturate(h)+1.02*full*(1.-smoothstep(.12,.72,h));
    var light = heapLight(air,wet,deck.forward,1.-heaps,ambient,1.3-saturate(h));
    let scatter = surround*(1.-smoothstep(.035,.255,t));
    let foldLight = mix(.42+.66*smoothstep(.28,.72,.6*n.b+.4*n.r),.75,scatter);
    light *= mix(1.,foldLight,.9*heaps*near)*mix(1.,mix(.6,1.,smoothstep(.05,.7,h)),heaps);
    if (near>0.) {
      let scale = vec3f(.7,.84,.7);
      let a = head*scale;
      let level = clamp(log2(max(walk*16.,t*.4)),0.,5.);
      var contrast = billow(a,level).rg-billow(a+sun*(.11*scale),level).rg;
      if (between) {
        let b = broad*scale;
        contrast = mix(contrast,billow(b,level).rg-billow(b+sun*(.11*scale),level).rg,deck.part);
      }
      let sideLight = mix(.5+.65*smoothstep(-.16,.16,dot(contrast,vec2f(.6,.4))),.825,scatter);
      light *= mix(1.,sideLight,near*mix(.4,1.,heaps));
    }
    let share = trans*(1.-exp(-rho*thick*walk));
    sum += share*exp(-t*deck.fade)*light;
    mean += share*t;
    trans -= share;
    if (trans<.97) { first=min(first,t); }
    if (trans<.02) { break; }
  }
  let solid = 1.-trans;
  if (solid<.002) { return emptyColumn(0.); }
  let away = mean/solid;
  return Column(vec4f(sum,1.-solid*exp(-away*deck.fade)),away,first,trans);
}

// A thin distant layer has a finite thickness. Continue the square root
// along its tangent at the crown so the last bank leaves continuously.
fn sheet(origin: vec3f, d: vec3f, a: f32, height: f32, hit: f32, limit: f32, deck: Deck, air: SkyLight,
    second: bool, at: f32, blend: f32, bank: Column) -> Column {
  var part = bank;
  var mark = hit;
  var flat = blend;
  var coverage = 1.;
  if (second) { mark=rising(height-origin.y,d.y,a); }
  else if (origin.y>deck.top && d.y<0.) {
    let penetration = d.y*d.y+4.*a*(height-origin.y);
    let width = 4.*a*(height-deck.bottom);
    if (penetration<width) {
      let visible = smoothstep(-width,width,penetration);
      mark = (-d.y-.5*(penetration+width)/sqrt(width)*(2.-visible))/(2.*a);
      coverage = visible+(1.-visible)*(1.-smoothstep(20.,28.,at));
      flat *= visible/max(1e-5,coverage);
    }
  }
  if (flat>0. && mark>0. && mark<limit) {
    let q = origin.xz+d.xz*mark;
    let lod = clamp(log2(max(.001,mark)*.0022/max(.1,uniforms.cloudCell)*56.),0.,7.);
    let deep = max(.06,.35*(deck.top-deck.bottom));
    let water = middleAt(q,lod,deck);
    let behind = middleAt(q+d.xz*deep*.5/max(.12,abs(d.y)),lod,deck);
    let s = middleAt(q+deck.sunStep*max(deep,.22*uniforms.cloudCell),lod,deck);
    let lit = sheetLight(mix(water,max(water,behind),.5),s,mix(5.5,2.2,deck.heaps),deck.heaps,air,deck,mark);
    part.away = select(mark,mix(part.away,mark,flat),part.light.a<1.);
    part.light = mix(part.light,lit,flat);
  }
  part.light = mix(clearAir,part.light,coverage);
  return part;
}

// Keep the intervals of each layer ordered, then order the layers by
// their weighted mean distances. Crossing a height must never exchange
// two whole lighting solutions at once.
fn allClouds(origin: vec3f, still: vec3f, d: vec3f, limit: f32, shift: f32, air: SkyLight, middle: vec4f) -> Column {
  let low = cloudLight(origin,d,limit,shift,air);
  let standing = uniforms.cloudKind.w>.01;
  if (middle.z<=.01 && !standing) { return low; }
  let a = (1.-d.y*d.y)*uniforms.cloudBend;
  let heaps = smoothstep(.12,.6,middle.w);
  let bottom = middle.x;
  let top = max(middle.y,bottom+max(.3,min(.8,.62*uniforms.cloudCell)*heaps));
  let height = mix(bottom,top,.4);
  let reach = min(limit,240.);
  let hit = crossing(origin.y,d.y,height,a);
  let octave = log2(max(1e-5,uniforms.cloudCell)/.45);
  let whole = floor(octave+.001);
  let fade = select(mix(.012+.2/air.sight,.004,smoothstep(4.,11.,origin.y)),0.,air.orbital);
  let cosine = dot(d,air.sun);
  let forward = min(2.4,.6*lobeOf(cosine,.72)+.4*lobeOf(cosine,-.2));
  let deck = Deck(bottom,top,middle.z,heaps,.5+.24*coverLevel(middle.z),
    .45*exp2(whole)*9.,smoothstep(.1,.9,octave-whole),fade,forward,air.sun.xz/max(.18,air.sun.y));

  var front = low.front;
  var mean = 0.;
  var mid = clearAir;
  if (middle.z>.01 && (low.light.a>.004 || origin.y>bottom)) {
    let forming = smoothstep(.01,.03,middle.z);
    var layer = intervals(origin.y,d.y,a,bottom,top,reach);
    let second = separation(layer);
    if (layer.z<layer.w) {
      layer.y = mix(layer.y,layer.w,smoothstep(.5,1.,layer.y/max(.001,layer.z)));
      layer.z = max(layer.z,min(layer.y,layer.x+20.));
    }
    let broken = (1.-smoothstep(.25,.55,middle.z))*smoothstep(.54,.8,-d.y);
    var used = 0;
    for (var i=0; i<2; i++) {
      let interval = select(layer.xy,layer.zw,i==1);
      if (interval.x>=interval.y || mid.a<.02 || (i==1 && second<=0.)) { break; }
      let flat = mix(smoothstep(16.,28.,interval.x),smoothstep(60.,110.,interval.x),broken);
      var part = emptyColumn(0.);
      if (flat<1.) { part=middleLight(origin,d,interval,&used,shift,deck,air); }
      if (flat>0.) { part=sheet(origin,d,a,height,hit,reach,deck,air,i==1,interval.x,flat,part); }
      var light = mix(clearAir,part.light,forming);
      if (i==1 || origin.y<=bottom) {
        let rim = 4.*uniforms.cloudBend*max(origin.y,0.);
        let horizon = smoothstep(0.,.003,d.y+sqrt(rim/(1.+rim)));
        light = mix(clearAir,light,horizon*select(1.,second,i==1));
      }
      light = mix(light,clearAir,smoothstep(190.,240.,part.away));
      if (light.a<.97) { front=min(front,min(part.front,part.away)); }
      mean += mid.a*(1.-light.a)*part.away;
      mid = vec4f(mid.rgb+mid.a*light.rgb,mid.a*light.a);
    }
  }

  var t = mean/max(1e-4,1.-mid.a);
  // A bank immersed in a tower shares its shade. Isolated heaps and
  // distant clouds keep their own direct and diffuse illumination.
  if (low.light.a<.36 && mid.a<1.) {
    let overlap = min(top,uniforms.cloudBody.y)-max(bottom,uniforms.cloudBody.x);
    let inside = smoothstep(0.,.12,overlap)*smoothstep(.64,.96,1.-low.light.a)*max(0.,1.-2.*max(low.away,t));
    let local = low.light.rgb*((1.-mid.a)/(1.-low.light.a));
    mid = vec4f(mix(mid.rgb,min(mid.rgb,local),inside),mid.a);
  }
  if (standing) {
    let side = select(height-origin.y,origin.y-height,d.y<0.);
    let inside = abs(origin.y-height)<.22;
    let valid = hit>=0. && hit<=reach;
    let wave = select(0.,smoothstep(-.22,.22,side),valid || inside);
    let plate = select(0.,hit,valid && !(side<0. && inside));
    let share = (1.-smoothstep(18.,40.,plate))*(1.-smoothstep(.1,1.4,origin.y-height));
    if (wave>0. && share>0.) {
      let p = still.xz+d.xz*plate;
      let w = lensAt(p);
      let column = w*share*(.86+.14*sin(26.*w+2.));
      let lens = sheetLight(column,lensAt(p+deck.sunStep*1.1),5.*wave,.6,air,deck,plate);
      let opaque = 1.-lens.a;
      let behind = lens.a*(1.-mid.a);
      if (opaque>.03) { front=min(front,plate); }
      t = (plate*opaque+t*behind)/max(1e-4,opaque+behind);
      mid = vec4f(lens.rgb+lens.a*mid.rgb,lens.a*mid.a);
    }
  }
  let over = smoothstep(-.12,.12,low.away-t);
  let throughMid = mix(1.,mid.a,over);
  let throughLow = mix(low.light.a,1.,over);
  let first = (1.-low.light.a)*throughMid;
  let second = (1.-mid.a)*throughLow;
  let away = (low.away*first+t*second)/max(1e-4,first+second);
  let light = vec4f(low.light.rgb*throughMid+mid.rgb*throughLow,mid.a*low.light.a);
  return Column(light,away,front,low.gap*mid.a);
}
`
