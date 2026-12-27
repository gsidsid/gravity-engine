import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Works } from '../../port/kit'
import { worksMesh } from '../../port/upload'
import { insert } from './rampLens.ts'
import { EMBER } from '../../light/embers'
import { pipelineOf } from '../../light/pipeline'
import type { Eye, Facilities } from '../../metropolis/intercity'
import { place } from '../../urban/batches'
import { animated, clear, controls, pitch, type Timetable } from './rampAspects.ts'

const power=[[4.17,.115,.034],[2.217,.908,.036],[.061,1.622,.656]]

export function* rampSignals(root:TransformNode,shop:TransformNode,kit:Facilities,service:Timetable){
  const units=controls(service)
  const capacity=units.length*2
  function* stock(color:number,arrow=0){
    const g=new Works()
    insert(g,color,arrow)
    const mesh=yield* worksMesh(g,kit.material,shop,'A1 • signal '+color+'/'+arrow)
    mesh.isVisible=false
    mesh.parent=root
    mesh.metadata={skipRadiance:true,city:true,gravityMobile:true}
    mesh.alwaysSelectAsActiveMesh=true
    mesh.doNotSyncBoundingInfo=true
    mesh.isPickable=false
    const poses=new Float32Array(16*capacity)
    mesh.thinInstanceSetBuffer('matrix',poses,16,false)
    return {poses,mesh,count:0}
  }
  const bulbs=[yield* stock(0),yield* stock(1),yield* stock(2),
    yield* stock(2,-1),yield* stock(2,1)]
  const pipeline=pipelineOf(root.getScene())
  const haze={root,count:0,data:new Float32Array(EMBER*capacity)}
  pipeline?.haze.local.add(haze)
  for(const {gate} of units)animated.add(gate)
  function update(time:number,eye:Eye){
    haze.count=0
    for(const bulb of bulbs)bulb.count=0
    for(const {gate,heads,at} of units){
      if((eye.x-gate.x)**2+(eye.y-gate.y)**2+(eye.z-gate.z)**2>3980**2)continue
      const state=at(time)
      for(let k=0;k<heads.length;k++){
        const {x,y,z,dx,dz,arrow}=heads[k],color=state[k]
        const bulb=bulbs[color===clear&&arrow?arrow<0?3:4:color]
        const h=y+(1-color)*pitch
        place(bulb.poses,16*bulb.count++,x,h,z,dz,dx)
        if(!pipeline)continue
        let j=haze.count++*EMBER
        const {data}=haze,light=power[color]
        data[j++]=x+.823*dx
        data[j++]=h
        data[j++]=z+.823*dz
        data[j++]=[331,405,453][color]
        data[j++]=light[0]
        data[j++]=light[1]
        data[j++]=light[2]
        data[j++]=.283
        data[j++]=dx*.995
        data[j++]=-.0998
        data[j++]=dz*.995
        data[j]=0
      }
    }
    for(const {mesh,count} of bulbs){
      mesh.isVisible=count>0
      mesh.thinInstanceCount=count
      if(count)mesh.thinInstanceBufferUpdated('matrix')
    }
  }
  function dispose(){
    for(const {gate} of units)animated.delete(gate)
    pipeline?.haze.local.delete(haze)
    for(const {mesh} of bulbs)mesh.dispose(false,false)
  }
  return {update,dispose}
}
