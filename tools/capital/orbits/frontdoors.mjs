import {Works,library} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'
import assert from 'node:assert/strict'
const {commandYard}=await library('fabric/command.ts')
const {hall}=await library('../urban/admiralty/hall.ts')
const {dispatchFace}=await library('fabric/dispatchFace.ts')
const {awning,pier}=await library('fabric/awning.ts')
let errors=0
function labelled(p){return p.method+' '+p.low.map((x,i)=>((x+p.high[i])*.5).toFixed(4)).join(' ')}
for(const theme of ['alpine','ice','badlands'])for(const lod of [0,1,2]){
 const w=new Works(), done=capture(w),d=commandYard(w,theme,lod)
 hall(d)
 const g=w.g,{pos:p,norm:n,idx}=g,bodies=done()
 for(const item of bodies)for(let k=0;k<3;k++){
    let lo=Infinity,hi=-lo
    for(let i=3*item.start+k;i<3*item.end;i+=3){
      const x=p[i]
      lo=Math.min(lo,x)
      hi=Math.max(hi,x)
    }
    item.low[k]=lo;item.high[k]=hi
 }
 // Look for the actual installed mesh before checking its contacts.
 for(const [name,draw] of [['nameplate',dispatchFace],...[-1,1].flatMap(s=>[['awning',f=>awning(f,s)],...[29,124,151].map(x=>['post',f=>pier(f,x*s)])])]){
   const single=new Works()
   draw(commandYard(single,theme,lod))
   const q=single.g.pos
   const start=p.findIndex((v,i)=>i%3===0&&q[0]===v&&q.slice(0,27).every((a,j)=>a===p[i+j]))
   assert.ok(start>=0&&q.every((v,j)=>v===p[start+j]),'missing '+name)
   for(const t of bodies)if(3*t.start>=start&&3*t.end<=start+q.length)t.method='new-'+name+'-'+t.method
 }
 const add=p=>p.method.startsWith('new-') || (p.low[2]>=129-.01&&p.high[2]<157&&p.high[1]<=13&&
   [-141.44,-96,-35.36,0,35.36,96,141.44].some(x=>Math.abs((p.low[0]+p.high[0])/2-x)<(x===0?20:17)))
 const contact=islands(g,bodies).filter(group=>group.some(add))
 const marks=skins(g,bodies)
 const overlap=marks
 if(lod===1)console.log('prior',marks.filter(s=>!s.includes('new-')).slice(0,24))
 const bad=[]
 for(let i=0;i<idx.length;i+=3){
    const a=3*idx[i],b=3*idx[i+1],c=3*idx[i+2]
    const ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2]
    const vx=p[c]-p[a],vy=p[c+1]-p[a+1],vz=p[c+2]-p[a+2]
    const nx=uz*vy-uy*vz,ny=ux*vz-uz*vx,nz=uy*vx-ux*vy
    if(!(nx*n[a]+ny*n[a+1]+nz*n[a+2]>1e-14))bad.push(p.slice(a,a+3))
 }
 const identify=b=>bodies.filter(t=> Math.abs(t.low[2]-156.302)<1e-6&&Math.abs(t.high[2]-156.302)<1e-6&&t.low[0]>b-7&&t.high[0]<b+7&&t.low[1]>4&&t.high[1]<6.5)
 const labels=[-64,64].map(x=>identify(x).length)
 console.log(theme,lod,'total',idx.length/3,'loose',contact.length,'overlap',overlap.length,'existing',marks.length-overlap.length,'winding',bad.length,'lift labels',labels)
 if(overlap.length)console.log(overlap.slice(0,25))
 if(contact.length)console.log('detached',contact.map(G=>[G.length,labelled(G[0])]))
 if(bad.length)console.log('winding',bad.slice(0,4))
 errors+=contact.length+overlap.length+bad.length+labels.filter(n=>n<12).length
}
assert.equal(errors,0)
