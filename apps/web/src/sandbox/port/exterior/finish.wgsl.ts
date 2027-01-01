import { layers as L, metresPerTile, slopeRange } from '../../light/substance.ts'
import { inverseResponse } from '../../light/response.wgsl.ts'
import { heatedFloorKind } from '../../light/shelter.wgsl.ts'
import { lettering } from '../../light/ink.wgsl.ts'
import { windows } from './glass.wgsl.ts'

const list = (n: readonly number[]) => n.map((v) => v.toFixed(3)).join(',')

/** Pay for the textures belonging to the visible surface. A shape whose
 * paint is specified by stock number never needs the sheet underneath it. */
export const finishes = /* wgsl */ `
var sheet: texture_2d<f32>;
var sheetSampler: sampler;
#ifndef INSPECTION
var grainMap: texture_2d_array<f32>;
var grainMapSampler: sampler;
var finishMap: texture_2d_array<f32>;
var finishMapSampler: sampler;
#endif
${lettering}
${windows}

${inverseResponse}

fn vehicle(paint: vec3f, n: vec3f, uv: vec2f, width: vec2f, eye: vec3f) -> Finish {
  let bandId = -uv.y-4.;
  let coating = floor(.5*bandId+.025);
  // Authored windows reserve eight narrow UV ranges. A single opaque
  // draw supplies the seal, seat silhouettes and glass response to the
  // existing lighting pass. No CPU copies of moving window triangles.
  let window = abs(uv.x)>.25 && abs(uv.x)<.5 && uv.y< -9.95 && uv.y> -11.03;
  let pane = (fract((abs(uv.x)-.25)*32.)-.0625)/.875;
  let q = vec2f(select((abs(uv.x)-.018)/.192,pane,window),bandId-2.*coating);
  let edge = min(q,1.-q);
  let seam = min(edge.x,edge.y);
  let px = length(width*vec2f(select(1./.192,32./.875,window),1.));
  var s = surface(paint,n);
  if (coating==1.) { s.metal = .9; }
  if (coating==3. || coating==8.) {
    s.base = vec3f(.012,.016,.018);
    s.kind = 2.;
    s.rough = .035;
    // The cabin is lit through the glass. At night the street lamps
    // remain exposed independently of the dimming daylight inside.
    let cabin = .033+.967*smoothstep(-.065,.18,uniforms.sun.y);
    s.light = vec3f(.02,.024,.026)*smoothstep(.1,.6,q.y)*cabin;
    if (window) {
      let detail = 1.-smoothstep(.021,.13,px);
      let seal = smoothstep(.005,.024+px,seam);
      let facing = saturate(dot(n,eye));
      // Restrict the extra interior contrast to readable views. The
      // coarse pane retains its integrated tint and specular highlight.
      var view = 1.;
      if (detail > 0.) {
        // A side light looks past a single backrest. On a screen there
        // are two. Translate the pair together under parallax without
        // wrapping another seat around the edge of the glass.
        let flank = uv.x<0.;
        let offset = q.x-.5+dot(eye,cross(n,vec3f(0.,1.,0.)))*.28;
        let x = select(2.*abs(abs(offset)-.235),abs(offset),flank);
        let y = q.y+.13*eye.y;
        let blur = .023+1.32*px;
        let head = length(max(vec2f(x,abs(y-.544))-vec2f(.086,.054),vec2f(0.)))-.067;
        let shoulder = length(max(vec2f(x-.135,.817-y),vec2f(0.)))-.138;
        let seat = 1.-smoothstep(-blur,blur,min(head,shoulder));
        view -= .56*seat*detail*facing*smoothstep(.27,.48,y);
      }
      let sky = .3+.7*smoothstep(.05,.87,q.y);
      s.base = vec3f(.016,.024,.028)*mix(.64,view,sky);
      s.light = vec3f(.027,.036,.041)*sky*view*seal*cabin;
      s.rough = mix(.64,.058,seal);
      return s;
    }
    if (smoothstep(.012,.02+px,seam)<.5) {
      s.kind = 1.;
      s.rough = .7;
      s.base = vec3f(.015);
    }
  } else if (coating<2.5) {
    s.base *= 1.-.6*(1.-smoothstep(.004,.008+px,seam))*(1.-smoothstep(.02,.09,px));
  } else {
    var response = vec2f(0.);
#ifdef MOTOR_TRACTION
    let motor = fragmentInputs.motorLights;
    response = vec2f(motor.x,motor.y-2.*floor(motor.y*.5+.25));
#endif
    var lamp = vec3f(1.116,.512,.143);
    if (coating==5.) { lamp = vec3f(.486,.814,.927); }
    if (coating==6.) { lamp = vec3f(1.079,.141,.051)*(.34+1.19*response.y); }
    if (coating==7.) {
      let period = fract(uniforms.portTime*.941+q.x*.534)-.5;
      lamp *= .25+.75*exp(-91.*period*period);
    }
    if (coating>=9.) { lamp *= .11+1.34*max(0.,sign(fragmentInputs.local.x)*response.x); }
    let sector = 1.-smoothstep(.36,.49+px*7.,abs(fract(q.x*12.)-.5));
    let strip = .74+.24*(.5-.5*cos(6.283*q.y));
    s.light = adopted(lamp*strip*(.827+.16*sector)*(.76+.24*smoothstep(.003,.011+px,seam)))*2.5;
  }
  return s;
}

fn plane(p: vec3f, axis: i32) -> vec2f {
  if (axis==0) { return p.zy; }
  if (axis==1) { return p.xz; }
  return p.xy;
}

fn detail(eye: vec3f, n: vec3f, panel: vec4f, dx: vec3f, dy: vec3f,
          sx: vec3f, sy: vec3f, ux: vec2f, uy: vec2f) -> Finish {
  let uv = fragmentInputs.uv;
  let p = fragmentInputs.local;
  let site = fragmentInputs.site;
  let body = normalize(fragmentInputs.body);
  let w = abs(body);
  let axis = select(select(2,1,w.y>w.z),0,w.x>w.y && w.x>w.z);
  let at = plane(p,axis);
  let mx = plane(dx,axis);
  let my = plane(dy,axis);
  let mm = max(vec2f(.00001),abs(mx)+abs(my));
  let wide = max(.00001,.5*(length(dx)+length(dy)));
  let close = 1.-smoothstep(.06,.46,wide);
  let paint = pow(max(fragmentInputs.paint,vec3f(0.)),vec3f(2.2));
  var s = surface(paint,n);
  let stock = i32(floor(panel.z+.5));
  var layer = ${L.enamel};
  var scale = 1.;
  var strength = 1.;
  var rough = -1.;
  var wear = 0.;
  var bump = vec2f(0.);
  var clad = false;
  var sheetPitch = 0.;
  let du = abs(ux)+abs(uy);
  let paved = stock>=76 && stock<=79;
  let heated = panel.x<-.5;
  let slots = stock==79 && panel.w<.45;
#ifdef PORT_FACE
  if (stock>=64) {
    strength = .41;
    scale = .44;
    rough = panel.w;
    if (stock>=80) {
      let span = vec2f(.987,.958)/.76*vec2f(4.,8.)/vec2f(2.,8.);
      let card = vec2f(f32(stock%2),f32((stock-80)/2))+(uv*vec2f(4.,8.)-.12)/.76*vec2f(.987,.958)+vec2f(.0065,.021);
      let label = readPrint(legendMap,legendFar,legendFarSampler,uniforms.legendGrid,uniforms.legendPlace,
                            vec2f(1024.),card/vec2f(2.,8.),ux*span,uy*span);
      s.base = label.rgb/max(label.a,.01);
      s.light = s.base*panel.w*1.5;
      rough = .42;
      strength = .17;
    } else if (stock==65 || stock==66) {
      layer = ${L.steel};
      s.metal = select(.85,.95,stock==66);
      scale = select(.52,.31,stock==66);
      strength = select(.42,.23,stock==66);
    } else if (stock==67 || stock==73) {
      layer = ${L.rubber};
      scale = select(.34,.17,stock==73);
      strength = .66;
    } else if (stock==70) {
      s.light = paint*4.1;
      s.base *= .19;
      strength = .04;
    } else if (stock==71 || stock==75) {
      s.kind = 2.;
      s.rough = rough;
      s.base *= select(.65,.27,stock==75);
      return s;
    } else if (stock==74) {
      layer = ${L.concrete};
      scale = .86;
      strength = .96;
    } else if (paved) {
      layer = select(select(${L.concrete},${L.steel},slots),${L.asphalt},stock<=77);
      scale = select(select(.72,.39,slots),.88,stock<=77);
      strength = select(select(.91,.29,stock==79),select(.94,.36,stock==77),stock<=77);
      s.metal = select(0.,.76,stock==79);
    } else {
      strength = select(select(.41,.58,stock==68),.32,stock==64);
    }
    clad = uv.y>4. && uv.y<7. && uv.x<-.5;
  } else
#endif
  if (uv.x<-.5) {
    let code = i32(floor(-uv.x-.5));
    if (code==0) { layer=${L.concrete}; }
    if (code==2 || code==3) {
      layer = ${L.steel};
      s.metal = select(.75,.95,code==3);
      s.base = mix(paint,select(vec3f(.3,.31,.32),vec3f(.68,.69,.7),code==3),select(.35,.6,code==3));
    }
    if (code==4) { layer=${L.rust}; }
    if (code==5) { layer=${L.rubber}; }
    if (code==6) { s.kind=2.; s.base=vec3f(.02,.03,.035); s.rough=.06; return s; }
    clad = code<3 || code>6;
  } else if (uv.y < -3.5 && uv.y > -23.08) {
    s = vehicle(paint,n,uv,du,eye);
    if (s.kind==2.) { return s; }
    let coat = floor((-.5*uv.y-2.)+.025);
    layer = select(select(${L.enamel},${L.rubber},coat==2.),${L.steel},coat==1.);
    scale = .6;
  } else if (uv.y<0.) {
    scale=.5;
    if (uv.y< -2.2) { layer=${L.rubber}; }
    if (uv.y< -3.32 && uv.y> -3.45) { s.light=vec3f(3.,.7,.1); }
    if (uv.y< -2.72 && uv.y> -3.14) {
      s.kind=2.; s.rough=.05; s.base=vec3f(.02,.016,.01); s.metal=.4; return s;
    }
  } else {
    let grid = vec2f(4.,8.);
    let sheetUV = uv*grid;
    let id = i32(floor(sheetUV.x)+4.*floor(sheetUV.y));
    let unit = baySize(id);
    if (unit.x>0.) {
#ifdef PANES
      let pixel = vec2f(length(vec2f(ux.x,uy.x)),length(vec2f(ux.y,uy.y)))*grid;
      if (min(fragmentInputs.paneFace.y,fragmentInputs.paneFace.z)>.001) {
        return glass(fract(sheetUV),max(fragmentInputs.paneFace.yz,vec2f(.16)),unit,pixel,eye,n,paint);
      }
#endif
      s.base=vec3f(.02,.025,.027); s.rough=.09; s.kind=2.; return s;
    }
    let c = textureSampleGrad(sheet,sheetSampler,uv,ux,uy).rgb*fragmentInputs.paint;
    let coat = readPrint(inkMap,inkFar,inkFarSampler,uniforms.inkGrid,uniforms.inkPlace,
                         uniforms.inkScale,uv,ux,uy);
    s.base = pow(max(vec3f(0.),c),vec3f(2.2))*(1.-coat.a)+coat.rgb;
    if (id==12 || id>=30) { s.light=adopted(c)*5.; s.base=vec3f(.3); }
    if (id==28 || id==29 || id==9) { layer=${L.steel}; s.metal=.7; }
    if (id==23 || id==24 || id==10) { layer=${L.tread}; scale=1.4; }
    if (id==13 || id==6 || id==7) {
      let pigment = dot(s.base,vec3f(.3,.6,.1));
      s.base *= select(.6,mix(1.,.44,smoothstep(.2,.65,pigment)),pigment>.2);
      wear = .22;
    }
    if (id==21 || id==22 || id==25 || id==26) { s.light=s.base*step(.66,max(c.r,c.g))*.35; }
    if (id==1 || id==4 || id==14) { sheetPitch=.28; }
    if (id==5 || id==2) { sheetPitch=.45; }
    if (id==8) { sheetPitch=.11; }
    clad = sheetPitch>0. || id==16 || id==17 || id==20;
  }

  // Every physical substrate has a metrically mipmapped grain and slope.
  // No material sampling in the skyline program or on a pane of glass.
  let metres = array<f32,8>(${list(metresPerTile)});
  let relief = array<f32,8>(${list(slopeRange)});
  let k = 1./(metres[layer]*scale);
  let d = at*k;
#ifdef INSPECTION
  // The standalone camera does not build a planet-sized surface library.
  // The same substrate lengths control its close-up rolled and pitted finish.
  let rolled = noise(d*vec2f(74.,6.))-.5;
  let etch = noise(d*41.+.37*rolled)-.5;
  let wideGrain = noise(d*3.7);
  let grade = 1.-smoothstep(.014,.055,wide*k);
  let fleck = (.36*rolled+.43*etch)*grade + .27*(wideGrain-.5);
  let grain = vec4f(vec3f(.5+.43*fleck),.5+fleck);
  let polish = select(.69,.34,layer==${L.enamel} || layer==${L.steel});
  let skin = vec4f(.5+.43*rolled*grade,.5+.36*etch*grade,polish+.28*fleck,s.metal);
#else
  let grain = textureSampleGrad(grainMap,grainMapSampler,d,layer,mx*k,my*k);
  let skin = textureSampleGrad(finishMap,finishMapSampler,d,layer,mx*k,my*k);
#endif
  let blend = noise(d*.067+3.);
  let tint = grain.rgb*(1.72+.56*blend);
  s.base *= mix(vec3f(1.),tint,strength);
  s.metal = saturate(s.metal*mix(1.,skin.a,.6)+(1.-s.metal)*skin.a*.6*select(0.,1.,layer<=1));
  if (rough>=0.) {
    s.rough = rough+.4*strength*(skin.b-.5);
  } else {
    s.rough = select(skin.b,.36+.62*skin.b,layer==${L.enamel} && scale>.99)+wear;
  }
  bump += strength*relief[layer]*(skin.rg*2.-1.)*close;
  s.sky *= mix(1.,.72+.28*smoothstep(.1,.6,grain.a),strength);

  // Joints, exposed ribs, rain streaks and rows of fasteners all use
  // object metres. Wider pixels see the integrated width of each repeat.
  if (clad && wide<1.24) {
    let roof = axis==1;
    let pitch = select(select(vec2f(1.21,3.52),vec2f(2.43,3.64),roof),vec2f(sheetPitch,2.72),sheetPitch>0.);
    let seam = seams(at/pitch,vec2f(.007,.012)/pitch,mm/pitch);
    let drip = noise(at*vec2f(4.1,.24)+blend*.53)-.5;
    let bolt = rect((fract(at/vec2f(.62,.92))-.5)*vec2f(.62,.92),vec2f(.012),mm);
    let detailWeight = 1.-smoothstep(.17,1.24,wide);
    s.base *= 1.+detailWeight*(.128*drip-.42*seam-.26*bolt);
    s.sky *= 1.-detailWeight*(.31*seam+.15*bolt);
    s.rough += detailWeight*(.061*drip-.17*bolt);
    if (sheetPitch>0.) {
      let ridge = fract(at.x/sheetPitch);
      let face = smoothstep(.08,.2,ridge)-smoothstep(.5,.62,ridge);
      let slope = line(ridge-.14,.06,mm.x/sheetPitch)-line(ridge-.56,.06,mm.x/sheetPitch);
      let sharp = 1.-smoothstep(.12,.52,mm.x/sheetPitch);
      s.sky *= 1.-.35*(1.-face)*sharp;
      bump.x -= 1.26*slope*sharp;
    }
  }
  if (paved && axis==1 && wide<1.) {
    let tire = noise(at*vec2f(.63,17.6)+blend)-.5;
    let chips = smoothstep(.64,.86,.55*grain.a+.35*(tire+.5)+.1*blend);
    let tracks = select(.18,.63,stock==76 && panel.w<.7);
    s.base *= 1.+close*(tracks*tire-select(0.,.68*chips,stock==77));
    s.rough += .17*tire*close;
    if (stock==79 && wide<.06) {
      let studs = fract(at/.08)-.5;
      let r = select(length(studs),abs(studs.x),slots);
      let profile = line(r-.164,.06,wide/.08)*(1.-smoothstep(.006,.044,wide));
      bump += studs*profile*select(3.,-3.,slots);
      s.base *= 1.+profile*select(.41,-.83,slots);
    }
  }
  let elevation = body.y;
  let vertical = 1.-abs(elevation);
  let bed = smoothstep(.34,.82,noise(site.xz*.116+vec2f(.031,.074)*site.y)+.38*(grain.a-.5));
  let ground = 1.-smoothstep(.1,2.6,site.y);
  var mineral = vec4f(.291,.253,.19,.18);
  if (uniforms.portClimate==1.) { mineral=vec4f(.596,.718,.893,.62); }
  if (uniforms.portClimate==2.) { mineral=vec4f(.405,.161,.041,.317); }
  var film = mineral.a*(.14+.86*bed)*(.43*smoothstep(.21,.96,elevation)+.28*vertical*ground+.082*vertical);
  film *= mix(.45,1.,strength)*select(1.,.042,heated || dot(s.light,s.light)>.01);
  s.base = mix(s.base,mineral.rgb,film*select(.6,1.,uniforms.portClimate==1.));
  s.rough = mix(s.rough,.87,film);
  s.metal *= 1.-film;
  if (heated) { s.kind=${heatedFloorKind}.; }

  // Preserve the slope across a transformed or non-uniformly scaled copy.
  let x = cross(sy,n);
  let y = cross(n,sx);
  let area = dot(sx,x);
  if (abs(area)>1e-12) {
    let grad = (x*dot(bump,mx)+y*dot(bump,my))/area;
    s.normal = normalize(n+grad*min(1.,1.2/max(.00001,length(grad))));
  }
  return s;
}
`
