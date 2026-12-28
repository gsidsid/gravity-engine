// Hosted Node 24. Use the live street dispatcher for every parcel,
// then isolate the portal to measure surface overlap and contact.
import assert from 'node:assert/strict'
import { Works, library, root } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { skins } from '../terrace/skins.mjs'
import { islands } from '../infrastructure/contact.mjs'
const { drawStreet }=await library('../view/streetModels.ts')
const { district }=await library('../urban/commons/district.ts')
const { dimensions }=await library('../urban/chart.ts')
const { entrance, approach, platform }=await library('courtyards/approach.ts')
const { sub,dot,cross,unit }=await library('../vessel/geometry.ts')
const point=(arr,k)=>arr.slice(3*k,3*k+3)
const who=p=>p.method+'('+p.low.map((x,j)=>((x+p.high[j])/2).toFixed(3)).join(',')+')'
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

function image(g,from,target,focal,width,height){
  const f=unit(sub(target,from)),right=unit(cross(f,[0,1,0])),up=unit(cross(right,f))
  const depth=new Float32Array(width*height).fill(Infinity),data=Buffer.alloc(3*depth.length,197)
  const projected=[]
  for(let i=0;i<g.pos.length/3;i++){
    const q=sub(point(g.pos,i),from),z=dot(q,f)
    projected.push([width*(.5+dot(q,right)*focal/z),height*.5-width*dot(q,up)*focal/z,1/z])
  }
  for(let j=0;j<g.idx.length;j+=3){
    const ids=g.idx.slice(j,j+3),[a,b,c]=ids.map(i=>projected[i])
    const u=sub(b,a),v=sub(c,a),D=u[0]*v[1]-u[1]*v[0]
    if(D<.00001||a[2]<=0||b[2]<=0||c[2]<=0)continue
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
      if(depth[k+j]+.13<depth[k])ao+=.037
      if(depth[k+j*6]+.81<depth[k])ao+=.022
      if(depth[k+j*23]+2.8<depth[k])ao+=.019
    }
    for(let c=0;c<3;c++)data[k*3+c]*=1-ao
  }
  return {data,depth}
}

const {createRequire}=await import('node:module')
const sharp=createRequire(new URL('station.ts',root))('sharp')



const themes=['alpine','ice','badlands']
const W=428,H=282,gap=4,tiles=[],letters=[]
const flags=new Set(),costs=[[],[],[]],supports=[]
let tag,draws=0,doors=0,sides=0,paths=0,rays=0
const fault=s=>flags.add(tag+' '+s)
const fmt=p=>p.map(x=>+x.toFixed(3)).join(',')
const area=p=>Math.abs(p.reduce((v,[x,z],i)=>{const [a,b]=p[(i+1)%p.length];return v+(a-x)*(b+z)},0))*.5

function overlap(p,q){
  for(let j=0;j<q.length&&p.length;j++){
    const [x,z]=q[j],[u,v]=q[(j+1)%q.length]
    const line=([a,b])=>(a-x)*(v-z)-(b-z)*(u-x)
    const out=[]
    for(let i=0;i<p.length;i++){
      const a=p[i],b=p[(i+1)%p.length],da=line(a),db=line(b)
      if(da>=0)out.push(a)
      if((da<0)!==(db<0))out.push(a.map((v,k)=>v+(b[k]-v)*da/(da-db)))
    }
    p=out
  }
  return area(p)
}

