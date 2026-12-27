// Node 24, plate geometry only. No scene, lights, workers or renderer.
import assert from 'node:assert/strict'
import {Works,library} from '../terrace/load.mjs'
import {meet} from '../terrace/skins.mjs'
const {commandYard}=await library('fabric/command.ts')
const {landing,stone}=await library('../urban/admiralty/apron/landings.ts')
const {finish}=await library('../frontage/stock.ts')
const themes=['alpine','ice','badlands']
const grids=[]
const guides=new Map()
let errors=0
for(const theme of themes)for(const level of [0,1,2])for(const side of [-1,1]){
  const w=new Works(),d=commandYard(w,theme,level),x=side*196,z=356
  const id=[theme,level,side<0?'U1':'U2'].join(' ')
  try{
    landing(d,side)
    const {pos,idx,norm,flats,shades}=w.g
    const count=pos.length/3
    const groups=new Int8Array(count)
    for(const [lo,hi,m] of w.uniforms)groups.fill(m,lo,hi)
    const a=d.dry?61:d.ice?48:52,b=d.dry?52:d.ice?60:58,c=d.dry||d.ice?10:12
    const core=(u,v)=>Math.max(Math.abs(u)-a,Math.abs(v)-b,Math.abs(u)+Math.abs(v)-a-b+c)
    const points=[]
    for(let i=0;i<count;i++){
      const u=pos[3*i]-x,v=pos[3*i+2]-z
      assert.ok(Math.max(Math.abs(u),Math.abs(v))<=118.00001,'extent')
      assert.equal(pos[i*3+1],0)
      assert.ok(norm[i*3+1]>.99999&&groups[i]<0,'floor normal and stock')
      points.push([u,v])
    }
    const lenses=[],bars=[]
    for(const [i,n] of flats){
      const polygon=points.slice(i,i+n)
      let u=0,v=0
      for(let j=0;j<n;j++){
        const [A,B]=polygon[j],[C,D]=polygon[(j+1)%n]
        u+=A/n;v+=B/n
        if(Math.max(core(A,B),core(C,D))<1e-5)continue
        const h=Math.abs(C-A),k=Math.abs(D-B)
        assert.ok(Math.min(h,k,Math.abs(h-k))<1e-5,'non-mitre outside symbol '+[A,B,C,D])
      }
      if(groups[i]===finish.signal&&Math.abs(u)<1)bars.push(v)
      if(groups[i]===finish.optic)lenses.push([u,v,shades.slice(4*i,4*i+3)])
    }
    assert.deepEqual(bars.sort((a,b)=>a-b).map(z=>+z.toFixed(2)),side<0?[28.82]:[28.82,35.34])
    // Independently recover the original orbital survey from its chords.
    const n=d.ice?48:d.dry?24:32,r=112/Math.cos(Math.PI/n)+.675
    // In flight the guide batch persists at the distant survey positions.
    if(!level)guides.set(theme+side,w.lamps)
    else assert.deepEqual(w.lamps,guides.get(theme+side),'lens or chase drift after LOD change')
    assert.equal(w.lamps.length,n)
    assert.equal(lenses.length,n)
    for(const [i,{at,color,mode,size}] of w.lamps.entries()){
      const q=i%(n/4),key=q===0||q===n/4-1
      const t=(q===0?.122:q===n/4-1?.574:.339)+.1495
      const arc=f=>r*(f(2*Math.PI*i/n)*(1-t)+f(2*Math.PI*(i+1)/n)*t)
      const u=arc(Math.sin),v=arc(Math.cos)
      assert.ok(Math.hypot(at[0]-x-u,at[1]-.03,at[2]-z-v)<1e-6,'survey')
      assert.equal(color,key?0xffe9ba:stone(d).lens)
      assert.equal(mode,3+(side<0?(i+1)/n:1-i/n))
      assert.equal(size,key?4.36:3.04)
      const lens=lenses.find(([a,b])=>Math.hypot(a-u,b-v)<1e-6)
      assert.ok(lens,'missing optical socket '+i)
      assert.deepEqual(lens[2].map(x=>Math.round(x*255)),[color>>16,color>>8&255,color&255])
    }
    const triangles=[],gpu=new Float32Array(pos)
    let area=0,thin=0
    for(let i=0;i<idx.length;i+=3){
      const ids=idx.slice(i,i+3)
      const x=ids.map(k=>points[k][0]),y=ids.map(k=>points[k][1])
      const [a,b,c]=ids.map(k=>3*k)
      const signed=p=>(p[b]-p[a])*(p[c+2]-p[a+2])-(p[b+2]-p[a+2])*(p[c]-p[a])
      const s=signed(pos)
      assert.ok(s>0,'winding '+[x,y])
      if(signed(gpu)<=0){
        if(thin<4)console.log(id,'GPU sliver',x,y)
        thin++
      }
      area+=s/2
      triangles.push({x,y,x0:Math.min(...x),x1:Math.max(...x),y0:Math.min(...y),y1:Math.max(...y),m:groups[ids[0]]})
    }
    triangles.sort((a,b)=>a.x0-b.x0)
    for(let i=0;i<triangles.length;i++)for(let j=i+1;j<triangles.length;j++){
      if(triangles[j].x0>=triangles[i].x1)break
      if(meet(triangles[i],triangles[j]))throw Error('overlap '+JSON.stringify([triangles[i],triangles[j]]))
    }
    assert.ok(Math.abs(area-236*236)<.002,'area '+area)
    assert.equal(thin,0,'GPU winding')
    if(level===0){
      // Sample process IDs, independent of the palette or lettering.
      const grid=[]
      for(let u=-107.221;u<110;u+=6)for(let v=-108.517;v<110;v+=6){
        if(Math.abs(u)<60||Math.abs(v)>84)continue
        const t=triangles.find(({x,y,x0,x1,y0,y1})=>u>=x0&&u<=x1&&v>=y0&&v<=y1&&
          x.every((s,i)=>(x[(i+1)%3]-s)*(v-y[i])-(y[(i+1)%3]-y[i])*(u-s)>=-1e-6))
        assert.ok(t,'uncovered '+[u,v])
        grid.push(t.m)
      }
      grids.push({id,grid})
    }
    console.log(id,{area:+area.toFixed(3),beacons:n,vertices:count,triangles:triangles.length})
  }catch(e){errors++;console.log(id,e.stack)}
}
for(const [i,a] of grids.entries())for(const b of grids.slice(i+1)){
  const changed=a.grid.filter((m,j)=>m!==b.grid[j]).length
  console.log(a.id,b.id,'changed',changed,'of',a.grid.length)
  if(!changed)errors++
}
assert.equal(errors,0)
