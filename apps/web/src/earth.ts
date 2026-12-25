import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage'
import { Constants } from '@babylonjs/core/Engines/constants'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Scene } from '@babylonjs/core/scene'
import assets from './assets.json'

const vertexSource = `
  precision highp float;
  attribute vec3 position;
  uniform mat4 worldViewProjection, world;
  varying vec3 vNormal;
  void main(){
    vNormal=mat3(world)*position;
    gl_Position=worldViewProjection*vec4(position,1.);
  }`
const earthSource = `
  precision highp float;
  varying vec3 vNormal;
  uniform vec3 eye;
  uniform float meridian;
  uniform sampler2D dayMap,nightMap;
  const vec3 light=vec3(-.21,.65,.73);
  void main(){
    vec3 n=normalize(vNormal), v=normalize(eye-vNormal);
    vec2 coord=vec2(atan(n.x,n.z)*.159154943+meridian,asin(n.y)*.318309886+.5);
    vec3 terrain=texture2D(dayMap,coord).rgb;
    vec3 night=texture2D(nightMap,coord).rgb;
    float mu=dot(n,light), daylight=smoothstep(-.18,.44,mu);
    float rim=1.-max(dot(v,n),.0);
    float water=smoothstep(.02,.16,terrain.b-terrain.r);
    float highlight=pow(max(0.,dot(v,reflect(-light,n))),18.)*water;
    float cities=max(0.,night.r-.08);
    vec3 dark=vec3(.015,.029,.054)+terrain*vec3(.023,.046,.084)+
              vec3(2.15,1.43,.65)*pow(cities,1.07);
    vec3 day=pow(terrain,vec3(1.08))*vec3(.73,.92,1.07)+vec3(.014,.042,.096)+
             vec3(.22,.30,.38)*highlight+water*vec3(.0,.073,.21);
    vec3 c=mix(dark,day*(.38+.83*max(0.,mu)),daylight);
    c+=vec3(.16,.45,1.)*pow(rim,2.6)*(.1+1.35*daylight);
    c+=vec3(.69,.82,1.)*pow(rim,12.)*(.12+.88*daylight);
    gl_FragColor=vec4(c,1.);
  }`
const airSource = `
  precision highp float;
  varying vec3 vNormal;
  uniform vec3 eye;
  void main(){
    vec3 ray=normalize(vNormal-eye);
    float d=length(cross(eye,ray))-1.;
    if(d<-.006) discard;
    float l=smoothstep(-.37,.56,dot(normalize(eye-dot(eye,ray)*ray),vec3(-.21,.65,.73)));
    float glow=(.72*exp(-max(d,0.)*106.)+.21*exp(-max(d,0.)*26.)+.05*exp(-max(d,0.)*8.))*(.1+.9*l);
    gl_FragColor=vec4(.19,.51,1.,glow);
  }`

// A seeded celestial background. This material never samples simulation RNG.
const skySource = `
  precision highp float;
  varying vec3 vNormal;
  uniform float seed;
  float hash(vec2 p){
    vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
    p3+=dot(p3,p3.yzx+33.33);
    return fract((p3.x+p3.y)*p3.z);
  }
  float layer(vec2 uv,float scale,float gate){
    vec2 g=uv*scale;
    vec2 cell=floor(g);
    float h=hash(cell);
    vec2 p=fract(g)-.5;
    p-=.58*(vec2(hash(cell+5.),hash(cell+36.))-.5);
    float r=length(p)*10.;
    return step(gate,h)*(.12+.72*pow(hash(cell-13.),4.))*(exp(-r*r*2.)+.03*exp(-r*r*.23));
  }
  void main(){
    vec3 n=normalize(vNormal);
    vec2 uv=vec2(atan(n.x,n.z),asin(n.y))+seed*.001;
    vec3 c=vec3(.014,.022,.04)+.5*vec3(.011,.023,.052)*(1.+sin(n.x*5.+n.y*3.));
    c+=vec3(.76,.86,1.)*(layer(uv,104.,.92)+.63*layer(uv,160.,.91));
    c+=vec3(1.,.94,.86)*layer(uv,62.,.957);
    gl_FragColor=vec4(c,1.);
  }`

// The same four programs in WGSL. WebGPU cannot read GLSL without a compiler that
// Babylon would fetch from a CDN. Change both versions together: tests/webgpu.spec.ts compares them.
const wgslVertex = `
  attribute position: vec3f;
  uniform worldViewProjection: mat4x4f;
  uniform world: mat4x4f;
  varying vNormal: vec3f;
  @vertex
  fn main(input: VertexInputs) -> FragmentInputs {
    let turn=mat3x3f(uniforms.world[0].xyz,uniforms.world[1].xyz,uniforms.world[2].xyz);
    vertexOutputs.vNormal=turn*vertexInputs.position;
    vertexOutputs.position=uniforms.worldViewProjection*vec4f(vertexInputs.position,1.);
  }`