function drawing(plan,h,role) {
  const bases=plan.houses.filter(q=>!q[1])
  const {x,z,cos,sin,from,end}=entrance(plan,role)
  const lane=[[-4.22,from],[4.22,from],[4.22,end],[-4.22,end]]
    .map(([u,v])=>[x+u*cos+v*sin,z-u*sin+v*cos])
  if(end-from<4.1||(end-from)/platform<20)fault('run '+(end-from))
  paths++
  for(const [k,w] of plan.houses.entries()){
    const [use,lo,top,b,door,name]=w
    if(lo<0||top>h||top<=lo||area(b)<28)fault('wing '+k+' height/area')
    for(let j=0;j<b.length;j++) {
      const [x,z]=b[j],[u,v]=b[(j+1)%b.length],[c,d]=b[(j+2)%b.length]
      const l=Math.abs(u-x),r=Math.abs(v-z)
      if(l*r&&Math.abs(l-r)>1e-6)fault('oblique wall '+k)
      if(Math.hypot(l,r)<3|| (u-x)*(d-v)-(v-z)*(c-u)>=0)fault('bad corner '+k)
      sides++
    }
    if(name){
      doors++
      const [x,z]=b[door],[u,v]=b[(door+1)%b.length],w=Math.hypot(x-u,z-v)
      if(w<11.6||(u-x)*(v-z))fault('doorway '+name+' width '+w)
      const pad=[[-2.5,0],[2.5,0],[2.5,2.82],[-2.5,2.82]].map(([a,c])=>
        [(x+u)*.5+((u-x)*a+(z-v)*c)/w,(z+v)*.5+((v-z)*a+(u-x)*c)/w])
      if(bases.some(c=>c[3]!==b&&overlap(pad,c[3])>.00001))fault('door obstruction '+name)
    }
    if(!lo){
      if(bases.some(c=>c[3]!==b&&overlap(b,c[3])>.0001))fault('ground overlap '+k)
      if(overlap(lane,b)>.0001)fault('entry structure blocked '+k)
      for(const [x,z,r] of plan.courts){
        const u=r*.862,v=r*.825
        const square=[[x-u,z-v],[x+u,z-v],[x+u,z+v],[x-u,z+v]]
        if(overlap(square,b)>.001)fault('garden obstruction '+k)
      }
    }else{
      const bearings=plan.houses.filter(v=>v[1]<lo&&v[2]>=lo).map(v=>overlap(b,v[3])).filter(a=>a>1e-4)
      const ratio=bearings.reduce((a,b)=>a+b,0)/area(b)
      if(use==='bridge'||bearings.length>1){
        if(bearings.length<2||Math.min(...bearings)<14||ratio<.135)fault('bridge bearing '+k+' '+fmt(bearings))
      } else if(ratio<.9999)fault('overhang '+k+' '+ratio)
      supports.push(ratio)
    }
  }
}
function passage(t,p) {
  const {x,z,from,end,cos,sin}=p
  const low=from*.83,step=.61,n=Math.ceil((end-low)/step)
  const deck=Array.from({length:n},()=>[-Infinity,-Infinity,-Infinity])
  const pos=t.pos
  for(let i=0;i<t.idx.length;i+=3) {
    const l=3*t.idx[i],m=3*t.idx[i+1],h=3*t.idx[i+2]
    if(Math.min(pos[l+1],pos[m+1],pos[h+1])>3.24)continue
    const local=j=>[(pos[j]-x)*cos-(pos[j+2]-z)*sin,pos[j+1],(pos[j]-x)*sin+(pos[j+2]-z)*cos]
    const a=local(l),b=local(m),c=local(h)
    if(Math.min(a[0],b[0],c[0])>2||Math.max(a[0],b[0],c[0])< -2||
      Math.min(a[2],b[2],c[2])>end||Math.max(a[2],b[2],c[2])<low)continue
    if(Math.max(a[1],b[1],c[1])>.129&&clip([a,b,c],[-2,2,.129,3.24,low,end]))
      fault('route obstructed '+fmt(a))
    const u=sub(b,a),v=sub(c,a),det=u[0]*v[2]-u[2]*v[0]
    if(Math.abs(det)<1e-9)continue
    for(let i=0;i<n;i++)for(let j=0;j<3;j++){
      const x=(j-1)*1.87-a[0],z=low+(end-low)*(i+.5)/n-a[2]
      const f=(x*v[2]-z*v[0])/det,g=(z*u[0]-x*u[2])/det
      // The diagonal haunches span several metres above eye level.
      // Interpolate the actual hit before applying the same volume as clip().
      const y=a[1]+u[1]*f+v[1]*g
      if(y<=3.24&&f>=-1e-6&&g>=-1e-6&&f+g<=1.000001)deck[i][j]=Math.max(deck[i][j],y)
    }
  }
  for(let i=0;i<n;i++)for(const y of deck[i]){
    const z=low+(end-low)*(i+.5)/n
    const grade=platform*Math.min(1,(end-z)/(end-from))
    if(Math.abs(y-grade)>.005)fault('lane floor '+fmt([i,y,grade]))
    rays++
  }
}
function joints(w,record){
  const g=w.g,parts=record()
  for(const p of parts){
    p.low.fill(Infinity);p.high.fill(-Infinity)
    for(let n=3*p.start;n<3*p.end;n++){
      p.low[n%3]=Math.min(p.low[n%3],g.pos[n])
      p.high[n%3]=Math.max(p.high[n%3],g.pos[n])
    }
  }
  for(const hit of skins(g,parts))fault('portal overlap '+hit)
  for(const group of islands(g,parts))fault('portal joint '+group.length+' '+group.slice(0,2).map(who).join(' '))
  for(let k=0;k<g.idx.length;k+=3) {
    const ids=g.idx.slice(k,k+3),[a,b,c]=ids.map(i=>point(g.pos,i))
    const n=cross(sub(b,a),sub(c,a)),size=Math.hypot(...n)
    if(size<1e-10||ids.some(i=>dot(n,point(g.norm,i))>-.56*size))fault('portal winding '+fmt(a))
  }
}
async function shot(tiles,row,col,t,eye,aim,focal){
  const {data}=image(t,eye,aim,focal,W*2,H*2)
  const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
  tiles.push({input,left:(W+gap)*col,top:(H+gap)*row})
}
async function tile(tiles,count,name){
  const create={width:4*W+3*gap,height:count*H+(count-1)*gap,channels:3,background:'#20272d'}
  await sharp({create}).composite(tiles).jpeg({quality:93,chromaSubsampling:'4:4:4'}).toFile(name)
}

