// Hosted Node 24. Sample the actual door cards produced by all six
// glasshouse users. The comparison is the old full-length flat card,
// at the exact same upright and sill of each aperture on this build.
import {Works,library} from '../terrace/load.mjs'
import assert from 'node:assert/strict'
const {fleet,axles,rolling}=await library('../urban/fleet.ts')
const {fibre}=await library('../urban/fleet/schedule.ts')
const {sub,cross,dot}=await library('../vessel/geometry.ts')
const {chassis}=await library('mobility/workshop/identity.ts')
const {chariotFrame}=await library('mobility/motor/chariot.ts')
const {tramFrame}=await library('mobility/motor/tram.ts')
const {estateFrame}=await library('mobility/motor/estate.ts')
const {vesper}=await library('mobility/workshop/marqueVesper.ts')
const {nami}=await library('mobility/workshop/marqueNami.ts')
const {d7}=await library('mobility/workshop/marqueD7.ts')
const frames={0:chariotFrame,3:tramFrame,4:estateFrame,10:vesper.frame,11:nami.frame,12:d7.frame}
const at=(g,i)=>g.pos.slice(3*i,3*i+3)
const mm=x=>+(x*1000).toFixed(2)
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const ids=process.argv.length>2?process.argv.slice(2).map(Number):[0,3,4,10,11,12]
let min=Infinity,worstFlat=0,highest=0,models=0,tyres=0
const flags=[]
for(const theme of themes)for(const id of ids)for(const lod of [1,2]){
  const base=chassis(id),f=frames[id],floor=base===3?.476:.548,[r,track]=rolling[base]
  const kit=new Works(),g=kit.g,draw=g.face.bind(g),cards=[],name=[theme,id,lod].join('/')
  g.face=function(p,paint,...args){
    const start=g.idx.length
    draw(p,paint,...args)
    if(paint[2]!==fibre[2] || paint[0]!==fibre[0])return
    // A 51 mm kick-in at each upright, no separation along travel.
    if(!p.some(a=>p.some(c=>Math.abs(a[2]-c[2])<1e-7&&Math.abs(Math.abs(a[0]-c[0])-.051)<1e-7)))return
    for(let k=start;k<g.idx.length;k+=3)cards.push(g.idx.slice(k,k+3).map(i=>at(g,i)))
  }
  fleet(kit,theme,id,lod)
  let gap=Infinity,before=Infinity,well=Infinity
  for(const s of [-1,1]){
    const side=cards.filter(tri=>s*tri[0][0]>0)
    const stations=side.flat().map(p=>p[2])
    if(Math.abs(Math.min(...stations)-f.rear)>1e-5||Math.abs(Math.max(...stations)-f.front)>1e-5)flags.push(name+' missing sill '+s)
    const lower=side.flat().filter(p=>p[1]<.78&&Math.abs(p[2])<.45)
    if(!lower.some(p=>Math.abs(p[1]-floor)<1e-6)){
      // One wide door may cover the centre without a central upright.
      const run=side.some(tri=>tri.some(p=>p[2]<0&&Math.abs(p[1]-floor)<1e-6)&&tri.some(p=>p[2]>0&&Math.abs(p[1]-floor)<1e-6))
      if(!run)flags.push(name+' kick missing '+s)
    }
    const range=new Map()
    for(const [x,y,z] of side.flat()){
      const old=range.get(z)
      if(!old||old[0][1]>y)range.set(z,[[x,y,z],old?.[1]??[x,y,z]])
      else if(old[1][1]<y)old[1]=[x,y,z]
    }
    for(const z of axles[base]){
      const hub=[s*track,r,z]
      const paths=kit.uniforms.filter(([i,,v,u])=>s*g.pos[3*i]>0&&Math.abs(v+32+z)<1e-6&&Math.abs(u-r*.25)<1e-6)
      assert.equal(paths.length,1)
      const [i,end]=paths[0]
      let sphere=0
      for(let j=i;j<end;j++)sphere=Math.max(sphere,Math.hypot(...sub(at(g,j),hub)))
      for(const tri of side){
        gap=Math.min(gap,separation(...tri.map(p=>sub(p,hub)))-sphere)
        const old=tri.map(p=>[p[0],range.get(p[2])[0][1]===p[1]?floor:p[1],p[2]])
        before=Math.min(before,separation(...old.map(p=>sub(p,hub)))-sphere)
        for(let j=0;j<3;j++){
          const a=tri[j],c=tri[(j+1)%3]
          const d=[a[1]-r,a[2]-z],v=[c[1]-a[1],c[2]-a[2]]
          const k=Math.max(0,Math.min(1,-(d[0]*v[0]+d[1]*v[1])/Math.max(1e-15,v[0]**2+v[1]**2)))
          well=Math.min(well,Math.hypot(d[0]+v[0]*k,d[1]+v[1]*k)-f.arch)
        }
      }
      tyres++
    }
  }
  console.log(name,'cards',cards.length,'minimum radius margin mm',mm(well),'sphere mm',mm(gap),'flat baseline mm',mm(before))
  if(cards.length<48||!(well>.0065)||!(gap>.007)||!(before<-.015))flags.push(name+' arc check')
  min=Math.min(min,gap)
  highest=Math.max(highest,cards.length)
  worstFlat=Math.min(worstFlat,before)
  models++
}
console.log({models,tyres,minimumGap:mm(min),oldMinimum:mm(worstFlat),highest,flags})
assert.equal(flags.length,0)

function separation(a,b,c){
  const ab=sub(b,a),ac=sub(c,a),n=cross(ab,ac)
  const bc=sub(c,b),ca=sub(a,c)
  if(dot(cross(ab,a),n)<=0&&dot(cross(bc,b),n)<=0&&dot(cross(ca,c),n)<=0)
    return Math.abs(dot(n,a))/Math.hypot(...n)
  let d=Infinity
  for(const [p,v] of [[a,ab],[b,bc],[c,ca]]){
    const t=Math.max(0,Math.min(1,-dot(p,v)/dot(v,v)))
    d=Math.min(d,Math.hypot(...p.map((x,i)=>x+t*v[i])))
  }
  return d
}
