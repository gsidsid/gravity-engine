import { capacity } from './streetscape.ts'

// The window and paint programs share one survey. The ray is deterministic
// at the current panel normal. Neither a jitter cycle nor a sorted row number
// may change the address of a lit office.
export const streetFacing = /* wgsl */ `
uniform blockFrame: mat4x4f;
uniform blockField: vec4f; // count, curvature, oxidation, distance cut
uniform blockShare: f32;
uniform blockRow: array<vec4f,${2 * capacity}>;

// Integral of a repeated aperture across the projected lobe.
fn bayCut(at: f32, radius: f32, halfWidth: f32) -> f32 {
  let q = at + halfWidth + vec2f(-radius, radius);
  let area = 2.*halfWidth*floor(q) + min(fract(q), vec2f(2.*halfWidth));
  return max(0., (area.y-area.x)*(.5/radius));
}

fn streetElevation(p: vec3f, d: vec3f, rough: f32, limit: f32) -> vec4f {
  let field = uniforms.blockField;
  let flat = p + vec3f(0., dot(p.xz,p.xz)*field.y, 0.);
  let world = uniforms.blockFrame;
  let turn = mat3x3f(world[0].xyz,world[1].xyz,world[2].xyz);
  let start = (world*vec4f(flat,1.)).xyz;
  let ray = turn*d;
  var nearest = min(123.,limit+.65);
  var wall = vec4f(0.);
  var normal = vec2f(0.);
  var address = vec2f(0.);
  var transverse = 0.;
  for (var j=0; j<i32(field.x); j++) {
    let axis = uniforms.blockRow[j*2];
    let box = uniforms.blockRow[j*2+1];
    let dx = axis.zw*vec2f(1.,-1.);
    let dz = axis.wz;
    let offset = start.xz-axis.xy;
    let local = vec3f(dot(offset,dx),start.y,dot(offset,dz));
    let along = vec3f(dot(ray.xz,dx),ray.y,dot(ray.xz,dz));
    let inv = select(vec3f(-1.),vec3f(1.),along>=vec3f(0.))/max(abs(along),vec3f(.00001));
    let l = (vec3f(-box.x,box.z,-box.y)-local)*inv;
    let h = (vec3f(box.x,box.w,box.y)-local)*inv;
    let lo = min(l,h);
    let hi = max(l,h);
    let t = max(lo.x,max(lo.y,lo.z));
    // Skip the inside of an arcade, decks and roofs. Keep the first
    // genuine wall entry in either direction along the street.
    if (t<.32 || t>=nearest || t>min(hi.x,min(hi.y,hi.z)) || t==lo.y) { continue; }
    let q = local+along*t;
    if (q.y<start.y-3.6) { continue; }
    let side = lo.x>lo.z;
    normal = select(-dz*sign(along.z),-dx*sign(along.x),side);
    nearest = t;
    transverse = select(along.x,along.z,side);
    address = axis.xy;
    wall = vec4f(select(q.x,q.z,side),q.y-box.z,select(box.x,box.y,side),box.w-box.z);
  }
  if (wall.w<=0.) { return vec4f(0.); }
  let cosine = max(.012,-dot(normal,ray.xz));
  let slope = vec2f(transverse,ray.y)/cosine;
  let spread = (.052+.60*rough*rough*nearest)*sqrt(1.+slope*slope);
  let inset = vec2f(wall.z-abs(wall.x),min(wall.y,wall.w-wall.y));
  let shoulder = min(vec2f(.48*wall.z,.24*wall.w),1.72*spread);
  let cover = smoothstep(vec2f(0.),shoulder,inset);
  let barrier = min(3.6+ray.y*nearest,limit+.65-nearest);
  let face = transpose(turn)*vec3f(normal.x,0.,normal.y);
  var sun = max(0.,dot(face,uniforms.sunward));
  var axis = face;
  var seam = 0.;
  // At a convex crease the two orientations share a metal flashing.
  // Silhouettes, exit edges and roofs must still fade into the probe.
  if (inset.x<shoulder.x && wall.x*transverse<0.) {
    let b = abs(transverse);
    let entry = nearest-inset.x/max(.0001,b);
    seam = smoothstep(.035,.181,b)*smoothstep(.32,.49,entry)*(1.-cover.x);
    let tangent = normal.yx*vec2f(1.,-1.);
    let across = -sign(dot(ray.xz,tangent))*tangent;
    let next = transpose(turn)*vec3f(across.x,0.,across.y);
    sun = mix(sun,max(0.,dot(next,uniforms.sunward)),.5*seam);
    axis = mix(face,next,.5*seam);
  }
  let extent = distance(p+d*nearest,uniforms.observer[3].xyz);
  let fade = 1.-smoothstep(.76*field.w,field.w,extent);
  let strength = (cover.x+seam)*cover.y*smoothstep(0.,min(.63,shoulder.y),barrier)
      *smoothstep(.32,.47,nearest)*smoothstep(.012,.18,cosine)*fade;
  if (strength<=0.) { return vec4f(0.); }
  let variety = fract(dot(wall.zw,vec2f(.1307,.053)));
  let span = vec2f(2.*wall.z,wall.w);
  let rate = max(vec2f(1.),floor(span*vec2f(.284+.056*variety,.245)+.5))/span;
  let bay = vec2f(wall.x+wall.z,wall.y)*rate;
  let f = fract(bay);
  let r = min(vec2f(.5),spread*rate);
  let post = .355+.273*variety;
  let width = bayCut(f.x-.5,r.x,.438)-bayCut(f.x-post,r.x,.016);
  let glass = saturate(width*bayCut(f.y-.545,r.y,.269+.064*variety))*(1.-seam);
  let oxide = field.z*(.49+.51*mix(variety,.5,seam));
  let metal = mix(vec3f(.178,.201,.219),vec3f(.246,.101,.061),oxide);
  let plate = mix(metal,vec3f(.042,.071,.098),glass);
  let sky = skyAt(normalize(axis+vec3f(0.,.47,0.)),uniforms.skyMips-1.);
  var radiance = plate*(uniforms.sunLight*sun*.253+sky*(.77+.37*max(0.,d.y)));
  let edge = 1.-saturate(dot(-face,d));
  radiance += glass*(.063+.141*edge*edge)*skyAt(reflect(d,face),rough*uniforms.skyMips+.6);
  let night = 1.-smoothstep(-.08,.19,uniforms.sunward.y);
  if (night>0. && glass>0.) {
    let row = floor(bay.y);
    let spanX = 2.+floor(3.*fract(.421*row+variety));
    let suiteX = floor(bay.x/spanX);
    let suite = vec2f(suiteX,row)+floor(address+.5);
    var seed = fract(suite.xyx*vec3f(.1031,.11369,.13787));
    seed += dot(seed,seed.yzx+33.33);
    let lamp = fract((seed.xxy+seed.yzz)*seed.zyx);
    let strip = bayCut(f.y-.708-.067*lamp.z,r.y,.024)*bayCut(f.x-.5,r.x,.342);
    let blind = .836-.478*lamp.y*lamp.y;
    let show = 1.-.64*smoothstep(blind-r.y,blind+r.y,f.y);
    let cove = .062+.24*smoothstep(.215,.734,f.y)+.089*lamp.z;
    let room = .033+smoothstep(.14,.52,lamp.x)*(.65+.43*lamp.z)*show*(cove+.635*strip);
    // A wide reflection crosses several rooms. Fade their separate
    // lighting circuits at the boundaries of the projected footprint.
    let x = bay.x-spanX*suiteX;
    let edge = smoothstep(vec2f(0.),r,vec2f(min(x,spanX-x),min(f.y,1.-f.y)));
    let detail = edge.x*edge.y*smoothstep(.002,.25,glass)*(1.-smoothstep(.097,.47,max(r.x,r.y)));
    let pane = mix(.166,room,detail);
    radiance += night*glass*pane*mix(vec3f(.586,.313,.149),vec3f(.244,.397,.482),variety);
  }
  return vec4f(radiance,strength);
}
`
