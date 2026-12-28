// Hosted Node 24. The two R1 districts use the same running chassis.
// Exercise the civic selector and also project rays into the moving
// signal apertures of the actual carriage after the vestibule cut.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Works, library, root } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { skins } from '../terrace/skins.mjs'
import { islands } from '../infrastructure/contact.mjs'
const { specify }=await library('letterpress/measure.ts')
const { Rig }=await library('../motorpool/shop.ts')
const { carriage }=await library('../dispatch/rollingStock.ts')
const { trunkShell,intercityCab }=await library('rail/intercity.ts')
const { trunkRoof }=await library('rail/intercityRoof.ts')
const { sub,dot,cross,unit }=await library('../vessel/geometry.ts')
const signals=readFileSync(new URL('metropolis/intercity/index.ts',root),'utf8')
for(const token of ['[0.35, 0.037, 0.111]','[0.16, -0.089, 0.059]','11.71]'])
  assert(signals.includes(token),'Signal datum changed, remeasure '+token)
const point=(arr,k)=>arr.slice(3*k,3*k+3)
const name=p=>p.method+'('+p.low.map((x,j)=>((x+p.high[j])/2).toFixed(4)).join(',')+')'
const same=(a,b)=>Math.abs(a-b)<.000001
function clip(p,box){
  for(let j=0;j<6;j++){
    const side=j>>1,dist=v=>(v[side]-box[j])*(j%2?-1:1),out=[]
    for(let k=0;k<p.length;k++){
      const u=p[k],v=p[(k+1)%p.length],f=dist(u),g=dist(v)
      if(f>=0)out.push(u)
      if((f<0)!==(g<0))out.push(u.map((a,i)=>a+(v[i]-a)*f/(f-g)))
    }
    if(!out.length)return false
    p=out
  }
  return true
}
function projection(faces,x,y){
  let d=-Infinity
  for(const [p,q,t] of faces){
    const u=q[0]-p[0],v=q[1]-p[1],r=t[0]-p[0],s=t[1]-p[1],det=u*s-v*r
    if(Math.abs(det)<1e-13)continue
    const a=((x-p[0])*s-(y-p[1])*r)/det,b=((y-p[1])*u-(x-p[0])*v)/det
    if(a<-.000001||b<-.000001||a+b>1.000001)continue
    d=Math.max(d,p[2]+a*(q[2]-p[2])+b*(t[2]-p[2]))
  }
  return d
}
// Field-independent workshop views only. Same depth and AO convention
// as workingDepth.mjs. Final inspection still uses the live renderer.
function image(g,from,target,focal,width,height){
  const f=unit(sub(target,from)),right=unit(cross(f,[0,1,0])),up=unit(cross(right,f))
  const depth=new Float32Array(width*height).fill(Infinity),data=Buffer.alloc(3*depth.length,222)
  const projected=[]
  for(let i=0;i<g.pos.length/3;i++){
    const q=sub(point(g.pos,i),from),z=dot(q,f)
    projected.push([width*(.5+dot(q,right)*focal/z),height*.5-width*dot(q,up)*focal/z,1/z])
  }
  for(let j=0;j<g.idx.length;j+=3){
    const ids=g.idx.slice(j,j+3),[a,b,c]=ids.map(i=>projected[i])
    const u=sub(b,a),v=sub(c,a),D=u[0]*v[1]-u[1]*v[0]
    if(D<.00001)continue
    const left=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),rightmost=Math.min(width,Math.ceil(Math.max(a[0],b[0],c[0])))
    const top=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),base=Math.min(height,Math.ceil(Math.max(a[1],b[1],c[1])))
    const rgb=ids.map(i=>{
      const n=point(g.norm,i),view=-dot(n,f)
      const amount=g.finish[2*i+1]===70?1.49:.58+.59*Math.max(0,.83*n[1]-.44*n[0]+.32*n[2])+.28*Math.max(0,view)
      return g.tint.slice(i*4,i*4+3).map(v=>amount*v*255)
    })
    for(let y=top;y<base;y++)for(let x=left;x<rightmost;x++){
      const dx=x+.5-a[0],dy=y+.5-a[1],i=(dx*v[1]-dy*v[0])/D,k=(dy*u[0]-dx*u[1])/D
      if(i<0||k<0||i+k>1)continue
      const z=1/(a[2]+i*u[2]+k*v[2]),j=x+width*y
      if(z>=depth[j])continue
      depth[j]=z
      for(let c=0;c<3;c++)data[3*j+c]=Math.min(255,Math.round(rgb[0][c]*(1-i-k)+rgb[1][c]*i+rgb[2][c]*k))
    }
  }
  for(let k=0;k<depth.length;k++)if(Number.isFinite(depth[k])){
    let ao=0
    for(const j of [1,-1,width,-width,width+1,width-1,-width+1,-width-1]){
      if(depth[k+j]+.013<depth[k])ao+=.037
      if(depth[k+j*6]+.081<depth[k])ao+=.022
      if(depth[k+j*23]+.28<depth[k])ao+=.019
    }
    for(let c=0;c<3;c++)data[k*3+c]*=1-ao
  }
  return {data,depth}
}

