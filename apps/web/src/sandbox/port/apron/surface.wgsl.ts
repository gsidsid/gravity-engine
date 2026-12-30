import { routes } from '../../districts/routes.wgsl.ts'
import { curveWGSL } from '../../land/curve.ts'
import { heatedFloorKind } from '../../light/glsl.ts'
import { encodeNormal } from '../../light/normal.wgsl.ts'
import { layers, metresPerTile, slopeRange } from '../../light/substance.ts'
import { lettering } from '../exterior/ink.wgsl.ts'
import { sites } from './sites.wgsl.ts'

const varyings = /* wgsl */ `
varying site: vec3f;
varying normalWS: vec3f;
varying eye: vec3f;
varying uv: vec2f;
#ifdef VERTEXCOLOR
varying pigment: vec3f;
#endif
#ifdef SHOULDER
varying verge: vec3f;
#endif
#ifdef HEATED
flat varying heated: f32;
#endif
`

const vertexSource = /* wgsl */ `
${varyings}
${curveWGSL}
uniform world: mat4x4f;
uniform viewProjection: mat4x4f;
uniform projection: mat4x4f;
uniform cameraPosition: vec3f;
attribute position: vec3f;
attribute normal: vec3f;
attribute uv: vec2f;
#ifdef VERTEXCOLOR
attribute color: vec4f;
#endif
#ifdef SHOULDER
attribute vergeProfile: vec3f;
#endif
#ifdef HEATED
attribute portFace: vec4f;
#endif
#ifdef INSTANCES
attribute world0: vec4f;
attribute world1: vec4f;
attribute world2: vec4f;
attribute world3: vec4f;
#endif
@vertex
fn main(input: VertexInputs)-> FragmentInputs {
  var model = uniforms.world;
  var sitePosition = input.position;
#ifdef INSTANCES
  let parcel = mat4x4f(input.world0,input.world1,input.world2,input.world3);
  model = parcel;
#ifdef THIN_INSTANCES
  model = uniforms.world*parcel;
  sitePosition = (parcel*vec4f(input.position,1.)).xyz;
#endif
#endif
  let frame = mat3x3f(model[0].xyz,model[1].xyz,model[2].xyz);
  let offset = frame*input.position;
  var eye = uniforms.cameraPosition-model[3].xyz-offset;
  eye.y += fall(model[3].xz+offset.xz);
  vertexOutputs.position = uniforms.viewProjection*vec4f(-eye,0.)+uniforms.projection[3];
  vertexOutputs.normalWS = frame*(input.normal/max(vec3f(1.e-9),vec3f(dot(frame[0],frame[0]),dot(frame[1],frame[1]),dot(frame[2],frame[2]))));
  vertexOutputs.site = sitePosition;
  vertexOutputs.eye = eye;
  vertexOutputs.uv = input.uv;
#ifdef VERTEXCOLOR
  vertexOutputs.pigment = input.color.rgb;
#endif
#ifdef SHOULDER
  vertexOutputs.verge = input.vergeProfile;
#endif
#ifdef HEATED
  vertexOutputs.heated = input.portFace.x;
#endif
}
`

