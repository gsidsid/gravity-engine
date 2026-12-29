// Hosted tread inspection. Read the real wheel streams of the assembled GT
// on each axle, in every issued detail level and theme.
// SHEET=1 optionally unrolls one front and one rear tread in millimetres.
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
const {fleet,rolling,axles}=await library('../urban/fleet.ts')
const [r,track]=rolling[0]
const tau=Math.PI*2,N=48*64
const cs=Array.from({length:N},(_,j)=>Math.cos((j+.3817)*tau/N))
const sn=Array.from({length:N},(_,j)=>Math.sin((j+.3817)*tau/N))
const sheet=process.env.SHEET==='1'
const sharp=sheet?createRequire(new URL('station.ts',root))('sharp'):null
const failures=[]
const check=(ok,...why)=>{if(!ok&&failures.length<72)failures.push(why)}
const hyp=p=>Math.hypot(p[1],p[2])
const key=p=>p.map(x=>Math.round(x*1e7)).join()
const mm=n=>+(n*1e3).toFixed(3)
const W=994,H=443

// Intersect a spindle-normal plane with the complete rolling rubber.
// Emit only the foremost positive radial hit at each angular sample.
function contour(triangles,x,n=N) {
  const hit=new Float64Array(n).fill(-Infinity)
  for(const tri of triangles){
    const p=tri[0],q=tri[1],v=tri[2]
    if(x<Math.min(p[0],q[0],v[0])||x>=Math.max(p[0],q[0],v[0]))continue
    const edge=[]
    for(let j=0;j<3;j++){
      const a=tri[j],b=tri[(j+1)%3]
      if((a[0]>x)===(b[0]>x))continue
      const f=(x-a[0])/(b[0]-a[0])
      edge.push([a[1]+f*(b[1]-a[1]),a[2]+f*(b[2]-a[2])])
    }
    if(edge.length!==2)continue
    const [[a,b],[c,d]]=edge
    let lo=Math.atan2(b,a),hi=Math.atan2(d,c)
    if(lo-hi>Math.PI)hi+=tau
    if(hi-lo>Math.PI)lo+=tau
    if(hi<lo)[lo,hi]=[hi,lo]
    const left=Math.ceil(lo*N/tau-.3817),right=Math.floor(hi*N/tau-.3817)
    for(let j=left;j<=right;j++){
      const k=(j+N)%N
      if(k>=n)continue
      const denom=cs[k]*(d-b)-sn[k]*(c-a)
      if(Math.abs(denom)<1e-15)continue
      hit[k]=Math.max(hit[k],(a*d-b*c)/denom)
    }
  }
  return hit
}

function volume(a,threshold) {
  let runs=0,bank=0
  const high=Math.max(...a),low=Math.min(...a)
  for(let i=0;i<a.length;i++){
    const gate=high-a[i]>threshold
    if(gate&&high-a[(i+a.length-1)%a.length]<=threshold)runs++
    if(gate)bank++
  }
  return {runs,cut:mm(high-low),exposure:+(bank/a.length).toFixed(4)}
}

// Neutral relief map. Use the wheel's actual geometric depth and
// slope. No decal coverage or manually-authored notch positions.
function plate(tri){
  const height=Array.from({length:H+2},(_,j)=>contour(tri,-.105948+.0005*j,W+2))
  const data=Buffer.alloc(W*H*3)
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const mid=height[y+1][x+1],dx=(height[y+1][x+2]-height[y+1][x])/.0014
    const dy=(height[y+2][x+1]-height[y][x+1])/.001
    const normal=(.56+.644*dx-.52*dy)/Math.hypot(1,dx,dy)
    const base=Math.max(.21,1-.69*Math.min(1,Math.max(0,(r-mid)*96)))
    const value=Number.isFinite(normal)?Math.min(225,base*(48+142*Math.max(0,normal))):32
    const k=(x+y*W)*3
    data[k]=value*.953;data[k+1]=value*.987;data[k+2]=value
  }
  return {input:data,raw:{width:W,height:H,channels:3},left:0}
}