const {createRequire}=await import('node:module')
const sharp=createRequire(new URL('station.ts',root))('sharp')
const W=680,H=379,gap=5,tiles=[]
async function triptych(g,theme){
  const col=['alpine','ice','badlands'].indexOf(theme)
  const views=[
    [[4.969,3.339,18.005],[.094,2.371,9.995],.932],
    [[1.55,5.92,14.2],[0,4.08,9.58],.886],
    [[-.801,1.341,16.846],[0,1.476,11.528],1.12],
  ]
  for(const [row,[eye,focus,focal]] of views.entries()){
    const {data}=image(g,eye,focus,focal,2*W,2*H)
    const input=await sharp(data,{raw:{width:2*W,height:2*H,channels:3}}).resize(W,H).png().toBuffer()
    tiles.push({input,left:(W+gap)*col,top:(H+gap)*row})
  }
}

let failed=0,total=0
for(const near of [false,true])for(const tail of [false,true]){
  const brows=new Set()
  for(const theme of ['alpine','ice','badlands']){
    total++
    const ice=theme==='ice',rise=ice?1.85:1.47,spot=new Set(),w=specify(new Works(),theme)
    const record=capture(w),r=new Rig(w,'carrier',{site:ice?'frost':'range',detail:near?'near':'road'})
    const l={cream:0xe3e8ec,paint:0x314049,line:0x713128,glass:0x123556}
    trunkShell(r,l,8.372)
    trunkRoof(r,l)
    intercityCab(r,l,tail)
    const parts=record()
    for(const str of skins(w.g,parts))spot.add('overlap '+str)
    for(const group of islands(w.g,parts))
      spot.add('joint '+group.length+' '+group.slice(0,3).map(name).join(' '))
    const {pos,idx,norm}=w.g
    for(let j=0,k=0;j<idx.length;j+=3){
      const tri=idx.slice(j,j+3),[a,b,c]=tri.map(i=>point(pos,i))
      while(k+1<parts.length&&parts[k].end<=tri[0])k++
      const n=cross(sub(b,a),sub(c,a)),d=Math.hypot(...n)
      if(!(d>1e-12)||tri.some(i=>!(dot(n,point(norm,i))<-.5*d)))spot.add('winding '+name(parts[k]))
      for(const v of [a,b,c])if(v[2]>8.42&&
        (Math.abs(v[0])>2.50301||v[1]<.59199||v[1]>4.60001||v[2]>11.78401))spot.add('cab envelope '+name(parts[k]))
    }
    const car=specify(new Works(),theme)
    carriage(car,ice,tail?'tail':'cab',near)
    const g=car.g,front=[],brow=[]
    if(near&&!tail)await triptych(g,theme)
    for(let j=0;j<g.idx.length;j+=3){
      const ids=g.idx.slice(j,j+3),points=ids.map(i=>point(g.pos,i))
      if(points.some(v=>v[2]>9.85&&v[1]>4))brow.push(points)
      if(points.every(v=>v[2]<11.64))continue
      front.push(points)
      if(points.every(v=>v[2]<11.70999))continue
      for(const x of [-1.413,1.413])for(const [u,h,v] of [[.35,.037,.0555],[.16,-.089,.0295]])
        if(clip(points,[x-u,x+u,rise+h-v,rise+h+v,11.70999,11.94]))
          spot.add('moving optic obstructed '+points.map(v=>v.map(a=>a.toFixed(4)).join(',')).join(' '))
    }
    for(const x of [-1.413,1.413]){
      for(const [w,h] of near?[[.329,.037],[.137,-.089]]:[[.329,.037]])
        for(const q of [-1,0,1])if(!same(projection(front,x+w*q,rise+h),11.694))spot.add('static optic '+x+' '+h)
      if(!car.lamps.some(l=>same(l.at[0],x)&&same(l.at[1],rise+.039)&&same(l.at[2],11.739)))spot.add('lamp axis')
    }
    const samples=[]
    for(let i=0;i<19;i++)for(let j=0;j<8;j++){
      const d=projection(brow,.302+i*.091,4.074+j*.016)
      if(!(d>9.93&&d<10.16))spot.add('unsealed brow at '+i+','+j)
      samples.push(Math.round(d*1000))
    }
    brows.add(samples.join(','))
    const relief=(x,y)=>projection(front,x,y)
    if(!same(relief(.413,1.666),11.752))spot.add('plate')
    if(!same(relief(1.324,.948),11.772)||relief(1.324,.948)-relief(1.324,1.001)<.075)spot.add('anti-climber')
    if(!same(relief(0,.965),11.764))spot.add('draw pin')
    const triangles=g.idx.length/3
    if(triangles>(near?49000:6900))spot.add('budget '+triangles)
    console.log(theme,tail?'tail':'head',near?'near':'road','tri',triangles,'flags',spot.size,[...spot].slice(0,8))
    if(spot.size)failed++
  }
  assert.equal(brows.size,3,'district weather profiles must differ physically')
}
assert.equal(tiles.length,9)
const create={width:3*W+2*gap,height:3*H+2*gap,channels:3,background:'#252c31'}
await sharp({create}).composite(tiles).jpeg({quality:95,chromaSubsampling:'4:4:4'}).toFile(process.argv[2]??'pilot.jpg')
console.log('Workshop rows cab / weatherhead / anti-climber, columns Range / Frost / Copper')
console.log({total,failed})
assert.equal(failed,0)
