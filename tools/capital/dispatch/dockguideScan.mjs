// Measure each real light aperture on one side for every body and level.
// Keep only the exposed face within 1 mm of the advertised socket.
import {Works,library} from '../terrace/load.mjs'
const {fleet,lamps}=await library('../urban/fleet.ts')
const {coachSlot,chassis}=await library('mobility/workshop/identity.ts')
const {coupeLamps}=await library('mobility/workshop/coupePlan.ts')

const {abs,max,min}=Math
function hit(g,axis,hand,h,v){
  const {pos,idx,finish,uv,norm}=g
  let d=-Infinity,mat=-1,band=-1
  for(let j=0;j<idx.length;j+=3){
    const i=idx[j],k=3*i,r=3*idx[j+1],l=3*idx[j+2],x=2-axis
    if(norm[k+axis]*hand<.01)continue
    const u=pos[r+x]-pos[k+x],w=pos[l+x]-pos[k+x],X=h-pos[k+x]
    const a=pos[r+1]-pos[k+1],b=pos[l+1]-pos[k+1],Y=v-pos[k+1]
    const f=u*b-w*a
    if(abs(f)<1e-13)continue
    const c=(X*b-Y*w)/f,e=(u*Y-a*X)/f
    if(c< -1e-7||e< -1e-7||c+e>1+1e-7)continue
    const newD=hand*((1-c-e)*pos[k+axis]+c*pos[r+axis]+e*pos[l+axis])
    if(newD<=d)continue
    d=newD
    mat=finish[2*i+1]
    band=Math.floor((-4-uv[2*i+1])*.5)
  }
  return {d:+d.toFixed(6),mat,band}
}



const themes=(process.env.THEMES??'alpine').split(',')
for(const theme of themes)for(const slot of [1,2,3,5,6,7,8,9,12,13,14,15,16]){
  const [, ,f,a]=lamps[chassis(slot)]
  const models=[]
  for(const detail of [0,1,2]){
    const w=new Works()
    fleet(w,theme,slot,detail)
    models.push(w.g)
  }
  for(const sign of [1,-1]){
    const target=sign===1?5:6,lens=sign===1?f:-a
    let candidates=[],xMin=Infinity,xMax=0,yMin=Infinity,yMax=0
    const layers=models.map((g,d)=>{
      const {pos,idx,uv,norm}=g
      const strip=[],rects=[]
      for(let j=0;j<idx.length;j+=3){
        const ids=idx.slice(j,j+3)
        if(sign*norm[3*ids[0]+2]<.01||!ids.some(i=>pos[3*i]>=.2&&pos[3*i+2]*sign>lens-.06))continue
        strip.push(...ids)
        if(Math.floor((-4-uv[ids[0]*2+1])*.5)!==target)continue
        const xx=ids.map(i=>pos[i*3]),yy=ids.map(i=>pos[i*3+1]),zz=ids.map(i=>pos[i*3+2]*sign)
        const x0=min(...xx),x1=max(...xx),y0=min(...yy),y1=max(...yy)
        if(x1-x0<.0001||y1-y0<.0001)continue
        const row=[x0,x1,y0,y1,min(...zz),max(...zz)]
        if(!rects.some(r=>row.every((v,k)=>abs(v-r[k])<.0005)))rects.push(row)
        xMin=min(x0,xMin);xMax=max(x1,xMax);yMin=min(yMin,y0);yMax=max(y1,yMax)
        if(d===2)candidates.push(row)
      }
      return {...g,idx:strip,rects}
    })
    const at=(x,y)=>layers.every(g=>{const q=hit(g,2,sign,x,y);return q.band===target&&abs(q.d-lens)<.001})
    const report=[]
    for(const [l,r,b,t] of candidates){
      if(b>.94||r<.3)continue
      const x=(l+r)/2,y=(b+t)/2
      if(!at(x,y))continue
      const hh=2*min(.15,y-b),ww=2*min(.25,x-l)
      report.push([x,y,ww,hh])
    }
    const mm=a=>a.map(v=>Math.round(v*10000)/10).join('/')
    console.log(theme,slot,sign===1?'front':'stop',lens,'[x0,x1 y0,y1 z0,z1] mm')
    for(const layer of layers)console.log(layer.rects.slice(0,10).map(mm).join(' '))
    console.log('clear x,y,w,h',report.slice(0,8).map(mm).join(' '))
  }
}
