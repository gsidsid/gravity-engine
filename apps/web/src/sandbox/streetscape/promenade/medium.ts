import { localDetail } from './detail'
import { streetFinish, streetSurface, streetVertex } from './finish'

const pavilion = /* wgsl */ `
uniform seconds: f32;
varying layoutCode: vec3f;
varying finish: vec2f;
varying tex: vec2f;
`

export const pavilionVertex = /* wgsl */ `
${streetVertex}
${streetSurface}
${pavilion}
attribute uv: vec2f;
attribute uv2: vec2f;
uniform wind: vec3f;
#ifdef SUMMIT
uniform host: vec3f;
uniform chartEye: vec3f;
#endif

@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  let world = uniforms.world;
  let axes = mat3x3f(world[0].xyz,world[1].xyz,world[2].xyz);
  let seconds = uniforms.seconds;
  let part = input.uv2.y;
  let uv = input.uv;
  var at = input.position;
  var n = input.normal;
  if (part>19.5) {
    let serving = part<29.5;
    let head = select(vec3f(-7.196,1.427,2.146),vec3f(-8.441,1.842,-.058),serving);
    let upper = smoothstep(head.y-.148,head.y-.1,at.y);
    let a = upper*select(.059*cos(seconds*.997),.193*sin(seconds*.733)+.14*cos(seconds*1.431),serving);
    let c = cos(a);
    let s = sin(a);
    let m = mat2x2f(c,-s,s,c);
    at = vec3f(head.xz+m*(at.xz-head.xz),at.y).xzy;
    n = vec3f(m*n.xz,n.y).xzy;
    let shift = smoothstep(head.y-.731,head.y-.129,at.y);
    at.x += .0073*shift*sin(seconds*1.3);
    at.y += .0048*shift*cos(seconds*1.911);
    if (serving) {
      // Reach across the grate with the free hand, through the forearm
      // so the cuff and glove move as one piece.
      let reach = smoothstep(-8.392,-8.053,at.x)*(1.-smoothstep(1.39,1.53,at.y));
      let hand = smoothstep(.018,.129,at.z);
      let lift = .5+.5*cos(.766*seconds+1.93);
      at.y += reach*hand*.023*lift;
      at.x -= reach*hand*.018*lift;
    }
  }
  let wave = seconds*1.61+dot(at.xz,vec2f(.31,.44));
  if (part==9.) {
    let fringe = sin(31.*uv.x+seconds*4.7)+.42*sin(91.*uv.x-seconds*6.141);
    at.x += .0081*(fringe+sin(47.*at.y+seconds*14.1+at.z*31.))*uv.y;
    at.z += .008*uv.y*fringe;
  }
  if (part==5. || part==15.) {
    let gust = .341+.264*sin(wave)+.114*sin(wave*3.1+at.y);
    let flutter = .017*sin(wave*4.861+at.y*16.1+at.x*6.2);
    let flow = uniforms.wind*axes;
    at += select(1.,.51,part==15.)*uv.y*(gust*flow*.00317+vec3f(flutter,flutter*.317,0.));
  }
  if (part==6.) {
    at.y += .009*sin(wave)*sin(3.1416*uv.x)*sin(3.1416*uv.y);
  }
  let eye = uniforms.cameraPosition-world[3].xyz-axes*at;
  var room = select(0.,1.,input.uv2.x<0.);
#ifdef SUMMIT
  if (distance(uniforms.host,uniforms.chartEye+world[3].xyz-uniforms.cameraPosition)<1.) {
    room = -1.;
  }
#endif
  vertexOutputs.position = uniforms.viewProjection*vec4f(-eye,0.)+uniforms.projection[3];
  vertexOutputs.n = axes*n;
  vertexOutputs.eye = eye;
  vertexOutputs.at = at;
  vertexOutputs.mark = input.color;
  vertexOutputs.layoutCode = vec3f(world[0].x,room,world[2].x);
  vertexOutputs.finish = vec2f(abs(input.uv2.x),part);
  vertexOutputs.tex = uv;
}
`

