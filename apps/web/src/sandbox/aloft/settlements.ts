import { Constants } from '@babylonjs/core/Engines/constants'
import { RawTexture2DArray } from '@babylonjs/core/Materials/Textures/rawTexture2DArray'
import type { Effect } from '@babylonjs/core/Materials/effect'
import type { Scene } from '@babylonjs/core/scene'
import { ports } from '../simulation/home.ts'
import { seatOf } from '../simulation/stations.ts'
import { approachLayer, districts, districtSize, districtOverview } from './districtPlans.ts'

const axes=ports.map(p=>seatOf(p.place).up)
const weight=(now:number,from:number)=>Math.max(0,Math.min(1,(now-from)/.6))

// One small world overview, plus at most one approaching city's full
// survey. The overview is the same field at a lower mip. A missing or
// cancelled high layer can never discard another city's coverage.
export function settlements(scene: Scene) {
  const blank = new RawTexture2DArray(new Uint8Array(2),1,1,1,Constants.TEXTUREFORMAT_RG,scene,
    false,false,Constants.TEXTURE_BILINEAR_SAMPLINGMODE,Constants.TEXTURETYPE_UNSIGNED_BYTE)
  type Map = { request?:AbortController, map?:RawTexture2DArray, since:number, retry:number, wanted?:string, current?:string }
  const all:Map={since:Infinity,retry:0}, close:Map={since:Infinity,retry:0}
  let layer=-1, share=0, local=0, focus=-1
  function drop(target:Map) {
    target.request?.abort()
    target.map?.dispose()
    target.map=target.request=undefined
    target.wanted=target.current=undefined
    target.since=Infinity
    target.retry=0
  }
  function requestMap(target:Map,url:string,size:number,count:number,now:number) {
    if(target.wanted!==url) {
      target.request?.abort()
      target.request=undefined
      target.wanted=url
      target.retry=0
    }
    if(!target.request&&target.current!==url&&now>=target.retry)void load(target,url,size,count)
  }
  async function load(target:Map,url:string,size:number,count:number) {
    const request=target.request=new AbortController()
    const {signal}=request
    const timer=districts?.local?setTimeout(()=>request.abort(),120_000):undefined
    try {
      const response=await fetch(url,{signal,redirect:'error'})
      if(!response.ok||!response.body)throw Error('Missing orbital survey')
      const stream=response.body.pipeThrough(new DecompressionStream('gzip'),{signal})
      const data=new Uint8Array(await new Response(stream).arrayBuffer())
      if(data.length!==2*size*size*count)throw Error('Wrong orbital survey size')
      if(signal.aborted||target.request!==request)return
      const map=new RawTexture2DArray(data,size,size,count,Constants.TEXTUREFORMAT_RG,scene,
        true,false,Constants.TEXTURE_TRILINEAR_SAMPLINGMODE,Constants.TEXTURETYPE_UNSIGNED_BYTE)
      map.wrapU=map.wrapV=Constants.TEXTURE_CLAMP_ADDRESSMODE
      map.name=target===all?'Planet • all cities':'Planet • city approach'
      target.map?.dispose()
      target.map=map
      target.current=url
      target.since=Math.min(target.since,performance.now()/1000)
    } catch(e) {
      if(target.request===request) {
        target.retry=performance.now()/1000+15
        console.warn('Orbital survey unavailable',e)
      }
    } finally {
      if(timer!==undefined)clearTimeout(timer)
      if(target.request===request)target.request=undefined
    }
  }
  return {
    update(home:boolean, rising:boolean, now:number, below:readonly number[],
      altitude:number, radius:number, pixel:number) {
      if(!home||!districts||districts.sites.length!==ports.length||typeof DecompressionStream==='undefined') {
        share=local=0
        focus=-1
        if(layer!==-1){drop(close);layer=-1}
        if(all.map||all.request)drop(all)
        return
      }
      const next=approachLayer(axes,below,altitude,radius,pixel,layer)
      // If the overview arrived late, retain the one resident layer
      // until it has taken over. A different port is always independent.
      if(next!==layer&&(next>=0||!close.map||(all.current===all.wanted&&weight(now,all.since)>=1))) {
        drop(close)
        layer=next
      }
      if(rising||layer>=0){
        // Keep the previous overview resident until its replacement also
        // includes this approach. Ascending must not cancel that handoff.
        if(districts.local&&layer>=0)focus=layer
        const overview=focus<0?districts.overview:districts.overview+'/'+focus
        requestMap(all,overview,districtOverview,ports.length,now)
        if(layer>=0)requestMap(close,districts.sites[layer],districtSize,1,now)
      }
      share=weight(now,all.since)
      local=weight(now,close.since)
    },
    bind(effect:Effect){
      effect.setTexture('districts',all.map??blank)
      effect.setTexture('closeDistrict',close.map??blank)
      effect.setFloat3('districtShare',share,layer,local)
    },
    dispose(){drop(close);drop(all);blank.dispose()}
  }
}
