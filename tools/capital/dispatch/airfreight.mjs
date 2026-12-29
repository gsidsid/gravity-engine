// Hosted only. THEMES=alpine PLATES=1 node tools/capital/dispatch/airfreight.mjs
// Pick up the three real impressed logos as their geometry is produced.
// All ray tests include the glass framing, scanner, belts, travellers and scale.
import {Works,library,root} from '../terrace/load.mjs'
import {createRequire,registerHooks} from 'node:module'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'

const file=new URL('citykit/merchants/lettering.ts',root).href
let mounted
globalThis.stampFreight=(draw,args)=>{
  if(!mounted||args[0]!==mounted.w)return draw(...args)
  const g=mounted.w.g,first=g.idx.length,ret=draw(...args)

  const [,m,point,width,,,,mode]=args
  if(mode==='seal'&&width<.119&&point[1]<1.5){
    mounted.draws.push({first,last:g.idx.length,point,name:m.name,device:m.device,width})
  }
  return ret
}
const hook=registerHooks({load(url,context,next){
  const file0=next(url,context)
  if(url!==file)return file0
  const src=typeof file0.source==='string'?file0.source:new TextDecoder().decode(file0.source)
  const patched=src.replace('export function signature(','function issue(')
  assert.notEqual(patched,src)
  return {...file0,source:patched+'\nexport function signature(...args){return globalThis.stampFreight(issue,args)}\n'}
}})
const {rig}=await library('merchants/trades/kit.ts')
const {tenancy}=await library('merchants/trades/plan.ts')
const {retail}=await library('merchants/trades/street.ts')

