import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import '@babylonjs/core/Meshes/thinInstanceMesh'
import '@babylonjs/core/Shaders/ShadersInclude/instancesDeclaration'
import '@babylonjs/core/Shaders/ShadersInclude/instancesVertex'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { RADIUS } from '../simulation/body'
import type { SitePlan } from '../simulation/sites'
import type { WorldKey } from '../simulation/worlds'
import { outline } from '../view/outline'
import { pipelineOf } from '../light/pipeline'
import { surfaceOutputs } from '../light/glsl'
import type { Block } from './skyline'

// The terminal sinks as one rigid body, like the finished port. The surrounding
// districts instead follow the curvature of the ground under each vertex.
const vertexSource = `
precision highp float;
attribute vec3 position,normal;
attribute vec4 color;
uniform mat4 viewProjection;
uniform float curve,restore;
varying vec3 shade,face,local;
#include<instancesDeclaration>
void main(){
  #include<instancesVertex>
  mat3 f=mat3(finalWorld);
  vec3 p=finalWorld[3].xyz+f*position;
  p.y+=restore-dot(p.xz,p.xz)*curve;
  gl_Position=viewProjection*vec4(p,1.);
  vec3 n=mat3(cross(f[1],f[2]),cross(f[2],f[0]),cross(f[0],f[1]))*normal;
  face=n*inversesqrt(max(1.e-12,dot(n,n)));
  local=f*position;
  shade=color.rgb;
}`

// The same albedo convention, sky, haze and snow pass as the finished
// district. Fade only between the two terminal silhouettes, using complementary
// coverage so the terrain never shows between two occupied surfaces.
const fragmentSource = `
precision highp float;
varying vec3 shade,face,local;
uniform float lower,upper;
${surfaceOutputs}
void main(){
  vec3 n=face*inversesqrt(max(1.e-8,dot(face,face)));
  vec2 floorAt=vec2(abs(n.x)>abs(n.z)?local.z:local.x,local.y)*vec2(.2,.175);
  float edge=max(fwidth(floorAt.x),fwidth(floorAt.y));
  vec2 pane=1.-smoothstep(vec2(.265,.135),vec2(.38,.23),abs(fract(floorAt)-.5));
  float window=pane.x*pane.y*(1.-smoothstep(.1,.45,edge))*(1.-smoothstep(.36,.68,abs(n.y)));
  float threshold=fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
  if(threshold<lower||threshold>=upper)discard;
  vec3 paint=max(pow(max(shade,vec3(0.)),vec3(2.2))*.78,vec3(.02));
  paint=mix(paint,vec3(.033,.051,.062),.82*window);
  lumenSurface(n,paint,.57-.35*window,.11,1.,.92,1.,0.);
  gl_FragColor=vec4(0.);
}`

function finish(scene: Scene,lit:boolean, curved=false) {
  const name = 'Port • skyline'
  if(!lit){
    const paint = new StandardMaterial(name, scene)
    paint.specularColor.setAll(0.04)
    return paint
  }
  const paint = new ShaderMaterial(name,scene,{vertexSource,fragmentSource},{
    attributes:['position','normal','color'],
    uniforms:['world','viewProjection','lower','upper','curve','restore'],
  })
  return paint.setFloat('lower',0).setFloat('upper',1)
    .setFloat('curve',curved?.5/RADIUS:0).setFloat('restore',0)
}

/** The first meshes need only the settlement survey. Upload the worker's
 * authored terminal in short turns while that live, lit outline remains. */
