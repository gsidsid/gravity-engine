// Hosted Node 24. THEMES=ice PLATES=1 node tools/capital/dispatch/quayLook.mjs
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'
const {addressModel}=await library('../urban/models.ts')
const {address}=await library('../urban/stacks/frame.ts')
const {flankBays}=await library('../urban/promenade/openings.ts')
const {room,district,reveal}=await library('../urban/estates/returns.ts')
const {loading}=await library('../urban/estates/plant.ts')
const {fascia}=await library('../urban/estates/directory.ts')
const {isStores}=await library('fitout/quayDock.ts')
const {sub,cross,dot,Y,unit}=await library('../vessel/geometry.ts')
const themes=(process.env.THEMES??'ice,alpine,badlands').split(',')
const sharp=process.env.PLATES==='1'&&createRequire(new URL('station.ts',root))('sharp')
const width=+(process.env.PITCH??1000),height=Math.round(width*.5625)
const flags=new Set()
const fmt=a=>a.map(x=>+x.toFixed(4)).join(',')
const ref=v=>v.method+'('+fmt(v.low.map((n,k)=>(n+v.high[k])/2))+')'
let draws=0,rays=0

function test(key,b){
  if(!isStores(b))throw Error('Lost '+key)
  for(const other of [
    {...b,words:'MOORINGS',opening:6},{...b,host:'PUMP ROOM'},
    {...b,role:'plant',service:true},{...b,role:'market',hot:false}
  ])if(isStores(other))throw Error(key+' changed another tenant')
  const {g:w}=b.d,g=w.g,end=capture(w)
  reveal(b)
  const first=g.pos.length/3,base=g.idx.length
  const existing=new Set(skins(g,end()))
  fascia(b)
  loading(b)
  const parts=end(),added=parts.filter(v=>v.start>=first)
  const finding=msg=>flags.add(key+' '+msg)
  for(const msg of skins(g,parts))if(!existing.has(msg))finding('coplanar '+msg)
  for(const group of islands(g,parts)){
    if(group.some(v=>v.start>=first))
      finding('unseated '+group.length+' '+group.filter(v=>v.start>=first).slice(0,4).map(ref).join(' '))
  }
  const m=Math.min(9.831,b.w-2.124)/2
  let leaf=0,mark=0
  for(const v of added) {
    if(v.low[0]<b.l-.001||v.high[0]>b.r+.001||v.low[2]<b.z-.12||v.high[2]>0||
       v.low[1]<0||v.high[1]>b.cap+.001)finding('outside '+ref(v))
    if(v.low[2]>b.z+.125&&v.high[2]<b.z+.45&&v.low[0]<b.x-m+.2&&v.high[0]>b.x+m-.2)leaf++
    if(v.low[2]>-.14&&v.high[2]>-.086&&v.low[1]>b.cap-.897)mark++
  }
  if(leaf<20||mark<10)finding('missing door '+leaf+' or badge '+mark)
  console.log(key,{triangles:(g.idx.length-base)/3,span:b.w,leaf,mark})
  draws++
}

// The full folded tower, not the isolated dock, is used for occlusion.
// Transform the actual vertex positions and normals to face the camera.
function tower(theme,lod,mid,edge,b){
  const w=new Works()
  addressModel(w,theme,54,0,lod)
  const {pos,norm,idx,finish,tint}=w.g,p=[],n=[]
  for(let i=0;i<pos.length;i+=3){
    p.push(pos[i+2]-mid-b.x,pos[i+1],-pos[i]-edge)
    n.push(norm[i+2],norm[i+1],-norm[i])
  }
  return {pos:p,norm:n,idx,finish,tint}
}

