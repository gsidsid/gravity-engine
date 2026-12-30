import { lampUniforms, sockets } from './practicals.ts'

export const inspectionLight = /* wgsl */ `
uniform cameraPosition: vec3f;
uniform sunColour: vec3f;
uniform skyColour: vec3f;
uniform haze: vec4f;
uniform portFocus: vec4f;
var portScene: texture_cube<f32>;
var portSceneSampler: sampler;

// Linear light until after direct, environmental and self-lit terms
// have been accumulated. A capturing probe cannot sample itself.
fn display(base:vec3f, n:vec3f, glow:vec3f, roughness:f32, metal:f32, direct:f32, occlusion:f32, glass:bool) -> vec4f {
  let eye = fragmentInputs.eye;
  let v = normalize(eye);
  let r = reflect(-v,n);
  let rough = clamp(roughness,.035,1.);
  let facing = saturate(dot(n,v));
  let horizon = pow(1.-facing,5.);
  let diffuse = base*(uniforms.skyColour*occlusion*(.84+.16*n.y)+uniforms.sunColour*direct*saturate(dot(n,uniforms.sun)));
  let air = smoothstep(-.29,.32,r.y);
  let ground = vec3f(.37,.31,.24);
  var ambient = uniforms.skyColour*mix(ground,vec3f(.84,1.12,1.58),air);
  let fade = uniforms.portFocus.w*(1.-smoothstep(27.,206.,distance(uniforms.cameraPosition-eye,uniforms.portFocus.xyz)));
  if (fade>0.) {
    let probe=textureSampleLevel(portScene,portSceneSampler,r*vec3f(1.,-1.,-1.),mix(.53,4.2,rough)).rgb;
    ambient=mix(ambient,probe*probe,fade);
  }
  let sheen = select(mix(vec3f(.041),base,metal),vec3f(.077),glass);
  let mirror = mix(sheen,vec3f(1.),horizon);
  let highlight = pow(saturate(dot(r,uniforms.sun)),mix(186.,5.,rough));
  let specular = mirror*(ambient*occlusion+uniforms.sunColour*highlight*direct*(3.1-2.6*rough));
  let reflected = specular*(1.-.56*rough);
  let body = diffuse*select(1.-.47*metal,.17,glass);
  let energy = max(vec3f(0.),body+glow*select(1.,1.33,glass)+reflected);
  let colour = pow(energy/(1.+.31*energy),vec3f(1./2.2));
  let fog = 1.-exp(-length(eye)*uniforms.haze.w);
  return vec4f(mix(colour,uniforms.haze.rgb,fog),1.);
}
`

