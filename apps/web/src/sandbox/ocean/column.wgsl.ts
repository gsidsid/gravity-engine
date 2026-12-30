// Water attenuates the bent underwater ray. Avoid tracing the bed once
// even its most transparent colour would contribute less than a byte.
export const column = /* wgsl */ `
fn weedCover(b: vec2f, pixel: f32) -> f32 {
  let keep = 1.-smoothstep(vec3f(1.8,.5,.18),vec3f(8.,2.7,.9),vec3f(pixel));
  let part = vec3f(.5,.3,.2);
  // Two oblique currents bend finer runs. Retain the mean coverage by
  // widening the threshold as the variance falls below a pixel.
  let bank = grains(mat2x2f(.00145,-.00182,.00068,.00354)*b+vec2f(17.3,4.8),pixel*.0042)-.5;
  let run = grains(mat2x2f(.0032,.0057,-.00786,.0035)*b+vec2f(1.1,-.9)*bank+9.7,pixel*.021)-.5;
  var weed = .5045+.016*keep.x+.154*bank+.096*run;
  if (keep.x>0.) {
    let stand = mat2x2f(.017,.009,-.011,.015)*b+vec2f(2.1*run,1.7*bank);
    let leaf = value(stand)-.5;
    let weedy = mat2x2f(.026,-.023,.020,.019)*b+vec2f(1.4*leaf-2.1*run,1.7*bank+1.1*leaf);
    weed += keep.x*(.23*leaf+.36*(value(weedy)-.5));
    if (keep.y>0.) { weed += .3*keep.y*(value(b*.13+3.*weedy)-.5); }
    if (keep.z>0.) { weed += .2*keep.z*(value(b*.61)-.5); }
  }
  let width = sqrt(.0121+.23*dot(part*part,1.-keep*keep));
  return smoothstep(.61-width,.61+width,weed);
}

// Find the bent ray's footprint before a neighbouring lane can leave.
// Even in the absence of bubbles, a sufficiently deep bed is invisible.
struct Column {
  passes: f32, floorAt: vec2f, below: f32, network: vec2f, dx: vec2f, dy: vec2f
}
fn refracted(w: WaterSample, bed: Liquid, v: vec3f, n: vec3f, visible: bool) -> Column {
  var c: Column;
  if (!visible || w.still>=60.) { return c; }
  let ray = refract(-v,n,1./uniforms.body.w);
  let down = max(.3,-ray.y);
  c.passes = 1./down+1.15;
  let fade = bed.takes+bed.sends;
  // Round -log(.004) upward. The exact test follows the foam pass.
  if (w.depth*c.passes*min(fade.r,min(fade.g,fade.b))>5.522) { return c; }
  let at = w.p+ray.xz/down*min(w.depth,12.);
  c.below = max(0.,shoreDepth(at)+fragmentInputs.location.y);
  c.floorAt = at+uniforms.shoreOrigin;
  if (w.pixel<.9) {
    let b = c.floorAt;
    c.network = b*1.05+.09*vec2f(value(b*.7),value(b*.7+9.))+uniforms.sun.xz*c.below*.25;
  }
  return c;
}

// Ripples focus sunlight into a moving net that blurs with depth.
fn caustics(c: Column, plain: f32) -> f32 {
  if (plain>=1.) { return 1.; }
  let b = c.floorAt;
  let below = c.below;
  let t = uniforms.seaState.x;
  let spread = 1.5+abs(below-.6)*2.2;
  let dx = c.dx*spread;
  let dy = c.dy*spread;
  let cp = c.network;
  let one = textureSampleGrad(pattern,patternSampler,cp+t*vec2f(.036,.022),dx,dy).b;
  let two = textureSampleGrad(pattern,patternSampler,cp.yx*1.27-t*vec2f(.029,.041),dx.yx*1.27,dy.yx*1.27).b;
  let net = min(one,two)*sqrt(min(one,two));
  let uneven = smoothstep(.2,.8,.55*value(b*.31+t*.11)+.45*value(b*1.1-t*.17));
  return 1.+(net*24./(1.+net*4.)-.9)*.3*(.08+.92*uneven*uneven)*smoothstep(.03,.4,below)*exp(-.3*below)*(1.-plain);
}

fn belowSurface(w: WaterSample, s: Shore, bed: Liquid, f: Froth, c: Column) -> vec3f {
  let depth = w.depth;
  let pixel = w.pixel;
  let back = bed.sends+vec3f(.05,.062,.06)*f.amount*f.amount*(1.-exp(-depth));
  let fade = bed.takes+back;
  let deep = .33*back/fade;
  let passes = c.passes;
  let clear = exp(-min(80.,depth*passes*min(fade.r,min(fade.g,fade.b))));
  if (clear<=.004 || w.still>=60.) { return deep; }
  let below = c.below;
  let b = c.floorAt;
  let grain = .45*grains(b*.9,pixel*.9)+.33*grains(b*3.7,pixel*3.7)+.22*grains(b*17.,pixel*17.)*(1.-f.plain);
  var ground = bed.floorTone*(.62+.6*grain);
  if (pixel<.2 && depth>.1) {
    let toward = s.toward/max(1e-4,length(s.toward));
    let ridges = .5+.5*sin(dot(b,toward)*27.+19.*value(b*.33)+9.*value(b*1.3)+3.*value(b*4.1));
    ground *= mix(1.,.9+.16*ridges*smoothstep(.35,.65,value(b*.21+5.)),(1.-smoothstep(.02,.2,pixel))*smoothstep(.1,.4,depth));
  }
  if (below>.3 && bed.mineral<1.) {
    ground *= mix(1.,.5,weedCover(b,pixel)*smoothstep(.3,1.6,below)*(1.-bed.mineral));
  }
  // Steep ground is rock, wet beaches have a darker bed.
  ground = mix(ground,vec3f(.42,.4,.36)*dot(ground,vec3f(.33)),smoothstep(.35,.8,w.slant));
  ground *= mix(1.,.6,smoothstep(.1,.22,bed.floorTone.g)*(1.-smoothstep(0.,.8,below)));
  let through = exp(-min(vec3f(60.),fade*below*passes));
  return deep*(1.-through)+ground*caustics(c,f.plain)*through;
}
`
