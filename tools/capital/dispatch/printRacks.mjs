// Run with Node 24 on the hosted city build. Exercise the installed
// cinema window, its regular shelf control and its two distant drawings.
import assert from 'node:assert/strict'
import { Works, library } from '../terrace/load.mjs'
const { buildingWorks } = await library('fabric/surfaces.ts')
const { address } = await library('../urban/fronts/site.ts')
const { shop } = await library('../urban/fronts/shop.ts')
const { shopWindow } = await library('glazing/passageCase.ts')
const { shopDepth } = await library('fitout/refectoryKit.ts')
const { stand } = await library('fitout/merchStand.ts')
const { folios } = await library('fitout/merchSoft.ts')
const { cross, sub, dot } = await library('../vessel/geometry.ts')

const sill=.573, profiles=[]
for(const theme of ['alpine','badlands','ice']){
  const site=(lod=2)=>address(buildingWorks(new Works(),theme),theme,4,lod)
  const b=site(),unit=b.plan.street[1],span=b.edge-b.side
  assert.deepEqual(unit,['PROGRAMMES','reader'])
  assert.equal(shopDepth(...unit),0)
  const { store,wide }=shopWindow(span,1)
  const w=Math.min(9.33,wide-.704)
  function draw(override={}){
    const f=site(),q=stand(f,store,sill,w)
    assert.equal(q.hall,false)
    folios({...q,...override})
    assert.equal(f.g.lamps.length,0)
    return f.t
  }
  // Use the unaltered shelf with the same width, materials and seed.
  const shelf=draw({hall:true}),other=draw({id:3})
  assert.deepEqual(other.pos,shelf.pos)
  assert.deepEqual(other.idx,shelf.idx)
  const t=draw(),{pos,idx,norm}=t
  assert(idx.length>0&&idx.length<=shelf.idx.length,theme+' triangles '+idx.length/3)
  assert(pos.length<=shelf.pos.length,theme+' vertices '+pos.length/3)
  assert.equal(norm.length,pos.length)
  const {finish,uv}=t.content()
  assert(uv.every(Number.isFinite)&&finish.every(Number.isFinite))
  assert(!finish.some((m,i)=>i%2&&m===70),'unexpected light')
  const low=[Infinity,Infinity,Infinity],high=low.map(x=>-x)
  const top=Array(24).fill(0)
  for(let i=0;i<pos.length;i+=3){
    const p=[pos[i]-store,pos[i+1],pos[i+2]]
    assert(Math.abs(Math.hypot(...norm.slice(i,i+3))-1)<1e-6,'bad normal')
    for(let j=0;j<3;j++){
      low[j]=Math.min(low[j],p[j])
      high[j]=Math.max(high[j],p[j])
    }
    const band=Math.min(23,Math.max(0,Math.floor((.5+p[0]/w)*24)))
    top[band]=Math.max(top[band],Math.round(p[1]*10))
  }
  assert(low[0]>=-w/2-1e-6&&high[0]<=w/2+1e-6,'side jambs')
  // Only the toe of the retained plinth enters the sill, by 17.5 mm.
  assert(low[1]>=sill-.018&&high[1]<3.02&&high[1]>2.5,'head and sill')
  assert(low[2]>-1.672&&high[2]<-.16,'back and glazing')
  const point=i=>pos.slice(3*i,3*i+3)
  for(let i=0;i<idx.length;i+=3){
    const a=point(idx[i]),v=sub(point(idx[i+1]),a),u=sub(point(idx[i+2]),a)
    const face=cross(v,u)
    assert(Math.hypot(...face)>1e-12,'collapsed triangle '+i/3)
    const sign=idx.slice(i,i+3).reduce((s,j)=>s+dot(face,norm.slice(j*3,j*3+3)),0)
    assert(sign<0,theme+' reversed triangle '+i/3)
  }
  if(theme==='ice'){
    // A straight approach must reach through the opening. Measure the
    // first surface hit through the well against the surrounding sheet.
    function depth(x,y){
      let z=-Infinity
      for(let i=0;i<idx.length;i+=3){
        const [a,b,c]=idx.slice(i,i+3).map(point)
        const u=sub(b,a),v=sub(c,a),dx=x-a[0],dy=y-a[1]
        const area=u[0]*v[1]-u[1]*v[0]
        if(Math.abs(area)<1e-11)continue
        const s=(dx*v[1]-dy*v[0])/area,r=(dy*u[0]-dx*u[1])/area
        if(s>=0&&r>=0&&s+r<=1)z=Math.max(z,a[2]+s*u[2]+r*v[2])
      }
      return z
    }
    for(const k of [-1,1])for(let i=0;i<4;i++){
      if(k<0&&i===1)continue // open tray
      const x=store+k*.313*w+(i%2-.5)*2.883*.49
      const y=sill+.367+(i<2?.5:1.5)*(k<0?.828:.731)-.031
      const reach=depth(x+.365,y)-depth(x+.081,y)
      assert(reach>.09&&reach<.11,'pickup grip clearance '+reach)
    }
  }
  // Locate the entire contiguous display inside the real generated shop.
  for(const lod of [0,1,2]){
    const host=site(lod)
    shop(host,span,1,unit)
    const row=host.t.pos
    const found=row.some((x,i)=>i%3===0&&x===pos[0]&&pos.every((p,j)=>row[i+j]===p))
    assert.equal(found,lod===2,'installed display detail '+lod)
  }
  for(const profile of profiles)
    assert(top.filter((h,i)=>Math.abs(h-profile[i])>=2).length>=5,'repeated skyline')
  profiles.push(top)
  console.log({theme,triangles:idx.length/3,control:shelf.idx.length/3,
    vertices:pos.length/3,oldVertices:shelf.pos.length/3,low,high,top})
}
