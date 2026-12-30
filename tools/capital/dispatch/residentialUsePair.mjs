// Alternate home on terraces31. Check the actual geometry of each private balcony,
// independent of its installed uses. All coordinates are metres.
import assert from 'node:assert/strict'
import {Works,library} from '../terrace/load.mjs'
const {addressModel}=await library('../urban/models.ts')
const {dimensions}=await library('../urban/chart.ts')
const {default:stock}=await library('../urban/stock.json')
const {cottage,cottageDeck,atrium,arcadeFloor}=await library('../urban/roofline/patterns.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const plane=(p,i,h,d)=>{
  const out=[]
  for(let j=0;j<p.length;j++){
    const a=p[j],b=p[(j+1)%p.length],x=d*(a[i]-h),y=d*(b[i]-h)
    if(x>=0)out.push(a)
    if((x>=0)!==(y>=0))out.push(a.map((v,k)=>v+(b[k]-v)*x/(x-y)))
  }
  return out
}
function clip(p,l,r,y,h,z,b){
  if(p.every(v=>v[2]<z)||p.every(v=>v[2]>b)||p.every(v=>v[1]>h)||
     p.every(v=>v[1]<y)||p.every(v=>v[0]<l)||p.every(v=>v[0]>r))return []
  for(const [i,value,d] of [[0,l,1],[0,r,-1],[1,y,1],[1,h,-1],[2,z,1],[2,b,-1]]){
    p=plane(p,i,value,d)
    if(!p.length)break
  }
  return p
}

function* landings(theme,f,k){
  // dimensions rounds the broad-phase collision envelope up to the metre.
  // The installed top slab uses the unrounded height from the elevation.
  const [u,v,hull]=dimensions(f,k),h=stock[f].heights[k],ice=theme==='ice',dry=theme==='badlands'
  assert.equal(hull,Math.ceil(h))
  if(f===2){
    for(let j=0;j<k+2;j++){
      const q=arcadeFloor(u,v,h,k,j,ice,dry)
      yield {s:q.s,x:q.x,y:j?q.y:q.y+.076,b:q.b,z:j?q.lip+2.236:v-1.138,w:q.w-(j?1.028:1.77)}
    }
    return
  }
  for(const s of [-1,1]){
    if(!f){
      const q=cottage(u,v,h,k,s,ice,dry),n=Math.round((q.deck-1.336)/3.94)
      for(let j=1;j<n;j++) {
        const r=cottageDeck(q.x,q.w,q.lip,k,s,j)
        yield {s,x:r.mid,y:.9725+(q.deck-1.336)*j/n,b:q.b,z:r.edge,w:r.width}
      }
    }else{
      const q=atrium(u,v,h,k,s,ice,dry),n=Math.round((q.r-1.492)/3.94)
      for(let j=q.full?2:1;j<n;j+=2)
        yield {s,x:q.x-s*2.761,y:q.r*.001+.8285+(q.r-1.492)*j/n,
          b:q.b,z:q.b+(ice?1.573:dry?2.146:1.826),w:5.917}
    }
  }
}
let doors=0,walks=0,seats=0
for(const theme of themes)for(const f of [0,1,2])for(const k of [0,1,2]){
 const row=[]
 for(const lod of [1,2]){
  const model=new Works(),tag=[theme,f,k,lod].join('/')
  addressModel(model,theme,f,k,lod,true)
  const {pos,idx}=model.g,parts=[]
  for(let i=0;i<idx.length;i+=3)parts.push(idx.slice(i,i+3).map(x=>pos.slice(3*x,3*x+3)))
  const [,v]=dimensions(f,k),door=v-[3.71,4.06,6.54][f]
  for(const p of parts) {
    const hit=clip(p,-1.487,1.487,.091,2.33,door+.802,v)
    if(hit.length)assert.fail(tag+' porch '+JSON.stringify(hit))
  }
  doors++
  for(const {x,y,z,b,s,w} of landings(theme,f,k)){
    const a=f===2?1.719:.812
    const near=b+.118,edge=z-.287
    const inset=(theme==='ice'?-s:s)
    const l=x+inset*.587,r=x+inset*(w*.5-.453)
    assert.ok(edge-near>=1.02)
    let silhouette=0
    for(const p of parts){
      const hit=clip(p,x-a,x+a,y+.048,y+2.291,near,edge)
      if(hit.length)assert.fail(tag+' landing '+[x,y,z]+' '+JSON.stringify(hit))
      if(lod===2&&clip(p,Math.min(l,r),Math.max(l,r),y+1.152,y+2.922,z-.924,z+.155).length)
        silhouette++
    }
    walks++
    // Probe the top of the supporting slab under the swept strip.
    const floor=parts.filter(p=>p.every(q=>Math.abs(q[1]-y)<.00002))
    for(const h of [-.92,0,.92])for(const d of [.06,.49,.94]){
      const u=x+h*a,t=near+(edge-near)*d
      assert.ok(floor.some(p=>clip(p,u-.004,u+.004,y-.001,y+.001,t-.004,t+.004).length),
        tag+' missing floor '+[u,y,t])
      seats++
    }
    if(lod===2)row.push(silhouette)
  }
 }
 console.log(theme,f,k,'faces above the handrail at each private end',row)
 if(f===0&&k===1)assert.ok(new Set(row).size>=(theme==='ice'?2:3),'repeated occupancy '+theme)
}
console.log({doors,walks,seats})