const fragmentSource = /* wgsl */ `
${varyings}
${encodeNormal}
${routes}
#ifndef BASALT
${lettering}
#endif
uniform climate: f32;
uniform portShare: f32;
uniform hasRoads: f32;
uniform fluxOrigin: vec3f;
uniform fluxScale: vec3f;
var portFlux: texture_3d<f32>;
var portFluxSampler: sampler;
var surfaceMap: texture_2d<f32>;
var surfaceMapSampler: sampler;
#ifndef INSPECTION
var grainMap: texture_2d_array<f32>;
var grainMapSampler: sampler;
var finishMap: texture_2d_array<f32>;
var finishMapSampler: sampler;
#else
uniform sunward: vec3f;
uniform sunColour: vec3f;
uniform skyColour: vec3f;
uniform haze: vec4f;
#endif

fn hash(p:vec2f)->f32 {
  var a=fract(p.xyx*.1031);
  a+=dot(a,a.yzx+33.33);
  return fract((a.x+a.y)*a.z);
}
fn noise(p:vec2f)->f32 {
  let i=floor(p);
  let u=fract(p);
  let t=u*u*(3.-2.*u);
  return mix(mix(hash(i),hash(i+vec2f(1.,0.)),t.x),mix(hash(i+vec2f(0.,1.)),hash(i+1.),t.x),t.y);
}
fn field(p:vec2f, px:f32)->f32 {
  if (px>=.83) { return .5; }
  return mix(noise(p),.5,smoothstep(.19,.83,px));
}
fn wind(p:vec2f)->vec2f { return mat2x2f(.917,-.399,.399,.917)*p; }
fn rim(d:f32,r:f32,width:f32)->f32 {
  let px=max(.0001,width);
  return saturate((r-d)/px+.5)*min(1.,2.*r/px);
}

${sites}

#ifndef BASALT
fn markings(base:vec3f, p:vec2f, dx:vec2f, dy:vec2f, px:f32, uv:vec2f, ux:vec2f, uy:vec2f)->vec3f {
#ifdef LANES
  let coat = readPrint(inkMap,inkFar,inkFarSampler,uniforms.inkGrid,uniforms.inkPlace,uniforms.inkScale,uv,ux,uy);
  let paint = coat.rgb;
  let cover = coat.a;
#else
  let coat = readMarks(inkMap,inkFar,inkFarSampler,uniforms.inkGrid,uniforms.inkPlace,p,dx,dy,uv,ux,uy);
  if (coat.a<.002) { return base; }
  let soot = clamp(dot(base,vec3f(.299,.587,.114))/uniforms.inkScale.x,.35,1.08);
  let broad = noise(p*.21+3.7);
  var wear = .95-.12*broad*broad;
  if (px<.09) {
    let grain = .6*noise(p*9.3)+.4*noise(p*29.);
    let keep = saturate((grain-.17-.2*broad*broad)/max(.02,px*6.)+.5);
    wear = mix(keep,wear,smoothstep(.02,.09,px));
  }
  let paint = coat.rgb*mix(1.,soot,.75)*wear;
  let cover = coat.a*wear;
#endif
  let tone = pow(max(base,vec3f(0.)),vec3f(2.2))*(1.-cover)+paint;
  return pow(max(tone,vec3f(0.)),vec3f(1./2.2));
}
#endif

@fragment
fn main(input:FragmentInputs)->FragmentOutputs {
  let p=input.site.xz;
  let dx=dpdx(p);
  let dy=dpdy(p);
  let worldX=-dpdx(input.eye);
  let worldY=-dpdy(input.eye);
  let px=max(.0001,.5*(length(dx)+length(dy)));
  let width=abs(dx)+abs(dy);
  let ux=dpdx(input.uv);
  let uy=dpdy(input.uv);
  let view=normalize(input.eye);
  var n=normalize(input.normalWS);
  n=select(n,-n,dot(n,view)<0.);
  let colour=textureSampleGrad(surfaceMap,surfaceMapSampler,input.uv,ux,uy).rgb;
  if (uniforms.portShare<1. && fract(52.982*fract(dot(floor(input.position.xy),vec2f(.06711056,.00583715))))>=uniforms.portShare) { discard; }
  var c=colour;
#ifdef VERTEXCOLOR
  c*=input.pigment;
#endif
#ifndef BASALT
  c=markings(c,p,dx,dy,px,input.uv,ux,uy);
#endif
  c*=.66;
#ifdef LANES
  let pools=noise(p*.0571)+.43*noise(p*.374);
  c*=.967+.081*(pools-.68)-smoothstep(.66,1.17,pools)*.207;
  c+=vec3f(.027,.021,.013)*pools;
#endif
#ifdef RANGE
#ifndef LANES
  let oil=smoothstep(.548,.873,.54*noise(p*.148)+.54*noise(p*vec2f(.727,.348)));
  c*=1.037-.097*oil;
#endif
  c=infield(p,input.site.y,length(width),c);
#endif
#ifdef COPPER
  c=pressureTiles(p,input.verge,px,c);
#endif
#ifdef FROST
  c=brine(p,input.verge,length(width),c,dx,dy);
#endif
#ifdef PAD
  c=hardstand(p,px,c);
#endif
#ifdef BASALT
  c=basalt(input.site,n,px,c);
#endif
  var base=pow(saturate(c),vec3f(2.2));
  var rough=.87;
  var ao=1.;
  var metal=0.;
  let pigment=field(p*.043,px*.043)*.6+field(p*.17+31.,px*.17)*.4;
  let fine=field(p*1.3+7.,px*1.3);
  base*=1.+.34*(pigment-.5)+.12*(fine-.5);
#ifndef BASALT
#ifndef LANES
  let slab=vec2f(p.x/12.+.5*(floor(p.y/8.)-floor(p.y/16.)*2.),p.y/8.);
  let joint=min(fract(slab),1.-fract(slab))*vec2f(12.,8.);
  let footprint=max(width,vec2f(.0001));
  let cut=saturate((.013-joint)/footprint+.5)*min(vec2f(1.),.026/footprint);
  let close=1.-smoothstep(.3,1.6,px);
  let worn=max(cut.x,cut.y)*close;
  let grit=field(p*2.11,px*2.11);
  let cloud=field(wind(p)*vec2f(.33,.64),px*.64);
  let flecks=field(wind(p)*8.1,px*8.1);
  base*=1.+.12*(hash(floor(slab))-.5)*close-.48*worn+.5*(grit-.5)+.52*(flecks-.5)+.23*(cloud-.5);
  ao*=1.-.32*worn;
#ifdef RANGE
  // Rocket exhaust scours the paint in the middle, then deposits a
  // ragged ring of soot. The angular streaks filter out with distance.
  let d=length(p);
  if (d<46. && px<4.) {
    let u=p/max(.15,d);
    let jets=.57*noise(u*4.7+d*.093)+.43*field(u*19.+d*.14,px*19./max(1.,d));
    let r=d/(.62+.81*jets);
    let flakes=.6*fine+.4*grit;
    let soot=smoothstep(2.,8.,r)*(1.-smoothstep(9.,34.,r))*(.32+.55*jets);
    let blast=(1.-smoothstep(1.,7.,r+1.61*(flakes-.5)))*(.23+.48*flakes);
    let fade=1.-smoothstep(1.5,4.,px);
    base=mix(base,vec3f(.024,.022,.021)*(.68+.63*grit),soot*fade);
    base=mix(base,vec3f(.104,.098,.089)*(.41+flakes),blast*fade);
  }
#endif
#endif
#endif
#ifndef INSPECTION
#ifdef LANES
  let layer=${layers.asphalt};
  let tile=${metresPerTile[layers.asphalt]}.;
  let scale=${slopeRange[layers.asphalt]};
#else
  let layer=${layers.concrete};
  let tile=${metresPerTile[layers.concrete]}.;
  let scale=${slopeRange[layers.concrete]};
#endif
  let at=p/tile;
  let grain=textureSampleGrad(grainMap,grainMapSampler,at,layer,dx/tile,dy/tile);
  let skin=textureSampleGrad(finishMap,finishMapSampler,at,layer,dx/tile,dy/tile);
  base*=grain.rgb*(1.72+.56*noise(at*.067+3.));
  rough=clamp(.32*skin.b+.64+.1*(pigment-.5),.35,.96);
  metal=skin.a*.6;
  ao*=.72+.28*smoothstep(.1,.6,grain.a);
  let x=cross(worldY,n);
  let y=cross(n,worldX);
  let area=dot(worldX,x);
  if (abs(area)>1e-12 && px<.2) {
    let slope=(skin.rg*2.-1.)*scale*(1.-smoothstep(.01,.2,px));
    let grad=(x*dot(slope,dx)+y*dot(slope,dy))/area;
    n=normalize(n+grad*min(1.,1.2/max(.00001,length(grad))));
  }
#endif
  if (uniforms.hasRoads>.5 && input.site.y<.109 && n.y>.91 && (abs(p.x)>931. || abs(p.y)>923.)) {
    let guide=surveyedRoad(p,px,pigment);
    let road=roadCoverage(guide.w,px);
    base=mix(base,guide.rgb,road);
    rough=mix(rough,.78,road);
  }
  let uvw=(input.site-uniforms.fluxOrigin)*uniforms.fluxScale;
  let fieldLight=textureSampleLevel(portFlux,portFluxSampler,uvw,0.).rg;
  let lamps=(vec3f(1.,.52,.2)*fieldLight.x+vec3f(.42,.72,1.)*fieldLight.y)*.55;
  var glow=base*lamps;
#ifdef RANGE
#ifndef LANES
  let r=length(p)-43.721;
  let ray=fract(atan2(p.x,p.y+.0001)*5.092958)-.5;
  glow+=vec3f(.231,.092,.027)*exp(-1.17*r*r-56.*ray*ray)/(1.+px*px);
#endif
#endif
#ifdef FROST
  let lamp=fract(atan2(p.x,p.y+.0001)*7.63943727+.5)-.5;
  let radius=length(p)-45.47;
  let embers=abs(p.x)-40.69;
  let repeat=fract(p.y/23.+.5)-.5;
  let hard=1.-smoothstep(1470.,1528.,abs(p.y));
  let lights=exp(-1.81*radius*radius-32.*lamp*lamp)+exp(-1.37*embers*embers-66.*repeat*repeat)*hard;
  glow+=vec3f(.392,.178,.031)*lights/(1.+px*px);
#endif
  let luma=dot(base,vec3f(.3,.6,.1));
  base+=(1.-metal)*.015*(1.-smoothstep(0.,.061,luma))*mix(vec3f(1.),base/max(.002,luma),.5);
#ifdef INSPECTION
  let diffuse=uniforms.skyColour*ao+uniforms.sunColour*max(0.,dot(n,uniforms.sunward));
  let reflected=reflect(-view,n);
  let spec=pow(saturate(dot(reflected,uniforms.sunward)),mix(75.,12.,rough));
  let sky=mix(vec3f(.059,.048,.036),vec3f(.29,.44,.67),smoothstep(-.1,.45,reflected.y));
  let film=sky*(.03+.18*pow(1.-saturate(dot(n,view)),4.))+.067*spec*uniforms.sunColour;
  let shaded=pow(max(base*diffuse+glow+film,vec3f(0.)),vec3f(1./2.2));
  let fog=1.-exp(-length(input.eye)*uniforms.haze.w);
  fragmentOutputs.color=vec4f(mix(shaded,uniforms.haze.rgb,fog),1.);
#else
#ifdef HEATED
  let code=select(1.,${heatedFloorKind}.,input.heated<-.5);
#else
  let code=1.;
#endif
  fragmentOutputs.fragData0=vec4f(pow(max(glow,vec3f(0.)),vec3f(1./2.2)),0.);
  fragmentOutputs.fragData1=encodeNormal(n);
  fragmentOutputs.fragData2=vec4f(sqrt(saturate(base)),rough);
  fragmentOutputs.fragData3=vec4f(metal,1.,ao,code/255.);
#endif
}
`
export const apronSurface = { vertexSource, fragmentSource }
