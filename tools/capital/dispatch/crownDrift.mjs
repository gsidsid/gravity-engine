// Hosted. Quantify close/far tree silhouette drift in the frames where
// geometry can resolve, from a walk, an oblique street and above the ward.
import {Works,library} from '../terrace/load.mjs'
const {coppice}=await library('../citykit/landscape/coppice.ts')
const {unit,sub,Y,cross,dot}=await library('../vessel/geometry.ts')
const N=139
const views=[[1,.18,-.17],[.16,.28,1],[-.684,.091,-.75],[.52,-1,.54]]
function raster(w,view){
  const g=w.g,{pos,idx}=g,{uv}=g.content()
  const side=unit(cross(Y,view)),high=unit(cross(view,side))
  const q=new Float32Array(pos.length/3*2),mark=new Uint8Array(N*N)
  for(let j=0;j<q.length;j+=2){
    const r=3*j/2,v=sub(pos.slice(r,r+3),[0,5.861,0])
    q[j]=.5*N+8.61*dot(v,side);q[j+1]=.5*N+8.61*dot(v,high)
  }
  for(let i=0;i<idx.length;i+=3){
    const a=2*idx[i],b=2*idx[i+1],c=2*idx[i+2]
    if(uv[a+1]>-61||uv[a+1]<-62)continue
    const x=q[a],y=q[a+1],u=q[b]-x,v=q[b+1]-y,h=q[c]-x,k=q[c+1]-y
    const area=u*k-h*v
    if(area<.0001)continue
    const l=Math.max(0,Math.ceil(x+Math.min(0,u,h))),r=Math.min(N-1,x+Math.max(0,u,h))
    const lo=Math.max(0,Math.ceil(y+Math.min(0,v,k))),hi=Math.min(N-1,y+Math.max(0,v,k))
    for(let row=lo;row<=hi;row++)for(let col=l;col<=r;col++){
      const a=(col-x)*k-(row-y)*h,b=(row-y)*u-(col-x)*v
      if(a>=0&&b>=0&&a+b<=area)mark[row*N+col]=1
    }
  }
  let area=0,sx=0,sy=0,edge=0
  for(let i=0;i<mark.length;i++)if(mark[i]){
    area++;sx+=i%N;sy+=Math.floor(i/N)
    edge+=4-mark[i-1]-mark[i+1]-mark[i-N]-mark[i+N]
  }
  if(!(edge>0&&area>191))throw Error('silhouette bounds '+JSON.stringify({area,edge,sx,sy}))
  return {mark,area,edge,sx:sx/area,sy:sy/area}
}
let issues=0
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  const result=[[],[],[]],shape=[]
  for(let j=0;j<+(process.env.N??42);j++){
    const seed=j<16?j:Math.imul(j,67327999)
    const p=[0,1,2].map(l=>{const w=new Works();coppice(w,theme,l,0,0,0,seed);return w})
    for(const [i,angle] of views.entries()){
      const samples=p.map(w=>raster(w,angle))
      shape.push(samples.map(x=>x.edge/Math.sqrt(x.area)))
      for(const [k,[a,b]] of [[0,1],[1,2],[0,2]].entries()){
        const A=samples[a],B=samples[b]
        let both=0
        for(let j=0;j<A.mark.length;j++)if(A.mark[j]&&B.mark[j])both++
        const delta=Math.hypot(A.sx-B.sx,A.sy-B.sy)/8.61,area=A.area/B.area
        const iou=both/(A.area+B.area-both)
        result[k].push({seed,view:i,delta,area,iou})
        if(iou<.394||delta>.94||area<.51||area>1.59){
          issues++
          if(issues<11)console.log('drift',theme,k,result[k].at(-1))
        }
      }
    }
  }
  const mean=x=>+(x.reduce((s,v)=>s+v,0)/x.length).toFixed(4)
  console.log(theme,'contour length / root area',[0,1,2].map(i=>mean(shape.map(v=>v[i]))))
  for(const [i,group] of result.entries()){
    const stats=k=>mean(group.map(v=>v[k]))
    console.log(i,{views:group.length,delta:stats('delta'),area:stats('area'),iou:stats('iou'),
      worst:group.sort((a,b)=>a.iou-b.iou)[0]})
  }
}
console.log({issues})
if(process.env.STRICT==='1'&&issues)process.exitCode=1