const {packing,consignment}=await library('merchants/trades/airfreightPress.ts')
const {clients}=await library('../urban/estates/ledger.ts')
const {sub,dot,cross,unit}=await library('../vessel/geometry.ts')
hook.deregister()
const {max,min,abs}=Math
const sharp=process.env.PLATES?createRequire(new URL('station.ts',root))('sharp'):null
const round=x=>+x.toFixed(5)
const proof=[],flags=[]
let rays=0
const at=(a,b)=>a.slice(b*3,b*3+3)
function image(g,from,target,focal,width,height){
  const f=unit(sub(target,from)),right=unit(cross(f,[0,1,0])),up=unit(cross(right,f))
  const depth=new Float32Array(width*height).fill(Infinity),data=Buffer.alloc(3*depth.length,222)
  const projected=[]
  for(let i=0;i<g.pos.length/3;i++){
    const q=sub(at(g.pos,i),from),z=dot(q,f)
    projected.push([width*(.5+dot(q,right)*focal/z),height*.5-width*dot(q,up)*focal/z,1/z])
  }
  for(let j=0;j<g.idx.length;j+=3){
    const ids=g.idx.slice(j,j+3),[a,b,c]=ids.map(i=>projected[i])
    // Skip sign triangles behind this diagnostic lens. Actual occlusion comes from both sides of each installed face.
    if(min(a[2],b[2],c[2])<=0)continue
    const u=sub(b,a),v=sub(c,a),D=u[0]*v[1]-u[1]*v[0]
    if(D<.00001)continue
    const left=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),rightmost=Math.min(width,Math.ceil(Math.max(a[0],b[0],c[0])))
    const top=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),base=Math.min(height,Math.ceil(Math.max(a[1],b[1],c[1])))
    const rgb=ids.map(i=>{
      const n=at(g.norm,i),view=-dot(n,f)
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

function inspect(g,{first,last,point:[x,y,z],name,device,width},p,fail,solo){
  const {pos,idx}=g,caps=[]
  let l=Infinity,r=-Infinity,b=Infinity,t=-Infinity
  for(let i=first;i<last;i+=3){
    const tri=[at(pos,idx[i]),at(pos,idx[i+1]),at(pos,idx[i+2])]
    if(tri.some(p=>abs(p[2]-z)>.00001))continue
    for(const v of tri){l=min(l,v[0]);r=max(r,v[0]);b=min(b,v[1]);t=max(t,v[1])}
    const [a,c,d]=tri
    caps.push(a.map((v,j)=>(v+c[j]+d[j])/3))
    for(const v of tri)caps.push(v.map((n,j)=>n*.78+.22*(a[j]+c[j]+d[j])/3))
  }
  if(caps.length<8||t-b<.025||t-b>width*1.12||r-l>width*1.12)fail('cap extent '+[b,t,l,r,width,caps.length])
  const view=solo?z+.95:p.front+p.depth+1.61
  const eyes=[0,-.41,.41].map(dx=>[x+dx,1.65,view])
  const covering=eyes.map(()=>new Set())
  let firstBlock
  for(let i=0;i<idx.length;i+=3){
    if(i>=first&&i<last)continue
    const k=idx[i]*3,m=idx[i+1]*3,n=idx[i+2]*3
    const front=max(pos[k+2],pos[m+2],pos[n+2])-z
    if(front<.00007)continue
    const dx=1.37*front,dy=1.014*front
    if(max(pos[k+1],pos[m+1],pos[n+1])<b||min(pos[k+1],pos[m+1],pos[n+1])>t+dy||
       max(pos[k],pos[m],pos[n])<l-dx||min(pos[k],pos[m],pos[n])>r+dx)continue
    const a=at(pos,idx[i]),u=sub(at(pos,idx[i+1]),a),v=sub(at(pos,idx[i+2]),a)
    for(const [k,eye] of eyes.entries()){
      const f=sub(eye,a),q=cross(f,u),det=dot(v,q)
      for(const [j,p] of caps.entries()){
        const dir=sub(p,eye),h=cross(dir,v),scale=dot(u,h)
        if(abs(scale)<1e-12)continue
        const t=det/scale
        if(t<.000003||t>.99999)continue
        const r=dot(f,h)/scale,s=dot(dir,q)/scale
        if(r>=0&&s>=0&&r+s<=1){
          covering[k].add(j)
          firstBlock??={eye:eye.map(round),point:p.map(round),block:a.map(round)}
        }
      }
    }
  }
  rays+=eyes.length*caps.length
  const blocked=covering.map(s=>s.size)
  if(!caps.length||min(...blocked)>0)fail('seal occluded '+blocked.join('/')+' of '+caps.length+' '+JSON.stringify(firstBlock))
  return {name,device,triangles:caps.length/4,blocked,width:round(r-l),height:round(t-b),point:[x,y,z].map(round)}
}


// Weigh one consignment at a time and read the actual mark through the
// complete station. Match the packing list by the measured world anchor.
function station(p,lod){
  const fail=t=>flags.push([p.theme,p.index,p.side,lod,p.m.name,t].join(' '))
  const w=new Works(),kinds=packing(p)
  if(kinds.length!==3||new Set(kinds).size!==3)fail('packing list '+kinds)
  mounted={w,draws:[]}
  retail(w,p.theme,p.index,p.side,lod)
  const {draws}=mounted
  mounted=undefined
  if(draws.length!==3)fail('seal count '+draws.length)
  const span=p.right-p.left,entry=p.hand>0?p.left:p.right
  const desk=min(2.706,span*.331),large=p.scheme===1?-1:1
  const far=entry+p.hand*(span-1.796),scale=entry+p.hand*(.279+desk*.5+.382)
  const pos=[[far+.998*large,.887,.443,1],[far-.997*large,.887,.439,.747],[scale,1.03,p.depth-.464,.793]]
  const roles=['incoming','outgoing','scale']
  const samples=[]
  for(const [j,kind] of kinds.entries()){
    const model=new Works(),b=rig(model,p,lod)
    mounted={w:model,draws:[]}
    consignment(b,kind,...pos[j])
    const [seal]=mounted.draws
    if(!seal||mounted.draws.length!==1)fail('isolated device count '+kind)
    mounted=undefined
    if(!seal)continue
    const near=draws.find(d=>max(...sub(seal.point,d.point).map(abs))<.0001)
    if(!near){fail('missing '+roles[j]+' '+kind);continue}
    if(near.name!==p.m.name||near.device!==p.m.device)fail('wrong owner '+kind)
    const alone=inspect(model.g,seal,p,t=>fail(kind+' isolated '+t),true)
    const assembled=inspect(w.g,near,p,t=>fail(kind+' mounted '+roles[j]+' '+t),false)
    if(alone.triangles!==assembled.triangles)fail('mark shape change '+kind)
    const lo=[Infinity,Infinity,Infinity],hi=lo.map(n=>-n)
    for(const [i,value] of model.g.pos.entries()){
      lo[i%3]=min(lo[i%3],value)
      hi[i%3]=max(hi[i%3],value)
    }
    const size=sub(hi,lo).map(round)
    if(size.some(v=>!Number.isFinite(v)||v<.169)||size[0]>.783||size[1]>.665||size[2]>.48)fail('dimensions '+[kind,size])
    const lift=round(lo[1]-pos[j][1])
    if(lift>.0002||lift<-.012)fail('sole elevation '+[kind,lift])
    samples.push({role:roles[j],kind,size,lift,triangles:model.g.idx.length/3,
      device:assembled,solo:alone.blocked})
  }
  const row={theme:p.theme,index:p.index,side:p.side,word:p.word,merchant:p.m.name,lod,samples}
  proof.push(row)
  console.log(p.theme,p.index,p.side,p.m.name,lod,samples.map(v=>v.kind+' '+v.triangles+'t block '+v.device.blocked.join('/')+' of '+v.device.triangles*4).join(' | '))
  return {w,p,row,pos}
}

async function gallery(theme,rooms){
  if(!sharp||!rooms.length)return
  const W=438,H=306,layers=[]
  async function frame(g,from,aim,focal,width,height,left,top){
    const {data}=image(g,from,aim,focal,width*2,height*2)
    const input=await sharp(data,{raw:{width:width*2,height:height*2,channels:3}}).resize(width,height).jpeg({quality:94}).toBuffer()
    layers.push({input,left,top})
  }
  const {p}=rooms[0]
  for(const [i,kind] of ['carrier','flask','case'].entries()){
    const model=new Works(),b=rig(model,p,2)
    consignment(b,kind,2,1,.466,1)
    await frame(model.g,b.at(2.478,1.68,1.524),b.at(2,1.175,.466),1.169,W,H,i*W,0)
  }
  const seen=new Set()
  for(const {w,p,pos,row} of rooms){
    if(!row.samples.length||seen.has(row.samples[0].kind))continue
    seen.add(row.samples[0].kind)
    const x=p.side*(p.start+(pos[0][0]+pos[1][0])*.5),u=p.side*(p.start+pos[2][0])
    const front=p.front+p.depth,z=p.front+.61
    await frame(w.g,[x,1.65,front+1.61],[x,1.363,z],(front+1.61-z)/4.415,W*2,H,0,H*seen.size)
    await frame(w.g,[u,1.65,front+1.61],[u,1.143,front-.464],1.643,W,H,W*2,H*seen.size)
  }
  await sharp({create:{width:3*W,height:H*(1+seen.size),channels:3,background:'#121720'}})
    .composite(layers).jpeg({quality:94}).toFile('airfreight-'+theme+'.jpg')
}
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  const rooms=[]
  for(let i=0;i<clients.length;i++)for(const side of [-1,1]){
    const p=tenancy(theme,i,side)
    if(!p||p.use!=='dispatch'||p.m.business!=='courier'||/^(TRAVEL|BAGS|BAGGAGE)$/.test(p.word))continue
    const a=station(p,1),b=station(p,2)
    const arrangement=({row})=>row.samples.map(s=>[s.role,s.kind,s.device.point,s.device.device])
    if(JSON.stringify(arrangement(a))!==JSON.stringify(arrangement(b)))flags.push(theme+' '+i+' inconsistent placements')
    rooms.push(b)
  }
  if(rooms.length<9)flags.push(theme+' missing courier leases '+rooms.length)
  if(new Set(rooms.map(({p})=>packing(p)[0])).size<2)flags.push(theme+' identical arrangements')
  await gallery(theme,rooms)
}
writeFileSync('airfreight.json',JSON.stringify({proof,flags,rays},null,2))
console.log(proof.length+' stations, '+rays+' rays, '+flags.length+' flags')
if(flags.length){console.log(flags.slice(0,24));process.exitCode=1}
