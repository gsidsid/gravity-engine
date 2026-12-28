// Project the actual cut letters and arrows through the assembled sign.
// A glyph can pass the topology check even with a metal visor across it.
import {Works,library} from '../terrace/load.mjs'
import {tri} from '../infrastructure/contact.mjs'
const {setLine}=await library('letterpress/measure.ts')
const {turnSign}=await library('orbits/turnSigns.ts')
const {sub,dot,cross}=await library('../vessel/geometry.ts')
const eps=1e-6
const themes=process.argv.length>2?process.argv.slice(2):(process.env.THEMES??'alpine,ice,badlands').split(',')
const fmt=p=>p.map(x=>+x.toFixed(4)).join(',')
const at=(a,i)=>a.slice(i*3,i*3+3)
const label=p=>p.method+'('+fmt(p.low.map((v,i)=>(v+p.high[i])*.5))+')'
function between(eye,target,f){
  if(f.low.some((v,i)=>v>Math.max(eye[i],target[i])+eps||f.high[i]<Math.min(eye[i],target[i])-eps))return false
  const h=sub(target,eye),a=f.a,u=sub(f.b,a),v=sub(f.c,a)
  const n=cross(h,v),det=dot(u,n)
  if(Math.abs(det)<1e-10)return false
  const s=sub(eye,a),k=dot(s,n)/det
  if(k< -eps||k>1+eps)return false
  const z=cross(s,u),r=dot(h,z)/det
  if(r< -eps||r+k>1+eps)return false
  const t=dot(v,z)/det
  return t>.00001&&t<.99998
}

let cases=0,total=0,flags=0,minimum=1,worst=Infinity
for(const theme of themes)for(let lod=0;lod<3;lod++)for(const text of ['EXIT','PORT','50','70'])for(const arrow of [1,-1])for(const reverse of (/^\d/.test(text)?[true,false]:[false])){
 const w=new Works(),g=w.g,tag=[theme,text,arrow,lod,+reverse].join('/')
 const speed=/^\d/.test(text),x=3.129*(speed?arrow:-arrow)
 turnSign(w,theme,lod,{text,arrow,reverse})
 const {pos,idx,norm,finish,tint}=g,lights=[],parts=[]
 let n=0,badge=0,edge=Infinity,shield=Infinity,lit=0,hidden=0,bad
 for(let j=0;j<idx.length;j+=3){
   const ids=idx.slice(j,j+3),i=ids[0],a=at(pos,i)
   const q=tri(...ids.map(k=>at(pos,k)))
   if(q.low[0]<-.708)parts.push(q)
   if(finish[2*i+1]!==70||norm[3*i]>-.99999||a[0]>-.706)continue
   if(Math.max(...tint.slice(i*4,i*4+3))<.49)continue
   if(q.high[1]>9.802&&Math.abs(a[2]-x)>2.3)continue
   if(q.low[0]!==q.high[0])continue
   const mark=text==='PORT'&&a[1]>9
   if(mark)badge++
   else if(Math.abs(a[0]+(speed?.766:.812))<.0001)n++
   lights.push(q)
   for(const v of [q.a,q.b,q.c]){
    const d=Math.abs(v[2]-x),h=Math.abs(v[1]-(mark?9.489:8.374))
    if(mark)shield=Math.min(shield,.934-.097-d,.484-.097-h)
    else edge=Math.min(edge,3.1355-.122-d,1.477-.122-h)
   }
 }
 const facets=s=>setLine(theme,s,4,2,true).sorts.reduce((r,{form})=>r+form[3].length/3,0)
 if(n!==facets(text)||badge!==(text==='PORT'?facets('A1'):0)){flags++;console.log('COUNT',tag,n,facets(text),badge,facets('A1'))}
 if(edge<.173||shield<.071){flags++;console.log('BORDER',tag,edge,shield)}
 for(const depth of [11,21,34,60])for(const offset of [-2.36,2.36]){
   const eye=[-depth,2.05,x+offset]
   for(const q of lights){
     const v=q.a.map((e,i)=>(e+q.b[i]+q.c[i])/3)
     total++
     lit++
     const obstacle=parts.find(m=>m!==q&&m.low[0]<v[0]-.00005&&between(eye,v,m))
     if(obstacle){hidden++;bad??={eye,point:fmt(v),lo:fmt(obstacle.low),hi:fmt(obstacle.high)}}
   }
 }
 cases++
 if(hidden){console.log('OCCLUDED',tag,lit,hidden,bad);flags++}
 minimum=Math.min(minimum,edge);worst=Math.min(worst,shield)
}
console.log({cases,total,margin:minimum,badge:worst,flags})
if(flags||!cases)process.exitCode=1
