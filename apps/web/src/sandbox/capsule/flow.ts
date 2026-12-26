import type { Scene } from '@babylonjs/core/scene'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { Constants } from '@babylonjs/core/Engines/constants'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { tau } from '../vessel/geometry'

// Four nested surfaces approximate optical thickness through a curved
// shock front. The same draw emits deterministic, camera-facing fragments.
const vertexSource = `
  precision highp float;
  attribute vec3 position,normal;
  attribute vec4 color;
  uniform float t,heat;
  uniform vec3 cameraPosition;
  uniform mat4 world,worldViewProjection;
  varying vec4 stream;
  varying vec3 n,view;
  varying vec2 parcel;
  void main(){
    vec3 p=position;
    stream=color;
    if(color.w>.5){
      float id=color.x,a=color.y;
      float age=fract(id*12.69+t*(8.+floor(id*12.))/6.2831853);
      float travel=max(0.,age-position.x*(.046+.096*id));
      float run=2.5+4.5*fract(id*71.1);
      float spread=.59+1.06*fract(id*22.21);
      a+=.103*sin(travel*9.+a)*travel;
      vec2 radial=vec2(cos(a),sin(a));
      p=vec3(1.184-travel*run,radial*(.917+travel*spread));
      vec3 tangent=vec3(-run,radial*spread);
      vec3 eye=(cameraPosition-world[3].xyz)*mat3(world)/dot(world[0].xyz,world[0].xyz);
      vec3 across=cross(tangent,eye-p);
      p+=across/max(.001,length(across))*position.y*(.002+.007*id)*(1.-position.x*.84);
      stream=vec4(position.x,age,id,1.);
    }else{
      float d=color.z,a=color.y;
      float wave=sin(a*5.+d*4.-t*6.)+.52*sin(a*13.-d*8.+t*14.);
      float ripple=(.006+.011*min(d,2.))*smoothstep(.29,1.67,d);
      p.yz+=wave*ripple*heat*vec2(cos(a),sin(a));
    }
    parcel=p.yz;
    // Inverse transpose for the stretched bow. The flow axes are orthogonal.
    mat3 pose=mat3(world);
    n=pose*(normal/vec3(dot(pose[0],pose[0]),dot(pose[1],pose[1]),dot(pose[2],pose[2])));
    view=cameraPosition-(world*vec4(p,1.)).xyz;
    gl_Position=worldViewProjection*vec4(p,1.);
  }`

const fragmentSource = `
  precision highp float;
  uniform float t,heat,failed,inside;
  varying vec4 stream;
  varying vec3 n,view;
  varying vec2 parcel;
  float randomCell(vec2 i){
    vec3 h=fract(i.xyx*vec3(.11369,.13787,.1087));
    h+=dot(h,h.zxy+19.73);
    return fract((h.x+h.y)*h.z);
  }
  float eddy(vec2 st){
    vec2 i=floor(st),f=fract(st);
    f=f*f*(3.-2.*f);
    return mix(mix(randomCell(i),randomCell(i+vec2(1.,0.)),f.x),
               mix(randomCell(i+vec2(0.,1.)),randomCell(i+1.),f.x),f.y);
  }
  void main(){
    if(stream.w>.5){
      float age=stream.y;
      float k=smoothstep(.22,.86,heat)*(1.+.22*failed)*smoothstep(0.,.072,age)
        *(1.-age)*(1.-stream.x)*(.33+1.61*stream.z);
      gl_FragColor=vec4(mix(vec3(1.,.29,.039),vec3(1.,.91,.54),k*.41)*k,1.);
      return;
    }
    float layer=stream.x,a=stream.y,d=stream.z;
    // From within a luminous shell the exit surface emits toward
    // the observer too. Do not draw both crossings from outside.
    float facing=dot(normalize(n),normalize(view));
    float look=inside>.5?abs(facing):max(facing,0.);
    float edge=pow(1.-look*.76,2.);
    float bow=exp(-d*1.47);
    float fade=1.-smoothstep(.54+1.1*heat,2.14+4.56*heat,d);
    // Evaluate in metres along the moving shell, including its pole.
    // Advect across the nose into the shearing layer over the shoulder.
    // The two periodic terms share a phase on both sides of the mesh seam.
    vec2 at=parcel/(.92+.26*layer);
    float age=1.97*d+dot(at,at)*.42;
    vec2 wave=vec2(cos(3.*t-3.2*age),sin(4.*t-2.7*age));
    vec2 slow=at*4.6+.54*wave;
    float fold=eddy(slow)+.44*eddy(2.45*slow+wave);
    vec2 ribs=at*vec2(21.,16.)+vec2(fold*4.5,fold*2.)+wave;
    float wake=eddy(ribs)+.48*eddy(ribs*vec2(2.7,3.5)+2.*wave);
    float intensity=.68*fold+.35*wake;
    float tail=smoothstep(.13,.91,d);
    float shift=sin(6.*a+3.*d-t*6.)*.9+.78*cos(11.*a-d*4.+t*8.);
    float u=a+(.012+.018*min(2.,d))*shift;
    float ridge=.5+.5*sin(17.*u+layer*2.+.63*sin(9.*a-d*11.+t*18.)+1.45*wake);
    float fine=.5+.5*sin(43.*u+.97*cos(4.*a+d*6.-t*15.)+1.9*fold);
    float vein=pow(ridge,4.)*(.42+.58*fine)+.35*pow(fine,6.);
    float silk=pow(1.-smoothstep(.012,.26,abs(.85-intensity)),2.);
    float sheets=.28+1.23*smoothstep(.46,1.18,intensity)+.47*silk;
    float hot=(.22*bow+.052+.76*edge)*sheets+
      tail*((.15+.54*edge)*vein+.1*shift)+.052;
    float opacity=exp(-d*.43)*fade*heat*(1.-layer*.74)*smoothstep(0.,.16,look);
    vec3 gas=mix(vec3(.62,.052,.051),vec3(1.4,.368,.07),smoothstep(.52,.87,intensity));
    vec3 amber=mix(gas,vec3(1.32,.58,.16),.21*bow+tail*.48*vein);
    vec3 light=amber*hot+vec3(.46,.51,.44)*hot*hot*(1.-layer)*heat;
    gl_FragColor=vec4(max(vec3(0.),light)*opacity,1.);
  }`

