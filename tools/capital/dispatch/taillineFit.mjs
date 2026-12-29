// Hosted. Check the continuous rear optical charts across every bend,
// from each side of each shared edge. Verify rear heater removal against
// all passenger apertures that were fitted with duplicate steel rods.
import {Works,library} from '../terrace/load.mjs'
import assert from 'node:assert/strict'
const {fleet}=await library('../urban/fleet.ts')
const {roadGlass}=await library('mobility/motor/roadGlass.ts')
assert.match(roadGlass,/if\(!flank&&!frontGlass&&compact\)/)
assert.match(roadGlass,/float heat=abs\(fract\(q\.y\*17\.\)/)
const flags=[]
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  for(const id of [0,4,10,11,12,13,14,17])for(const lod of (id===17?[0,1,2]:[2])){
    const w=new Works(),g=w.g
    const beam=g.beam.bind(g)
    let rods=0
    g.beam=(paint,a,b,x,y,...r)=>{
      if(x===.0031&&y===.0035&&a[2]<0&&b[2]<0)rods++
      return beam(paint,a,b,x,y,...r)
    }
    fleet(w,theme,id,lod)
    const ends=new Map(),path=new Map()
    const {uv,pos,norm}=g
    let rear=0,seals=0,minCos=1
    for(let i=0;i<uv.length/2;i++){
      const u=uv[2*i],v=uv[2*i+1],p=pos.slice(3*i,3*i+3),n=norm.slice(3*i,3*i+3)
      if(u>.25&&u<.5&&v<=-10&&v>=-11&&p[2]<-.2)rear++
      if(id!==17||p[2]>-1.95||Math.abs(p[0])<.23)continue
      const band=Math.floor((-4-v)*.5)
      if(![6,9].includes(band))continue
      const side=Math.sign(p[0]),idKey=[side,band,...p.map(x=>x.toFixed(6))].join('/')
      const t=(u-.018)/.192
      const old=ends.get(idKey)
      if(old){
        const cos=n.reduce((s,x,j)=>s+x*old.n[j],0)
        minCos=Math.min(minCos,cos)
        seals++
        if(Math.abs(old.t-t)>1.e-6||cos<.99999)flags.push([theme,lod,'guide seam',idKey,old.t,t,cos])
      }else ends.set(idKey,{t,n})
      const channel=band===9?'turn':p[1]>.657&&Math.abs(p[0])<.7?'upper':'lower'
      const key=side+channel
      const lengths=path.get(key)??new Set()
      lengths.add(t)
      path.set(key,lengths)
    }
    if(rods||rear<4)flags.push([theme,id,lod,'rear screen',rods,rear])
    if(id!==17)continue
    console.log(theme,lod,'seams',seals,'least cosine',minCos,'rear',rear,'rods',rods)
    if(seals<32||path.size!==6)flags.push([theme,lod,'chart coverage',seals,path.size])
    for(const [key,a] of path){
      const count=key.endsWith('upper')?3:[9,14,22][lod]
      if(a.size<count||Math.min(...a)>1e-6||Math.max(...a)<.99999)
        flags.push([theme,lod,'chart',key,a.size,count,Math.min(...a),Math.max(...a)])
    }
  }
}
console.log('tailline flags',flags.length,flags.slice(0,10))
assert.equal(flags.length,0)
