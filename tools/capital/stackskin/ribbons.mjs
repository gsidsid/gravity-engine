// Non-rendering Node 24 drawing audit. Exercise the actual stack elevations
// and a detached course cut from the signed span of each selected front.
// Run alongside node .local/citykit/stackskin/plant.mjs --street
import { Works, library } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { skins } from '../terrace/skins.mjs'
import { islands } from '../infrastructure/contact.mjs'
const { address, block, face }=await library('../urban/stacks/frame.ts')
const { elevation }=await library('../urban/stacks/elevation.ts')
const { bays }=await library('stackskin/rooms.ts')
const { buildingWorks }=await library('fabric/surfaces.ts')
const { glassWall }=await library('../port/fenestration.ts')
const { tile }=await library('../port/kit.ts')
const stock=new Set()
let bad=0
const fail=(...more)=>{
  if(++bad<20)console.log(...more)
  process.exitCode=1
}
const record=Array.from({length:3},()=>({actual:0,glass:0,frontTriangles:0,isolated:0,bevels:0,
  priorCost:0,newCost:0,priorM2:0,newM2:0,minPane:Infinity}))
function audit(w,tag,cuts=false) {
  const {pos:p,norm:n,idx}=w.g
  let slope=0,clear=0,min=Infinity
  for (let i=0;i<idx.length;i+=3){
    const a=3*idx[i],b=3*idx[i+1],c=3*idx[i+2]
    const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2]
    const X=p[c]-p[a],Y=p[c+1]-p[a+1],Z=p[c+2]-p[a+2]
    const nx=y*Z-z*Y,ny=z*X-x*Z,nz=x*Y-y*X
    const mag=Math.hypot(nx,ny,nz)
    if(!(mag>1e-8&&(nx*n[a]+ny*n[a+1]+nz*n[a+2])/mag<-.94)){
      fail(tag,'winding',i/3,p.slice(a,a+3))
      break
    }
    if(cuts){
      const [l,m,h]=[Math.abs(nx),Math.abs(ny),Math.abs(nz)].map(x=>x/mag).sort((x,y)=>x-y)
      if(l>1e-6||Math.min(Math.abs(m)+Math.abs(1-h),Math.abs(m-h))>1e-5){
        fail(tag,'out of square',p.slice(a,a+3),[l,m,h])
        break
      }
      if(m>.1)slope++
    }
  }
  const glazing=w.faces.filter(p=>glassWall(p.id))
  for(const {p:[a,b,c,d],normal} of glazing){
    const u=Math.hypot(a[0]-b[0],a[2]-b[2]),h=a[1]-d[1]
    min=Math.min(min,u,h)
    if(Math.abs(a[1]-b[1])+Math.abs(c[1]-d[1])+Math.abs(a[0]-d[0])+Math.abs(a[2]-d[2])+Math.abs(normal[1])>.00001)
      fail(tag,'lean',a,b,c,d)
    clear+=u*h
  }
  return {area:clear,panes:glazing.length,triangles:idx.length/3,bevels:slope,min}
}
for(const theme of ['ice','alpine','badlands'])for(let index=0;index<16;index++)for(const lod of [0,1,2]){
  const rec=record[lod]
  const job=()=>{const w=new Works();return {w,site:address(buildingWorks(w,theme),theme,index,lod)}}
  for(const [kind,use,id] of [['homes','flats',tile.windows],['mill','mill',tile.ribbon],
    ['office','office',tile.offices],['civic','court',tile.glazing]]){
    const {w,site}=job()
    const m=site.masses.filter(m=>m[0]===kind).sort((a,b)=>b[2]-b[1]-a[2]+a[1])[0]
    if(!m)continue
    const tag=[theme,index+52,lod,kind].join('/')
    const b=block(site,m),l=b.ring(b.lo),h=b.ring(b.head)
    const wall=l.map((p,i)=>face(b,p,l[(i+1)%l.length],h[i],h[(i+1)%l.length]))
      .filter(f=>f.front&&!f.cut).sort((a,b)=>b.span-a.span)[0]
    if(!wall||wall.span<8.2)continue
    elevation(wall)
    const out=audit(w,tag)
    rec.actual++;rec.glass+=out.panes;rec.frontTriangles+=out.triangles
    stock.add(JSON.stringify(site.facade))
    const width=wall.span*.781,height=(wall.head-wall.lo)*(kind==='mill'?.4:.83)
    if(width<6.5||height<6.2)continue
    const fixture=(facade)=>{
      const w=new Works(),done=capture(w),g=buildingWorks(w,theme)
      const p=[[0,height,0],[width,height,0],[width,0,0],[0,0,0]]
      bays(g,theme,lod,index,use,id,0x687678,p,[0,0,1],facade)
      if(facade){
        const parts=done(),hits=skins(w.g,parts),floating=islands(w.g,parts)
        if(hits.length||floating.length)fail(tag,'joints',hits.slice(0,2),floating.length)
        for(const r of parts)if(r.low[0]<-.00001||r.low[1]<-.00001||r.high[0]>width+.00001||r.high[1]>height+.00001||
          r.low[2]<-.669||r.high[2]>.415)fail(tag,'fit',r.low,r.high)
      }
      return audit(w,tag,true)
    }
    const original=fixture(),now=fixture(site.facade)
    if(original.panes!==now.panes||!now.panes)fail(tag,'registration',original.panes,now.panes)
    rec.isolated++;rec.bevels+=now.bevels
    rec.priorCost+=original.triangles;rec.newCost+=now.triangles
    rec.priorM2+=original.area;rec.newM2+=now.area
    rec.minPane=Math.min(rec.minPane,now.min)
  }
}
if(stock.size!==12)fail('stock',stock.size)
for(const [lod,r] of record.entries())console.log(JSON.stringify({lod,...r}))
console.log({bad,transferKits:stock.size})