export const taskLight = /* wgsl */ `
uniform apronEye: vec4f;
uniform lockLens: vec4f;
uniform lockAngle: vec4f;
uniform lockBay: vec4f;
${lampUniforms.map((name) => 'uniform ' + name + ': vec4f;').join('\n')}

fn beacon(p:vec3f,n:vec3f,v:vec3f,base:vec3f)->vec3f {
  let lens=uniforms.lockLens;
  let angle=uniforms.lockAngle;
  if(angle.z<=0. || p.y<lens.y-66.) { return vec3f(0.); }
  let hub=uniforms.lockBay.xy;
  let side=sign(p.xz-hub);
  let rel=(p-vec3f(hub.x+side.x*lens.x,lens.y,hub.y+side.y*lens.z))/lens.w;
  let rr=dot(rel,rel);
  if(rr>16400.) { return vec3f(0.); }
  var axis=select(angle.xy,-angle.xy,side.y>0.);
  if(side.x*side.y<0.){axis=vec2f(-axis.y,axis.x);}
  let axial=dot(axis,rel.xz);
  let w=.64+.192*max(0.,axial);
  let spread=exp(-max(0.,rr-axial*axial)/(w*w))*smoothstep(-.22,.46,axial);
  let source=-rel*inverseSqrt(.001+rr);
  let spec=pow(saturate(dot(n,normalize(source+v+.00001))),57.);
  let radiance=.49/(1.+.08*rr)+spread*5.4/(1.+.00187*rr);
  let paint=base*(.074+.716*saturate(dot(n,source)))+.43*spec;
  let core=(1.-smoothstep(.15,.315,rr))*step(.266,axial);
  return angle.z*vec3f(1.,.106,.023)*(radiance*paint+core*2.84);
}

fn fixture(p:vec3f,n:vec3f,v:vec3f,source:vec4f,lamp:vec4f,base:vec3f,shine:f32)->vec3f {
  let delta=source.xyz-p;
  let d=max(.001,dot(delta,delta));
  let rr=source.w*source.w;
  if (source.w<=.001 || d>rr*30.) { return vec3f(0.); }
  let l=delta*inverseSqrt(d);
  let cone=select(1.,smoothstep(-.25,.56,l.y),lamp.w<0.);
  let gain=cone*(1.-smoothstep(18.,30.,d/rr))/(1.+d/rr);
  let h=saturate(dot(n,normalize(l+v+.0001)));
  let fresnel=.073+.927*pow(1.-saturate(abs(dot(n,v))),4.);
  let spec=(.138*pow(h,13.)+.356*pow(h,149.))*shine*(.359+1.8*fresnel);
  return lamp.rgb*gain*(base*(.162+.89*saturate(dot(n,l)))+spec);
}

fn taskLights(p:vec3f,n:vec3f,base:vec3f,shine:f32)->vec3f {
  let toEye=uniforms.apronEye.xyz-p;
  let v=normalize(toEye+.00001);
  let warning=beacon(p,n,v,base);
  if (uniforms.apronEye.w<.5 || dot(toEye,toEye)>6400.) { return warning; }
  var spill=vec3f(0.);
${Array.from({ length: sockets }, (_, i) => '  spill+=fixture(p,n,v,uniforms.lampBase' + i + ',uniforms.lampPower' + i + ',base,shine);').join('\n')}
  return warning+spill*(1.-smoothstep(42.,80.,length(toEye)))/(1.+.54*spill);
}
`

export const contactLight = /* wgsl */ `
uniform partSpan: vec4f;
var portHeights: texture_2d<f32>;
var portHeightsSampler: sampler;
fn crest(uv:vec2f)->f32 {
  let z=textureSampleLevel(portHeights,portHeightsSampler,uv,0.).rg;
  return mix(uniforms.partSpan.z,uniforms.partSpan.w,dot(z,vec2f(.99610895,.00389105)));
}

// Compare bead, rail and pocket widths against the actual assembly.
fn relief(p:vec3f,px:f32)->vec3f {
  if (px>=.027) { return vec3f(0.); }
  let span=uniforms.partSpan.xy;
  let uv=p.xy/span+vec2f(.5,0.);
  let front=1.-smoothstep(.015,.22,crest(uv)-p.z);
  var hollow=0.;
  var polished=0.;
  let axis=array<vec2f,4>(vec2f(1.,0.),vec2f(0.,1.),vec2f(-1.,0.),vec2f(0.,-1.));
  for(var i=0;i<4;i++){
    let stepM=axis[i]/span;
    let edge=crest(uv+.013*stepM)-p.z;
    let joint=crest(uv+.048*stepM)-p.z;
    let pocket=crest(uv+.139*stepM)-p.z;
    hollow+=smoothstep(.005,.025,edge)+.66*smoothstep(.031,.094,joint)+.42*smoothstep(.057,.16,pocket);
    polished+=smoothstep(.006,.033,-edge);
  }
  let drip=smoothstep(.024,.114,crest(uv+vec2f(.0012,.12)/span)-p.z);
  return vec3f(min(.784,(.054+front*.211)*hollow),min(1.,polished)*front,drip*front)*(1.-smoothstep(.006,.027,px));
}
`
