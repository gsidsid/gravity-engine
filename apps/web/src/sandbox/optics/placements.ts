import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import type { Scene } from '@babylonjs/core/scene'

// A shadow outline created by cloning a live, culled batch can inherit
// the same Geometry. Babylon stores the world0..3 attributes on Geometry,
// so the outline's static matrices displace the live ones. That also
// leaves the original buffer out of context restoration. Isolate only
// batches which have actually lost their binding.
function isolateOutline(mesh: Mesh) {
  const { matrixBuffer, matrixData } = mesh._thinInstanceDataStorage
  if (!matrixBuffer?.isUpdatable() || !matrixData ||
      mesh.getVertexBuffer('world0')?.getWrapperBuffer() === matrixBuffer ||
      !mesh.geometry?.meshes.some(m => m !== mesh && m.metadata?.shadowOnly)) return
  const count = mesh.thinInstanceCount
  mesh.makeGeometryUnique()
  mesh.thinInstanceSetBuffer('matrix', matrixData, 16, false)
  mesh.thinInstanceCount = count
}

// When the world rebases under the ship, Babylon normally walks the eight
// corners of every thin instance again, even for immutable placements.
// The cluster's local AABB is unchanged. Transform only that AABB, which
// yields the same world bounds for the camera, cube and shadow casters.
export function fixedPlacements(scene: Scene) {
  const tracked = new Map<AbstractMesh, () => void>()
  function add(mesh: AbstractMesh) {
    if (!(mesh instanceof Mesh) || mesh.isDisposed() || tracked.has(mesh))return
    if(mesh.metadata?.gravityMobile){
      if(!mesh.metadata.movingRoof && mesh.name.endsWith(' • launch facilities') && scene.meshes.includes(mesh))isolateOutline(mesh)
      return
    }
    if (mesh.doNotSyncBoundingInfo || mesh.skeleton || mesh.morphTargetManager ||
        mesh.bakedVertexAnimationManager || mesh.thinInstanceCount < 6 ||
        !mesh.rawBoundingInfo || !scene.meshes.includes(mesh))return
    const count = mesh.thinInstanceCount
    const buffer = mesh._thinInstanceDataStorage.matrixBuffer
    if (!buffer || buffer.isUpdatable())return
    // Limit the optimisation to the fixed batches produced by the port
    // and district factories. Neither streams poses into static buffers.
    if(!mesh.name.endsWith(' • launch facilities') && !mesh.name.endsWith(' • pavement') &&
       mesh.material?.name!=='Industrial finishes')return
    const geometry=mesh.geometry
    const source=mesh.rawBoundingInfo
    const after=mesh.onAfterWorldMatrixUpdateObservable.add(()=>{
      if(mesh._thinInstanceDataStorage.matrixBuffer!==buffer || mesh.thinInstanceCount!==count ||
         mesh.geometry!==geometry || mesh.rawBoundingInfo!==source){
        // A placement set was replaced. Immediately hand ownership back
        // even if that replacement has become dynamic.
        release()
        if(mesh.hasThinInstances)mesh.thinInstanceRefreshBoundingInfo(true)
        else mesh.refreshBoundingInfo()
        return
      }
      mesh._updateBoundingInfo()
    })
    function release(){
      after.remove()
      mesh.doNotSyncBoundingInfo=false
      tracked.delete(mesh)
    }
    mesh.doNotSyncBoundingInfo=true
    tracked.set(mesh,release)
  }
  const added=scene.onNewMeshAddedObservable.add(add)
  const removed=scene.onMeshRemovedObservable.add(mesh=>tracked.get(mesh)?.())
  for(const mesh of scene.meshes)add(mesh)
  return ()=>{
    added.remove()
    removed.remove()
    for(const release of tracked.values())release()
  }
}