const distinct=new Set()
for(let family=82;family<=89;family++)for(let variant=0;variant<4;variant++){
  const role=family-82,[width,depth,h]=dimensions(family,0)
  for(const [i,theme] of themes.entries())for(const level of [0,1,2]){
    const w=new Works(),record=capture(w),d=district(w,theme,role,level,variant)
    tag=theme+'/'+family+'/'+variant+'/'+level+' '+d.plan.name
    const e=entrance(d.plan,role)
    if(!level&&!i){
      drawing(d.plan,h,role)
      distinct.add(JSON.stringify(d.plan.houses.map(q=>[q[1],q[2],q[3]])))
    }
    approach(d)
    if(level)joints(w,record)
    const output=new Works()
    drawStreet(output,{family,variant,theme,level})
    const t=output.g,bill=t.idx.length/3
    if(!t.pos.every(Number.isFinite)||!t.norm.every(Number.isFinite)||!Number.isInteger(bill))fault('buffers')
    const lo=[Infinity,Infinity,Infinity],hi=lo.map(x=>-x)
    for(let j=0;j<t.pos.length;j++){
      lo[j%3]=Math.min(lo[j%3],t.pos[j])
      hi[j%3]=Math.max(hi[j%3],t.pos[j])
    }
    if(lo[0]<-width-.07||hi[0]>width+.07||lo[2]<-depth-.07||hi[2]>depth+.07||
        lo[1]<-.071||hi[1]>h+.27||hi[1]<h-4.42)fault('bounds '+fmt(lo)+' to '+fmt(hi))
    if(theme==='ice'&&!output.heated?.length)fault('heated route')
    passage(t,e)
    costs[level].push(bill)
    draws++
    if(level===1&&i===(role+variant)%3){
      const scale=Math.max(width,depth,h*.5)
      await shot(tiles,role,variant,t,[-1.22*scale,.78*h+1.66*scale,2.28*scale],[0,h*.386,0],.704)
    }
    if(level===2&&family===87){
      const at=(u,y,v)=>[e.x+e.cos*u+e.sin*v,y,e.z-e.sin*u+e.cos*v]
      await shot(letters,i,variant,t,at(-1.441,2.17,e.end+9.32),at(0,3.02,e.end-2),.842)
    }
  }
}
console.log({draws,paths,rays,doors,sides,upperWings:supports.length,plans:distinct.size,
costs:costs.map(v=>[Math.min(...v),Math.round(v.reduce((a,b)=>a+b)/v.length),Math.max(...v)]),flags:flags.size})
for(const f of [...flags].slice(0,120))console.log(f)
const target=process.argv[2]??'quarters.jpg'
await tile(tiles,8,target)
await tile(letters,3,target.replace(/\.jpg$/,'-street.jpg'))
assert.equal(distinct.size,32)
assert.equal(flags.size,0)
