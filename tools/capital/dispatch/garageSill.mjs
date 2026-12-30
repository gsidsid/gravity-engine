// Hosted only. PLATES=1 node tools/capital/dispatch/garageSill.mjs seatplan/live.json
// Every hand and setback receives a true garage drive, then repeat on
// the marked crossing and complete worker paving in the captured ward.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
const {garageEV,garagePlot,rampX,garageAxis}=await library('garages/plan.ts')
const {property}=await library('garages/parcel.ts')
const {thresholdsAt}=await library('access/thresholds.ts')
const {accessLots}=await library('access/routes.ts')
const {sills,paving}=await library('../urban/terraces.ts')
const {palette,way}=await library('../urban/pavement/surface.ts')
const {Lines}=await library('../urban/pavement/lines.ts')
const {lay}=await library('../urban/pavement/finish.ts')
const {prepareWorks}=await library('../port/prepared.ts')
const {streetPlan}=await library('projectors/plan.ts')
const {inventory,furnish}=await library('../urban/fittings.ts')
const {winterLots,registerWinterSeats}=await library('access/frostSites.ts')
const sharp=process.env.PLATES==='1'&&createRequire(new URL('street.ts',root))('sharp')
const raw=JSON.parse(readFileSync(process.argv[2],'utf8')),city=streetPlan(raw.capital??raw.site?.capital??raw)
const theme=['alpine','badlands','ice'][city.gate[6]],p=palette(theme),masks=sills(city)
const witness={alpine:194,ice:201,badlands:1798}[theme]
const warm=theme==='ice',kit=inventory(theme),fixtures={}
if(warm)registerWinterSeats(fixtures,i=>furnish(city.wards[i],city,kit))
const center=rampX-garageAxis
let cases=0,samples=0,joints=0,active=0,maxFaces=0,pockets=0,hot=0
const seen=new Map(),failures=new Map()
const flag=(id,...q)=>{
 const v=failures.get(id)||[]
 if(v.length<4)v.push(q)
 failures.set(id,v)
}
const round=n=>+n.toFixed(6)
const hi=gen=>{let s=gen.next();while(!s.done)s=gen.next();return s.value}
function sample(id,w,q,real=false) {
 const {x,edge,side,family:f,ev}=q
 const L=edge-way,v=property(f).v,numeric=!real
 const error=(label,...args)=>flag(label,id,...args)
 const faces=[]
 const pos=([X,h,Z])=>[-side*(X-x),h,edge-side*Z]
 let area=0,keys=0
 const part=hi(prepareWorks(w,false,true))
 const {data:{position:P,normal:N,indices:I,color:C,uv2},panel:F}=part
 const bins=new Map(),key=(a,b)=>Math.floor(a)*100+Math.floor(b)
 let low=0
 for(let j=0;j<I.length;j+=3) {
   const a=I[j],b=I[j+1],c=I[j+2]
   const pt=i=>pos([P[i*3],P[i*3+1],P[i*3+2]])
   const [[u,h,z],[u1,h1,z1],[u2,h2,z2]]=[pt(a),pt(b),pt(c)]
   const left=Math.min(u,u1,u2),right=Math.max(u,u1,u2)
   const back=Math.min(z,z1,z2),front=Math.max(z,z1,z2)
   if(real&&(left>7.05||right< -7.05||front<-.0001||back>L+.0001))continue
   const A=u1-u,B=z1-z,H=h1-h,D=u2-u,E=z2-z,K=h2-h
   const det=A*E-B*D
   if(numeric){
     if(!Number.isFinite(det)||det< -1e-7)error('winding',j,det)
     if(Math.max(h,h1,h2)>1e-7||Math.min(h,h1,h2)<-.00371)error('height',j,h)
     for(const i of [a,b,c]){
       if(Math.abs(N[i*3+1])>.7&&(Math.abs(uv2[i*2]-P[3*i]/17.3)>.00001||
          Math.abs(uv2[i*2+1]-P[3*i+2]/18.41)>.00001))error('UV',j,i)
     }
     area+=det*.5
   }
   if(det<1.e-11)continue
   low=Math.min(low,h,h1,h2)
   const stock=F[a*4+2],rough=F[a*4+3],heated=[a,b,c].every(i=>F[i*4]<-.5)
   const point={u,z,A,B,D,E,H,K,h,det,stock,rough,heated}
   if(stock===79&&rough<.49)keys++
   if(sharp&&real){
     point.rgb=[0,1,2].map(k=>[a,b,c].map(i=>C[4*i+k]))
     point.sun=.76+.43*N[3*a+1]-.366*N[3*a+2]*side
   }
   faces.push(point)
   for(let a=Math.max(-7,Math.floor(left));a<=Math.min(6,Math.floor(right));a++)
     for(let b=Math.max(0,Math.floor(back));b<=Math.min(Math.floor(L),Math.floor(front));b++){
       const k=100*a+b
       if(!bins.has(k))bins.set(k,[])
       bins.get(k).push(point)
     }
 }
 if(numeric){
   const diff=area-16*L
   if(Math.abs(diff)>.00032)error('sealed area',area,16*L,diff)
   maxFaces=Math.max(maxFaces,I.length/3)
 }
 function ray(a,b,plot=false){
   let picked,twice=0,inside=0
   for(const t of bins.get(key(a,b))||[]){
     const m=((a-t.u)*t.E-(b-t.z)*t.D)/t.det
     const n=((b-t.z)*t.A-(a-t.u)*t.B)/t.det
     if(m< -1e-7||n< -1e-7||m+n>1.0000001)continue
     if(m>1e-7&&n>1e-7&&m+n<.9999999)inside++
     const y=t.h+m*t.H+n*t.K
     // At the common boundary, either of the two level triangles can
     // own the sample. Prefer the heated one only for exact height ties.
     if(picked&&(y<picked.y||y===picked.y&&!t.heated&&picked.t.heated))continue
     twice++
     picked={y,m,n,t}
   }
   if(plot)return picked
   samples++
   if(!picked||inside>1||picked.y>1e-6||picked.y<-.00371){
      error('coverage',round(a),round(b),picked?.y,inside,twice)
   }else if(warm&&Math.abs(a)<6.035&&!picked.t.heated){
     error('ice on drive',round(a),round(b),picked.y,picked.t.stock)
   }
   if(picked?.t.heated)hot++
   return picked?.t||{}
 }
 const track=(d,h,x=0)=>d+(h*.777)+x
 const coating=(a,b,stock,band=false)=>{
   const actual=ray(a,b)
   if(actual.stock!==stock||band&&actual.rough>=.71)error('assignment',round(a),round(b),stock,actual.stock,actual.rough)
 }
 for(let m=0;m<43;m++)for(let n=0;n<34;n++){
    const b=L*(n+.35+m*.0037)/34
    const half=6.033+.18*Math.max(0,(b-L+2.23)/2.23)
    ray(half*((m+.371+n*.0027)*2/43-1),b)
 }
 for(const h of [-1,1]){
   const d=center+h*1.656
   for(const s of [-1,1]){
     coating(track(d,s,h<0?-.112:.158),.147,76,true)
     for(let j=0;j<87;j++)ray(track(d,s),L*(j+.043)/87)
   }
   for(const b of [-.091,.091])
     coating(d,L-1.97-1.078+b,h<0?77:76)
 }
 const frame=k=>k[0]-garageAxis
 for(const path of [ev.turnIn,ev.turnOut])for(const k of path){
   const d=k[2]-v
   if(d< -1e-8||d>L+1e-8)continue
   // Match the actual float32 vertex uploaded at the common boundary.
   // Test closure right on it, and film on the apron side of that joint.
   const b=edge-Math.fround(edge-d)
   for(const s of [-1,1]){
     const x=frame(k)+s*.791
     ray(x,b)
     if(d<L-2.9||d>L-.27)coating(x,Math.max(.00008,Math.min(L-.00008,b)),76,true)
   }
 }
 for(let i=-31;i<=31;i++)for(const side of [-1,1]){
   const z=L-.543+side*(warm?.049:.066)
   const result=ray(i*.1817,z,true)
   if(!result||result.y>1e-7)error('lip',i,side)
   if(result&&result.y<-.0015){
      pockets++
      if(warm&&!result.t.heated)error('cold lip',i,side)
   }else joints++
   ray(i*.1817,z)
 }
 if(low>-.00235||!keys&&theme!=='ice')error('drain',low,keys)
 cases++
 if(real)console.log('real',id,{triangles:I.length/3,neighbourhood:faces.length,low,keys})
 return {ray,L}
}
for(const dx of [-1,1])for(const side of [-1,1])for(const family of [99,100,101])for(const edge of [11,13,16]){
 const x=dx*48,point={x,side,family,edge,ev:garageEV(family,edge)}
 const site=property(family),route={address:family+edge,source:'garage',kind:'drive',half:6.04,steps:[[x,side*edge],[x,side*way]]}
 const lot={x:x+side*garageAxis,z:side*(edge+site.v),u:site.u,v:site.v,paths:[route]}
 const w=new Works(),d=new Lines([[40,way],[56,way],[56,edge],[40,edge]],p.walk)
 const openings=thresholdsAt(d,p,[lot],dx,side,w)
 assert(openings.length===1&&openings[0].x===x&&openings[0].side===side&&
   Math.abs(openings[0].half-6.85)<.000001&&openings[0].edge===edge,'kerb registration')
 const coat=()=>lay(w,d,dx,side,[lot],168,94,p)
 if(warm)w.heatedFloor(coat);else coat()
 sample([theme,dx,side,family,edge].join('/'),w,point)
}
async function planView(plot) {
 const {ray,L}=plot,scale=87,W=1218,H=Math.round(L*scale),pixels=Buffer.alloc(W*H*3)
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){
    const hit=ray((i+.5-W*.5)/scale,L*(j+.5)/H,true)
    const start=(j*W+i)*3
    if(!hit){pixels[start]=215;pixels[start+2]=125;continue}
    const {t,m,n,y}=hit
    const light=t.sun*(1+143*y)
    for(let k=0;k<3;k++){
      const [a,b,c]=t.rgb[k]
      pixels[start+k]=Math.max(0,Math.min(255,Math.round(301*(a*(1-m-n)+b*m+c*n)*light)))
    }
 }
 await sharp(pixels,{raw:{width:W,height:H,channels:3}}).jpeg({quality:96,chromaSubsampling:'4:4:4'})
   .toFile('garageSill-'+theme+'.jpg')
}
function cameras(w,q,L){
 const prefix={alpine:'range',badlands:'copper',ice:'frost'}[theme]
 // X is in the garage frame. The second horizontal ordinate is measured
 // outward from the door, toward the adjacent road, in metres.
 function pose([x,h,d]){
   const a=q.x-q.side*(x-garageAxis),b=q.side*(q.edge-d)
   return [w[0]+a*w[6]+b*w[7],w[4]+h,w[1]-a*w[7]+b*w[6]].map(round)
 }
 const shot=(name,from,at,fov)=>({name:prefix+'-apron-'+name,from:pose(from),at:pose(at),metric:true,fov,wait:161})
 const views=[
   shot('turn',[-7.707,1.417,L+3.144],[-14.22,.37,L-2.4],.89),
   shot('key',[-5.908,1.552,L+.901],[-10.45,.049,L-.71],.75),
   shot('walk',[-6.56,1.634,L-2.137],[-13.883,.101,L-2.037],.765),
 ]
 writeFileSync('garageSill-'+theme+'.json',JSON.stringify(views,null,2)+'\n')
 console.log('poses',JSON.stringify(views))
}
const inspect=async(j,must=false)=>{
 const w=city.wards[j],q=garagePlot(city,w)
 if(!q){assert(!must,'missing selected garage');return}
 const branch=Math.sign(q.x)+'/'+q.side
 if(seen.has(branch))return
 seen.set(branch,j)
 const work=new Works(),lots=accessLots(city,w)
 const activeLots=warm?winterLots(fixtures,city,j,lots):lots
 const [,,u,v,,,,,,,zone,seed]=w
 paving(work,...structuredClone([theme,u,v,masks[j],false,zone-4,activeLots,seed]))
 const result=sample([theme,branch,j,q.family,q.edge].join('/'),work,q,true)
 if(must)cameras(w,q,result.L)
 if(must&&sharp)await planView(result)
 active++
}
await inspect(witness,true)
for(let j=0;j<city.wards.length&&seen.size<4;j++)await inspect(j)
console.log({theme,maximumStandaloneTriangles:maxFaces,cases,samples,pockets,joints,hot,active,sites:Object.fromEntries(seen),issues:failures.size})
for(const [key,rows] of failures)console.log(key,rows)
assert(cases>=37&&samples>60000&&pockets>3250&&joints>30&&maxFaces<1650)
assert(!failures.size)
