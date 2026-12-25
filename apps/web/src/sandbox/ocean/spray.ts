import type { Scene } from '@babylonjs/core/scene'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Vector2, Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'

const vertexSource = `
precision highp float;
attribute vec3 position;
attribute vec2 uv;
uniform mat4 worldView,projection;
uniform vec4 seaState,impact;
uniform vec2 contactPoint;
uniform vec3 wind;
varying vec2 local;
varying float alpha;
varying float sheet;
void main(){
  vec3 seed=position;
  // A scalloped sheet of ejected water precedes the detached droplets.
  // Its rim stretches outward, fragments and falls back under gravity.
  sheet=step(seed.z,-.1);
  if(sheet>.5){
    float age=impact.x;
    float a=seed.x*6.2831853;
    float u=seed.y;
    float scallop=.53+.227*sin(9.*a+.5)+.142*sin(23.*a)+.13*sin(41.*a-3.*age);
    float speed=sqrt(impact.y)*(.42+scallop);
    float elevation=max(0.,age*(8.85*speed-4.905*age));
    float radial=3.55+.92*scallop+age*5.86+(1.-exp(-age*4.))*u*u*(1.84+scallop*3.02);
    vec2 xz=contactPoint+vec2(cos(a),sin(a))*radial+wind.xz*age*u*.14;
    float y=impact.z-.53+u*(elevation+1.2);
    local=vec2(a,u);
    alpha=smoothstep(.0,.09,age)*(1.-smoothstep(.32,1.39,age))*min(1.,impact.y*1.39);
    gl_Position=projection*worldView*vec4(xz.x,y,xz.y,1.);
    return;
  }
  float drop=step(.38,seed.z);
  float t=seaState.x;
  float wash=seaState.w;
  float age=mix(fract(t*(.72+.33*seed.x)+seed.z*32.)*1.31,impact.x-seed.y*.317,drop);
  float power=mix(wash,impact.y,drop);
  float angle=seed.x*6.2831853;
  vec2 direction=vec2(cos(angle),sin(angle));
  float drag=1.-exp(-1.08*max(0.,age));
  float spread=mix(3.,2.+seed.y*3.,drop)+drag*(7.+seed.z*13.)*power;
  vec2 xz=direction*spread+mix(vec2(.0),contactPoint,drop)+wind.xz*drag*.22;
  float grain=fract(seed.y*33.37+seed.x*31.88+seed.z*39.53);
  float vertical=mix(2.+seed.y*5.,4.+grain*8.+1.6*sin(9.*angle),drop);
  float y=impact.z+.42+vertical*age*sqrt(power)-4.905*age*age;
  vec4 viewPoint=worldView*vec4(xz.x,y,xz.y,1.);
  float width=(.045+.62*seed.y*seed.y*seed.y)*(.53+drag);
  vec2 planar=direction*(7.+seed.z*13.)*(1.-drag)*power+wind.xz*.22;
  vec2 along=(worldView*vec4(planar.x,vertical*sqrt(power)-9.81*age,planar.y,0.)).xy;
  along/=max(.0001,length(along));
  viewPoint.xy+=width*(uv.x*vec2(along.y,-along.x)+uv.y*along*(1.17+.8*(1.-drag)));
  local=uv;
  float fade=smoothstep(.0,.073,age)*(1.-smoothstep(.86,mix(1.31,2.59,drop),age));
  alpha=min(1.,power)*fade*smoothstep(impact.z-.8,impact.z+.6,y)*(.154+.44*(1.-seed.y));
  gl_Position=projection*viewPoint;
}
`
const fragmentSource = `
precision highp float;
varying vec2 local;
varying float alpha;
varying float sheet;
void main(){
  if(sheet>.5){
    float t=local.x, v=local.y;
    float lace=.48+.29*sin(77.*t+3.2*v+1.44*sin(18.*t+v))+.16*sin(196.*t-7.3*v)+.12*cos(371.*t+9.2*v);
    float veil=alpha*(.18+.37*lace)*(1.-smoothstep(.41,.87+.18*lace,v));
    gl_FragColor=vec4(mix(vec3(.34,.69,.74),vec3(.972,.996,.99),.37+.63*lace),veil);
    return;
  }
  float mask=max(0.,1.-dot(local,local));
  gl_FragColor=vec4(.852,.94,.976,alpha*mask*mask);
}
`
// One indexed draw. Seed attributes fix the ballistic paths in simulation
// time so paused frames, rewinds and changes in visual frame rate agree.
export function createSpray(scene: Scene, root: TransformNode) {
  const count = 3280,
    segments = 252,
    layers = 6
  const vertices = count * 4 + (segments + 1) * (layers + 1)
  const positions = new Float32Array(vertices * 3),
    uv = new Float32Array(vertices * 2)
  const indices = new Uint16Array(count * 6 + segments * layers * 6)
  let seed = 20431
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < count; i++) {
    const p = [rand(), rand(), rand()]
    for (let j = 0; j < 4; j++) positions.set(p, i * 12 + j * 3)
    uv.set([-1, -1, 1, -1, 1, 1, -1, 1], i * 8)
    const j = i * 4
    indices.set([j, j + 1, j + 2, j, j + 2, j + 3], i * 6)
  }
  for (let j = 0; j <= layers; j++) {
    for (let i = 0; i <= segments; i++) {
      const a = count * 4 + j * (segments + 1) + i,
        b = a + segments + 1
      positions.set([i / segments, j / layers, -1], a * 3)
      if (i < segments && j < layers)
        indices.set([a, b, a + 1, b, b + 1, a + 1], count * 6 + (j * segments + i) * 6)
    }
  }
  const mesh = new Mesh('Sea spray', scene)
  mesh.setVerticesData('position', positions)
  mesh.setVerticesData('uv', uv)
  mesh.setIndices(indices)
  mesh.alwaysSelectAsActiveMesh = true
  mesh.isPickable = false
  mesh.parent = root
  const material = new ShaderMaterial(
    'Entrained droplets',
    scene,
    { vertexSource, fragmentSource },
    {
      attributes: ['position', 'uv'],
      uniforms: ['worldView', 'projection', 'seaState', 'impact', 'contactPoint', 'wind'],
      needAlphaBlending: true,
    },
  )
  material.backFaceCulling = false
  material.disableDepthWrite = true
  mesh.material = material
  mesh.setEnabled(false)
  return {
    update(params: Vector4, impact: Vector4, point: Vector2, wind: Vector3) {
      const active = params.w > 0.022 || (impact.y > 0 && impact.x < 3)
      mesh.setEnabled(active)
      if (active)
        material
          .setVector4('seaState', params)
          .setVector4('impact', impact)
          .setVector2('contactPoint', point)
          .setVector3('wind', wind)
    },
    dispose() {
      material.dispose()
      mesh.dispose()
    },
  }
}