function sight(key,g,b,eye) {
  const a=b.s*Math.min((b.w-.231-2.73)*.31,2.218),c=b.cap-.494
  const obstructions=[]
  let registered=0
  for(let j=0;j<g.idx.length;j+=3){
    const v=g.idx.slice(j,j+3).map(i=>at(g.pos,i))
    if(v.every(p=>Math.abs(p[2]+.082)<.0001&&p[1]>c-.35&&p[1]<c+.35&&
                    p[0]>a-.06&&p[0]<a+1.11))registered++
    if(v.every(p=>p[2]<-.076)||v.every(p=>p[2]>eye[2]))continue
    if(v.every(p=>p[1]>Math.max(eye[1],c+.304))||v.every(p=>p[1]<Math.min(eye[1],c-.304)))continue
    const u=sub(v[1],v[0]),w=sub(v[2],v[0])
    obstructions.push([sub(eye,v[0]),u,w])
  }
  if(!registered)flags.add(key+' missing registered numerals')
  let covered=0
  for(let i=-9;i<=9;i++)for(let j=-3;j<=3;j++){
    const d=sub([a+.107*i,c+.088*j,-.076],eye)
    rays++
    for(const [r,u,w] of obstructions){
      const h=cross(d,w),det=dot(h,u)
      if(Math.abs(det)<1e-9)continue
      const f=dot(r,h)/det
      if(f<0||f>1)continue
      const q=cross(r,u),s=dot(q,d)/det
      if(s<0||s+f>1)continue
      const t=dot(q,w)/det
      if(t>0&&t<1-.00001){covered++;break}
    }
  }
  if(covered)flags.add(key+' obscured '+covered+' from '+fmt(eye))
}