let wheels=0,edges=0,casts=0
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  const tiles=[]
  for(const lod of [0,1,2]){
    const w=new Works()
    fleet(w,theme,17,lod)
    const {idx,pos,finish}=w.g
    check(idx.length/3<=[6000,26000,62000][lod],theme,lod,'whole car budget',idx.length/3)
    for(const side of [-1,1])for(const z of axles[0]){
      const tag=theme+'/'+lod+'/'+side+'/'+z
      const ranges=w.uniforms.filter(([i,,q,a])=>side*pos[3*i]>0&&Math.abs(q+32+z)<1e-6&&Math.abs(a-r*.25)<1e-7)
      check(ranges.length===1,tag,'steer mask',ranges.length)
      if(!ranges.length)continue
      const [a,b]=ranges[0]
      const tri=[],seat=[],incidence=new Map()
      for(let j=0;j<idx.length;j+=3){
        const i=idx[j]
        if(i<a||i>=b||finish[2*i+1]!==67)continue
        const pts=idx.slice(j,j+3).map(k=>[side*pos[3*k]-track,pos[3*k+1]-r,side*(pos[3*k+2]-z)])
        tri.push(pts)
        for(let k=0;k<3;k++){
          const p=pts[k],q=pts[(k+1)%3]
          if(Math.abs(p[1]+r)<1e-8&&Math.abs(p[2])<1e-8)seat.push(p[0])
          if(Math.min(hyp(p),hyp(q))<.307)continue
          const forward=key(p)<key(q),id=forward?key(p)+'/'+key(q):key(q)+'/'+key(p)
          const entry=incidence.get(id)??[0,0]
          entry[0]++;entry[1]+=forward?1:-1
          incidence.set(id,entry)
        }
      }
      const split=[...incidence].filter(([,[n,w]])=>n!==2||w!==0)
      check(tri.length>120&&incidence.size>0,tag,'missing rolling rubber',tri.length,incidence.size)
      check(!split.length,tag,'open or inverted mould',split.length,split.slice(0,3))
      edges+=incidence.size;wheels++
      const crown=theme==='ice'?.061:z<0?.073:.069
      check(Math.abs(Math.min(...seat)+(lod?.067:.069))<1e-6&&Math.abs(Math.max(...seat)-crown)<1e-6,tag,'contact width',seat)
      const max=Math.max(...tri.flat().map(hyp))
      check(Math.abs(max-r)<1e-7,tag,'rolling envelope',max)
      if(!lod)continue
      const carrier=contour(tri,.009123),crest=contour(tri,.09324)
      casts+=2*N
      const shoulder=volume(crest,lod===1?.00339:.0019)
      check(carrier.every(v=>v>=r-(lod===1?.00301:.00076)&&v<=r+1e-6),tag,'unbroken land',Math.min(...carrier))
      check(crest.every(Number.isFinite)&&shoulder.runs===(lod===1?24:48),tag,'shoulder cuts',shoulder)
      if(lod===1)continue
      const belt=contour(tri,crown-.0012),left=contour(tri,-.03184),right=contour(tri,.030084)
      casts+=3*N
      const cuts=volume(belt,.0031)
      check(belt.every(Number.isFinite)&&cuts.runs===48,tag,'pitch count',cuts)
      check(cuts.cut>=5&&cuts.cut<8.8&&cuts.exposure>.049&&cuts.exposure<.235,tag,'sipe depth',cuts)
      check(left.every(v=>v<r-.006&&v>r-.009)&&right.every(v=>v<r-.006&&v>r-.009),tag,'collector depth')
      console.log(tag,{shoulder,cuts,footMM:mm(crown+.067),car:idx.length/3})
      if(sheet&&side===1)tiles.push({...plate(tri),top:z>0?0:H+5})
    }
  }
  if(sheet)await sharp({create:{width:W,height:2*H+5,channels:3,background:'#131517'}})
    .composite(tiles).jpeg({quality:96,chromaSubsampling:'4:4:4'}).toFile('radial-'+theme+'.jpg')
}
console.log({wheels,edges,casts,flags:failures.length,cases:failures.slice(0,14)})
if(failures.length)process.exitCode=1
