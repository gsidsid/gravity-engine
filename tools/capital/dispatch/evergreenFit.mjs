// Hosted Node 24. Check the two installed cultivars in survey metres.
// The baseline figures come from the kerbwalking0812 snowport upload.
import assert from 'node:assert/strict'
import { Works, library } from '../terrace/load.mjs'
const { inventory }=await library('../urban/fittings.ts')
const { profile,silhouette }=await library('../urban/promenade/profiles.ts')
const { forecourt }=await library('layers/forecourt.ts')
const { prepareWorks }=await library('../port/prepared.ts')
const { finish }=await library('../view/slices.ts')
const { bufferBytes }=await library('layers/residency.ts')
const { cross,sub,dot }=await library('../vessel/geometry.ts')
const previous=[
  [[1398,3148,260208],[4354,10508,782700],[16258,37994,2833116]],
  [[1518,3452,284976],[4694,11400,848964],[17406,40950,3052836]],
]
const kit=inventory('ice')
for(const variant of [0,1]){
  const piece=kit.entries.get('shade bench '+variant)
  const dims=[piece.width,piece.height,piece.depth]
  assert.deepEqual(dims,[4.57,4.636,1.84])
  const tips=[]
  for(const level of [0,1,2]){
    const w=new Works()
    if(!level)silhouette(w,'ice',profile(piece))
    else{
      piece.build(w,level===2)
      forecourt(w,'ice',piece,level===2)
    }
    const [limit,oldVertices,oldBytes]=previous[variant][level]
    const {pos,norm,idx}=w.g,{finish:stock,uv}=w.g.content()
    const vertices=pos.length/3,triangles=idx.length/3
    const at=i=>pos.slice(i*3,i*3+3)
    const low=dims.map(()=>Infinity),high=dims.map(()=>-Infinity)
    const heights=[],bands=Array(10).fill(0)
    const crowns=new Set()
    let upper=0,lower=0
    for(let i=0;i<vertices;i++){
      const v=-uv[2*i+1],n=norm.slice(i*3,i*3+3)
      assert(Math.abs(Math.hypot(...n)-1)<.0001,'invalid normal')
      const a=at(i).map((x,j)=>level?x:x*dims[j])
      for(let j=0;j<3;j++){
        low[j]=Math.min(low[j],a[j])
        high[j]=Math.max(high[j],a[j])
      }
      if(v<61||v>62||a[1]<1.18)continue
      assert.equal(stock[i*2+1],74)
      assert(uv[2*i]>.049&&uv[2*i]<.951,'cross-crown coordinates')
      if(v>61.47)lower++
      else upper++
      heights.push(a[1])
      const k=Math.floor((a[1]-1.24)/.31)
      if(k>=0&&k<10)bands[k]++
      if(Math.abs(v-61.466)<.00001)
        crowns.add(a.map(x=>x.toFixed(5)).join('/'))
    }
    for(let i=0;i<idx.length;i+=3){
      const ids=idx.slice(i,i+3),[a,b,c]=ids.map(at)
      const face=cross(sub(b,a),sub(c,a))
      const sign=ids.reduce((v,j)=>v+dot(face,norm.slice(j*3,j*3+3)),0)
      assert(sign<0&&Math.hypot(...face)>1e-11,'winding or area '+i/3)
    }
    for(const j of [0,1,2]){
      assert(low[j]>=(j===1?0:-dims[j]*.5)-1e-5)
      assert(high[j]<=(j===1?dims[j]:dims[j]*.5)+1e-5)
    }
    assert(high[1]>4.22&&upper>300&&lower>200,'incomplete leader or underside')
    heights.sort((a,b)=>a-b)
    const gap=heights.reduce((m,h,i)=>i?Math.max(m,h-heights[i-1]):m,0)
    assert(gap<.31&&bands.every(n=>n>0),'open whorl '+gap)
    if(level){
      for(const tip of tips[0])assert(crowns.has(tip),'moved outline tip '+tip)
    }
    tips.push(crowns)
    const batch=finish(prepareWorks(w,false,level>0)),bytes=bufferBytes(batch)
    assert.equal(batch.data.indices.length,idx.length)
    if(level)assert(batch.data.indices instanceof Uint16Array)
    console.log({variant,level,triangles,limit,vertices,oldVertices,bytes,oldBytes,
      upper,lower,gap,bands,tips:crowns.size,low,high})
    assert(triangles<=limit&&vertices<=oldVertices&&bytes<=oldBytes,'existing budget')
  }
}
