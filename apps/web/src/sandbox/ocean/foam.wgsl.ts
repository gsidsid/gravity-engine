import { patternSize } from './pattern.ts'

// Retain the broad streaks even at grazing angles. The two fine samples
// span 11 cm cells. Fade them into their combined mean (.14) as a cell
// goes from four pixels across to one, before thresholding the foam.
export const wakeStreak = /* wgsl */ `
fn wakeStreak(q: vec2f, along: vec2f, pixel: f32) -> f32 {
  let broad = .24*(value(q*2.1)+value((q+along*.3)*2.1)+value((q+along*.6)*2.1));
  let blend = smoothstep(.24,.96,pixel*9.);
  var fleck = .14;
  if (blend<1.) { fleck = mix(.14*(value(q*9.)+value((q+along*.09)*9.)),.14,blend); }
  return broad+fleck;
}
`

// Foam coverage must survive a change of scale. Integrate both the
// froth and the wind mask when individual patches no longer resolve.
export const foam = wakeStreak + /* wgsl */ `
fn brokenFoam(amount: f32) -> f32 {
  return max(0.,.69*min(amount,.55)-.056);
}

struct Disturbance { wash: f32, mark: f32, splash: f32, gale: f32, blow: vec4f }
struct FoamGrain { centre: vec2f, dx: vec2f, dy: vec2f, slope: vec2f }
struct Froth {
  cover: f32, thick: f32, grain: f32, bubble: f32, detail: f32, lod: f32, plain: f32, amount: f32,
}

fn froth(at: WaterSample, s: Shore, wind: Wind, waves: Bands, swell: Swell, wave: vec4f,
         wake: Disturbance, grainMap: FoamGrain) -> Froth {
  let p = at.p;
  let chart = at.chart;
  let pixel = at.pixel;
  let wash = wake.wash;
  let gale = wake.gale;
  let state = uniforms.seaState;
  let t = state.x;
  let surf = uniforms.surf;
  let w0 = waves.large;
  let w1 = waves.middle;
  let w2 = waves.fine;
  let force = smoothstep(4.,16.,state.z);
  let ridge = max(smoothstep(.2,.42,swell.crowd+.5*w0.z*.1),.75*smoothstep(.2,.42,swell.before));
  let torn = min(.7*w0.a+1.05*w1.a+.35*w2.a*smoothstep(.02,.3,w1.a+.6*w0.a),.19+.13*ridge+.6*w0.a);
  var foam = torn*mix(.62,1.4,ridge)*smoothstep(4.,40.,waves.longest)+.45*ridge*force*(.3+w1.a+.3*wind.gust);

  // Gales pull foam into streaks. Average coverage after thresholding,
  // otherwise white streaks turn into dark water at altitude.
  let row = wind.row;
  let bent = wind.bent;
  let blendRows = smoothstep(.32,1.85,pixel);
  let strength = .36*smoothstep(13.,24.,state.z)*(.5+wind.gust);
  let cap = .44+.22*ridge;
  let baseFoam = 1.35*foam;
  var lines = .178;
  if (strength>0. && blendRows<1.) {
    let rows = value(vec2f(row.x*.017+bent,row.y*.23+bent*7.))*.6+value(vec2f(row.x*.09,row.y*.9+bent*9.))*.4;
    lines = mix(smoothstep(.52,.8,rows),lines,blendRows);
  }
  let seaFoam = min(baseFoam+strength*lines,cap);
  foam = seaFoam;
  if (wave.z>0.) {
    let eddies = .6*grains(chart*.31+.5*wave.y*s.toward,.31*pixel)+.4*grains(chart*1.1+t*.05,1.1*pixel);
    foam = max(foam,wave.z*mix(.35+1.5*eddies,1.25,smoothstep(.7,1.2,wave.z)));
  }
  var churn = 0.;
  let hit = uniforms.impact;
  if (disturbances && hit.y>0.) {
    let contact = uniforms.contactPoint;
    let h = saturate(dot(p,contact)/max(.01,dot(contact,contact)));
    churn = hit.y*exp(-hit.x*.32)*exp(-length(p-h*contact)/(5.+2.4*hit.x));
  }
  foam = max(foam,max(1.15*wake.splash+.8*churn,max(1.05*wake.mark*(1.-.12*smoothstep(.45,1.,wash)),.55*gale*gale)));
  foam = max(foam,1.05*smoothstep(.12,.6,wash));

  // A hand-wide line of froth at the edge of a sheet on the sand.
  if (wave.w>0. && at.depth<.07) {
    let scraps = .6*value(chart*.43+t*.02)+.4*value(chart*2.3);
    let height = smoothstep(.1,.8,surf.y);
    foam = max(foam,.75*smoothstep(0.,.02,wave.w)*smoothstep(.7,.1,at.depth/at.slant)*smoothstep(.07,.015,at.depth)
      *smoothstep(.62-.5*height,.75-.4*height,scraps));
  }
  // At cliffs, backwash churns the water white for several metres.
  var wall = smoothstep(.45,1.3,at.slant)*smoothstep(.12,.7,s.tall);
  if (wall>.01) {
    wall *= smoothstep(1.2,3.,shoreDepth(p-8.*s.toward/max(1e-4,length(s.toward))));
    let offset = max(0.,at.still)/at.slant;
    let beat = t/surf.x+1.3*value(chart*.027)+.4*value(chart*.11);
    let struck = .5+.5*sin(6.2831853*beat);
    let lace = .5*value(chart*.37+t*.06)+.3*value(chart*1.3-t*.09)+.2*value(chart*4.1);
    foam = max(foam,wall*exp(-offset/(1.2+(1.5+2.6*struck)*s.tall))*(.55+.6*struck)*(.35+1.3*lace));
  }
  if (surf.w<.1) { foam *= .15; }
  var meanBubble = 0.;
  if (pixel>.9) { meanBubble = textureSampleLevel(pattern,patternSampler,vec2f(.5),12.).a; }
  var weave = vec4f(meanBubble);
  var wide = vec4f(0.);
  var bubble = 0.;
  // Preserve directional filtering for the two layers shaping a whitecap.
  // Fine bubbles share one trilinear footprint from the unbroken surface.
  let fp = grainMap.centre;
  let grainX = grainMap.dx;
  let grainY = grainMap.dy;
  let extent = dot(grainX,grainX)+dot(grainY,grainY);
  let area = abs(grainX.x*grainY.y-grainX.y*grainY.x);
  let lod = .5*log2(max(1e-10,.16*extent+.45*area))+${Math.log2(patternSize)}.;
  if (pixel<1.6) {
    let spin = mat2x2f(.8,.6,-.6,.8)*.61;
    weave = mix(textureSampleGrad(pattern,patternSampler,fp*.23,grainX*.23,grainY*.23),
                textureSampleGrad(pattern,patternSampler,spin*fp,spin*grainX,spin*grainY),.38);
    weave.a = mix(weave.a,meanBubble,smoothstep(.9,1.6,pixel));
    if (pixel<.9) {
      let turn = mat2x2f(.6,-.8,.8,.6)*.047;
      wide = textureSampleGrad(pattern,patternSampler,turn*chart+.02*grainMap.slope,
        turn*at.px+.05714*(grainX-at.px),turn*at.py+.05714*(grainY-at.py));
    }
  }

  var grain = .5;
  var opened = 0.;
  let detail = smoothstep(.04,.08,foam)*(1.-smoothstep(.27,.4,pixel));
  if (detail>0.) {
    var streak = .5;
    let driven = max(gale,wash);
    // Match the lower ends of the strand and streak weights below.
    if (driven>.05) {
      // Two sets of lumps slide outwards in turns, smeared along the jet.
      let d = p-uniforms.stir.xy;
      let blow = wake.blow;
      var along = blow.xz*.1+wash*d/max(.5,length(d));
      along /= max(.01,length(along));
      streak = 0.;
      var strand = 0.;
      for (var k=0; k<2; k++) {
        let phase = fract(t*1.3+.5*f32(k));
        let share = 1.-abs(2.*phase-1.);
        let q = chart-along*phase*4.5+f32(k)*37.;
        if (driven>.1) { streak += share*wakeStreak(q,along,pixel); }
        for (var j=0; j<4; j++) { strand += .25*share*value((q+along*f32(j)*.75)*1.9+61.); }
      }
      streak = .5+(streak-.5)*1.5;
      opened = smoothstep(.05,.4,driven)*(1.-smoothstep(250.,1500.,blow.w*blow.w))*smoothstep(.7,.3,strand);
    }
    let twist = mat2x2f(.6,.8,-.8,.6)*1.9;
    bubble = textureSampleLevel(pattern,patternSampler,fp*.83,lod+log2(.83)).a;
    grain = .5*bubble+.3*textureSampleLevel(pattern,patternSampler,twist*fp,lod+log2(1.9)).a
      +.2*textureSampleLevel(pattern,patternSampler,fp.yx*4.3,lod+log2(4.3)).g;
    grain = mix(grain,.45*grain+.65*streak,smoothstep(.1,.6,driven));
    grain = mix(.5,grain,detail*(1.-smoothstep(.1,.4,pixel)));
    opened *= detail;
  }
  let need = .12+.9*mix(weave.r,wide.r,.35)+.55*(.5-grain)+.62*opened;
  let plain = smoothstep(.12,.9,pixel);
  var afar = brokenFoam(foam);
  if (strength>0. && blendRows>0. && surf.w>=.1) {
    // The wind mask has mean .178 and second moment .121. A two-point
    // average captures both, including caps saturated by the swell.
    let lo = brokenFoam(min(baseFoam,cap));
    let hi = brokenFoam(min(baseFoam+.683*strength,cap));
    afar = mix(afar,mix(lo,hi,.26),blendRows*(1.-smoothstep(0.,.1,foam-seaFoam)));
  }
  if (plain>0. && blendRows<1.) {
    let breakup = .5*value(row*vec2f(.55,.15)+bent)+.5*value(row*vec2f(.19,.05)+7.);
    afar = mix(saturate(foam*mix(.05,1.9,smoothstep(.4,.72,breakup))-.1),afar,blendRows);
  }
  let cover = mix(smoothstep(need-.1,need+.12,foam),mix(afar,saturate(foam*.95-.06),saturate(2.*foam-1.2)),plain);
  var thick = cover*mix(.45+.55*weave.a,1.,saturate(foam-.7));
  let relief = detail*smoothstep(.02,.08,cover);
  if (cover>.02 && detail>0.) {
    thick = mix(thick,cover*(.62+.5*grain),relief*saturate(1.6*foam-.7));
  }
  return Froth(cover,thick,grain,bubble,relief,lod,plain,foam);
}

// One footprint across all three samples avoids a false tilt at the centre.
fn bubbleHeight(at: vec2f, lod: f32) -> f32 {
  return textureSampleLevel(pattern,patternSampler,at*.23,lod+log2(.23)).a
    +.4*textureSampleLevel(pattern,patternSampler,at*.83,lod+log2(.83)).a;
}
fn foamyNormal(n: vec3f, fp: vec2f, pixel: f32, f: Froth) -> vec3f {
  if (f.detail<=0.) { return n; }
  let e = vec2f(max(.012,.3*pixel),0.);
  let c = textureSampleLevel(pattern,patternSampler,fp*.23,f.lod+log2(.23)).a+.4*f.bubble;
  let relief = vec2f(bubbleHeight(fp+e,f.lod)-c,bubbleHeight(fp+e.yx,f.lod)-c);
  var tilt = n.xz/max(n.y,.001);
  let weight = f.cover*f.detail;
  tilt *= mix(1.,1./(1.+length(tilt)*7.),weight*saturate(1.6*f.amount-.4));
  tilt -= relief*(.012/e.x)*weight;
  return normalize(vec3f(tilt.x,1.,tilt.y));
}
`