for(const theme of themes)for(const lod of [1,2]){
  const key=theme+'/'+lod
  const w=new Works()
  const {plan,u,v}=address(w,theme,2,lod)
  const back=.284-v,front=v-4.337,span=front-back,mid=.5*(front+back),edge=u-.398
  const d=district(w,theme,lod,5.383,-1)
  const {pier,end,runs,words}=flankBays(plan.name,-1,span)
  if(plan.name!=='Shuttle Loom'||runs[1][0]!=='dock'||words!=='CLOTH')throw Error('Slot changed')
  const x=-span*.5+end+runs[0][1]+pier
  const b=room(d,x,x+runs[1][1],'dock',runs[1][2],-1,words)
  test(key+' Shuttle',b)
  for(const [label,wide,h,side,hand] of [['tight',5.218,5.383,1,1],['tall',10.63,8.23,1,-1],['wide',19.137,7.21,-1,1]]){
    const q=district(new Works(),theme,lod,h,side)
    test(key+' '+label,room(q,0,wide+.564,'dock','',hand,'HEARTH'))
  }

  // Flight 245, ward 4319, i53229. Radians, metres, P1 chart.
  const c=.1127393516,s=.9936245964
  const pose=(x,y,z)=>[s*(x+10512.01)+c*(z+1380.07)-mid-b.x,
    y-772,-c*(x+10512.01)+s*(z+1380.07)-edge]
  const frames=[
    ['apron',pose(-10489.845,785.4,-1280.462),pose(-10483.73,772.03,-1309.96),.911],
    ['walk',[-1.71,1.614,8.531],[0,2.32,-1.908],.746],
    ['brake',[-6.714,1.562,1.711],[-5.51,2.114,-1.729],.964],
    ['curtain',[1.774,1.623,.525],[-1.071,1.459,-2.313],.825],
  ]
  const g=tower(theme,lod,mid,edge,b)
  for(const eye of [frames[0][1],frames[1][1],[-5,1.623,6.7],[3.78,1.621,6.3]])sight(key,g,b,eye)
  if(!sharp||lod===1)continue
  const images=[]
  for(const [name,eye,target,fov] of frames) {
    const input=await plate({g,eye,target,fov,key:name})
    images.push({input,left:width*(images.length%2),top:height*Math.floor(images.length/2)})
  }
  await sharp({create:{width:width*2,height:height*2,channels:3,background:'#282728'}})
    .composite(images).jpeg({quality:95}).toFile('quay-'+theme+'.jpg')
}
console.log({draws,rays,issues:flags.size},[...flags].slice(0,55))
if(flags.size)process.exitCode=1
function at(p,j){return p.slice(j*3,j*3+3)}
async function plate({g,eye,target,fov,key}){
  const ss=2,w=width*ss,h=height*ss,k=h*.5/Math.tan(fov*.5)
  const f=unit(sub(target,eye)),r=unit(cross(Y,f)),up=cross(f,r)
  const z=new Float32Array(w*h),rgb=new Float32Array(w*h*3)
  const visible=new Uint8Array(w*h)
  const vertices=[]
  for(let i=0;i<g.pos.length/3;i++){
    const p=sub(at(g.pos,i),eye)
    vertices.push([-dot(r,p),-dot(up,p),dot(p,f)])
  }
  const sun=unit([-.498,.783,.532])
  for(let i=0;i<g.idx.length;i+=3){
    const j=g.idx[i],m=g.idx[i+1],n=g.idx[i+2]
    const fitted=[j,m,n].every(v=>Math.abs(g.pos[3*v])<7.114&&
      g.pos[3*v+1]>.022&&g.pos[3*v+1]<4.616&&g.pos[3*v+2]>-2.594&&g.pos[3*v+2]<0)
    const triangle=[vertices[j],vertices[m],vertices[n]],near=.12
    if(triangle.every(q=>q[2]<near))continue
    const polygon=[]
    for(let u=0;u<3;u++){
      const a=triangle[u],b=triangle[(u+1)%3]
      if(a[2]>=near)polygon.push(a)
      if((a[2]>=near)!==(b[2]>=near)){
        const t=(near-a[2])/(b[2]-a[2])
        polygon.push(a.map((x,k)=>x+t*(b[k]-x)))
      }
    }
    // Long lintels can extend past the eye. Clip them at the camera
    // instead of dropping a complete building-wide triangle.
    const corners=polygon.map(([x,y,d])=>[w*.5+k*x/d,h*.5+k*y/d,1/d])
    for(let ix=2;ix<corners.length;ix++){
    const a=corners[0],b=corners[ix-1],c=corners[ix]
    const p=sub(b,a),q=sub(c,a),d=p[0]*q[1]-p[1]*q[0]
    if(d<.000001)continue
    const l=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),u=Math.min(w,Math.ceil(Math.max(a[0],b[0],c[0])))
    const t=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),v=Math.min(h,Math.ceil(Math.max(a[1],b[1],c[1])))
    if(l>=u||t>=v)continue
    const colour=[j,m,n].map(x=>{
      const normal=at(g.norm,x)
      const level=g.finish[2*x+1]===70?1.31:.693+.51*Math.max(0,dot(normal,sun))-.158*dot(normal,f)
      return g.tint.slice(x*4,x*4+3).map(y=>255*level*y)
    })
    for(let y=t;y<v;y++)for(let x=l;x<u;x++){
      const rx=x+.5-a[0],ry=y+.5-a[1],i=(rx*q[1]-ry*q[0])/d,j=(p[0]*ry-p[1]*rx)/d
      if(i<0||j<0||i+j>1)continue
      const depth=a[2]+p[2]*i+q[2]*j,index=y*w+x
      if(z[index]>=depth)continue
      z[index]=depth
      visible[index]=fitted?1:0
      for(let k=0;k<3;k++)rgb[3*index+k]=colour[0][k]*(1-i-j)+colour[1][k]*i+colour[2][k]*j
    }
    }
  }
  const pixels=Buffer.alloc(w*h*3,214)
  for(let i=0;i<w*h;i++)if(z[i]){
    let ao=0
    for(const off of [-1,1,-w,w,w+1,w-1,-w+1,-w-1]){
      if(z[i+off]>z[i]+.012*z[i]**2)ao+=.035
      if(z[i+off*8]>z[i]+.079*z[i]**2)ao+=.025
      if(z[i+off*26]>z[i]+.227*z[i]**2)ao+=.022
    }
    for(let k=0;k<3;k++)pixels[i*3+k]=Math.max(0,Math.min(255,Math.round((1-ao)*rgb[3*i+k])))
  }
  const area=visible.reduce((a,b)=>a+b,0)/(ss*ss)
  console.log(key,'visible bay pixels',area)
  if(area<width*height*(key==='apron'?.003:.065))flags.add(key+' obstructed bay '+area)
  return sharp(pixels,{raw:{width:w,height:h,channels:3}}).resize(width,height).png().toBuffer()
}
