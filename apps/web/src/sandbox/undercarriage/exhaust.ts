import { Vector2 } from '@babylonjs/core/Maths/math.vector'
import type { Scene } from '@babylonjs/core/scene'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Constants } from '@babylonjs/core/Engines/constants'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { Shell, add, along, mul, tau } from '../vessel/geometry'
import { registerReveal } from '../vessel/reveal'
import { floods } from './fittings'
import { landingGeometry } from './layout'

const vertexSource = `
  precision highp float;
  attribute vec3 position,normal;
  attribute vec4 color;
  attribute vec2 uv;
  uniform mat4 world,worldView,projection,worldViewProjection;
  uniform vec3 cameraPosition;
  uniform float power,lights;
  uniform vec2 vanes;
  varying vec3 sampleAt,ray;
  varying float phase,face,reach;
  void main(){
    sampleAt=vec3(0.);
    ray=vec3(0.);
    face=0.;
    phase=0.;
    reach=0.;
    // A lens and a jet share one additive pass, with depth
    // occlusion from the opaque eyebrow and nacelle.
    if(color.w>0.){
      vec3 p=(worldView*vec4(position,1.)).xyz;
      vec3 axis=normalize(mat3(worldView)*normal);
      face=dot(normalize(-p),axis);
      if(lights<=0.||face<=.0){gl_Position=vec4(2.,2.,2.,1.);return;}
      phase=step(.15,abs(color.x));
      if(color.x<0.){
        sampleAt.xy=uv;
        reach=-2.;
        gl_Position=projection*vec4(p,1.);
        return;
      }
      float ratio=max(1.,abs(p.z)*.002/color.w);
      sampleAt=vec3(uv*6.,ratio);

      reach=-1.;
      p.xy+=sampleAt.xy*color.w*min(2.,ratio);
      p.z+=.12;
      gl_Position=projection*vec4(p,1.);
      return;
    }
    if(power<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
    vec3 exitAt=color.xyz;
    reach=.82+5.04*sqrt(power);
    vec3 delta=position-exitAt;
    if(delta.y<0.)delta.y=-reach;
    sampleAt=delta;
    vec3 eye=(cameraPosition-(world*vec4(exitAt,1.)).xyz)*mat3(world);
    // Work in the unsheared bell volume for optical depth. Project
    // the actual vane-steered gas column into camera space below.
    eye.xz-=eye.y*vanes;
    ray=delta-eye;
    face=dot(ray,normal);
    phase=exitAt.x+exitAt.z*1.71;
    delta.xz+=delta.y*vanes;
    gl_Position=worldViewProjection*vec4(exitAt+delta,1.);
  }`

const fragmentSource = `
  precision highp float;
  varying vec3 sampleAt,ray;
  varying float phase,face,reach;
  uniform float time,power,hullReveal,ground;
  uniform vec2 vanes;
  uniform mat4 world;
  uniform vec3 cameraPosition;
  void main(){
    if(reach<0.){
      vec2 q=sampleAt.xy;
      float r=dot(q,q);
      vec3 tint=mix(vec3(1.,.854,.613),vec3(.825,.936,1.),phase);
      if(reach< -1.5){
        // A stepped Fresnel optic is fixed to the bowl in object space.
        // Its apparent ellipse, aperture mask and occlusion stay physical.
        float lens=1.-smoothstep(.779,.944,r);
        float ring=.862+.091*cos(sqrt(r)*83.);
        float source=exp(-9.9*r);
        gl_FragColor=vec4(tint*lens*(ring+.783*source)*hullReveal,1.);
      }else{
        float beam=smoothstep(.024,.76,face);
        float glow=.071*exp(-.129*r)+.222*exp(-.625*r);
        gl_FragColor=vec4(tint*glow*beam*hullReveal/sampleAt.z,1.);
      }
      return;
    }
    // Integrate one camera ray through the short bell volume. Only the
    // entry face carries the integral unless the observer is inside it.
    vec3 d=ray/max(1.e-6,length(ray)),eye=sampleAt-ray;
    vec3 bounds=vec3(1.16,0.,1.16);
    vec3 lo=vec3(-bounds.x,-reach,-bounds.z),hi=vec3(bounds.x,.234,bounds.z);
    vec3 inv=mix(vec3(-1.),vec3(1.),step(vec3(0.),d))/max(abs(d),vec3(1e-6));
    vec3 a=(lo-eye)*inv,b=(hi-eye)*inv;
    vec3 nearHit=min(a,b),farHit=max(a,b);
    float begin=max(nearHit.x,max(nearHit.y,nearHit.z));
    float end=min(farHit.x,min(farHit.y,farHit.z));
    if((face>0.)!=(begin<0.))discard;
    begin=max(0.,begin);
    // Stop at the apron even when the proxy's visible face is several
    // metres closer to the camera than the floor below the ship.
    // The eye/ray above are in the unsheared bell. Apply the same deflection
    // as the vertex shader before intersecting the receiving plane.
    vec3 path=d;
    path.xz+=d.y*vanes;
    float slope=(world*vec4(path,0.)).y;
    float altitude=ground+cameraPosition.y-world[3].y;
    if(slope<-.00001)end=min(end,-altitude/slope);
    if(slope>.00001)begin=max(begin,-altitude/slope);
    if(end<=begin)discard;
    float stepSize=(end-begin)/14.;
    vec3 p=eye+d*(begin+.5*stepSize);
    vec3 light=vec3(0.);
    float t=time+phase;
    // Fixed expansion cells and moving density waves are independent.
    // As flow falls away the core shortens before the lip goes dark.
    for(int i=0;i<14;i++){
      float x=max(0.,-p.y);
      float u=x/reach,w=1.-u;
      vec2 offset=p.xz+u*.057*vec2(sin(t*12.+x*2.8),sin(t*15.-x*3.));
      float r=dot(offset,offset);
      float train=sin(10.*x-t*27.+phase);
      float cell=cos(7.3*x-.16*x*x);
      float wave=sin(dot(offset,vec2(11.,17.))+5.6*x-t*17.)*cos(13.*p.x+t*21.-7.2*x);
      float width=.255+.161*exp(-x*3.5)+.05*cell*w+.024*wave+.109*u*u;
      float z=r/(width*width);
      float core=exp(-3.1*z)*w*w*(1.46+.17*train+.146*wave);
      float annular=exp(-5.2*abs(z-.649))*w*w*(.34+.09*cell);
      float steam=exp(-.592*z)*w*(.372+.092*wave+.061*train);
      float ring=exp(-39.*abs(r-.157)-x*6.);
      light+=vec3(.747,.91,1.)*core+vec3(.113,.46,.86)*(steam+annular)
            +vec3(.176,.586,1.)*ring;
      p+=d*stepSize;
    }
    light*=stepSize*(.801+1.62*power)*smoothstep(0.,.082,power)/(1.+.92*d.y*d.y);
    gl_FragColor=vec4(light*hullReveal/(1.+.33*light),1.);
  }`

