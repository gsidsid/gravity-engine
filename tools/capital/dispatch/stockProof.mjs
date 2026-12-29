// Hosted only. THEMES=ice PLATES=1 node tools/capital/dispatch/stockProof.mjs
// Compare actual visible stock to an independent drawing of each interior.
// Optional construction plates omit the animated glass and postprocess.
import {Works,library,root} from '../terrace/load.mjs'
import {createRequire} from 'node:module'
import {writeFileSync} from 'node:fs'
const {rig}=await library('merchants/trades/kit.ts')
const {tenancy}=await library('merchants/trades/plan.ts')
const {retail}=await library('merchants/trades/street.ts')
const {businesses}=await library('merchants/diningLeases.ts')
const {sub,dot,cross,unit}=await library('../vessel/geometry.ts')
const sharp=process.env.PLATES?createRequire(new URL('station.ts',root))('sharp'):null
const {min,max,abs,ceil,floor}=Math
const round=v=>+v.toFixed(5)
const roles=['florist','cloth','grocer','audio','instrument','repair','press','dispatch']
const names=['growers','cloth','mill','audio','instrument','repair','press','dispatch']
const draw={}
// Pre-colour palette only, so the worker's baked plant lighting doesn't
// turn a lit sepal into furniture for the purpose of the coverage count.
const pigments=new Set([
  0x285844,0x427860,0x548074,0x3b6b34,0x709145,0x588444,
  0x467877,0x73a88f,0x5b8f8e,0x688766,0xa1af78,0x8d9a62,
  0x598642,0x96b559,0x769442,0x284d28,0x446629,0x588047,
  0x862b1c,0xd04728,0x9a3825,0xa54745,0xdb7261,0xb5644b,
  0xe0b988,0xf6dfb4,0xd6bb91,0xc26b28,0xf5a443,0xbd7336,
])
const baseline={alpine:1455102,badlands:1465410,ice:1507798} // bookdealer, 102 shops at L1+2
const proof=[],flags=[]
for(const [i,key] of roles.entries())draw[key]=(await library('merchants/trades/'+names[i]+'.ts'))[key]
function read(g,eye,target,width,height){
  const nx=48,ny=40,depth=new Float32Array(nx*ny).fill(-Infinity)
  const seat=new Int32Array(nx*ny).fill(-1)
  const X=nx/width,Y=ny/height,R=eye[2]-target[2]
  const x0=eye[0]-target[0]+width*.5,y0=eye[1]-target[1]+height*.5
  const screen=new Float64Array(g.pos.length)
  for(let i=0;i<screen.length;i+=3){
    const z=1/(eye[2]-g.pos[i+2])
    screen[i]=((g.pos[i]-eye[0])*z*R+x0)*X
    screen[i+1]=((g.pos[i+1]-eye[1])*z*R+y0)*Y
    screen[i+2]=z
  }
  for(let j=0;j<g.idx.length;j+=3){
    const a=g.idx[j]*3,b=g.idx[j+1]*3,c=g.idx[j+2]*3
    const x=screen[a],y=screen[a+1]
    const xmin=max(0,floor(min(x,screen[b],screen[c]))),xmax=min(nx,ceil(max(x,screen[b],screen[c])))
    if(xmin>=xmax)continue
    const ymin=max(0,floor(min(y,screen[b+1],screen[c+1]))),ymax=min(ny,ceil(max(y,screen[b+1],screen[c+1])))
    if(ymin>=ymax)continue
    const ux=screen[b]-x,uy=screen[b+1]-y,vx=screen[c]-x,vy=screen[c+1]-y
    const det=ux*vy-uy*vx
    if(det>=-.0000001)continue
    for(let iy=ymin;iy<ymax;iy++)for(let ix=xmin;ix<xmax;ix++){
      const dx=ix+.5-x,dy=iy+.5-y
      const u=(dx*vy-dy*vx)/det,v=(dy*ux-dx*uy)/det
      if(u<0||v<0||u+v>1)continue
      const z=eye[2]-1/((1-u-v)*screen[a+2]+u*screen[b+2]+v*screen[c+2])
      const i=ix+iy*nx
      if(z>depth[i]){depth[i]=z;seat[i]=a/3}
    }
  }
  return {depth,seat}
}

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
    // Skip sign triangles behind this diagnostic lens. Surface measurements
    // use the independent positive-Z depth survey above.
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




