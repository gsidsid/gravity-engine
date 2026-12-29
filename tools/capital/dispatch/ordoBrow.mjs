// Hosted contour survey. Use the local equivalent of the two opposed
// Ordo camera poses from flight 231, plus top and near corner shots.
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
const {fleet}=await library('../urban/fleet.ts')
const {unit,cross,sub,dot}=await library('../vessel/geometry.ts')
const sharp=process.env.SHEET==='1'&&createRequire(new URL('station.ts',root))('sharp')
const point=(v,n)=>v.slice(3*n,3*n+3)
const W=804,H=451,gap=5,step=Math.PI*2
const flags=new Set()
const check=(ok,...message)=>{if(!ok&&flags.size<42)flags.add(message.join(' '))}
const {min,max,abs,hypot,cos,sin}=Math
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




const {vehicle}=await library('../urban/fleet/schedule.ts')
const {longroofEnd}=await library('mobility/motor/longroofGate.ts')
const mm=x=>+(x*1000).toFixed(3)
const poses=[
  [[4.217,1.4681,4.993],[0,.89586,.08],.765],
  [[-4.217,1.4681,4.993],[0,.89586,.08],.765],
  [[.061,2.482,3.204],[0,.871,1.929],.648],
  [[1.864,1.127,3.013],[.726,.817,2.166],1.087],
]

function surfaces(g){
  const slices=[]
  for(let j=0;j<g.idx.length;j+=3){
    const [a,b,c]=g.idx.slice(j,j+3).map(i=>point(g.pos,i))
    if(max(a[2],b[2],c[2])<1.917||max(a[1],b[1],c[1])<.711)continue
    const u=sub(b,a),v=sub(c,a),k=u[0]*v[2]-u[2]*v[0]
    if(abs(k)<1e-12)continue
    slices.push({a,u,v,k,l:min(a[0],b[0],c[0]),r:max(a[0],b[0],c[0]),f:min(a[2],b[2],c[2]),h:max(a[2],b[2],c[2])})
  }
  return (x,z)=>{
    let top=-Infinity
    for(const {a,u,v,k,l,r,f,h} of slices){
      if(x<l-1e-7||x>r+1e-7||z<f-1e-7||z>h+1e-7)continue
      const p=x-a[0],q=z-a[2]
      const i=(p*v[2]-q*v[0])/k,j=(q*u[0]-p*u[2])/k
      if(i< -1e-7||j< -1e-7||i+j>1.0000001)continue
      top=max(top,a[1]+i*u[1]+j*v[1])
    }
    return top
  }
}

for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  const tiles=[]
  for(const d of [0,1,2]){
    const isolated=new Works(),full=new Works(),key=theme+'/'+d
    longroofEnd(vehicle(isolated,theme,4,d),1)
    fleet(full,theme,4,d)
    const shell=isolated.g
    const corners=[]
    // Bound the whole exposed turn on each side, including the
    // physical blade where it disappears into the stationary wing.
    for(const sign of [-1,1]){
      let highest=-Infinity,pointAt=[]
      for(let i=0;i<shell.pos.length;i+=3){
        const [x,y,z]=shell.pos.slice(i,i+3)
        if(sign*x>.84&&y>highest){pointAt=[x,y,z].map(mm);highest=y}
      }
      check(highest>.757&&highest<.826,key,'lifted return',pointAt)
      corners.push(pointAt)
    }
    const top=surfaces(full.g)
    let rise=0,worst=[],minY=Infinity,steps=0,rays=0,asym=0
    for(const z of [2.194,2.213,2.227,2.251,2.266,2.283]){
      const mid=top(.353,z)
      for(const side of [-1,1]){
        let last=top(.519*side,z),low=last
        for(let j=0;j<=62;j++){
          const x=(.52+.0045*j)*side,y=top(x,z)
          if(!Number.isFinite(y))check(false,key,'open corner',x,z)
          else{
            if(y-low>rise){
              rise=y-low
              worst=[x,y,z,low].map(mm)
            }
            if(Number.isFinite(last))steps=max(steps,abs(y-last))
            if(Number.isFinite(top(-x,z)))asym=max(asym,abs(y-top(-x,z)))
            if(abs(x)>.748)check(y<mid+.007,key,'wing above lid',[x,y,z,mid].map(mm))
            low=min(low,y);minY=min(minY,y)
          }
          last=y
          rays++
        }
      }
    }
    check(minY>.749,key,'exposure',mm(minY))
    check(rise<(d===0?.024:.017),key,'rolled-up tip',mm(rise),worst)
    console.log(key,{corners,rays,low:mm(minY),rise:mm(rise),worst,maxStep:mm(steps),symmetry:mm(asym)})
    if(!sharp)continue
    for(const [j,pose] of poses.entries()){
      const {data}=image(full.g,...pose,W*2,H*2)
      const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
      tiles.push({input,left:(j%2)*(W+gap),top:((2-d)*2+(j>>1))*(H+gap)})
    }
  }
  if(sharp)await sharp({create:{width:W*2+gap,height:H*6+gap*5,channels:3,background:'#181b1f'}})
    .composite(tiles).jpeg({quality:96,chromaSubsampling:'4:4:4'}).toFile('ordoBrow-'+theme+'.jpg')
}
console.log([...flags],{flags:flags.size})
if(flags.size)process.exitCode=1