export function outflow(scene: Scene, root: TransformNode) {
  const mat = new ShaderMaterial(
    'Kestrel • ventral outflow',
    scene,
    { vertexSource, fragmentSource },
    {
      attributes: ['position', 'normal', 'color', 'uv'],
      uniforms: [
        'world',
        'worldView',
        'projection',
        'worldViewProjection',
        'cameraPosition',
        'power',
        'vanes',
        'time',
        'lights',
        'hullReveal',
        'ground',
      ],
      needAlphaBlending: true,
    },
  )
  mat.disableDepthWrite = true
  mat.backFaceCulling = false
  mat.alphaMode = Constants.ALPHA_ONEONE
  registerReveal(root, mat)
  const shell = new Shell(),
    emitters: number[] = [],
    uv: number[] = []
  for (const origin of landingGeometry.motors) {
    const start = shell.pos.length
    shell.box([0, 0, 0], add([...origin], [0, -2.883, 0]), [2.32, 6.234, 2.32])
    for (let i = start; i < shell.pos.length; i += 3) {
      emitters.push(...origin, 0)
      uv.push(0, 0)
    }
  }
  for (const { lens, axis, radius } of floods) {
    const [, lateral, up] = along([0, 0, 0], axis)
    for (const glass of [false, true]) {
      const i = shell.pos.length / 3
      for (const [x, y] of [
        [-1, -1],
        [-1, 1],
        [1, 1],
        [1, -1],
      ]) {
        const offset = add(mul(axis, 0.021), add(mul(lateral, x * radius), mul(up, y * radius)))
        shell.pos.push(...(glass ? add(lens, offset) : lens))
        shell.norm.push(...axis)
        emitters.push(glass ? -radius : radius, 0, 0, radius)
        uv.push(x, y)
      }
      shell.idx.push(i, i + 1, i + 2, i, i + 2, i + 3)
    }
  }
  const mesh = new Mesh('Kestrel • lift and flood optics', scene)
  mesh.parent = root
  mesh.material = mat
  mesh.isPickable = false
  // Drawn with the dust, some of which lies behind the gas and some before it.
  mesh.alphaIndex = Infinity
  mesh.setVerticesData('position', new Float32Array(shell.pos))
  mesh.setVerticesData('normal', new Float32Array(shell.norm))
  mesh.setVerticesData('color', new Float32Array(emitters))
  mesh.setVerticesData('uv', new Float32Array(uv))
  mesh.setIndices(shell.idx)
  mesh.setEnabled(false)
  const deflection=Vector2.Zero()
  return {
    update(seconds: number, lights: boolean, power: number, ground: number, vanes: [number,number] = [0,0]) {
      const active = power > 0 || lights
      if (mesh.isEnabled(false) !== active) mesh.setEnabled(active)
      if (!active) return
      mat.setVector2('vanes',deflection.copyFromFloats(...vanes))
      mat.setFloat('ground', ground > 0 && ground < 64 ? ground : 8192)
      mat
        .setFloat('time', Number.isFinite(seconds) ? seconds % tau : 0)
        .setFloat('power', power)
        .setFloat('lights', lights ? 1 : 0)
    },
    dispose() {
      mesh.dispose()
      mat.dispose()
    },
  }
}