const lighting = /* wgsl */ `
fn lamp(p: vec3f, n: vec3f, r: vec3f, q: vec3f, rough: f32) -> vec3f {
  let d = q-p;
  let d2 = dot(d,d);
  let l = d*inverseSqrt(max(.001,d2));
  let side = saturate(dot(l,n));
  let cone = smoothstep(-.33,.68,l.y);
  let shine = pow(saturate(dot(l,r)),23./(rough+.19));
  return vec3f(1.,.731,.434)*cone*(.039+.539*side+.31*shine)/(.194+d2);
}
fn local(v: vec3f) -> vec3f {
  let a = fragmentInputs.layoutCode;
  return vec3f(v.x*a.x-v.z*a.z,v.y,v.x*a.z+v.z*a.x);
}
fn chart(v: vec3f) -> vec3f {
  let a = fragmentInputs.layoutCode;
  return vec3f(v.x*a.x+v.z*a.z,v.y,v.z*a.x-v.x*a.z);
}
fn mirror(r: vec3f, p: vec3f, day: f32) -> vec3f {
  let sky = smoothstep(-.213,.093,r.y);
  let zenith = mix(uniforms.mist,vec3f(.311,.475,.692),smoothstep(.09,.832,r.y));
  var light = mix(vec3f(.238,.207,.171),zenith,sky);
  let view = p.xz+r.xz*(3.28-p.y)/max(.05,r.y);
  let delta = abs(view-vec2f(-6.18,0.))/vec2f(3.44,4.127);
  let shade = 1.-smoothstep(.87,1.114,max(delta.x,delta.y));
  light = mix(light,vec3f(.404,.337,.239),shade*step(0.,r.y)*step(p.y,3.28));
  return light*light*(.23+.77*day);
}
`

