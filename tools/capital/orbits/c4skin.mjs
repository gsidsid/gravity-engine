// Hosted Node 24. No game, renderer, terrain or WASM import required.
// node tools/capital/orbits/c4skin.mjs
import assert from 'node:assert/strict'
import { Works, library } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { skins } from '../terrace/skins.mjs'
import { tri, contact } from '../infrastructure/contact.mjs'

const {default:plan}=await library('../berths/airfields.json')
const {carriage,span,track,displacement}=await library('../berths/carriage.ts')
const {carriageSkin}=await library('harbours/carriageSkin.ts')
const {finishes}=await library('../berths/markings.ts')
const c=plan.badlands.capital
assert.equal(c.leaves,2)
assert.equal(span(c),194)
const eps=1e-6
const point=(g,k)=>g.pos.slice(3*k,3*k+3)
const bounds=parts=>{
  const min=[0,1,2].map(i=>Math.min(...parts.map(p=>p.low[i])))
  const max=[0,1,2].map(i=>Math.max(...parts.map(p=>p.high[i])))
  return {min,max}
}
const over=(a,b,axis)=>a.high[axis]>b.low[axis]+eps&&a.low[axis]<b.high[axis]-eps
const touch=(a,b)=>a.tris.some(t=>b.tris.some(u=>contact(t,u)))
const length=p=>Math.hypot(...p)
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0)
const id=v=>v.map(a=>a.toFixed(6)).join(',')

function check(j,near){
  const w=new Works(),g=w.g,done=capture(w)
  carriage(w,c,finishes.badlands,j,near)
  const all=done(),isolated=new Works()
  carriageSkin(isolated,!j,near)
  const q=isolated.g,first=(g.pos.length-q.pos.length)/3
  // Read the newly added shell from the actual moving assembly. All
  // other geometry remains an independent reference for this check.
  assert.deepEqual(g.pos.slice(first*3),q.pos)
  assert.deepEqual(g.idx.slice(-q.idx.length).map(i=>i-first),q.idx)
  const original=all.filter(a=>a.end<=first),added=all.filter(a=>a.start>=first)
  assert.equal(original.length+added.length,all.length)
  assert.ok(added.length>0)
  const {min,max}=bounds(added)
  assert.ok(min[0]>=-81 && max[0]<=81 && min[2]>=-734 && max[2]<=734)
  assert.ok(min[1]>=4.2&&max[1]<=(j?5.63:5.25))
  assert.deepEqual(bounds(all),bounds(original))
  let marks=0
  // Every part has a closed, consistently oriented shell. Check coplanar
  // skins independently before joining the new hardware to the deck.
  const local=added.map(a=>({...a,start:a.start-first,end:a.end-first}))
  assert.deepEqual(skins(q,local),[])
  const deck={tris:[]}
  for(const a of added){a.tris=[];a.edges=new Map()}
  let op=0
  for(let i=0;i<g.idx.length;i+=3){
    const indices=g.idx.slice(i,i+3)
    const vertices=indices.map(k=>point(g,k))
    if(indices[0]<first){
      if(vertices.every(p=>Math.abs(p[1]-4.38)<eps))deck.tris.push(tri(...vertices))
      // Keep the original paint, upper plant and rail stock clear.
      // A single Works operation may emit two sheets on opposite sides.
      if(vertices.some(p=>p[1]>4.38+eps)){
        const a=tri(...vertices)
        marks++
        for(const b of added)assert.ok(!over(a,b,0)||!over(a,b,2),
          'obstructs '+a.low+' vs '+b.low)
      }
      continue
    }
    while(indices[0]>=added[op].end)op++
    const a=added[op],t=tri(...vertices)
    assert.ok(length(t.n)>eps)
    a.tris.push(t)
    for(let r=0;r<3;r++){
      const k=indices[r]
      const n=g.norm.slice(k*3,k*3+3)
      assert.ok(Math.abs(length(n)-1)<eps&&dot(n,t.n)/length(t.n)<-1+eps)
      const v=id(vertices[r]),u=id(vertices[(r+1)%3])
      if(!a.edges.delete(v+' '+u)){
        assert.ok(!a.edges.has(u+' '+v))
        a.edges.set(u+' '+v,true)
      }
    }
  }
  assert.ok(marks>20)
  assert.ok(deck.tris.length,'missing base weather skin')
  for(const a of added)assert.equal(a.edges.size,0,'open piece '+a.low)
  const rooted=new Set(added.filter(a=>a.low[1]<4.38&&touch(a,deck)))
  for(const a of rooted)for(const b of added){
    if(!rooted.has(b)&&over(a,b,0)&&over(a,b,1)&&over(a,b,2)&&touch(a,b))rooted.add(b)
  }
  const loose=added.filter(a=>!rooted.has(a)).map(a=>a.low)
  assert.deepEqual(loose,[])
  console.log({j,near,added:added.length,triangles:q.idx.length/3,marks,
    cover:deck.tris.length,min,max,open:0,overlap:0,loose:0})
  return bounds(all)
}

for(const near of [false,true]){
  const [a,b]=[check(0,near),check(1,near)]
  // Affine travel. The extreme horizontal clearances occur at either
  // endpoint. Vertical separation is independent of door position.
  const gap=track(c,1)+b.min[1]-track(c,0)-a.max[1]
  const joint=2*(displacement(c,0,0)+a.min[0])
  const overlap=displacement(c,0,0)+a.max[0]-displacement(c,1,0)-b.min[0]
  let opening=Infinity
  for(const [j,row] of [a,b].entries()){
    opening=Math.min(opening,displacement(c,j,1)+row.min[0]-c.u)
    for(const t of [0,.25,.5,.75,1]){
      const x=displacement(c,j,t)
      assert.ok(x+row.max[0]<c.u+span(c)+26)
      assert.ok(x+row.min[0]>=-eps)
    }
  }
  assert.ok(gap>2.3&&opening>14&&overlap>2.7)
  assert.ok(joint>=-eps&&joint<.009)
  console.log({near,stackGap:gap,openMargin:opening,staggerOverlap:overlap,closedGap:joint})
}
