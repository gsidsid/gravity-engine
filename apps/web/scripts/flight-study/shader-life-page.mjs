// A macroscopic warmup, retirement and return cycle on a real WebGL
// context. The shader is deliberately tiny. This verifies Babylon ownership,
// not the compile time of the actual terrain shader.
import { Engine } from '@babylonjs/core/Engines/engine.js'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js'
import { Scene } from '@babylonjs/core/scene.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { prepareLanding } from '../../src/sandbox/renderer/landing.ts'

window.testShaderLife=async ({policy})=>{
  const screen=document.createElement('canvas')
  screen.width=screen.height=64
  screen.dataset.launch='preparing'
  screen.dataset.scenery='whole'
  screen.dataset.shadows='ready'
  document.body.appendChild(screen)
  const engine=new Engine(screen,false,{preserveDrawingBuffer:true,stencil:false})
  const scene=new Scene(engine), gl=engine._gl, linked=new Map(), log=[]
  scene.metadata={}
  const camera=scene.activeCamera=new FreeCamera('test',new Vector3(0,0,-2),scene)
  camera.setTarget(Vector3.Zero())
  const root=new TransformNode('active land',scene)
  const name='Contact ecology'
  const material=new ShaderMaterial(name,scene,{
      vertexSource:'precision highp float;attribute vec3 position;uniform mat4 worldViewProjection;void main(){gl_Position=worldViewProjection*vec4(position,1.);}',
      fragmentSource:'precision highp float;void main(){gl_FragColor=vec4(.5,.25,.125,1.);}'},
    {attributes:['position'],uniforms:['worldViewProjection'],defines:['#define CONTACT_GROUND']})
  material.backFaceCulling=false
  let frame=0
  for(const command of ['linkProgram','deleteProgram']){
    const fn=gl[command]
    gl[command]=function(p){
      if(command==='linkProgram')linked.set(p,linked.size+1)
      log.push([frame,command,linked.get(p)])
      return fn.call(gl,p)
    }
  }
  const draw=async()=>{
    frame++
    engine.beginFrame()
    scene.render()
    engine.endFrame()
    await new Promise(done=>requestAnimationFrame(done))
  }
  async function until(f){
    for(let i=0;i<100;i++){
      await draw()
      if(f())return
    }
    throw Error('No progress on '+policy+': '+JSON.stringify(log))
  }
  const draws=[]
  const observe=(mesh,label)=>mesh.onBeforeDrawObservable.add(()=>{
    const p=gl.getParameter(gl.CURRENT_PROGRAM)
    if(!p||!linked.has(p))throw Error('Program not observed')
    draws.push([frame,label,linked.get(p)])
  })
  try{
    prepareLanding(root,material)
    const [warm]=root.getChildMeshes()
    observe(warm,'warm')
    await until(()=>draws.length)
    const initial=draws.at(-1)[2]
    // Reproduce the original retirement without holding the shader.
    if(policy==='unowned')warm.dispose()
    else{
      if(policy==='claim')material.isReady(warm,false)
      scene.metadata.portCapture=true
      await until(()=>warm.isDisposed())
      scene.metadata.portCapture=false
    }
    delete screen.dataset.launch
    for(let i=0;i<5;i++)await draw()
    const deletedEarly=log.some(([,k,id])=>k==='deleteProgram'&&id===initial)
    const actual=new Mesh('Landing',scene)
    actual.parent=root
    actual.material=material
    actual.setVerticesData('position',new Float32Array([-1,-1,0,1,-1,0,0,1,0]),true)
    actual.setIndices(new Uint32Array([0,1,2]))
    observe(actual,'landing')
    await until(()=>draws.at(-1)?.[1]==='landing')
    const final=draws.at(-1)[2]
    const central=new Uint8Array(4)
    gl.readPixels(32,32,1,1,gl.RGBA,gl.UNSIGNED_BYTE,central)
    if(gl.getError()||central[0]!==128||central[1]!==64)throw Error('Wrong result '+central)
    root.dispose()
    material.dispose()
    for(let i=0;i<5;i++)await draw()
    return {policy,log,draws,initial,final,deletedEarly,rgba:[...central],released:log.some(([,k,id])=>k==='deleteProgram'&&id===final)}
  }finally{scene.dispose();engine.dispose();screen.remove()}
}
