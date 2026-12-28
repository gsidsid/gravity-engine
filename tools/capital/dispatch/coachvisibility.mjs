// Hosted Node 24. node tools/capital/dispatch/coachvisibility.mjs
// Use the application's actual coach, Babylon's matrix and submesh code,
// and the production visibility selector. No browser, scene render or game.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Works,library,root} from '../terrace/load.mjs'
const core=path=>import(new URL('../../node_modules/@babylonjs/core/'+path+'.js',root))
const {NullEngine}=await core('Engines/nullEngine')
const {Scene}=await core('scene')
const {Matrix,Vector3:V}=await core('Maths/math.vector')
const {Mesh}=await core('Meshes/mesh')
await core('Meshes/thinInstanceMesh')
const {StandardMaterial}=await core('Materials/standardMaterial')
const {MaterialPluginBase}=await core('Materials/materialPluginBase')
const {instanceBatch}=await library('../visibility/instances.ts')
const {carriage}=await library('../dispatch/rollingStock.ts')
const {goTo}=await library('../simulation/body.ts')
const {bend}=await library('../land/curve.ts')
const shader=readFileSync(new URL('port/finish.ts',root),'utf8')
assert(shader.includes('worldPos.y-=fall(worldPos.xyz)'))
const coefficient=()=>Number(bend().split(' ').at(-1))
const chart=p=>new V(p.x,p.y-(p.x*p.x+p.z*p.z)*coefficient(),p.z)
goTo({globe:true})
assert.equal(coefficient(),5e-7)

// Exactly the GPU values for the last observed selected saloons on #114.
// The material, index range and selected thin instance are the variables,
// never their placement, the view-projection or the tangent altitude.
const captures=[
  {name:'Copper',ice:false,root:[0,-285,0],focus:[2.132,2.608,6.662],
    pose:[-.7660444378852844,1.0842007507688266e-19,.6427876353263855,0,
      -.0010445122607052326,.9999986886978149,-.0012448012130334973,0,
      -.6427867412567139,-.0016249725595116615,-.7660434246063232,0,
      5583.447265625,185.07945251464844,5486.36767578125,1],
    clip:[1.1212881803512573,.015858883038163185,.3702232241630554,.37022221088409424,
      .000011701545190589968,2.1459414958953857,-.01960758864879608,-.019607534632086754,
      .44762149453163147,-.03978345915675163,-.9287388324737549,-.9287362694740295,
      -8708.162109375,404.1500244140625,3029.10791015625,3029.24169921875]},
  {name:'Frost',ice:true,root:[2800,-2498,2750],focus:[2.132,2.608,6.231],
    pose:[-.7660362124443054,0,.6427974700927734,0,0,1,0,0,-.6427974700927734,0,
      -.7660362124443054,0,3501.913818359375,256.0246276855469,2874.342529296875,1],
    clip:[1.0293076038360596,.01781216636300087,.35660654306411743,.35660555958747864,
      .000006716925781802274,1.958287239074707,-.024761341512203217,-.024761274456977844,
      .39331552386283875,-.04664890840649605,-.9339293837547302,-.9339268207550049,
      -8691.5927734375,4605.142578125,2951.539794921875,2951.673583984375]}
]
const engine=new NullEngine({renderWidth:1152,renderHeight:648})
engine.getCaps().vertexArrayObject=true
const uploads=[]
engine.updateDynamicVertexBuffer=(_buffer,data,_offset,count)=>uploads.push(data.slice(0,count/4))
const scene=new Scene(engine)
function material(name){
  const m=new StandardMaterial('rail test',scene)
  if(name){
    assert(shader.includes("'"+name+"'"))
    // The selector asks only for the active plugin identity. No shader
    // compilation or texture loading is required in the NullEngine.
    new MaterialPluginBase(m,name,131,{},true,true)
    assert(m.pluginManager.getPlugin(name))
  }
  return m
}
const metal=material('PortMetal'),deck=material('PortDeck'),street=material('PortStreet'),flat=material()
const ortho=Matrix.Identity()
const perspective=Matrix.PerspectiveFovLH(.92,16/9,.071,52000)
let tests=0
function seat(shot,fixed=false){
  const mesh=new Mesh('Intercity • service 1 • close • launch facilities',scene)
  mesh.isPickable=false
  mesh.metadata={gravityMobile:true}
  mesh.material=metal
  const g=new Works()
  carriage(g,shot.ice,'saloon',true)
  mesh.setVerticesData('position',new Float32Array(g.g.pos))
  mesh.setVerticesData('uv',new Float32Array(g.g.uv))
  mesh.setIndices(Array.from(g.g.idx))
  const rows=fixed?80:1
  const data=new Float32Array(rows*16),tag=new Float32Array(rows*4)
  for(let i=0;i<rows;i++){
    data.set(shot.pose,16*i)
    // Two sighted rows amid 78 empty overhead placements. All are real
    // thin instances. The packed stream must retain the right row order.
    if(fixed){
      data[16*i+13]+=i===19?0:i===56?1:500+i*24
      tag[i*4]=1000+i
    }
  }
  mesh.thinInstanceSetBuffer('matrix',data,16,fixed)
  if(fixed)mesh.thinInstanceSetBuffer('receipt',tag,4,true)
  mesh.position.set(...shot.root)
  mesh.computeWorldMatrix(true)
  const batch=instanceBatch(mesh)
  assert(batch,'camera visibility stream not attached')
  const sub=mesh.subMeshes[0],size=mesh.getTotalIndices()
  const source=mesh.getVertexBuffer('world0')
  const center=()=>V.TransformCoordinates(mesh.rawBoundingInfo.boundingSphere.center,
    Matrix.FromArray(shot.pose).multiply(mesh.getWorldMatrix()))
  function select(label,expected,view,projection=perspective,independent=false){
    const root=mesh.getWorldMatrix()
    scene.setTransformMatrix(view,projection)
    const clip=scene.getTransformMatrix()
    batch.draw(root.multiply(view),675,independent?clip:undefined)
    try{
      assert.equal(sub.indexCount,expected?size:0,label+' indices')
      if(expected)assert.equal(mesh.thinInstanceCount,expected,label+' instances')
      assert.equal(sub.indexStart,0)
      tests++
      return sub.indexCount
    }finally{
      batch.restore()
      assert.equal(mesh.getVertexBuffer('world0'),source,label+' source overwritten')
      assert.equal(mesh.thinInstanceCount,rows,label+' source count lost')
      assert.equal(sub.indexCount,size,label+' restoration')
      assert.deepEqual(Array.from(data.slice(0,16)),Array.from(Float32Array.from(shot.pose, (p,i)=>fixed&&i===13?p+500:p)))
    }
  }
  const dispose=()=>{batch.dispose();mesh.dispose()}
  return {mesh,center,select,dispose}
}

