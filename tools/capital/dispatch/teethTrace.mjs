// Node 24, hosted. Reconstruct the signed Frost #298 image footprint
// from the actual installed mesh at the recorded 1360 by 765 viewport.
// Track the nearest two surfaces of each visible primitive.
import {createRequire} from 'node:module'
import {Works,root,library} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
const {sub,cross,dot,unit,Y}=await library('../vessel/geometry.ts')
const {addressModel}=await library('../urban/models.ts')
const w=new Works(),g=w.g,end=capture(w)
addressModel(w,'ice',99,0,2)
const pieces=end()
const sharp=process.env.PLATES==='1'&&createRequire(new URL('station.ts',root))('sharp')
const W=1360,H=765,at=(p,i)=>p.slice(i*3,i*3+3)
const lens={eye:[-.846,1.63,6.066],target:[-4.591,1.718,3.648],fov:.729}
const xyz=arr=>arr.map(x=>x.toFixed(4)).join(',')
const tag=i=>{
 const a=pieces[i]
 return a?a.method+'@'+xyz(a.low.map((v,j)=>(a.high[j]+v)/2))+' '+'#'+g.finish[2*a.start+1]:'void'
}
for(const p of pieces){
 p.low.fill(Infinity);p.high.fill(-Infinity)
 for(let i=p.start*3;i<p.end*3;i++){
   p.low[i%3]=Math.min(g.pos[i],p.low[i%3])
   p.high[i%3]=Math.max(g.pos[i],p.high[i%3])
 }
}
console.log('triangles',g.idx.length/3,pieces.length)
function raster(eye,target,fov,snap){
 const f=unit(sub(target,eye)),r=unit(cross(Y,f)),up=cross(f,r)
 const v=[],k=H*.5/Math.tan(fov*.5)
 const z=new Float64Array(W*H),next=new Float64Array(z.length)
 const item=new Int32Array(z.length).fill(-1),piece=new Int32Array(z.length).fill(-1)
 const back=new Int32Array(z.length).fill(-1)
 for(let i=0;i<g.pos.length/3;i++){
   const p=sub(at(g.pos,i),eye)
   v.push([-dot(r,p),-dot(up,p),dot(p,f)])
 }
 let part=0
 const project=x=>snap?Math.round(x*256)/256:x
 for(let j=0;j<g.idx.length;j+=3){
   const i=g.idx[j]
   while(part+1<pieces.length&&i>=pieces[part].end)part++
   const tri=[v[i],v[g.idx[j+1]],v[g.idx[j+2]]]
   const ring=[],near=.02
   for(let q=0;q<3;q++){
     const a=tri[q],b=tri[(q+1)%3]
     if(a[2]>=near)ring.push(a)
     if((a[2]>=near)!==(b[2]>=near)){
       const t=(near-a[2])/(b[2]-a[2])
       ring.push(a.map((a,l)=>a+t*(b[l]-a)))
     }
   }
   const q=ring.map(([x,y,d])=>[project(W*.5+k*x/d),project(H*.5+k*y/d),1/d])
   for(let u=2;u<q.length;u++){
     const a=q[0],b=q[u-1],c=q[u]
     const ab=sub(b,a),ac=sub(c,a),det=ab[0]*ac[1]-ab[1]*ac[0]
     if(det<1e-10)continue
     const l=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),h=Math.min(W,Math.ceil(Math.max(a[0],b[0],c[0])))
     const m=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),n=Math.min(H,Math.ceil(Math.max(a[1],b[1],c[1])))
     for(let y=m;y<n;y++)for(let x=l;x<h;x++){
       const X=x+.5-a[0],Y=y+.5-a[1],i=(X*ac[1]-Y*ac[0])/det,q=(ab[0]*Y-ab[1]*X)/det
       if(i<0||q<0||i+q>1)continue
       const t=a[2]+ab[2]*i+ac[2]*q,loc=y*W+x
       if(t>z[loc]){
         if(piece[loc]!==part){next[loc]=z[loc];back[loc]=piece[loc]}
         z[loc]=t;piece[loc]=part;item[loc]=j
       }else if(t>next[loc]&&piece[loc]!==part){next[loc]=t;back[loc]=part}
     }
   }
 }
 return {z,next,back,item,piece}
}
const {z,next,back,piece,item}=raster(lens.eye,lens.target,lens.fov,false)
const hardware=raster([-.845947265919,1.629882812267,6.065979003867],lens.target,lens.fov,true)
for(const [title,x,y,n,m] of [['pipe',1084,363,276,56],['left',0,178,275,59],['press',707,299,295,152]]){
 const pixels=Buffer.alloc(3*n*m),mask=Buffer.alloc(3*n*m)
 const totals=new Map(),near=new Map()
 let changes=0,holes=0,runs=0
 for(let h=0;h<m;h++)for(let u=0;u<n;u++){
   const i=(y+h)*W+x+u,l=h*n+u
   const j=piece[i]
   const p=g.idx[item[i]],other=back[i],gap=1000*(1/next[i]-1/z[i])
   if(j<0){holes++;continue}
   const hit=totals.get(j)??{n:0,lo:y+h,hi:y+h,begin:x+u,end:x+u}
   hit.n++;hit.hi=y+h;hit.begin=Math.min(hit.begin,x+u);hit.end=Math.max(hit.end,x+u)
   totals.set(j,hit)
   const changed=hardware.piece[i]!==j
   if(changed)changes++
   const sliver=piece[i+W]===piece[i-W]&&piece[i+W]!==j
   if(sliver)runs++
   if(gap<1){
     const id=j+' / '+other
     const prior=near.get(id)||[0,Infinity]
     prior[0]++;prior[1]=Math.min(prior[1],gap);near.set(id,prior)
   }
   for(let k=0;k<3;k++)pixels[3*l+k]=Math.min(255,Math.round(255*g.tint[4*p+k]))
   mask[3*l]=gap<1?255:sliver?120:0
   mask[3*l+1]=changed?255:0
   mask[3*l+2]=z[i]?Math.min(190,740*z[i]):230
 }
 console.log(title,{holes,changes,runs})
 for(const [j,c] of Array.from(totals.entries()).sort((a,b)=>b[1].n-a[1].n).slice(0,20))
   console.log(tag(j),c)
 for(const [k,[n,d]] of near){
   console.log('gap mm',d,n,k.split(' / ').map(j=>tag(+j)).join(' | '))
 }
 if(sharp)for(const [name,b] of [['color',pixels],['pairs',mask]]){
   await sharp(b,{raw:{width:n,height:m,channels:3}}).resize(n*4,m*4,{kernel:'nearest'}).png().toFile(title+'-'+name+'.png')
 }
}
