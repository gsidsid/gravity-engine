// Node 24. Only the underside and the first course to which it attaches.
import assert from 'node:assert/strict'
import {Works,library} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'
const {commandYard}=await library('fabric/command.ts')
const {soffit}=await library('fabric/soffit.ts')
const {soffitPlan,insetHeight}=await library('fabric/soffitPlan.ts')
const {undercity,transferBounds}=await library('../urban/admiralty/undercity.ts')
const {octagon}=await library('../frontage/inlay.ts')
const {default:survey}=await library('../urban/admiralty/foundations.json')
let count=0,total=0,errors=0
for(const [theme,{feet,wings}] of Object.entries(survey))for(const lod of [0,1,2]){
  let faces=0,lights=0,bays=0,margin=Infinity
  for(const [x,z,u,v] of [[0,160,336,378],...wings]){
    const wing=x!==0, y=wing?-148:-132, cut=wing?4.98:16, edge=wing?38:63
    const ring=(h,f)=>octagon(x,z,u-f,v-f,cut).map(([a,b])=>[a,y+h,b])
    const base=ring(0,edge),upper=wing?ring(19,35):ring(13,59)
    const plan=soffitPlan(theme,base)
    const reserved=feet.map(([a,b,r])=>[a,b,r,r])
    for(const site of undercity(theme).flatMap(transferBounds)){
      if(site[5]>=y-4&&site[4]<=y+insetHeight+4)reserved.push(site)
    }
    function clear(i,j,a,b){
      if(wing){[i,j]=[j,i];[a,b]=[b,a]}
      for(const [cx,cz,w,d] of reserved){
        margin=Math.min(margin,Math.max(Math.abs(cx-i)-w-a,Math.abs(cz-j)-d-b))
      }
    }
    const w=new Works(), finish=capture(w),d=commandYard(w,theme,lod)
    const {pos,idx,norm}=w.g
    for(let i=0;i<8;i++){
      const j=(i+1)%8
      d.t.face([base[i],base[j],upper[j],upper[i]],d.spine,
        [(base[i][0]+base[j][0])/2-x,0,(base[i][2]+base[j][2])/2-z])
    }
    const start=idx.length
    soffit(d,base)
    const parts=finish()
    const overlap=skins(w.g,parts)
    islands(w.g,parts)
    function root(p){while(parts[p.root]!==p)p=parts[p.root];return p}
    const body=root(parts[0]),loose=parts.filter(p=>root(p)!==body)
    let winding=0,miss=0,projection=0
    for(let i=start;i<idx.length;i+=3){
      const a=3*idx[i], b=3*idx[i+1], c=3*idx[i+2]
      const ux=pos[b]-pos[a],uy=pos[b+1]-pos[a+1],uz=pos[b+2]-pos[a+2]
      const vx=pos[c]-pos[a],vy=pos[c+1]-pos[a+1],vz=pos[c+2]-pos[a+2]
      const nx=uz*vy-uy*vz,ny=ux*vz-uz*vx,nz=uy*vx-ux*vy
      if(!(nx*norm[a]+ny*norm[a+1]+nz*norm[a+2]>1e-13))winding++
      if(pos[a+1]===y&&pos[b+1]===y&&pos[c+1]===y)projection-=ny*.5
    }
    for(let i=0;i<pos.length;i+=3){
      assert.ok(Math.abs(pos[i]-x)<=u+1e-7&&Math.abs(pos[i+2]-z)<=v+1e-7)
      assert.ok(pos[i+1]>=y && pos[i+1]<=y+(wing?19:13))
    }
    const lenses=parts.filter(p=>w.g.finish[2*p.start+1]===70)
    for(const {at,size} of w.lamps){
      if(size<1.41||!lenses.some(p=>at.every((a,i)=>a>=p.low[i]-.04&&a<=p.high[i]+.04)))miss++
    }
    for(const {u:i,v:j,a,b} of plan.bays){
      clear(i,j,a,b)
      projection+=4*a*b-2*7.3**2
    }
    for(const {u:i,v:j,side} of plan.ends)clear(i,j+side*3.5,14.89,4.5)
    const delta=Math.abs(projection-(4*(u-edge)*(v-edge)-2*cut**2))
    assert.ok(delta<.005,'cap partition lost '+delta+' m2')
    if(loose.length+overlap.length+winding+miss){
      console.log(theme,lod,x,{winding,miss,overlap:overlap.slice(0,5),loose:loose.slice(0,4).map(p=>p.low)})
      errors+=loose.length+overlap.length+winding+miss
    }
    count++
    bays+=plan.bays.length
    faces+=(idx.length-start)/3
    lights+=w.lamps.length
  }
  console.log(theme,lod,{bays,faces,lights,margin:+margin.toFixed(4)})
  assert.ok(bays&&lights&&margin>4.999)
  total+=faces
}
console.log({slabs:count,triangles:total,errors})
assert.equal(errors,0)
