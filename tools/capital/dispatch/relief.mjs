// Hosted structural and contact survey. Compare constant-angle silhouettes
// and the low approach from the FIRST AID cameras, on the final drawings.
import {Works,library,root} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'
const {inventory}=await library('../urban/fittings.ts')
const {dot,sub,cross,unit,add,mul}=await library('../vessel/geometry.ts')
const {relief}=await library('civic/relief.ts')
const {setLine}=await library('letterpress/measure.ts')
const themes=(process.env.THEMES||'alpine,ice,badlands').split(',')
const models=[],flags=new Set()
const at=(p,i)=>p.slice(3*i,3*i+3)
const fmt=p=>p.map(v=>+v.toFixed(4)).join(',')
const ref=p=>p.method+'('+fmt(mul(add(p.low,p.high),.5))+')'
let rays=0
function cast(faces,eye,goal) {
  const dir=sub(goal,eye)
  for(const {a,u,v} of faces){
    const h=cross(dir,v),det=dot(h,u)
    if(Math.abs(det)<1e-10)continue
    const f=sub(eye,a),x=dot(f,h)/det
    if(x<0||x>1)continue
    const q=cross(f,u),y=dot(dir,q)/det
    if(y<0||y+x>1)continue
    const t=dot(q,v)/det
    if(t>.00001&&t<.99999)return a
  }
}
for(const theme of themes){
  const piece=inventory(theme).porches.get('aid')
  for(const level of [0,1,2]){
    const tag=theme+'/'+level,fail=x=>flags.add(tag+' '+x)
    const only=new Works(),done=capture(only)
    relief(only,theme,level,'FIRST AID')
    const g=only.g,parts=done()
    const w=new Works()
    if(level)piece.build(w,level===2)
    else piece.far(w)
    const mesh=w.g
    if([piece.width,piece.height,piece.depth].join()!=='7.08,4.54,3.12')fail('plot')
    if(!g.pos.length||![mesh.pos,mesh.norm,mesh.tint,mesh.uv,mesh.finish].every(p=>p.every(Number.isFinite)))fail('buffer')
    if(!g.pos.every((v,i)=>Math.abs(v-mesh.pos[i])<1e-6))fail('not active')
    if(mesh.idx.length<=g.idx.length)fail('missing furniture')
    const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity]
    const faces=[],titles=[]
    let gap=Infinity
    for(let i=0;i<mesh.pos.length;i+=3){
      const p=at(mesh.pos,i/3)
      for(let j=0;j<3;j++){lo[j]=Math.min(lo[j],p[j]);hi[j]=Math.max(hi[j],p[j])}
      if(i<g.pos.length&&p[0]>=-2.33&&p[0]<=2.14&&p[2]>=-1.07)gap=Math.min(gap,p[1])
    }
    if(lo[0]<-3.54001||lo[1]<-.00001||lo[2]<-1.56001||hi[0]>3.54001||hi[1]>4.54001||hi[2]>1.56001)
      fail('extent '+fmt(lo)+' / '+fmt(hi))
    // Emergency telephone with full rear line clearance, beacon pull
    // and chair approach share this rectangle. Include whole solids.
    const hit=parts.filter(p=>p.low[0]<2.14&&p.high[0]>-2.33&&p.high[2]>-1.07)
    for(const p of hit)if(p.low[1]<2.84)fail('clearance '+ref(p))
    for(const over of skins(g,parts))fail('coplanar '+over)
    for(const group of islands(g,parts))fail('loose '+group.length+' '+group.slice(0,5).map(ref).join(' '))
    let k=0
    for(let j=0;j<g.idx.length;j+=3){
      const ids=g.idx.slice(j,j+3),[a,b,c]=ids.map(i=>at(g.pos,i))
      while(parts[k].end<=ids[0])k++
      const u=sub(b,a),v=sub(c,a),n=cross(u,v),area=Math.hypot(...n)
      if(!(area>1e-11)||ids.some(i=>dot(n,at(g.norm,i))>-.61*area))fail('wind '+ref(parts[k]))
      if(g.finish[ids[0]*2+1]===70&&[a,b,c].every(v=>Math.abs(v[2]-1.558)<1e-7))titles.push([a,b,c])
      faces.push({a,u,v})
    }
    const expected=setLine(theme,'FIRST AID',2.978,.296,true).sorts.reduce((n,{form:[,,,lid]})=>n+lid.length/3,0)
    if(titles.length!==expected)fail('cap count '+titles.length+'/'+expected)
    const ahead=faces.filter(({a,u,v})=>a[2]+Math.max(0,u[2],v[2])>1.558001)
    const targets=titles.flatMap(([a,b,c])=>[a,b,c,mul(add(add(a,b),c),1/3)])
    for(const eye of [[0,1.1,4.8],[-2.71,1.55,6.41],[2.89,1.57,7.4],[-.15,1.65,4.79]]){
      for(const target of targets){
        rays++
        const block=cast(ahead,eye,target)
        if(block)fail('sign '+fmt(block))
      }
    }
    for(const [x,y,z] of [[-1.22,1.517,.691],[1.196,.877,.248],[1.196,2.143,.19]])
      for(const dx of [-.73,-.25,0,.25,.73])for(const height of [1.07,1.65]){
        rays++
        const block=cast(faces,[x+dx,height,2.29],[x,y,z])
        if(block)fail('support in service sightline '+fmt(block))
      }
    if(faces.length>[2200,4300,11000][level])fail('structure budget '+faces.length)
    console.log(tag,'structure / installed triangles',faces.length,mesh.idx.length/3,'extent',fmt(lo),fmt(hi),
      'minimum head clearance',gap.toFixed(3),'letters',titles.length)
    models.push({theme,level,mesh,g})
  }
}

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
function common(a,b){
  let hit=0,total=0
  for(let j=0;j<a.length;j++){
    const A=Number.isFinite(a[j]),B=Number.isFinite(b[j])
    if(A||B)total++
    if(A&&B)hit++
  }
  return hit/total
}
for(const [angle,from] of [['front',[0,2.19,11]],['side',[-7.37,2.71,8.79]]]){
  const samples=models.map(m=>({...m,mask:image(m.g,from,[0,2.19,0],1.1,219,151).depth}))
  for(let i=0;i<samples.length;i+=3){
    const near=samples[i+2]
    const match=common(near.mask,samples[i].mask)
    if(!(match>.78))flags.add(near.theme+' '+angle+' handover '+match)
    console.log(near.theme,angle,'far/near overlap',match.toFixed(3))
    for(let j=i+3;j<samples.length;j+=3){
      const other=samples[j+2],same=common(near.mask,other.mask)
      if(!(same<.91))flags.add(near.theme+' '+angle+' repetition '+other.theme+' '+same)
      console.log(near.theme,other.theme,angle,'silhouette in common',same.toFixed(3))
    }
  }
}
if(process.env.SHEET==='1'){
  const {createRequire}=await import('node:module')
  const sharp=createRequire(new URL('station.ts',root))('sharp')
  const W=742,H=490,composite=[]
  const cameras=[
    [[.29,1.65,5.29],[-.787,3.41,1.07],.624],
    [[-5.379,1.558,8.187],[0,2.26,0],1.049],
    [[5.257,4.614,8.114],[0,2.19,0],1.044],
  ]
  for(const [i,{mesh}]of models.filter(m=>m.level===2).entries()){
    for(const [j,args]of cameras.entries()){
      const {data}=image(mesh,...args,W*2,H*2)
      const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
      composite.push({input,left:i*W,top:j*H})
    }
  }
  await sharp({create:{width:themes.length*W,height:H*cameras.length,channels:3,background:'#dedede'}})
    .composite(composite).png().toFile('relief.png')
}
console.log({models:models.length,rays,flags:flags.size})
for(const f of [...flags].slice(0,125))console.log(f)
if(flags.size&&process.env.STRICT!=='0')process.exitCode=1