export const pavilionFragment = /* wgsl */ `
${streetFinish}
${pavilion}
${localDetail}
${lighting}

// Compute derivatives before entering material-specific control flow. Only
// the selected finish fetches its filtered pigment and relief textures.
struct Pattern { uv: vec2f, dx: vec2f, dy: vec2f }
fn pattern(uv: vec2f) -> Pattern {
  return Pattern(uv,dpdx(uv),dpdy(uv));
}
fn ash(p: Pattern) -> f32 {
  return textureSampleGrad(timber,timberSampler,p.uv,p.dx,p.dy).r;
}
fn stoneSample(p: Pattern) -> vec3f {
  return textureSampleGrad(mineral,mineralSampler,p.uv,p.dx,p.dy).rgb;
}

@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let at = input.at;
  let tex = input.tex;
  let room = input.layoutCode.y;
  let sun = uniforms.sun;
  let seconds = uniforms.seconds;
  let P = uniforms.chartEye-input.eye;
  let range = length(input.eye);
  let day = smoothstep(-.091,.197,sun.y);
  let V = input.eye/max(.01,range);
  var N = normalize(input.n);
  var F = normalize(cross(dpdx(input.eye),dpdy(input.eye)));
  if (dot(V,N)<0.) { N = -N; }
  if (dot(V,F)<0.) { F = -F; }
  var tag = i32(input.finish.y+.5);
  if (tag>19) {
    tag -= select(30,20,tag<30);
    if (tag==5) { tag = 17; }
    else if (tag==3) { tag = 4; }
    else if (tag==2) { tag = 3; }
  }
  let p = at.xz+at.y*vec2f(.471,.971);
  let footprint = .56*max(length(dpdx(at)),length(dpdy(at)));
  let close = 1.-smoothstep(.002,.028,footprint);
  let pore = stone(165.*p);
  let fleck = stone(27.*p)*.63+pore*.37;
  let grain = stone(1.94*p)*.52+stone(7.14*p)*.48;
  let micro = (fleck-.5)*close;
  var base = input.mark.rgb;
  var rough = clamp(input.finish.x+.062*micro,.088,.94);
  let metal = select(0.,1.,tag==1);
  var bump = .036;
  var elevation = 0.;
  let timberUV = vec2f(at.z+at.x*.77,at.y+at.x*.23-at.z*.061);
  let figureUV = pattern(timberUV*vec2f(.637,1.39));
  let brushUV = pattern(timberUV*vec2f(.198,2.41));
  let aggregateUV = pattern(p*.749+vec2f(.121,.174));
  let chipsUV = pattern(mat2x2f(.639,.749,-.749,.639)*p*1.747);
  let grainsUV = pattern(p*1.716);
  let scoreUV = pattern(vec2f(p.x*.42,p.y*3.527));
  if (tag==2) {
    // The stringer retains the grain of bent plywood through its corners.
    let seam = vec2f(at.y+.168*at.z,at.z-.084*at.y)+at.x*vec2f(.021,.496);
    let rate = stone(vec2f(seam.x*94.+grain*2.487,seam.y*3.77));
    let stria = stone(vec2f(seam.x*417.+rate*2.,seam.y*17.));
    let figure = ash(figureUV);
    let brush = ash(brushUV)-.5;
    base *= .731+.118*grain+.166*rate+.112*(stria-.5)*close+.781*(figure-.461);
    let polished = 1.-smoothstep(.009,.327,abs(at.y-1.));
    rough = clamp(rough+.144*brush-.103*polished,.18,.68);
    elevation = (figure-.5)*.00112+.00019*brush;
    bump = .047;
  } else if (tag==3 || tag==6) {
    let weave = sin(p.x*2603.)*sin(p.y*1817.)*(1.-smoothstep(.0002,.0017,footprint));
    let welt = select(1.-smoothstep(.001,.048,min(tex.y,1.-tex.y)),0.,tag==6);
    base *= .874+.113*grain+.191*micro+.061*weave-.112*welt;
    bump = .12;
  } else if (tag==11) {
    let vein = stone(1.66*p+grain*.22);
    let aggregate = stoneSample(aggregateUV);
    let chips = stoneSample(chipsUV);
    let height = .67*aggregate.r+.33*chips.b;
    base *= .672+.234*grain+.328*fleck+.091*vein;
    base *= 1.+.826*(aggregate-.551)+.733*(chips-.551);
    elevation = .001491*(height-.5)+.000423*(vein-.5);
    rough = clamp(rough+.42*(height-.5),.193,.947);
    bump = .138;
  } else if (tag==19) {
    let grains = stoneSample(grainsUV).r;
    base *= .379+grains*.816+.36*fleck;
    elevation = .0134*(grains-.56);
    bump = .224;
  } else if (tag==16) {
    base *= .798+.208*tex.y+.071*sin(19.*tex.x)+.121*grain;
  } else if (tag==10) {
    let bark = stone(at.xz*13.17+vec2f(at.y*.372,at.y*.42));
    let fibre = stone(at.xz*83.21+vec2f(at.y*1.81,at.y*2.17)+grain*2.);
    base *= .579+.83*bark+.346*(fibre-.5);
    bump = .329;
  } else if (tag==15) {
    let edge = smoothstep(.421,.499,abs(tex.x-.5));
    let grainVein = .5+.5*sin(tex.x*73.+tex.y*7.17);
    let spent = smoothstep(.817,.998,tex.y+.071*grain);
    let burr = smoothstep(.481,.499,abs(tex.x-.5))*.5*(1.+sin(107.7*tex.y));
    let wash = (.871+.17*grainVein)*(.67+.36*tex.y);
    base *= wash;
    base += burr*vec3f(.281,.199,.136)*close;
    base = base*(.801+.235*grain+.062*grainVein*close)+.187*edge;
    base = mix(base,vec3f(.731,.548,.361),.68*spent);
    bump = .093;
  } else if (tag==5) {
    let ridge = abs(tex.x-.5);
    let midrib = 1.-smoothstep(.003,.027,ridge);
    let vein = 1.-smoothstep(.417,.488,abs(fract(7.*tex.y-ridge*1.616)-.5));
    base *= .917+.092*grain+midrib*.219+.094*vein+.094*tex.y;
    bump = .091;
  } else {
    base *= .923+.126*grain+.124*micro;
    if (tag==1 || tag==0) {
      let score = ash(scoreUV);
      let burnish = smoothstep(.519,.721,score);
      base *= .946+.107*burnish+.311*(score-.5);
      rough = clamp(rough-.086*burnish+.147*micro,.137,.844);
      elevation = .000313*(score-.5);
    }
  }
#ifdef SUMMIT
  let boardUV = pattern((tex*vec2f(1.,8.)-vec2f(.005,.01))/vec2f(.99,.98));
  let dialUV = pattern(tex);
  if (tag==7) {
    base = textureSampleGrad(instruments,instrumentsSampler,tex,dialUV.dx,dialUV.dy).rgb*(.97+.074*micro);
    rough = select(select(.39,.21,tex.y>.79),.124,tex.y<.5);
    bump = .004;
  }
#endif
  let raised = perturb(N,-input.eye,elevation);
  if (abs(elevation)>.0000001) { N = raised; }
  var foam = 0.;
  if (tag==8 || tag==9) {
    let drift = vec2f(seconds*.911,-.137*seconds);
    let slope = .133*(stone(p*7.+drift+grain)-.5)+.064*(stone(p*17.-drift)-.5);
    let other = .097*(stone(p*13.+drift.yx)-.5);
    // Intersect the lip's falling parabola with the 421 mm waterline.
    let q = at.xz-vec2f(6.808,-4.817);
    let wave = length(vec2f(q.x,max(0.,abs(q.y)-.399)));
    let wash = exp(-wave*3.247);
    let crests = .58*cos(19.*wave-seconds*5.414+4.23*grain)+
      .42*cos(27.*wave-seconds*7.63+2.16*fleck+.55*q.y);
    let ripple = exp(-wave*.52)*crests*crests;
    N = normalize(N+chart(vec3f(slope-.117*ripple,0.,other+.069*ripple*sign(q.y)))+.092*micro);
    if (tag==8) {
      let churn = stone(at.xz*18.+vec2f(seconds*1.8,seconds*.71));
      foam = (.207+.799*churn)*wash*(.612+.657*pore);
      base *= .517+.391*ripple+.541*foam;
    } else {
      let p0 = tex*vec2f(97.,4.)-vec2f(0.,seconds*6.31);
      let jet = .537*stone(p0)+.463*stone(p0*vec2f(2.63,1.33));
      foam = (smoothstep(.567,.856,jet)*.426+.64*pow(tex.y,7.))*(.78+.33*pore);
      N = normalize(N+chart(vec3f(0.,.173*(jet-.5),.918*(jet-.5))));
      base = vec3f(.216,.303,.301)*(.577+.874*jet);
    }
    rough = .091+.154*foam;
  } else {
    N = normalize(N+vec3f(micro,(grain-.5)*close,(pore-.5)*close)*bump);
  }

  // Refract only on the spillway. Take the footprint outside this branch
  // so all neighbours participate even when a form is dissolving.
  let localN = local(N);
  var spillUV = vec2f(0.);
  var cover = 0.;
  if (tag==9) {
    let transmitted = refract(-local(V),localN,.752);
    let exitAt = at+transmitted*(7.318-at.x)/max(.018,transmitted.x);
    cover = smoothstep(.04,.16,transmitted.x)*(1.-smoothstep(.529,.644,abs(exitAt.z+4.817)));
    spillUV = vec2f(exitAt.z+.147,exitAt.y-exitAt.z*.06);
  }
  let filtered = pattern(spillUV*vec2f(.677,1.24));
  clipStreet();
  let vis = streetLight(P,F,range);
  let beam = day*vis.x;
  let halo = saturate(dot(V,N));
  let reflected = reflect(-V,N);
  let H = normalize(sun+V);
  let nl = saturate(dot(sun,N));
  let fres = pow(1.-halo,5.);
  let nh = saturate(dot(N,H));
  let a = rough*rough;
  let a2 = a*a;
  let z = 1.+(a2-1.)*nh*nh;
  let lobe = a2/(3.1416*z*z+.00001);
  let k = .14+.357*rough;
  let smith = nl/((nl*(1.-k)+k)*(halo*(1.-k)+k));
  let albedo = base*base;
  let occlusion = .349+.651*sqrt(max(0.,input.mark.a));
  let conductor = mix(vec3f(.041),albedo,metal);
  let schlick = mix(conductor,vec3f(1.),pow(1.-saturate(dot(H,V)),5.));
  let sky = occlusion*vec3f(.44,.538,.694)*(.62+.38*N.y)*(.101+.899*day)*vis.y;
  let direct = vec3f(1.41,1.261,1.037)*beam;
  var color = albedo*(.946-.731*metal)*(sky+nl*direct);
  let r = local(reflected);
  let porch = room>.5;
  var light = vec3f(0.);
  if (porch) {
    light = lamp(at,localN,r,vec3f(-3.854,2.226,0.),rough);
  } else {
    light = lamp(at,localN,r,vec3f(-6.12,2.27,2.208),rough);
    light += lamp(at,localN,r,vec3f(-6.12,2.27,-2.208),rough);
  }
  if (room < -.5) {
    light += lamp(at,localN,r,vec3f(-8.279,2.532,0.),rough);
    let spot = exp(-3.1*abs(at.x+7.49)-2.746*abs(at.z+.706)-2.742*abs(at.y-1.741));
    light += vec3f(.092,.191,.141)*spot;
  }
  color += light*(albedo+.146*metal)*(.58+4.649*(1.-day));
  // Cove light grazing the curved cane and planted screen.
  let apron = exp(-1.131*abs(at.x+select(9.12,5.86,porch))-1.581*abs(at.y-1.16));
#ifdef ICE
  let heater = select(vec3f(-8.714,2.269,sign(at.z)*2.208),vec3f(-5.451,2.269,0.),porch);
  let ledge = select(vec3f(8.776,0.,.193),vec3f(4.749,0.,-.274),porch);
  let width = select(3.278,1.697,porch);
  var warmth = heatStrip(at,localN,r,heater,1.,.819);
  warmth += .21*heatStrip(at,localN,r,ledge+vec3f(.305,1.144,0.),-1.,width);
  var under = at-ledge;
  under.z -= clamp(under.z,-width,width);
  warmth += .51*lamp(under,localN,r,vec3f(-.723,2.246,0.),rough);
  color += warmth*(.114+albedo)*(.77+1.87*(1.-day));
#endif
  var pool = 0.;
#if !defined(ICE) && !defined(COPPER)
  if (!porch) { pool = exp(-.481*abs(at.x-7.19)-1.307*abs(at.z+4.746)-.72*abs(at.y-.76)); }
#endif
  color += (vec3f(.117,.081,.051)*apron+vec3f(.057,.091,.079)*pool)*(1.-day);
  let cab = exp(-1.271*abs(at.y-2.103)-.42*abs(at.x+select(6.17,3.854,porch))-
    .72*abs(abs(at.z)-select(2.199,0.,porch)));
  color += vec3f(.362,.186,.068)*cab*(1.-day)*(.46+.56*saturate(-N.y));
  color += direct*(lobe*.27*smith)*schlick;
  var ambient = mirror(r,at,day);
#ifdef PROBE
  if (rough<.564) {
    let ray = reflected*vec3f(1.,-1.,-1.);
    let capture = textureSampleLevel(probe,probeSampler,ray,uniforms.probeMip*(.019+.711*rough*rough)).rgb;
    let horizon = 1.-smoothstep(.137,.741,r.y);
    ambient = mix(ambient,capture*capture*1.42,horizon*(1.-rough));
  }
#endif
  color += ambient*mix(conductor,vec3f(1.),fres)*(.91-.417*rough)*vis.y;
  if (tag==5 || tag==6 || tag==15 || tag==16) {
    let through = select(vec3f(1.,.79,.49),vec3f(.712,.86,.447),tag==5 || tag==15);
    color += albedo*through*(beam+.136)*saturate(dot(-sun,N))*.781;
  } else if (tag==4 || tag==12) {
    color = mix(color,base*select(1.312,1.23,tag==4),.959);
  } else if (tag==8 || tag==9) {
    // The filter box and planted bank reflect in the trough. A short
    // refraction ray reaches the wooden wall behind the spillway.
    let point = at+(7.312-at.x)/max(.002,r.x)*r;
    let box = smoothstep(0.,.17,r.x)*(1.-smoothstep(1.21,1.29,point.y))*
      (1.-smoothstep(.521,.603,abs(point.z+4.817)));
    let reflection = mix(ambient,vec3f(.11,.13,.141)*day,box);
    if (tag==8) {
      let wall = saturate((at.z+5.478)*9.)*saturate((-4.143-at.z)*9.);
      color *= .84;
      color += reflection*(.173+.438*fres);
      color += vec3f(.032,.104,.133)*(.14+.59*(1.-day))*(.21+.79*wall);
    } else {
      var through = mix(vec3f(.091,.167,.211),vec3f(.313,.158,.086)*ash(filtered),cover);
      through *= .138+.862*day;
      let curtain = .093+.493*tex.y+.307*fres;
      color = .22*color+through*(1.-curtain)+reflection*curtain+vec3f(.021,.052,.064)*(.21+.811*day);
    }
    color += vec3f(.743,.861,.812)*foam*(.197+.697*day);
    color += vec3f(.007,.013,.017)*(stone(19.*at.xz+seconds*.45)-.5);
  }
  if (tag==19) {
#ifdef COPPER
    color = color*vec3f(1.72,1.31,.97)+vec3f(.032,.017,.007)*(grain+.33)*day;
#else
    color *= .562;
#endif
  }
  if (tag==11) { color *= grounded(at,day,room); }
  if (tag==13) {
    // Mugs and ceramic foot rings leave a narrow contact darkening,
    // and an interrupted stain where the previous cup had rested.
    var q = at.xz+vec2f(select(6.183,3.804,porch),0.);
    let side = sign(q.y);
    if (!porch) { q.y -= 2.208*side; }
    let lower = !porch && side<0.;
    if (abs(at.y-select(.897,.853,porch))<.002) {
      let d = length(q-vec2f(-.346,.094));
      let other = select(vec2f(.124,.319),vec2f(.251,-.231),lower);
      let radius = length(q-other);
      let contact = exp(-127.*max(0.,d-.071))+exp(-136.*max(0.,radius-select(.044,.067,lower)));
      let ring = abs(length(q+vec2f(.147,.153))-.039);
      let film = (1.-smoothstep(.001,.004,ring))*(.119+.432*micro);
      color *= 1.-.784*contact-vec3f(.404,.739,.96)*film;
    }
    let h = at.y-select(.158,.114,porch)-.74;
    if (h > -.001 && h<.082) {
      let uv = select(q+vec2f(.346,-.094),q-vec2f(.251,-.231),lower && q.x>0.);
      let d = length(uv);
      if (h<.028 && d<.092) {
        let edge = exp(-137.*max(0.,d-.028));
        let zone = 1.-smoothstep(.011,.026,h);
        color *= 1.-(.713*edge+.113)*zone;
      }
      if (d<.04 && h>.072 && h<.077 && localN.y>.5) {
        let bubble = stone(uv*891.);
        let head = stone(uv*148.+bubble*.12);
        let ring = smoothstep(.018,.036,d+.009*(head-.54));
        let froth = (.53+.35*head+.123*bubble)*ring;
        color = mix(color,vec3f(.496,.239,.098)*(.44+.56*day),froth);
        color += ambient*.121;
      }
    }
  }
  if (tag==14) {
    let frit = .5+.5*cos(at.y*216.);
    let edge = smoothstep(1.139,1.342,at.y)*(1.-smoothstep(2.441,2.684,at.y));
    color += ambient*(.35+.49*fres);
    color += vec3f(.081,.101,.113)*(.67+.33*frit*close)*(1.-edge);
  }
  if (tag==17) {
    let canopy = 1.-smoothstep(.031,.193,r.y);
    color = .89*ambient+vec3f(.081,.124,.143)*(.37+fres)+.307*color;
    color *= 1.-.441*canopy;
    let arch = 1.-smoothstep(.013,.034,abs(r.y-.299-.247*r.z));
    color += vec3f(.163,.416,.574)*arch;
  }
#ifdef SUMMIT
  if (tag==2 && room < -.5 && abs(at.y-1.22)<.002) {
    let q = abs(at.xz-vec2f(-7.816,.601))-vec2f(.213,.257);
    var shade = .716*exp(-31.*length(max(vec2f(0.),q)));
    let feet = length(abs(q+vec2f(.213,.257))-vec2f(.173,.204));
    shade = max(shade,.927*exp(-83.*max(0.,feet-.023)));
    let menu = length(at.xz-vec2f(-7.652,-.707));
    shade = max(shade,.89*exp(-66.*max(0.,menu-.071)));
    let paper = length(at.xz-vec2f(-7.814,-.34));
    shade = max(shade,.711*exp(-127.*max(0.,paper-.033)));
    let terminal = length(max(vec2f(0.),abs(at.xz-vec2f(-7.631,-.299))-vec2f(.062,.055)));
    shade = max(shade,.89*exp(-66.*terminal));
    let blemish = abs(length(at.xz+vec2f(7.687,.133))-.041);
    let stain = (1.-smoothstep(.001,.006,blemish))*(.143+.391*micro);
    color *= 1.-shade-stain;
  }
  if (tag==7) {
    if (tex.y<.5) {
      let dial = vec2f(fract(tex.x*2.),tex.y*2.)*2.-1.;
      let lens = length(dial);
      let line = abs(.629*dot(r,vec3f(0.,.927,.474))+.186*dial.y-.079*dial.x-.071);
      let glint = (1.-smoothstep(.015,.06,line))*(1.-smoothstep(.69,.94,lens));
      color *= 1.-.491*smoothstep(.794,.96,lens);
      color += ambient*(.049+.071*lens)+vec3f(.181,.213,.219)*glint;
    } else if (tex.y>.79) {
      color = base*base*(.834+.317*day)+.142*ambient;
    } else {
      color += base*.041;
    }
  }
  if (tag==18) {
    let print = textureSampleGrad(board,boardSampler,boardUV.uv,boardUV.dx,boardUV.dy).rgb;
    color = (.963+.211*day)*print*print+color*.028+fres*.146;
  }
#endif
  fragmentOutputs.color = vec4f(display(color,range),1.);
}
`
