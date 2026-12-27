// Validate both flight and narrow clearance in gate coordinates.
import assert from 'node:assert/strict'
import { Works, library } from '../terrace/load.mjs'
const { gateBoxes }=await library('../urban/admiralty/survey.ts')
const { admiralty }=await library('../urban/admiralty.ts')
const gate=[0,0,0,646,1,0,0]
const boxes=Array.from(gateBoxes(gate),({box})=>box)
for(const [x,z,u,v,y,h] of boxes){
 assert(u>0&&v>0&&h>0)
 if (Math.abs(x)-u<72&&Math.abs(z)-v<300&&y+h>315&&y<565)throw Error('Collision in aperture '+[x,z,u,v,y,h])
}
const solid=(a,b,c)=>boxes.some(([x,z,u,v,y,h])=>Math.abs(a-x)<u&&Math.abs(c-z)<v&&y<b&&y+h>b)
for(const test of [[-108.5,456,8],[108.5,386,-13],[5,709,22],[3,230,18]]){
 assert(solid(...test),'missing shoulder or lintel '+test)
}
for(const lod of [0,1,2]){
 const w=new Works()
 admiralty(w,'alpine',lod)
 const {idx,pos}=w.g
 let tests=0
 for(let i=0;i<idx.length;i+=3){
   let tri=idx.slice(i,i+3).map(j=>pos.slice(3*j,3*j+3))
   for(const [axis,sign,wall] of [[0,-1,74],[0,1,-74],[1,-1,568],[1,1,312]]) {
     let out=[]
     if(!tri.length)break
     let a=tri.at(-1),d=(a[axis]-wall)*sign
     for(const b of tri){
       const e=(b[axis]-wall)*sign
       if((d>0)!==(e>0))out.push(a.map((v,j)=>v+(b[j]-v)*d/(d-e)))
       if(e>0)out.push(b)
       d=e;a=b
     }
     tri=out
   }
   if(tri.length)throw Error('Surface in aperture '+JSON.stringify(tri))
   tests++
 }
 console.log('through aperture',lod,tests,'triangles checked. Visible 148 x 256 m. Contact 144 x 250 m.',boxes.length,'volumes')
}
