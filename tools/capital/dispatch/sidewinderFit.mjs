// Hosted only. THEMES=ice SHEET=1 node tools/capital/dispatch/sidewinderFit.mjs
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
const {fleet}=await library('../urban/fleet.ts')
const {unit,cross,sub,dot}=await library('../vessel/geometry.ts')
const sharp=process.env.SHEET==='1'&&createRequire(new URL('station.ts',root))('sharp')
const point=(v,n)=>v.slice(3*n,3*n+3)
const W=816,H=459,gapPixels=5
const flags=new Set()
const check=(ok,...message)=>{if(!ok&&flags.size<42)flags.add(message.join(' '))}
const {min,max,abs}=Math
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

function planes(g,a,lo=-Infinity){
  const {pos,idx,uv}=g
  const triangles=[],u=(a+1)%3,v=(a+2)%3
  for(let n=0;n<idx.length;n+=3){
    const [p,q,r]=idx.slice(n,n+3).map(i=>point(pos,i))
    if(max(p[a],q[a],r[a])<lo)continue
    const b=sub(q,p),c=sub(r,p),det=b[u]*c[v]-b[v]*c[u]
    if(abs(det)<1e-12)continue
    const band=Math.floor((-4-uv[2*idx[n]+1])*.5)
    triangles.push({mat:g.finish[2*idx[n]+1],p,b,c,det,band,l:min(p[u],q[u],r[u]),h:max(p[u],q[u],r[u]),
      k:min(p[v],q[v],r[v]),j:max(p[v],q[v],r[v])})
  }
  return (s,t)=>{
    const out=[]
    for(const {l,h,k,j,p,b,c,det,band,mat} of triangles){
      if(s<l-1e-6||s>h+1e-6||t<k-1e-6||t>j+1e-6)continue
      const i=((s-p[u])*c[v]-(t-p[v])*c[u])/det,w=((t-p[v])*b[u]-(s-p[u])*b[v])/det
      if(i>=-1e-7&&w>=-1e-7&&i+w<=1.0000001)out.push({d:p[a]+i*b[a]+w*c[a],band,mat})
    }
    return out.sort((a,b)=>a.d-b.d)
  }
}

// Measure only visible surfaces of the production car. Test the
// opening between each pair of blades, the window above, registration
// die, the actual emitting ribbons, lower ducts and glazed rail return.

const mm=x=>+(x*1000).toFixed(2),range=a=>[mm(min(...a)),mm(max(...a))]

// The first frame repeats the #392 brake duct camera with the
// model-space eyes, targets and bounding boxes used by wingsLens.
function frame(from,aim,box){
  const f=unit(sub(aim,from)),u=unit(cross(f,[0,1,0])),v=unit(cross(u,f))
  const aspect=16/9
  let mx=0,my=0
  for(const x of box[0])for(const y of box[1])for(const z of box[2]){
    const r=sub([x,y,z],from),d=max(.2,dot(f,r))
    mx=max(mx,abs(dot(u,r))/d)
    my=max(my,abs(dot(v,r))/d)
  }
  const fov=max(.235,min(1.103,2*Math.atan(max(mx/(aspect*.829),my/.795))))
  return [from,aim,.5/aspect/Math.tan(fov/2)]
}
const poses=[
  frame([.946,.578,4.358],[.146,.407,2.154],[[-.617,.868],[.129,.672],[2.004,2.208]]),
  [[.267,.315,2.931],[.662,.338,2.124],1.282],
  [[1.426,.462,3.012],[.644,.367,2.136],1.386],
]
let rays=0
for(const theme of (process.env.THEMES??'alpine').split(',')){
  const tiles=[]
  for(const d of [0,1,2]){
    const work=new Works(),key=[theme,d].join('/')
    fleet(work,theme,17,d)
    const {g}=work,count=g.idx.length/3
    check(count<=[6000,26000,62000][d],key,'budget',count)
    const surface=planes(g,2,2.036)
    const data=[]
    for(const s of [-1,1]){
      const hit=(x,y)=>{
        rays++
        return surface(x*s,y).at(-1)??{d:0,mat:-1}
      }
      const depth=(x,y)=>hit(x,y).d
      const cut=[],gaps=[],core=[],slot=[]
      // Trace the full angle of the bypass. Only the exposed pressure
      // edge may be bright. Both lips behind must be seated metal.
      for(let k=0;k<87;k++){
        const u=.206+k*.006,y=.214+.256*u
        const x=.699+.074*u+(d===2?.0055*Math.sin(Math.PI*u):0)
        const fin=hit(x,y),bed=hit(x+.025,y)
        const drop=fin.d-bed.d
        check(fin.mat!==69&&bed.mat!==69&&bed.d>2.05&&drop>.022,key,s,'bypass',mm(x),mm(y),mm(drop))
        gaps.push(drop)
        if(d){
          const beam=hit(x-.04,y)
          check(beam.d>2.122&&beam.mat!==69,key,s,'transfer vane',mm(x-.04),mm(y),mm(beam.d))
          cut.push(fin.d-beam.d)
        }
      }
      if(d){
        // The short braking shutters are tapered along the face of
        // the secondary exchanger. Sample both edges between posts.
        for(const h of [.264,.32,.376]){
          const u=(h-.214)/.256
          for(let j=0;j<5;j++){
            const x=.58+.12*u+.007*j
            const leaf=depth(x,h-.004),back=max(depth(x,h+.012),depth(x,h-.016))
            check(leaf>2.13&&leaf-back>.005&&leaf-back<.057,key,s,'closed shutter',mm(x),mm(h),mm(leaf),mm(back))
            slot.push(leaf-back)
          }
        }
      }
      if(d===2){
        // Inspect the full core, the two anchor ribs and the exits
        // between the folded leaves. A flat wall cannot pass.
        for(const y of [.288,.348]){
          const u=(y-.214)/.256
          const a=[]
          for(let i=1;i<=6;i++){
            const x=.554+.0141*i+.096*u
            const head=hit(x,y)
            const reveal=head.d-.5*(depth(x-.007,y)+depth(x+.007,y))
            if(reveal>.002&&head.mat!==69)a.push(reveal)
          }
          check(a.length>=4,key,s,'exposed core',mm(y),a.map(mm))
          core.push(a.length)
        }
      }
      data.push({bypassMM:range(gaps),vaneStepMM:d?range(cut):null,shutterMM:d?range(slot):null,core})
    }
    console.log(key,JSON.stringify({count,data}))
    if(!sharp)continue
    for(const [i,pose] of poses.entries()){
      const {data}=image(g,...pose,W*2,H*2)
      const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
      tiles.push({input,left:i*(W+gapPixels),top:(2-d)*(H+gapPixels)})
    }
  }
  if(sharp)await sharp({create:{width:W*3+2*gapPixels,height:H*3+2*gapPixels,channels:3,background:'#162028'}})
    .composite(tiles).jpeg({quality:95,chromaSubsampling:'4:4:4'}).toFile('sidewinder-'+theme+'.jpg')
}
console.log([...flags],{flags:flags.size,rays})
if(flags.size)process.exitCode=1
