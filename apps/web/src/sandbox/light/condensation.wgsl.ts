// Water in the pores changes the diffuse response. Water on paint and
// hardware runs in threads and beads. Own the complete wet response here
// so the same receiver behaves identically in a ship camera and a zoom.
export const condensation = /* wgsl */ `
// A wall sheds water even when it borders a taller surveyed cell. Account
// for the upward slope of the receiver and the footprint of the roof map.
fn rained(site: vec3f, n: vec3f) -> f32 {
  let size = vec2f(textureDimensions(roof));
  if (size.x<3. || size.y<3.) { return 1.; }
  let cell = uniforms.plan.zw/size;
  let side = length(n.xz);
  var at = site.xz;
  if (side>.05) { at += n.xz/side*(min(1.,side*1.5)*(.35+.6*max(cell.x,cell.y))+1.6*max(0.,-n.y)); }
  let climb = -n.xz/max(n.y,.3);
  let q = (at-uniforms.plan.xy)/cell;
  let i = floor(q);
  if (any(i<vec2f(1.)) || any(i>=size-2.)) { return 1.; }
  let a = roofSpread(q.x-i.x);
  let b = roofSpread(q.y-i.y);
  let loose = .35*length(climb)*max(cell.x,cell.y);
  var s = 0.;
  for (var y=0;y<3;y++) {
    for (var x=0;x<3;x++) {
      let d = (i+vec2f(f32(x),f32(y))-.5-q)*cell;
      let over = textureLoad(roof,vec2i(i)+vec2i(x-1,y-1),0).r-site.y-max(0.,dot(climb,d));
      s += a[x]*b[y]*(1.-smoothstep(.25+loose,.9+2.*loose,over));
    }
  }
  return s;
}

fn rings(p: vec2f, t: f32, amount: f32, weights: vec3f) -> vec2f {
  var sum = vec2f(0.);
  for (var k=0; k<3; k++) {
    if (weights[k]<=0.) { break; }
    let q = p*(2.6+f32(k)*1.1)+f32(k)*7.7;
    let c = floor(q);
    let h = hash(c+.5);
    let beat = t*(1.1+.5*h)+h*9.;
    if (hash(c+floor(beat)*3.1)>amount) { continue; }
    let centre = .25+.5*vec2f(hash(c+floor(beat)*1.7),hash(c+floor(beat)*2.3+4.));
    let d = fract(q)-centre;
    let r = length(d);
    let age = fract(beat);
    let edge = min(1.,4.*(.5-max(abs(fract(q.x)-.5),abs(fract(q.y)-.5))));
    let w = sin(clamp((r-age*.52)*46.,-6.283,3.1416))*(1.-age)*(1.-age)*edge;
    sum += weights[k]*d/max(r,.02)*w;
  }
  return sum;
}

fn beads(at: vec3f, g: vec3f, size: f32, amount: f32) -> vec4f {
  let q = at/size;
  let c = floor(q);
  let a = hash(c.xy+c.z*17.31);
  let b = hash(c.yz+c.x*9.73+3.);
  if (fract(a*7.7+b*3.1)>amount) { return vec4f(0.); }
  let d = hash(c.zx+c.y*13.57+7.);
  var off = q-c-.5-.36*(vec3f(a,b,d)-.5);
  let h = dot(off,g);
  let radius = (.12+.2*fract(d*5.3))*sqrt(max(0.,1.-h*h/.0484));
  if (radius<.02) { return vec4f(0.); }
  off -= g*h;
  let t = length(off)/radius;
  if (t>=1.) { return vec4f(0.); }
  return vec4f(off/radius,sqrt(1.-t*t));
}

fn rivulet(lane: f32, along: f32, size: f32, amount: f32) -> vec2f {
  let q = lane/size;
  let id = floor(q);
  let own = hash(vec2f(id,size*91.));
  let way = along/size;
  let middle = .5+.5*(smoothed(vec2f(way*.33,id*7.31))-.5)+.12*(smoothed(vec2f(way*1.3,id*5.7+40.))-.5);
  let wide = mix(.05,.15,smoothed(vec2f(way*.5-uniforms.fall.w*.6,id*3.7+80.)));
  let x = (q-id-middle)/wide;
  if (abs(x)>=1.) { return vec2f(0.); }
  let present = smoothstep(.5,.6,own*.55+.45*smoothed(vec2f(way*.08+own*40.,id*5.1))+.3*(amount-.5));
  return vec2f(1.-x*x,x*(1.-x*x)*2.)*present;
}
fn rivulets(lane: f32, along: f32, px: f32, amount: f32) -> vec2f {
  var sum = rivulet(lane,along,.17,amount)*(1.-smoothstep(.01,.024,px));
  if (px<.009) { sum+=rivulet(lane+.37,along,.062,amount)*(1.-sum.x)*(1.-smoothstep(.004,.009,px)); }
  return sum;
}

// Keep the wet film and any standing water distinct. Soil and leaf shaders
// can take ownership of part or all of the film, never the puddle response.
fn wetSurface(surface: Surface, at: vec3f, site: vec3f, axes: mat3x3f, n: vec3f, g: vec3f,
    ship: bool, deiced: bool, reach: f32, wet: f32, receiver: i32, washed: bool, above: f32,
    px: f32, distanceM: f32) -> Surface {
  var s = surface;
  let rain = uniforms.fall.y;
  let time = uniforms.fall.w;
  let owned = select(select(min(1.,f32(receiver)/63.),f32(-receiver)/127.,receiver<0),0.,washed);
  var pool = 0.;
  if (owned<1.) {
    let level = smoothstep(.9,.985,n.y);
    let coarse = value(at.xz*.071)*.6+value(at.xz*.23)*.28+value(at.xz*.9)*.12;
    let fine = value(at.xz*3.1+at.y*2.)*.6+value(at.xz*11.)*.4;
    let dry = .55*coarse+.45*fine;
    var damp = saturate(wet*1.75-dry*.75)*reach;
    if (washed) { damp = max(damp,1.-smoothstep(.45,1.,above/uniforms.tide.y+.5*(coarse-.5)+.25*(fine-.5))); }
    let steep = 1.-smoothstep(.35,.8,g.y);
    var across = 0.;
    if (steep>0.) {
      across = dot(at.xz,normalize(vec2f(-g.z,g.x)+1e-4));
      if (!ship) {
        let runs = smoothed(vec2f(across*1.7,at.y*.11))*.5+smoothed(vec2f(across*7.,at.y*.31+3.))*.5;
        damp *= mix(1.,smoothstep(.28,.58,runs),steep*.8*(1.-.65*smoothstep(0.,6.,rain)));
      }
    }

    let porous = select(smoothstep(mix(.4,.66,steep),mix(.82,.95,steep),s.rough)*(1.-s.metal),0.,ship);
    let sealed = 1.-porous;
    let slide = length(g.xz);
    let stain = smoothstep(.35,.75,coarse+.3*(fine-.5));
    var run = .5;
    if (sealed>.01 && slide>.05) {
      // Keep lanes in object axes. Following the changing per-pixel slope
      // would bend them into rings on a curved hull.
      let seen = smoothstep(.12,.4,slide)*(1.-smoothstep(.02,.06,px));
      var trails = vec3f(0.);
      if (px<.024 && seen>0.) {
        let turned = smoothstep(.62,.78,abs(g.x)/slide);
        let along = -at.y+.25*(at.x+at.z)*(1.-slide);
        if (turned<1.) { trails += vec3f(rivulets(at.x,along,px,damp)*(1.-turned),0.); }
        if (turned>0.) { trails += vec3f(rivulets(at.z,along,px,damp)*turned,0.).xzy; }
      }
      run = mix(.5,max(trails.x,.4*stain),seen);
      damp *= mix(1.,run,sealed*(1.-smoothstep(.5,.95,wet)));
      if (px<.024 && seen>0.) {
        s.n = normalize(s.n+(vec3f(trails.y,0.,trails.z)*axes)*.55*seen*sealed*min(1.,damp*2.));
      }
    }
    let grey = dot(s.albedo,vec3f(.3,.6,.1));
    let soaked = mix(vec3f(grey),s.albedo,1.18)*mix(vec3f(.86),uniforms.liquid.rgb,porous);
    s.albedo = mix(s.albedo,max(soaked,vec3f(0.)),damp);
    s.albedo *= 1.-(.22+.26*run)*damp*sealed*(1.-s.metal);
    let sheen = mix(min(s.rough,uniforms.liquid.a*mix(1.5,.35,run)),mix(.62,.36,stain),porous);
    s.rough = mix(s.rough,min(s.rough,select(sheen,max(sheen,.52),s.kind==3)),damp);

    if (sealed>.3 && s.kind!=3 && px<.012) {
      let many = .95*sealed*min(1.,damp*2.5)*(1.-.6*run);
      for (var i=0; i<3; i++) {
        let size = array(.045f,.029f,.017f)[i];
        let seen = 1.-smoothstep(.1,.26,px/size);
        if (seen<=0.) { break; }
        let drop = beads(at+f32(i)*3.7,g,size,many);
        if (drop.w<=0.) { continue; }
        s.n = normalize(s.n+(drop.xyz*axes)*.85*seen);
        s.rough = mix(s.rough,.04,seen);
        s.albedo *= mix(1.,.62+.5*drop.w,seen*(1.-s.metal));
      }
    }
    if (level<.5 && rain>0. && px<.02) {
      let lane = across*23.+1.3*(smoothed(vec2f(across*3.,at.y*.9))-.5);
      let flow = vec2f(lane,at.y*.35+time*1.3);
      let thread = smoothstep(.56,.72,value(flow))*(1.-smoothstep(.004,.02,px));
      s.rough = mix(s.rough,.05,thread*damp*.8);
      let side = normalize(vec3f(-g.z,0.,g.x)+1e-5);
      let tilt = value(flow+vec2f(.35,0.))-value(flow-vec2f(.35,0.));
      s.n = normalize(s.n+(side*axes)*tilt*1.1*thread*damp);
    }
    if (!ship && (s.kind==1 || deiced) && level>0. && wet>=.05) {
      let low = 1.-(smoothed(at.xz*.083)*.5+smoothed(at.xz*.31+5.)*.3+smoothed(at.xz*1.3)*.13+fine*.07);
      let plot = (site.xz-uniforms.plan.xy)/uniforms.plan.zw;
      let size = textureDimensions(roof);
      let built = size.x>1u && all(plot>vec2f(0.)) && all(plot<vec2f(1.)) &&
        textureLoad(roof,vec2i(plot*vec2f(size)),0).r > -40.;
      let fill = mix(.95,select(.69,.565,built),smoothstep(.12,.95,wet));
      pool = smoothstep(fill,fill+.045,low)*level*reach*(1.-owned);
    }
  }
  if (owned>0.) {
    var color = surface.albedo;
    var finish = surface.rough;
    if (receiver<0) {
      let up = saturate(.25+.75*n.y);
      let drops = reach*(.58*uniforms.fall.x+.42*smoothstep(0.,5.,rain))*(.72+.28*up);
      color *= mix(vec3f(1.),vec3f(.59,.65,.58),drops);
      let wax = clamp(.625-.085*up+.16*(finish-.58),.54,.625);
      finish = mix(finish,wax,drops);
    } else if (receiver>63) {
      pool = f32(receiver-63)/63.*reach*smoothstep(.67,.98,n.y);
    }
    s.albedo = mix(s.albedo,color,owned);
    s.rough = mix(s.rough,finish,owned);
    s.n = select(normalize(mix(s.n,surface.n,owned)),surface.n,owned>=1.);
  }
  if (pool>0.) {
    let w = at.xz*3.1+time*vec2f(.9,.5);
    let near = 1.-smoothstep(.02,.12,px);
    var flat = vec3f(0.,1.,0.);
    if (near>0.) { flat = normalize(vec3f((smoothed(w)-.5)*.05*near,1.,(smoothed(w+37.)-.5)*.05*near)); }
    var film = .05;
    if (rain>0.) {
      let hit = clamp(rain/14.,.08,1.);
      let drops = vec3f(stays(1.04/2.6,distanceM),stays(1.04/3.7,distanceM),stays(1.04/4.8,distanceM));
      if (drops.x>0.) {
        let r = rings(site.xz,time,hit,drops);
        flat = normalize(flat+vec3f(-r.x*.16,0.,-r.y*.16));
      }
      film += .016*sqrt(hit)*max(0.,1.-dot(drops,drops)/3.);
    }
    s.n = normalize(normalize(mix(n,flat,pool))*rotation(uniforms.toSite));
    s.rough = mix(s.rough,film,pool);
    s.albedo *= mix(1.,.62,pool);
  }
  return s;
}

// Frost is a skin of needles. Grow from seams, and resolve the fern
// normals only while an individual needle can affect the lens.
fn hoarFrost(surface: Surface, at: vec3f, axes: mat3x3f, g: vec3f, px: f32,
    rim: f32, heat: f32, cover: f32) -> Surface {
  var s = surface;
  let w = abs(g);
  let across = w.x>w.y && w.x>w.z;
  let q = select(select(at.xy,at.xz,w.y>w.z),at.zy,across);
  let lod = log2(max(1.,px*1024./.5));
  let fern = textureSampleLevel(frostFern,frostFernSampler,q/.5,lod);
  let rotated = vec2f(.6*q.x-.8*q.y,.8*q.x+.6*q.y)/3.7;
  let zone = textureSampleLevel(frostFern,frostFernSampler,rotated,max(2.,log2(max(1.,px*1024./3.7)))).a*.4+.6*value(q*.9+7.);
  let grown = (1.-heat)*uniforms.chill.x*(.45+.75*smoothstep(.08,.5,rim)+.35*zone+.15*max(0.,g.y));
  let close = 1.-smoothstep(.0012,.005,px);
  let amount = mix(smoothstep(.15,1.,grown),smoothstep(-.25,.25,grown-2.4*(1.-fern.a)),close);
  let k = (1.-cover)*mix(amount*.22,.06*grown+amount*(.06+.6*fern.b),close);
  s.albedo = mix(s.albedo,vec3f(.70,.755,.79),k);
  s.rough = mix(s.rough,mix(.6,mix(.34,.7,fern.b),close),min(1.,amount*.8)*(1.-cover));
  if (close>0.) {
    let tilt = (fern.rg*2.-1.)*.55*amount*(1.-cover)*close;
    let bump = select(select(vec3f(tilt,0.),vec3f(tilt,0.).xzy,w.y>w.z),vec3f(tilt,0.).zyx,across);
    s.n = normalize(s.n-bump*axes);
  }
  s.metal *= 1.-.8*k;
  return s;
}

// Drops freeze where the air stream meets the hull head on.
fn glazeHull(surface: Surface, at: vec3f, axes: mat3x3f, g: vec3f, px: f32, rim: f32) -> Surface {
  var s = surface;
  let head = pow(max(0.,dot(g,uniforms.stream.xyz)),2.2);
  let edge = smoothstep(.06,.5,rim);
  let grown = clamp(uniforms.ice*110.,0.,1.6);
  let a = normalize(uniforms.stream.xyz+1e-4);
  let b = normalize(cross(g,a)+1e-4);
  let q = vec2f(dot(at,a)*mix(.8,2.4,head),dot(at,b)*2.4);
  let grit = grainAt(q,px*2.4);
  let close = 1.-smoothstep(.004,.04,px);
  let body = grown*(1.35*head+.42*edge)-.30-.55*mix(.5,1.-grit.b,close);
  let crust = smoothstep(-.03-px,.10+px,body);
  let glaze = saturate(grown*(.55*head+.35*edge+.22))*(1.-crust);
  let hoar = grown*.10*mix(.5,smoothstep(.45,.75,grit.b),close)*(1.-crust);
  s.albedo = mix(s.albedo*(1.-.12*glaze),vec3f(.62,.68,.72),hoar);
  s.rough = mix(s.rough,.10+.25*grit.b,glaze*.7);
  s.albedo = mix(s.albedo,vec3f(.70,.76,.80)*(.72+.42*grit.b),crust);
  s.rough = mix(s.rough,.52,crust);
  s.metal *= 1.-crust;
  let normal = normalize(axes*s.n)-(a*grit.r+b*grit.g)*(.12*glaze+.45*crust)*close;
  s.n = normalize(normalize(normal)*axes);
  return s;
}
`
