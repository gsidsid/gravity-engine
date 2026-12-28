// Hosted Node 24. Probe actual gallery bearings, never the isolated insert.
// Pair with shipworks.mjs for winding, duplicate skins and steel contacts,
// and drydock.mjs for the real player's line of sight on the hall floor.
import {Works,library} from '../terrace/load.mjs'
const {explorer}=await library('products/explorers.ts')
const {station}=await library('fabric/local.ts')
const {sounding,baseline,eclipse}=await library('showrooms/survey.ts')
const {dais}=await library('showrooms/paving.ts')
const {tool,seam}=await library('products/yardTooling.ts')
const {X,Y,Z,unit}=await library('../vessel/geometry.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const levels=Array.from(process.env.DETAIL??'012',Number)
const flags=[]
let jobs=0
// A grid of parallel measuring rays. Project each triangle into the
// true sheet axes once and test only the sample points it covers.
function firstHits(g,frame,base,span,cols,rows,origin=Infinity){
  const {pos,idx,finish}=g.g
  const [x,y,w,h]=span
  const out=new Float64Array(rows*cols).fill(-Infinity)
  const stock=new Int32Array(rows*cols)
  const p=new Float64Array(pos.length)
  for(let i=0;i<pos.length;i+=3){
    const a=pos[i]-base[0],b=pos[i+1]-base[1],c=pos[i+2]-base[2]
    for(let k=0;k<3;k++)p[i+k]=frame[k][0]*a+frame[k][1]*b+frame[k][2]*c
    p[i]=(p[i]-x)*cols/w-.5
    p[i+1]=(p[i+1]-y)*rows/h-.5
  }
  for(let i=0;i<idx.length;i+=3){
    const a=3*idx[i],b=3*idx[i+1],c=3*idx[i+2]
    const l=Math.max(0,Math.ceil(Math.min(p[a],p[b],p[c]))),r=Math.min(cols-1,Math.floor(Math.max(p[a],p[b],p[c])))
    if(l>r)continue
    const d=Math.max(0,Math.ceil(Math.min(p[a+1],p[b+1],p[c+1]))),u=Math.min(rows-1,Math.floor(Math.max(p[a+1],p[b+1],p[c+1])))
    if(d>u)continue
    const dx=p[b]-p[a],dy=p[b+1]-p[a+1],ex=p[c]-p[a],ey=p[c+1]-p[a+1]
    const area=dx*ey-ex*dy
    if(Math.abs(area)<1e-10)continue
    for(let j=d;j<=u;j++)for(let k=l;k<=r;k++){
      const x=k-p[a],y=j-p[a+1],v=(x*ey-y*ex)/area,w=(dx*y-dy*x)/area
      if(v< -1e-8||w< -1e-8||v+w>1+1e-8)continue
      const z=p[a+2]+v*(p[b+2]-p[a+2])+w*(p[c+2]-p[a+2])
      const h=j*cols+k
      if(z<=origin&&z>out[h]){out[h]=z;stock[h]=finish[idx[i]*2+1]}
    }
  }
  return {out,stock}
}
for(const h of [sounding,baseline,eclipse])for(const theme of themes)for(const detail of levels){
  const label=[h.id,theme,detail].join('/')
  const g=new Works(),floor=h.floor+dais,s=h.turn===1?1:h.turn===3?-1:0
  const c=h.turn===0?1:h.turn===2?-1:0
  station(g,0,floor,0,h.turn,()=>explorer(g,theme,h.id,detail))
  const rotate=([x,y,z])=>[x*c+z*s,y,z*c-x*s]
  const shift=p=>{const q=rotate(p);q[1]+=floor;return q}
  const p={g,t:g.g,theme,detail}
  const log=[]
  function require(ok,...issue){if(!ok)flags.push([label,...issue])}
  function nozzle(x,y,z,r){
    const base=[x,y,z],size=91
    const {out,stock}=firstHits(g,[X,Y,[0,0,-1]].map(rotate),shift(base),[-1.03*r,-1.03*r,2.06*r,2.06*r],size,size)
    const bore=[],throat=[],petal=[],ring=[]
    let emissive=0
    for(let i=0;i<out.length;i++){
      const u=2.06*((i%size+.5)/size-.5),v=2.06*((Math.floor(i/size)+.5)/size-.5)
      const rho=Math.hypot(u,v),z=out[i]/r
      if(rho<.925&&stock[i]===70)emissive++
      if(rho<.127)bore.push(z)
      if(rho>.204&&rho<.298)throat.push(z)
      if(rho>.654&&rho<.791)petal.push(z)
      if(rho>.942&&rho<.982)ring.push(z)
    }
    const extent=t=>[Math.min(...t),Math.max(...t)].map(v=>Number(v.toFixed(3)))
    const [lo,hi]=extent(throat),[,tip]=extent(bore),[rim]=extent(ring)
    const [outer,edge]=extent(petal)
    log.push(['drive',x,lo,hi,tip,outer,edge,rim].join(' '))
    require(lo>.12&&hi<.5&&tip>.4&&rim>1.04&&rim<1.16,'axial seating',x,lo,hi,tip,rim)
    require(outer>.51&&edge<1.13,'liner discontinuity',x,outer,edge)
    if(detail)require(hi-lo>.092,'no gap behind vanes',x,lo,hi)
    require(!emissive,'emission in cold nozzle',x,emissive)
    jobs++
  }
  function sheet(name,f,span){
    // Start inside the 3 m service aisle. Rays from infinity hit the
    // outboard sampler tail before reaching the upper edge of the pump.
    const {out,stock}=firstHits(g,f.frame.map(rotate),shift(f.point(0,0,0)),span,96,48,1.25)
    const q=Array.from(out).sort((a,b)=>a-b)
    const lo=q[Math.floor(q.length*.1)],upper=q[Math.floor(q.length*.975)]
    const materials=new Set(stock), relief=upper-lo
    log.push([name,lo.toFixed(3),upper.toFixed(3),materials.size].join(' '))
    require(Number.isFinite(lo)&&lo>.024,'no seat across case',name,lo)
    require(upper<.7,'foreign hardware over insert',name,upper)
    if(detail)require(relief>.083&&materials.size>=3,'flat functional insert',name,lo,upper,materials.size)
    jobs++
  }
  if(h.id===5){
    nozzle(-3,5.92,-17.99,2.923)
    nozzle(-13.114,5.51,-9.227,1.714)
    const chine=seam(p,[-15.343,3.701,-5.711],[-15.343,3.701,7.609],[-1,1,0],[-1,-1,0])
    sheet('detector',chine,[-1.413,-.418,5.018,1.003])
  }else for(const k of [-1,1]){
    if(h.id===3){
      nozzle(9.81*k,5.76,-18.43,2.154)
      sheet('pump',seam(p,[12.45*k,5.454,-18.47],[12.77*k,5.454,-11.23],Y,[k,0,0]),[-3.074,-.552,3.29,1.09])
      sheet('sampler',seam(p,[16.9085*k,5.5645,-13.48],[16.9085*k,5.5645,-8.57],[k,1,0],[k,-1,0]),[-2.12,-.43,4.29,.86])
    }else{
      nozzle(2.551*k,5.419,-18.766,1.669)
      const n=unit([k*.397,0,1]),u=unit([k,0,-.397])
      sheet('manifold',tool(p,[k*11.652,3.613,19.71-8.652*.397+.364],u,Y,n),[-1.566,-.57,3.126,1.16])
    }
  }
  console.log(label,g.g.idx.length/3,'triangles',log.join(' | '))
}
console.log({jobs,flagged:flags.length})
if(flags.length){console.log(flags);process.exitCode=1}
