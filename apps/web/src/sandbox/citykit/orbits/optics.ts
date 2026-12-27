import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import '@babylonjs/core/Shaders/ShadersInclude/instancesDeclaration'
import '@babylonjs/core/Shaders/ShadersInclude/instancesVertex'
import { bend, curve } from '../../land/curve'
import { withoutDust } from '../../light/dust'
import { heatedFloorKind, portCoverage, response, surfaceOutputs } from '../../light/glsl'
import { pipelineOf } from '../../light/pipeline'
import type { Prototype } from '../../urban/batches'
import { deckDepth, pierWidth } from './steel'

// The support of a one-pixel box filter extends half a pixel beyond
// either edge. Only enlarge the projected cross-section. The two ends
// of a chord continue to meet on their common cut, and depth stays at
// the actual steel even in a steep view along a row of columns.
const vertex=()=>String.raw`
precision highp float;
precision highp int;
attribute vec3 position,normal;
attribute vec4 color,portFace;
uniform mat4 viewProjection,projection;
uniform vec2 pixels;
varying vec2 radius;
varying vec3 profile,face;
varying vec4 coat;
varying vec2 stock;
${bend()}
${curve}
#include<instancesDeclaration>
void main(){
  #include<instancesVertex>
  mat3 f=mat3(finalWorld);
  vec3 p=finalWorld[3].xyz+f*position;
  vec3 n=mat3(cross(f[1],f[2]),cross(f[2],f[0]),cross(f[0],f[1]))*normal;
  face=n*inversesqrt(max(1.e-12,dot(n,n)));
  coat=vec4(color.rgb,portFace.w);
  stock=portFace.xz;
  vec4 clip=viewProjection*vec4(p.x,p.y-fall(p),p.z,1.);
  bool deck=portFace.y>0.;
  float metres=deck?${deckDepth}:${pierWidth};
  float physical=metres*.5*pixels.y*abs(projection[1][1])/max(clip.w,1.);
  radius=vec2(0.);
  profile=vec3(1.,1.,0.);
  if(physical<2.25&&clip.w>1.){
    // PortFace.y is zero on a shaft. Scaling it along Y therefore
    // moves the seat and foot without widening that axis.
    vec3 section=vec3(position.x,0.,position.z);
    if(deck){
      uint code=uint(portFace.y);
      uvec3 bytes=uvec3(code,code>>8u,code>>16u)&uvec3(255u);
      section=(vec3(bytes)-128.)/vec3(8.,16.,8.);
    }
    vec3 a=p-f*section;
    a.y-=fall(a);
    vec4 centre=viewProjection*vec4(a,1.);
    vec2 arm=clip.xy-centre.xy*(clip.w/max(centre.w,1.));
    float filterWeight=1.-smoothstep(1.35,2.25,physical);
    float width=max(physical,deck?1.15:.90);
    float scale=(width+filterWeight)/max(physical,1.e-5);
    clip.xy+=arm*(scale-1.);
    // Carry the pixel radius times w so perspective interpolation is
    // undone before taking screen-space derivatives in the fragment.
    radius=arm*(.5*scale)*pixels;
    profile=vec3(physical,width,filterWeight);
  }
  gl_Position=clip;
}`

const fragmentSource=String.raw`
precision highp float;
varying vec2 radius;
varying vec3 profile,face;
varying vec4 coat;
varying vec2 stock;
uniform vec3 airTint;
uniform float airExposure;
${portCoverage}
${surfaceOutputs}
${response}
void main(){
  vec2 r=radius*gl_FragCoord.w;
  vec2 line=gl_FragCoord.xy-r;
  // Recover the projected axis from the two neighbouring samples.
  // Use its better-conditioned derivative through turns and grades.
  vec2 x=dFdx(line),y=dFdy(line);
  vec2 t=dot(x,x)>dot(y,y)?x:y;
  float len=dot(t,t);
  float d=len>1.e-6?abs(dot(r,vec2(t.y,-t.x)))*inversesqrt(len):length(r);
  float width=profile.y;
  float area=clamp(.5*(1.+width)-d,0.,min(width,1.));
  float coverage=mix(1.,area*profile.x/width,profile.z);
  if(coverage<=0.||!commissioned(gl_FragCoord.xy))discard;

  // Keep integrated contrast proportional to the physical section.
  // The opaque light pass still supplies sun, weather, dust and haze.
  // Approximate the uncovered fraction with its current clear-air tint,
  // compensating the light pass's exposure on the painted target.
  vec3 air=unpack(adopt(airTint))*airExposure;
  gl_FragColor=vec4(pack(air*(1.-coverage)),0.);
  float rough=mix(coat.a,1.,profile.z);
  float metal=stock.y==65.||stock.y==66.?1.-profile.z:0.;
  float kind=stock.x<-.5?${heatedFloorKind}.:1.;
  lumenSurface(normalize(face),unpack(coat.rgb)*coverage,rough,metal,1.,1.,kind,0.);
}`

/** One opaque material on the already installed, permanent ring models.
 * The original Works meshes own all attributes, instance buffers, bounds
 * and picking. The transient medium and near models retain PortMetal. */
export function horizonSteel(decks:Prototype[],column:Prototype){
  const shaft=column.mesh,root=shaft?.parent
  if(!shaft||!root||root.isDisposed())return
  const scene=shaft.getScene(),pipeline=pipelineOf(scene)
  if(!pipeline)return
  const engine=scene.getEngine(),air=new Color3()
  const material=new ShaderMaterial('Urban • orbital distance',scene,
    {vertexSource:vertex(),fragmentSource},{
      attributes:['position','normal','color','portFace'],
      uniforms:['world','viewProjection','projection','pixels','airTint','airExposure','portShare'],
    })
  material.onBindObservable.add(mesh=>{
    const effect=material.getEffect()
    if(!effect)return
    const {shown,kindled}=pipeline.frame
    effect.setFloat2('pixels',engine.getRenderWidth(),engine.getRenderHeight())
    effect.setFloat('portShare',Math.min(pipeline.portShare,mesh?.metadata?.cityEntry?.share??1))
    effect.setColor3('airTint',withoutDust(scene.fogColor,air))
    effect.setFloat('airExposure',shown/Math.max(1.e-5,kindled))
  })
  root.onDisposeObservable.addOnce(()=>material.dispose())
  for(const {mesh} of [...decks,column]){
    if(mesh?.isVerticesDataPresent('portFace'))mesh.material=material
  }
}
