import { reflectorLimit } from './frontage.ts'

/** A single-colour inspection camera has no deferred light stage. Use
 * the same resolved surface and the active scene's sky and neighbours. */
export const inspection = /* wgsl */ `
uniform visibility: f32;
uniform frontMin: array<vec4f,${reflectorLimit}>;
uniform frontMax: array<vec4f,${reflectorLimit}>;
uniform frontCount: f32;
uniform districtMip: f32;
uniform districtShare: f32;
var districtRadiance: texture_cube<f32>;
var districtRadianceSampler: sampler;

fn frontReflection(sky: vec3f, beam: vec3f, ray: vec3f, rough: f32, distance: f32) -> vec3f {
  if (distance>=127. || rough>=.318 || uniforms.frontCount==0.) { return sky; }
  let origin = fragmentInputs.site;
  let inv = select(vec3f(-1.),vec3f(1.),ray>=vec3f(0.))/max(abs(ray),vec3f(.0001));
  var hit = 364.;
  var axis: vec3f;
  var id = -1;
  for (var i=0; i<i32(uniforms.frontCount); i++) {
    let l = (uniforms.frontMin[i].xyz-origin)*inv;
    let h = (uniforms.frontMax[i].xyz-origin)*inv;
    let near = min(l,h);
    let far = max(l,h);
    let reach = max(near.x,max(near.y,near.z));
    // A ray starting inside the receiver's own surveyed envelope leaves
    // it without seeing an artificial reflection of the far wall.
    if (reach>1. && reach<min(hit,min(far.x,min(far.y,far.z)))) {
      hit = reach;
      axis = near;
      id = i;
    }
  }
  if (id<0) { return sky; }
  let low = uniforms.frontMin[id];
  let high = uniforms.frontMax[id];
  let face = -sign(ray)*step(vec3f(hit-.0001),axis);
  let p = origin+hit*ray-low.xyz;
  let uv = vec2f(select(p.x,p.z,abs(face.x)>.5),p.y)/vec2f(3.2,3.6);
  let blur = saturate(rough*rough*hit*.58+distance*.002);
  let window = rect(fract(uv)-.5,vec2f(.399,.325),vec2f(.018+.24*blur));
  let light = smoothstep(.64,.78,hash(floor(uv)+high.w*61.));
  let glaze = vec3f(.028,.053,.074)+vec3f(.225,.144,.084)*light*(1.-.76*blur);
  let fill = mix(vec3f(.18,.203,.21),vec3f(.445,.46,.47),high.w);
  let brick = fill*(beam*(.18+.72*saturate(dot(face,uniforms.sun)))+vec3f(.03,.041,.06));
  let shown = mix(brick,glaze,(1.-abs(face.y))*mix(.3,.97,low.w)*mix(window,.53,blur));
  let edge = min(p,high.xyz-low.xyz-p)+abs(face)*1000.;
  let gradient = smoothstep(0.,.021+.36*rough*rough*hit,min(edge.x,min(edge.y,edge.z)));
  let fade = (1.-smoothstep(185.,364.,hit))*(1.-smoothstep(58.,127.,distance));
  return mix(sky,shown,.96*(1.-smoothstep(.221,.318,rough))*fade*gradient);
}

fn inspect(s: Surface, normal: vec3f) -> vec3f {
  let distance = length(fragmentInputs.eye);
  let view = fragmentInputs.eye/max(.0001,distance);
  let ray = reflect(-view,normal);
  let sun = uniforms.sun;
  let rough = clamp(s.rough,.045,1.);
  let day = smoothstep(-.23,.3,sun.y);
  let beam = mix(vec3f(1.17,.535,.287),vec3f(1.07,.995,.912),smoothstep(.04,.68,sun.y))
             *smoothstep(-.035,.073,sun.y);
  let ground = mix(mix(vec3f(.13,.133,.085),vec3f(.208,.107,.051),uniforms.season.y),
                    vec3f(.55,.655,.738),uniforms.season.x);
  let air = mix(vec3f(.102,.234,.436),vec3f(.271,.253,.199),uniforms.season.y);
  let above = mix(uniforms.mist*uniforms.mist*1.24,air,smoothstep(-.015,.63,ray.y));
  let below = ground*(.53+.42*saturate(dot(ray.xz,sun.xz)));
  var sky = mix(below,above,smoothstep(-.072-.23*rough,.046+.27*rough,ray.y))*(.1+.9*day);
  sky += beam*pow(saturate(dot(sun,ray)),19.)*.28;
  if (uniforms.districtShare>0.) {
    let mip = saturate(.021+1.33*rough*rough)*uniforms.districtMip;
    let probe = textureSampleLevel(districtRadiance,districtRadianceSampler,ray*vec3f(1.,-1.,-1.),mip).rgb;
    sky = mix(sky,probe*probe*1.17,uniforms.districtShare*(.94-.26*rough));
  }
  sky = frontReflection(sky,beam,ray,rough,distance);
  if (fragmentInputs.finish.y==20.) {
    // The reveal and the outer mullion also occlude the reflected image.
    let at = fragmentInputs.local.xy-vec2f(0.,.11);
    let tangent = normalize(cross(normal,vec3f(0.,1.,0.))+vec3f(.00001,0.,0.));
    let projected = vec2f(dot(ray,tangent),dot(ray,cross(tangent,normal)))/max(.025,dot(ray,normal));
    let border = rect(at+projected*vec2f(.417,.548),vec2f(1.325,1.223),vec2f(.026+.042*rough));
    let post = line(at.x+projected.x*.095,.036,.041);
    let soffit = at+projected*.296;
    let fixture = rect(soffit-vec2f(0.,1.128),vec2f(.884,.016),vec2f(.031));
    let recess = vec3f(.031,.042,.052)+vec3f(1.,.566,.227)*fixture;
    sky = mix(recess,sky,border*(1.-.84*post)*(1.-fixture));
  }
  let facing = saturate(dot(view,normal));
  let incident = saturate(dot(sun,normal));
  let direct = beam*incident*s.sun;
  let diffuse = vec3f(.208,.276,.368)*(.82+.39*normal.y)+ground*(.241-.19*normal.y);
  let base = s.base*(diffuse*(.14+.86*day)*s.sky+direct);
  let glass = mix(vec3f(.11),vec3f(.169),step(19.5,fragmentInputs.finish.y));
  let f0 = mix(mix(vec3f(.044),s.base,s.metal),glass,s.glass);
  let reflectance = f0+(1.-f0)*pow(1.-facing,5.);
  let halfVector = normalize(view+sun+vec3f(.00001,0.,0.));
  let nh = saturate(dot(normal,halfVector));
  let r = rough*rough;
  let width = max(.002,r*r);
  let den = 1.-nh*nh*(1.-width);
  let crest = min(8.,width/(12.56637*den*den*max(.08,incident*facing)));
  let diffuseShare = 1.-s.glass*(1.-smoothstep(.095,.42,rough));
  let lit = mix(base*diffuseShare,sky*s.sky*(1.-.68*rough)+direct*crest,reflectance)+s.light;
  let display = sqrt(max(lit,vec3f(0.)));
  let high = max(display-.73,vec3f(0.));
  let shown = min(display,vec3f(.73))+high/(1.+3.23*high);
  let km = distance*.001;
  let density = exp(-max(0.,fragmentInputs.site.y+.5*fragmentInputs.eye.y)*.00074);
  let path = km*(.039+.077*density+uniforms.visibility)*(.67+.41*smoothstep(.6,7.85,km));
  let haze = 1.-exp(-path)*(1.-smoothstep(11000.,20000.,distance));
  let scatter = mix(uniforms.mist*vec3f(.624,.751,.889),uniforms.mist,smoothstep(.21,.86,haze));
  return mix(shown,scatter,haze);
}
`
