/** The environment response is evaluated at the actual pixel normal.
 * The ordinary flight path needs only a guide and the resident hull probe. */
export const environment = /* wgsl */ `
uniform skyMips: f32;
uniform shown: f32;
var guideMap: texture_2d<f32>;
var sky: texture_cube<f32>;
var skySampler: sampler;

struct Light { diffuse: vec3f, specular: vec3f, sun: f32 }
fn skyAt(d: vec3f, level: f32) -> vec3f {
  if (uniforms.skyMips>0.) {
    let c = textureSampleLevel(sky,skySampler,d*vec3f(1.,-1.,-1.),max(0.,level)).rgb;
    let exponent = vec3u(0x7f800000u);
    if (all((bitcast<vec3u>(c)&exponent)!=exponent)) { return adopted(c); }
  }
  return vec3f(.13,.16,.2)*uniforms.shown;
}
fn brightness(d: vec3f) -> f32 { return luminance(skyAt(d,uniforms.skyMips-1.5)); }
`

export const probeLighting = /* wgsl */ `
var guideMapSampler: sampler;
fn indirect(q: vec2i, s: Surface) -> Light {
  // Reject samples across the silhouette of the ship or a distant ridge.
  let vis = textureSampleLevel(guideMap,guideMapSampler,(vec2f(q)+.5)/vec2f(textureDimensions(guideMap))*.5,0.);
  var share = 0.;
  if ((vis.z<0.)==s.ship && vis.z!=0.) {
    share = 1.-smoothstep(.014,.08,abs(abs(vis.z)-s.depth)/max(.05,s.depth));
  }
  let openness = mix(1.,vis.x*vis.y,share);
  let up = saturate(.5+.5*s.n.y);
  let wide = min(skyAt(normalize(s.n+vec3f(0.,.32,0.)),uniforms.skyMips-1.25),vec3f(5.));
  let groundLight = mix(vec3f(.8,.69,.60),vec3f(1.),up);
  // At night an urban probe can be almost all street. The atmospheric
  // vault gives exposed surfaces cool fill without lifting orbital black.
  let night = uniforms.airMass.x*(1.-smoothstep(.07,.36,uniforms.shown));
  let vault = vec3f(.017,.028,.051)*night*(.24+.76*up);
  let diffuse = max(wide*(1.65+1.18*up)*groundLight,vault)*openness;
  var shine = diffuse;
  let glass = s.kind==2 || s.kind==5;
  if (s.rough<.55 || s.metal>.12 || glass) {
    let r = reflect(-s.v,s.n);
    var sharp = min(skyAt(r,uniforms.skyMips*s.rough*.82),vec3f(5.))*1.25;
    if (night>0.) {
      let horizon = 1.-smoothstep(0.,.26+s.rough*.4,abs(r.y));
      let band = mix(vec3f(.007,.015,.033)*(.55+.45*r.y),vec3f(.068,.061,.067),horizon);
      sharp = max(sharp,night*band);
    }
    let amount = max(1.-smoothstep(.26,.55,s.rough),smoothstep(.12,.55,s.metal));
    shine = mix(shine,sharp*mix(1.,openness,.65),select(amount,1.,glass));
  }
  return Light(min(diffuse,vec3f(6.)),shine,mix(1.,vis.w,share));
}
`
/** Traced radiance uses a joint upsample. Retain relief on distant ground
 * by measuring a local slope over two rings rather than a depth step. */
export const pathLighting = /* wgsl */ `
var bounceMap: texture_2d<f32>;
var mirrorMap: texture_2d<f32>;

fn kindAt(q: vec2i) -> i32 {
  let tap = min(q,vec2i(uniforms.full)-1);
  return i32(textureLoad(surfaceMeta,tap,0).a*255.+.5)&7;
}
fn relief(q: vec2i, s: Surface, normal: vec3f) -> f32 {
  var plain = select(normal,-normal,dot(normal,s.v)<0.);
  if (s.depth>600.) {
    var sum = s.n;
    for (var i=0; i<10; i++) {
      let angle = f32(i)*1.2566+select(.628,0.,i<5);
      let radius = select(15.,6.,i<5)*uniforms.full.y/900.;
      let shift = vec2i(round(radius*vec2f(cos(angle),sin(angle))));
      let p = clamp(q+shift,vec2i(0),vec2i(uniforms.full)-1);
      let code = i32(textureLoad(surfaceMeta,p,0).a*255.+.5);
      if ((code&7)==1 && code/8!=1 && abs(metres(textureLoad(depthMap,p,0))-s.depth)<.1*s.depth) {
        sum += normalOf(textureLoad(surfaceNormal,p,0));
      }
    }
    if (dot(sum,sum)>1e-8) {
      let slope = mix(plain,normalize(sum),smoothstep(600.,1200.,s.depth));
      if (dot(slope,slope)>1e-8) { plain = normalize(slope); }
    }
  }
  if (dot(plain,s.n)<=.3) { return 1.; }
  let gain = (brightness(s.n)+.02)/(brightness(plain)+.02);
  return clamp(pow(gain,.9),.42,1.9);
}
fn indirect(q: vec2i, s: Surface, normal: vec3f) -> Light {
  let size = vec2i(textureDimensions(guideMap));
  let at = (vec2f(q)+.5)*.5-.5;
  let f = fract(at);
  var diffuse = vec4f(0.);
  var shine = vec3f(0.);
  var weight = 0.;
  var nearest = Light(vec3f(0.),vec3f(0.),1.);
  var least = 1e9;
  for (var i=0; i<4; i++) {
    let corner = vec2i(i&1,i>>1);
    let p = clamp(vec2i(floor(at))+corner,vec2i(0),size-1);
    let guide = textureLoad(guideMap,p,0);
    if (guide.z==0. || (guide.z<0.)!=s.ship) { continue; }
    var gap = abs(abs(guide.z)-s.depth)/s.depth+.4*(1.-saturate(dot(octDecode(guide.xy),s.n)));
    let b = textureLoad(bounceMap,p,0);
    let m = textureLoad(mirrorMap,p,0).rgb;
    let k = select(1.-f,f,corner==vec2i(1));
    var w = (k.x*k.y+.02)*exp(-gap*60.);
    // The mud beside water must not paint a bright rim on the waves.
    if (s.kind==5 && (kindAt(p*2)!=5 || kindAt(p*2+1)!=5)) {
      w *= .01;
      gap += 1.;
    }
    diffuse += b*w;
    shine += m*w;
    weight += w;
    if (gap<least) { least = gap; nearest = Light(b.rgb,m,b.a); }
  }
  var light = nearest;
  if (weight>.0001) {
    light = Light(diffuse.rgb/weight,shine/weight,diffuse.a/weight);
  } else if (least>=.3) {
    // A thin silhouette may have no corresponding quarter-resolution tap.
    let ambient = skyAt(s.n,uniforms.skyMips-1.);
    light = Light(2.9*ambient,ambient,1.);
  }
  if (s.kind==1 && !s.ship && uniforms.skyMips>0.) {
    light.diffuse *= relief(q,s,normal);
  }
  return light;
}
`
