// Hosted. THEMES=alpine SHEET=1 node tools/capital/dispatch/torqueFit.mjs
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
const {fleet}=await library('../urban/fleet.ts')
const {unit,cross,sub,dot}=await library('../vessel/geometry.ts')
const sharp=process.env.SHEET==='1'&&createRequire(new URL('station.ts',root))('sharp')
const point=(v,n)=>v.slice(3*n,3*n+3)
const W=688,H=402,gap=5,step=Math.PI*2
const flags=new Set()
const check=(ok,...message)=>{if(!ok&&flags.size<42)flags.add(message.join(' '))}
const {min,max,abs,hypot,cos,sin}=Math
function minRadius(P){
  let r=Infinity,positive=0,negative=0
  for(let i=0;i<3;i++){
    const [,x,y]=P[i],[,a,b]=P[(i+1)%3]
    const dx=a-x,dy=b-y,l=dx**2+dy**2
    const k=l===0?0:min(1,max(0,-(x*dx+y*dy)/l))
    r=min(r,hypot(x+dx*k,y+dy*k))
    const cross=x*b-y*a
    if(cross>1e-12)positive++
    if(cross< -1e-12)negative++
  }
  return (negative===3||positive===3)?0:r
}
// Cast from outside each hub using actual production triangles. Slots
// penetrate the whole shroud and must remain visible as separate gaps.
function sample(T,r,count=288){
  const hits=new Float64Array(count).fill(-Infinity)
  for(const tri of T){
    if(max(...tri.map(p=>hypot(p[1],p[2])))<r||minRadius(tri)>r)continue
    const [p,q,h]=tri,u=sub(q,p),v=sub(h,p)
    const d=u[1]*v[2]-v[1]*u[2]
    if(abs(d)<1e-13)continue
    for(let k=0;k<count;k++){
      const a=step*(k+.377)/count
      const y=r*cos(a)-p[1],z=r*sin(a)-p[2]
      const i=(y*v[2]-z*v[1])/d,j=(z*u[1]-y*u[2])/d
      if(i>=0&&j>=0&&i+j<=1)hits[k]=max(hits[k],p[0]+u[0]*i+v[0]*j)
    }
  }
  return Array.from(hits)
}
function readings(v,threshold){
  return [v.filter((x,j)=>x>threshold&&v[(j+v.length-1)%v.length]<=threshold).length,
    +(v.filter(x=>x>threshold).length/v.length).toFixed(4)]
}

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
    if(a[2]<=0||b[2]<=0||c[2]<=0)continue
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



function compress(work){
  const p=work.g.pos
  for(const [start,end,v,u] of work.uniforms){
    if(abs(u-.343*.25)>1e-7||![-1.51,1.49].some(z=>abs(v+32+z)<1e-6))continue
    for(let i=start;i<end;i++){
      const q=i*3,y=p[q+1],z=p[q+2]+32+v
      if(y>=.0449)continue
      const cut=max(0,.343-hypot(y-.343,z))
      const t=min(1,max(0,(cut-.008)/.025))
      p[q+1]+=max(0,.0119+cut-y)*(1-t*t*(3-2*t))
    }
  }
}
// Same dry-road host transform as Copper #340 profile and long rear.
const shots=[
  {center:[8948.429527314049,359.9885,6267.320858165864],
   tangent:[-.8756046910723188,.4830283894059947],
   from:[8946.802290949538,361.297595,6262.804048304139],
   at:[8948.499575689335,360.88436,6267.282215894711],fov:.866401471510347},
  {center:[7792.870508996972,359.9885,6910.314000187269],
   tangent:[.8756046910723182,-.4830283894059956],
   from:[7790.397669927271,361.7203842,6916.156091151289],
   at:[7792.8004606216855,360.88436,6910.3526424584215],fov:.791608476069291},
]
function view({center,tangent:[dx,dz],from,at,fov}){
  const local=v=>{
    const [x,y,z]=sub(v,center)
    return [x*dz-z*dx,y,x*dx+z*dz]
  }
  return [local(from),local(at),.28125/Math.tan(fov/2)]
}
const profile=view(shots[0]),tail=view(shots[1])
for(const theme of (process.env.THEMES??'alpine').split(',')){
  const tiles=[]
  for(const d of [0,1,2]){
    const kit=new Works()
    fleet(kit,theme,4,d)
    const {g,uniforms}=kit,{pos,idx}=g,key=[theme,d].join('/')
    for(const side of [-1,1])for(const z of [-1.51,1.49]){
      const wheel=[]
      const k=key+'/'+side+'/'+z
      const groups=uniforms.filter(([i,,a,h])=>abs(a+32+z)<1e-7&&abs(h-.343*.25)<1e-7&&side*pos[i*3]>0)
      check(groups.length===1,k,'rolling mask',groups.length)
      const [start,end]=groups[0]
      let run=0,half=0
      for(let i=0;i<idx.length;i+=3){
        if(idx[i]<start||idx[i]>=end)continue
        const tri=idx.slice(i,i+3).map(j=>[side*pos[j*3]-.714,pos[j*3+1]-.343,pos[j*3+2]-z])
        for(const [x,y,u] of tri){run=max(run,hypot(y,u));half=max(half,abs(x))}
        wheel.push(tri)
      }
      check(abs(run-.343)<1e-7&&half<.1141,k,'envelope',run,half)
      if(!d)continue
      const radiation=sample(wheel,.153,768)
      const [slots,cover]=readings(radiation,.049)
      const disc=min(...radiation)
      check(slots===8&&cover>.427&&cover<.718,k,'port count or obstruction',slots,cover)
      check(abs(disc-.02142)<.0001,k,'rotor landing',disc)
      const heel=sample(wheel,.188,768)
      // Distinct die depth for channelled traction fins.
      const peak=max(...radiation),trough=min(...radiation.filter(x=>x>.049))
      check(peak>.101&&peak<.113&&peak-trough>.012,k,'flat blades',peak,trough)
      const rim=sample(wheel,.228,768)
      check(min(...rim)>.097&&max(...rim)<.1141,k,'rolled edge',min(...rim),max(...rim))
      if(d===2){
        const mould=readings(sample(wheel,.257,4096),.101)
        check(mould[0]===16,k,'witness count',mould)
      }
      if(side===1&&z>0)console.log(k,{run,half,slots,cover,disc,peak,trough,heel:readings(heel,.049)})
    }
    console.log(key,'triangles',g.idx.length/3)
    if(!sharp)continue
    compress(kit)
    const poses=[
      d===2?profile:d===1?tail:[profile[0],[-.753,.404,1.49],1.858],
      [[-2.189,.664,1.633],[-.772,.348,1.49],1.139],
      [[-1.829,.451,-2.439],[-.767,.363,-1.51],1.071]
    ]
    for(const [i,p] of poses.entries()){
      const {data}=image(g,...p,W*2,H*2)
      const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
      tiles.push({input,left:i*(W+gap),top:(2-d)*(H+gap)})
    }
  }
  if(sharp)await sharp({create:{width:W*3+2*gap,height:H*3+2*gap,channels:3,background:'#182028'}})
    .composite(tiles).jpeg({quality:97,chromaSubsampling:'4:4:4'}).toFile('torquefan-'+theme+'.jpg')
}
console.log([...flags],{flags:flags.size})
if(flags.size)process.exitCode=1