function survey(p,lod){
  const scene=new Works(),shop=new Works(),raw=[]
  retail(scene,p.theme,p.index,p.side,lod)
  const g=shop.g,vertex=g.vertex.bind(g)
  g.vertex=(v,n,m,...other)=>{
    const id=vertex(v,n,m,...other)
    raw[id]=m[0]
    return id
  }
  draw[p.use](rig(shop,p,lod))
  const fail=s=>flags.push([p.theme,p.use,p.index,p.side,lod,s].join(' '))
  let rays=0,occupied=0,visible=0,leaves=0,lights=0,bounce=0,near=0,lower=Infinity,upper=-Infinity
  const pigmentsSeen=new Set(),details=[]
  for(const [j,bay] of p.bays.entries()){
    const x=p.side*(p.start+(bay.l+bay.r)*.5),z=p.front+p.depth
    const low=max(.275,bay.sill+.027),high=min(2.572,bay.lintel-.046)
    const eye=[x+(j%2?.293:-.352),1.65,z+4.446],target=[x,(low+high)*.5,z-.88]
    const width=bay.r-bay.l-.207
    const art=read(g,eye,target,width,high-low)
    const world=read(scene.g,eye,target,width,high-low)
    let local=0,leaf=0
    for(let i=0;i<art.depth.length;i++){
      rays++
      const k=art.seat[i]
      if(k<0)continue
      occupied++
      if(abs(art.depth[i]-world.depth[i])>.00016)continue
      visible++
      local++
      if(art.depth[i]>p.front+1.56)near++
      pigmentsSeen.add(raw[k])
      if(g.finish[2*k+1]===70){lights++;continue}
      if(abs((raw[k]>>16&255)-255*g.tint[k*4])>.035)bounce++
      if(p.use==='florist'&&pigments.has(raw[k])){
        leaves++;leaf++
        const y=g.pos[k*3+1]
        lower=min(lower,y);upper=max(upper,y)
      }
    }
    details.push({x,area:round(local/art.depth.length),leaf:round(leaf/art.depth.length)})
  }
  const area=round(visible/rays),share=round(visible/max(occupied,1))
  const foliage=round(leaves/rays),height=leaves?round(upper-lower):0
  if(!occupied||area<.052||share<.486||pigmentsSeen.size<5)fail('insufficient view '+[area,share,pigmentsSeen.size])
  if(p.use==='florist'&&(foliage<.013||height<.788))fail('missing foliage '+[foliage,height])
  const row={theme:p.theme,index:p.index,side:p.side,name:p.word,business:p.m.business,use:p.use,lod,
    triangles:scene.g.idx.length/3,stock:g.idx.length/3,stockVertices:g.pos.length/3,rays,area,share,lights,bounce,near,materials:pigmentsSeen.size,foliage,height,details}
  proof.push(row)
  return {p,g:scene.g,row}
}

function hero(p){
  const s=p.right-p.left,t=p.hand,mid=(p.left+p.right)*.5
  const first=t===1?p.left:p.right
  const x=p.use==='cloth'?mid-.257*s:p.use==='audio'?mid:
    p.use==='florist'?mid+(p.scheme===1?-1:1)*.33*s:
    p.use==='dispatch'?first+t*min(3.622,s*.587):
    p.use==='instrument'&&s>6.413?mid+t*(s*.5-1.138):
    p.use==='repair'?first+t*1.36:p.use==='press'?mid+.132*s:mid
  return p.side*(p.start+x)
}
async function plates(theme,scenes){
  const W=650,H=308,K=479,layers=[]
  for(const [i,key] of roles.entries()){
    const {p,g}=scenes.get(key)
    const span=p.right-p.left
    const x=p.side*(p.start+(p.right+p.left)*.5),z=p.front+p.depth
    const u=hero(p)
    const close=p.use==='audio'||p.use==='press'
    const y=p.use==='cloth'?1.004:p.use==='florist'?1.224:p.use==='audio'?1.687:1.381
    const shots=[
      [[x+p.side*span*.068,1.65,z+max(4.91,span*.725)],[x,1.501,z-.377],.72,W,0],
      [[u+.236,1.65,z+(close?2.614:2.101)],[u,y,z-1.171],close?.974:1.119,K,W],
    ]
    for(const [from,target,focal,width,left] of shots){
      const {data}=image(g,from,target,focal,width*2,H*2)
      const input=await sharp(data,{raw:{width:width*2,height:H*2,channels:3}}).resize(width,H).jpeg({quality:92}).toBuffer()
      layers.push({input,left,top:i*H})
    }
  }
  await sharp({create:{width:W+K,height:roles.length*H,channels:3,background:'#222326'}})
    .composite(layers).jpeg({quality:93}).toFile('stock-'+theme+'.jpg')
}
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  const scores=new Map(),scenes=new Map(),counts={}
  let triangles=0,rooms=0,rays=0
  for(let index=0;index<businesses.length;index++)for(const hand of [-1,1]){
    const p=tenancy(theme,index,hand)
    if(!p)continue
    rooms++
    for(const lod of [1,2]){
      const item=survey(p,lod),q=item.row
      const value=counts[p.use]??={vis:1,share:1,leaf:1,coarse:0,fine:0,max:0,stock:0,vertices:0,n:0}
      value.vis=min(value.vis,q.area);value.share=min(value.share,q.share)
      if(p.use==='florist')value.leaf=min(value.leaf,q.foliage)
      value[lod===2?'fine':'coarse']+=q.triangles
      value.max=max(value.max,q.stock);value.stock+=q.stock;value.vertices+=q.stockVertices;value.n++
      rays+=q.rays;triangles+=q.triangles
      const preferred=['mill','optics','textile','theatre','news','shop','produce'].includes(q.business)
      const score=Number(preferred)+.5*q.area+.35*q.share-abs(p.w-9.211)*.092
      if(lod===2&&score>(scores.get(p.use)??-Infinity)){
        scenes.set(p.use,item)
        scores.set(p.use,score)
      }
    }
  }
  for(const r of roles){
    const q=counts[r]
    if(!q){flags.push(theme+' absent '+r);continue}
    console.log(theme,r,'worst exposure',q.vis,'visible',q.share,'max furnishings',q.max,
      'mean stock vertices',round(q.vertices/q.n),'mean triangles coarse/fine',round(2*q.coarse/q.n),round(2*q.fine/q.n),r==='florist'?'foliage min '+q.leaf:'',
      'plate',scenes.get(r).p.word)
  }
  console.log({theme,rooms,rays,triangles,shopTriangleRatio:round(triangles/baseline[theme])})
  if(sharp&&scenes.size===roles.length)await plates(theme,scenes)
}
writeFileSync('stockProof.json',JSON.stringify({proof,flags}))
console.log(proof.length+' rooms, '+flags.length+' flags')
if(flags.length){console.log(flags.slice(0,38));process.exitCode=1}