const look=(p,d,u=V.Up())=>Matrix.LookAtLH(p.add(d),p,u)
try{
  for(const shot of captures){
    const {mesh,select,center,dispose}=seat(shot)
    const label=shot.name
    try{
      const vp=Matrix.FromArray(shot.clip)
      const target=V.TransformCoordinates(new V(...shot.focus),Matrix.FromArray(shot.pose).multiply(mesh.getWorldMatrix()))
      const marker=V.TransformCoordinates(chart(target),vp)
      assert(Math.hypot(marker.x,marker.y)<.003&&Math.abs(marker.z)<1,label+' changed lens')
      mesh.material=flat
      const before=select(label+' flat control',0,ortho,vp)
      mesh.material=metal
      const after=select(label+' main',1,ortho,vp)
      select(label+' independent frustum',0,ortho,vp,true)
      console.log(label,'#114 from',before,'to',after,'indices, focus error',Math.hypot(marker.x,marker.y))
      const anchor=center(),low=chart(anchor)
      const tangent=new V(8,0,0)
      select(label+' air directly over curved target',0,look(anchor,tangent))
      select(label+' flat reflection',1,look(anchor,tangent),perspective,true)
      for(const m of [metal,deck,street]){
        mesh.material=m
        select(label+' plugin attached',1,look(low,tangent))
      }
      mesh.material=metal
      for(const [yaw,pitch,roll,scaling,delta] of [
        [.919,0,0,[1,1,1],[13005,240,-3820]],
        [-2.331,.211,-.354,[1.64,.73,1.41],[12600,-950,-8600]],
        [1.733,-.315,.189,[.72,1.29,1.68],[-16800,190,4985]],
        [Math.PI,0,0,[1,1,1],[0,0,0]],
      ]){
        mesh.rotation.set(pitch,yaw,roll)
        mesh.position.set(...delta)
        mesh.scaling.set(...scaling)
        mesh.computeWorldMatrix(true)
        const bent=chart(center())
        const pose=label+' rotation '+yaw
        for(const lens of [new V(6,-1,3),new V(-3,5,4),new V(1,9,.02),new V(2,-11,-.6)]){
          select(pose+' bent centre',1,look(bent,lens,new V(.17,1,-.13)))
          const miss=bent.add(V.Cross(lens,V.Up()).normalize().scale(280))
          select(pose+' out of view',0,look(miss,lens))
        }
        select(pose+' overhead',0,look(bent.add(new V(0,173,0)),tangent))
      }
      // Use the same running batch after a world change. A copied global
      // radius would silently place the camera over the wrong curve here.
      mesh.rotation.set(0,0,0)
      mesh.scaling.set(1,1,1)
      mesh.position.set(25200,-2053,13408)
      mesh.computeWorldMatrix(true)
      const far=chart(center())
      goTo()
      select(label+' older world',1,look(chart(center()),tangent))
      select(label+' former radius',0,look(far,tangent))
      goTo({globe:true})
      select(label+' returned world',1,look(far,tangent))
    }finally{dispose()}
  }
  // Check the static stream path too. A local-space frustum can be
  // exactly unchanged when the root and camera rebase together.
  const {mesh,select,center,dispose}=seat(captures[0],true)
  try{
    const d=new V(-5,.23,3),p=chart(center()),view=look(p,d)
    select('two nearby coaches out of eighty',2,view)
    const packed=uploads.at(-1)
    assert(packed?.length===40,'wrong matrix stream length '+packed?.length)
    assert.equal(packed[16],1019)
    assert.equal(packed[36],1056)
    const n=uploads.length
    select('static stream reused',2,view)
    assert.equal(uploads.length,n,'unexpected repeated upload')
    const move=new V(18000,-840,1700)
    mesh.position.addInPlace(move)
    mesh.computeWorldMatrix(true)
    select('rebased but previous drop',0,look(p.add(move),d))
    select('rebased actual drop',2,look(chart(center()),d))
    select('overhead and off course',0,look(chart(center()).add(new V(0,242,0)),d))
    console.log('Static compact stream selected 2/80, restored, reused, rebased and reselected')
  }finally{dispose()}
  console.log(tests,'curvature visibility and control checks passed')
}finally{
  scene.dispose()
  engine.dispose()
}