const wgslEarth = `
  varying vNormal: vec3f;
  uniform eye: vec3f;
  uniform meridian: f32;
  var dayMapSampler: sampler;
  var dayMap: texture_2d<f32>;
  var nightMapSampler: sampler;
  var nightMap: texture_2d<f32>;
  const light=vec3f(-.21,.65,.73);
  @fragment
  fn main(input: FragmentInputs) -> FragmentOutputs {
    let n=normalize(fragmentInputs.vNormal);
    let v=normalize(uniforms.eye-fragmentInputs.vNormal);
    let coord=vec2f(atan2(n.x,n.z)*.159154943+uniforms.meridian,asin(n.y)*.318309886+.5);
    let terrain=textureSample(dayMap,dayMapSampler,coord).rgb;
    let night=textureSample(nightMap,nightMapSampler,coord).rgb;
    let mu=dot(n,light);
    let daylight=smoothstep(-.18,.44,mu);
    let rim=max(0.,1.-max(dot(v,n),0.));
    let water=smoothstep(.02,.16,terrain.b-terrain.r);
    let highlight=pow(max(0.,dot(v,reflect(-light,n))),18.)*water;
    let cities=max(0.,night.r-.08);
    let dark=vec3f(.015,.029,.054)+terrain*vec3f(.023,.046,.084)+
             vec3f(2.15,1.43,.65)*pow(cities,1.07);
    let day=pow(terrain,vec3f(1.08))*vec3f(.73,.92,1.07)+vec3f(.014,.042,.096)+
            vec3f(.22,.30,.38)*highlight+water*vec3f(.0,.073,.21);
    var c=mix(dark,day*(.38+.83*max(0.,mu)),daylight);
    c+=vec3f(.16,.45,1.)*pow(rim,2.6)*(.1+1.35*daylight);
    c+=vec3f(.69,.82,1.)*pow(rim,12.)*(.12+.88*daylight);
    fragmentOutputs.color=vec4f(c,1.);
  }`
const wgslAir = `
  varying vNormal: vec3f;
  uniform eye: vec3f;
  @fragment
  fn main(input: FragmentInputs) -> FragmentOutputs {
    let eye=uniforms.eye;
    let ray=normalize(fragmentInputs.vNormal-eye);
    let d=length(cross(eye,ray))-1.;
    if(d<-.006){discard;}
    let l=smoothstep(-.37,.56,dot(normalize(eye-dot(eye,ray)*ray),vec3f(-.21,.65,.73)));
    let glow=(.72*exp(-max(d,0.)*106.)+.21*exp(-max(d,0.)*26.)+.05*exp(-max(d,0.)*8.))*(.1+.9*l);
    fragmentOutputs.color=vec4f(.19,.51,1.,glow);
  }`
const wgslSky = `
  varying vNormal: vec3f;
  uniform seed: f32;
  fn hash(p: vec2f) -> f32 {
    var p3=fract(p.xyx*vec3f(.1031,.1030,.0973));
    p3+=dot(p3,p3.yzx+33.33);
    return fract((p3.x+p3.y)*p3.z);
  }
  fn layer(uv: vec2f,scale: f32,gate: f32) -> f32 {
    let g=uv*scale;
    let cell=floor(g);
    let h=hash(cell);
    let p=fract(g)-.5-.58*(vec2f(hash(cell+5.),hash(cell+36.))-.5);
    let r=length(p)*10.;
    return step(gate,h)*(.12+.72*pow(hash(cell-13.),4.))*(exp(-r*r*2.)+.03*exp(-r*r*.23));
  }
  @fragment
  fn main(input: FragmentInputs) -> FragmentOutputs {
    let n=normalize(fragmentInputs.vNormal);
    let uv=vec2f(atan2(n.x,n.z),asin(n.y))+uniforms.seed*.001;
    var c=vec3f(.014,.022,.04)+.5*vec3f(.011,.023,.052)*(1.+sin(n.x*5.+n.y*3.));
    c+=vec3f(.76,.86,1.)*(layer(uv,104.,.92)+.63*layer(uv,160.,.91));
    c+=vec3f(1.,.94,.86)*layer(uv,62.,.957);
    fragmentOutputs.color=vec4f(c,1.);
  }`

export function buildPlanet(scene: Scene, seed: number, onError: (s: string) => void) {
  const sphere = CreateSphere('earth', { diameter: 2, segments: 96 }, scene)
  const atmosphere = CreateSphere('atmosphere', { diameter: 2.6, segments: 64 }, scene)
  const sky = CreateSphere('stars', { diameter: 180, segments: 32 }, scene)
  sky.isPickable = atmosphere.isPickable = false
  const native = scene.getEngine().isWebGPU
  const shade = (name: string, glsl: string, wgsl: string, samplers: string[] = []) => {
    const mat = new ShaderMaterial(
      name,
      scene,
      native
        ? { vertexSource: wgslVertex, fragmentSource: wgsl }
        : { vertexSource, fragmentSource: glsl },
      {
        attributes: ['position'],
        uniforms: ['world', 'worldViewProjection', 'eye', 'meridian', 'seed'],
        samplers,
        shaderLanguage: native ? ShaderLanguage.WGSL : ShaderLanguage.GLSL,
      },
    )
    mat.onError = () => onError('Graphics shader unavailable')
    return mat
  }
  const earth = shade('Earth', earthSource, wgslEarth, ['dayMap', 'nightMap'])
  const air = shade('Rim', airSource, wgslAir)
  const background = shade('Background', skySource, wgslSky)
  for (const [i, map] of assets.maps.entries()) {
    const tex = new Texture(
      '/' + map.file + '?v=' + map.sha256,
      scene,
      false,
      true,
      Texture.TRILINEAR_SAMPLINGMODE,
      undefined,
      () => onError('Earth map unavailable'),
    )
    tex.wrapV = Texture.CLAMP_ADDRESSMODE
    earth.setTexture(i ? 'nightMap' : 'dayMap', tex)
  }
  air.backFaceCulling = background.backFaceCulling = false
  air.sideOrientation = Constants.MATERIAL_ClockWiseSideOrientation
  air.backFaceCulling = true
  air.alpha = 0.99
  air.alphaMode = Constants.ALPHA_ADD
  earth.setFloat('meridian', 0.365)
  sphere.material = earth
  atmosphere.material = air
  sky.material = background
  background.setFloat('seed', seed)
  return {
    sphere,
    update(camera: Vector3, stars: boolean) {
      earth.setVector3('eye', camera)
      air.setVector3('eye', camera)
      sky.position.copyFrom(camera)
      sky.setEnabled(stars)
    },
  }
}