export function distantPort(scene: Scene, world: WorldKey) {
  const root = new TransformNode('Port • skyline', scene)
  const core = new TransformNode('Port • terminal preview', scene)
  core.parent=root
  core.setEnabled(false)
  const lit=!!pipelineOf(scene)
  const shown=finish(scene,lit), detail=finish(scene,lit)
  let district:ReturnType<typeof finish>|undefined, extra:ReturnType<typeof finish>|undefined
  const worker = new Worker(new URL('./skyline.worker.ts', import.meta.url), { type: 'module' })
  let gone=false,stands=false,replaced=false,surveyed=false,base=0
  let pending:Block[]|undefined, next=0, fade=0, uploaded=0
  const rough:Mesh[]=[],waiting:Mesh[]=[]
  function upload({position,normal,color,index,matrix}:Block, parent:TransformNode, paint:ReturnType<typeof finish>) {
    if(!index.length||!matrix.length)return
    const mesh = new Mesh('Port • skyline block', scene)
    mesh.parent = parent
    mesh.material = paint
    mesh.isPickable = false
    mesh.metadata = { skipRadiance: true }
    mesh.setVerticesData('position', position)
    mesh.setVerticesData('normal', normal)
    mesh.setVerticesData('color', color)
    mesh.setIndices(index)
    mesh.thinInstanceSetBuffer('matrix', matrix, 16, true)
    return mesh
  }
  const follow=scene.onBeforeRenderObservable.add(()=>{
    if(district instanceof ShaderMaterial)district.setFloat('restore',base-root.position.y)
  })
  const after=scene.onAfterRenderObservable.add(()=>{
    if(gone||!pending)return
    const until=performance.now()+1.25
    // Cap the number as well as the wall time, even when a driver only queues
    // the uploads. Never replace a complete silhouette with a partial one.
    for(let count=0;next<pending.length&&count<16;count++){
      const mesh=upload(pending[next++],core,detail)
      if(mesh){waiting.push(mesh);uploaded++}
      if(performance.now()>=until)return
    }
    if(next<pending.length)return
    while(waiting.length){
      if(!waiting[waiting.length-1].isReady(true))return
      waiting.pop()
      if(performance.now()>=until)return
    }
    if(!uploaded){pending=undefined;return}
    if(rough.length&&shown instanceof ShaderMaterial&&detail instanceof ShaderMaterial){
      fade=Math.min(1,fade+Math.min(50,Math.max(1,scene.getEngine().getDeltaTime()))/260)
      shown.setFloat('lower',fade)
      detail.setFloat('upper',fade)
    } else fade=1
    core.setEnabled(true)
    stands=true
    if(fade<1)return
    for(const mesh of rough)mesh.dispose()
    rough.length=0
    replaced=true
    pending=undefined
    scene.onAfterRenderObservable.remove(after)
  })
  let stop:ReturnType<typeof setTimeout>|undefined
  worker.onmessage=({data}:MessageEvent<Block[]>)=>{
    if(gone)return
    pending=data
    // Allow the worker's low-priority storage transaction to finish.
    stop=setTimeout(()=>worker.terminate(),5000)
  }
  // A denied or failed worker leaves the surveyed outlines in place.
  worker.onerror=()=>worker.terminate()
  worker.postMessage(world)
  return {
    root,
    survey(plan:SitePlan) {
      if(gone||surveyed)return
      surveyed=true
      root.position.y=base=plan.base
      const {terminal,arrivals,districts}=outline(plan,world.theme)
      if(!replaced)for(const block of terminal){
        const mesh=upload(block,root,shown)
        if(mesh)rough.push(mesh)
      }
      if(arrivals.length){
        extra=finish(scene,lit)
        for(const block of arrivals)upload(block,root,extra)
      }
      if(districts.length){
        district=finish(scene,lit,true)
        for(const block of districts)upload(block,root,district)
      }
      stands ||= !!(rough.length||arrivals.length||districts.length)
    },
    get stands() {
      return stands
    },
    dispose() {
      if(gone)return
      gone=true
      clearTimeout(stop)
      worker.terminate()
      pending=undefined
      scene.onAfterRenderObservable.remove(after)
      scene.onBeforeRenderObservable.remove(follow)
      root.dispose()
      district?.dispose()
      extra?.dispose()
      shown.dispose()
      detail.dispose()
    },
  }
}