export function flow(scene: Scene, root: TransformNode) {
  const mesh = new Mesh('Return article • shock and ablation', scene)
  const m = new ShaderMaterial(
    'Entry flow',
    scene,
    { vertexSource, fragmentSource },
    {
      attributes: ['position', 'normal', 'color'],
      uniforms: ['world', 'worldViewProjection', 'cameraPosition', 't', 'heat', 'failed', 'inside'],
      needAlphaBlending: true,
    },
  )
  m.alphaMode = Constants.ALPHA_ONEONE
  m.disableDepthWrite = true
  const pos: number[] = [],
    norm: number[] = [],
    param: number[] = [],
    idx: number[] = []
  const steps = 64,
    rows = 36
  for (let i = 0; i < 4; i++) {
    const layer = i / 3,
      cap = 0.46 + 0.15 * layer,
      width = 0.939 + 0.257 * layer
    for (let j = 0; j <= rows; j++) {
      const angle = (Math.min(j, 8) * Math.PI) / 16
      const tail = Math.max(0, j - 8) * 0.228
      const x = 1.111 + cap * Math.cos(angle) - tail,
        r = width * Math.sin(angle) + tail * (0.112 + 0.087 * layer)
      for (let k = 0; k <= steps; k++) {
        const a = (k * tau) / steps,
          c = Math.cos(a),
          s = Math.sin(a)
        const base = pos.length / 3
        pos.push(x, r * c, r * s)
        norm.push(Math.cos(angle) / cap, (Math.sin(angle) * c) / width, (Math.sin(angle) * s) / width)
        param.push(layer, a, cap * (1 - Math.cos(angle)) + tail, 0)
        if (j === rows || k === steps) continue
        const next = base + steps + 1
        if (j) idx.push(base, base + 1, next)
        idx.push(next, base + 1, next + 1)
      }
    }
  }
  for (let i = 0; i < 112; i++) {
    const b = pos.length / 3
    for (const [x, y] of [
      [0, -1],
      [0, 1],
      [1, 1],
      [1, -1],
    ]) {
      pos.push(x, y, 0)
      norm.push(1, 0, 0)
      param.push((i * 0.754877666) % 1, ((i * 0.618033988) % 1) * tau, 0, 1)
    }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3, b + 2, b + 1, b, b + 3, b + 2, b)
  }
  mesh.setVerticesData('position', new Float32Array(pos))
  mesh.setVerticesData('normal', new Float32Array(norm))
  mesh.setVerticesData('color', new Float32Array(param))
  mesh.setIndices(idx)
  mesh.parent = root
  mesh.material = m
  mesh.isPickable = false
  return {
    update(t: number, heat: number, failed: boolean, inside = false) {
      m.backFaceCulling = !inside
      m.setFloat('inside', Number(inside))
      mesh.setEnabled(heat > 0.0001)
      m.setFloat('t', t).setFloat('heat', heat).setFloat('failed', Number(failed))
    },
    dispose() {
      m.dispose()
    },
  }
}
