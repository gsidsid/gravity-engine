import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {registerHooks,stripTypeScriptTypes} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'

const proc=new URL('citykit/crowns/quayside.ts',root).href
const hook=registerHooks({load(url,ctx,next){
  if(url!==proc)return next(url,ctx)
  let src=readFileSync(new URL(url),'utf8')
  for(const k of ['clamp','loading','cutoff','distribution']){
    const prior='export function '+k+'('
    assert.ok(src.includes(prior))
    src=src.replace(prior,'function draw_'+k+'(')
      +'\nexport function '+k+'(...args){return globalThis.quayTrace("'+k+'",draw_'+k+',args)}\n'
  }
  return {format:'module',source:stripTypeScriptTypes(src),shortCircuit:true}
}})
const {drawStreet}=await library('../view/streetModels.ts')
const {gasket,edge}=await library('../urban/citadels/shop.ts')
const {sub,dot,cross,unit}=await library('../vessel/geometry.ts')
hook.deregister()
let before=true, sequence=[]
globalThis.quayTrace=(k,draw,args)=>{
  const [{t},x]=args
  if(before){
    if(k==='clamp'){
      t.beam(gasket, [x, 205.26, 35], [x, 205.26, 63], 0.71, 0.957)
      t.beam(edge, [x, 205.68, 35.218], [x, 205.68, 62.782], 0.153, 0.616)
    }
    return
  }
  const first=t.pos.length/3,begin=t.idx.length
  draw(...args)
  sequence.push({k,args:args.slice(1),first,begin,last:t.pos.length/3,end:t.idx.length})
}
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


const W=644,H=386,tiles=[],gap=5
const floors={46:[222,142,594],48:[244,98,264],51:[209,116,454]}
async function snapshot(t,f,col){
  const poses=[]
  if(f===46){
    poses.push([0,[-33,98,84],[2,105,-1],.589])
    if(col===0)poses.push([2,[-166,4.21,155],[-171,8,129],.705])
  }
  if(f===51){
    const x=[-148.09,-74.03,148.09][col]
    const k=[-1,-1,1][col]
    poses.push([1,[x-11*k,4.372,149],[x+6*k,9,102],.816])
    if(col===1)poses.push([2,[69,220,102],[31,200,49],1.194])
  }
  if(f===48&&col===2)poses.push([2,[95,2.94,92],[92.2,2.17,84],1.368])
  for(const [row,eye,aim,focus] of poses){
    const {data}=image(t,eye,aim,focus,2*W,2*H)
    const input=await sharp(data,{raw:{width:2*W,height:2*H,channels:3}}).resize(W,H).png().toBuffer()
    tiles.push({input,left:(W+gap)*col,top:(H+gap)*row})
  }
}
// Derive top-face height from actual loft triangles at the clamp centre.
// Inspect both edges of the real gasket, including shear across X.
function skinY(t,stop,x,z) {
  let best=-Infinity
  for(let j=0;j<stop;j+=3){
    const a=point(t.pos,t.idx[j]),b=point(t.pos,t.idx[j+1]),c=point(t.pos,t.idx[j+2])
    if(x<Math.min(a[0],b[0],c[0])||x>Math.max(a[0],b[0],c[0])||z<Math.min(a[2],b[2],c[2])||z>Math.max(a[2],b[2],c[2]))continue
    const d=sub(b,a),e=sub(c,a),det=d[0]*e[2]-d[2]*e[0]
    if(Math.abs(det)<1e-11)continue
    const s=((x-a[0])*e[2]-(z-a[2])*e[0])/det,q=((z-a[2])*d[0]-(x-a[0])*d[2])/det
    if(s<-1e-6||q<-1e-6||s+q>1.000001)continue
    const v=a[1]+s*d[1]+q*e[1]
    if(v<208)best=Math.max(best,v)
  }
  return best
}
let checks=0,flags=0
for(const [col,theme] of ['alpine','ice','badlands'].entries())
for(const f of [46,51,48])
for(const level of [0,1,2]){
  const src={theme,family:f,variant:0,level}
  const original=new Works()
  before=true
  drawStreet(original,src)
  const w=new Works(),t=w.g,done=capture(w),[u,v,h]=floors[f]
  before=false
  sequence=[]
  drawStreet(w,src)
  const parts=done(),issues=new Set()
  const counts=['clamp','loading','cutoff','distribution'].map(name=>sequence.filter(row=>row.k===name).length)
  assert.deepEqual(counts,[f===51&&level===2?16:0,!level?0:f===46?1:f===51?3:0,
    f===48&&theme==='badlands'&&level?2:0,f===46&&level?1:0])
  const delta=(t.idx.length-original.g.idx.length)/3
  if(!sequence.length){
    assert.equal(delta,0)
    assert.deepEqual(w.lamps,original.lamps)
    assert.deepEqual(t.pos,original.g.pos)
    continue
  }
  // The sheet index moves when a preceding section receives hardware.
  // Compare the real surveyed panes and their installed vertex positions.
  const sheets=o=>o.faces.map(({at,id,p,normal})=>[id,p,normal,o.g.pos.slice(3*at,3*at+12)])
  assert.deepEqual(sheets(w),sheets(original))
  if(level===2)await snapshot(t,f,col)
  const {pos,idx,norm}=t
  let maxGap=0,maxResidual=0,off=0
  for(const {k,args,first,last,begin,end} of sequence){
    const owned=parts.filter(p=>p.start>=first&&p.end<=last)
    assert.ok(owned.length&&idx.slice(begin,end).every(i=>i>=first&&i<last))
    for(const p of owned)p.method='@'+k+' '+p.method
    const [x,z,tall]=args
    if(k==='clamp'){
      assert.equal(owned.length,2)
      const [foot,clip]=owned
      const top=skinY(t,sequence.find(q=>q.k==='clamp').begin,x,49)
      if(top<204.905)off++
      maxGap=Math.max(maxGap,204.905-top)
      for(const p of [foot,clip])for(const cut of [p.low[0],p.high[0]]){
        let low=Infinity
        for(let j=p.start;j<p.end;j++)if(Math.abs(pos[j*3]-cut)<1e-7)low=Math.min(low,pos[j*3+1])
        const datum=skinY(t,sequence.find(q=>q.k==='clamp').begin,cut,49)
        const e=Math.abs(low-(datum+(p===foot?-.095:.6035)))
        maxResidual=Math.max(e,maxResidual)
        if(!(e<1e-5))issues.add('gasket fit '+x+' at '+cut+' error '+e)
      }
    }
    if(k==='loading'&&theme==='ice'&&!w.heated?.some(([a,b])=>a>=first&&b<=last))issues.add('no heated sill')
    const keep=k==='loading'?[[x-14.29,x+14.29,.181,tall-.27,z+.78,z+14],
      [x-2.452,x+2.452,tall+.723,tall+1.889,z+3.635,z+4.45]]:
      k==='distribution'?[[-64,64,105.75,109.34,8.135,11.51],[-78,78,119,143,26.41,45.59]]:
      k==='cutoff'?[[x-40,x+40,3.371,16.38,z,z+3.61]]:[]
    for(let j=first;j<last;j++){
      const [a,b,c]=point(pos,j)
      if(!Number.isFinite(a+b+c+t.uv[2*j]+t.uv[2*j+1])||Math.abs(Math.hypot(...point(norm,j))-1)>.0001)issues.add('normal or UV')
      if(Math.abs(a)>u||Math.abs(c)>v||b<0||b>h)issues.add('envelope')
    }
    for(let j=begin,p=0;j<end;j+=3){
      const tri=idx.slice(j,j+3),points=tri.map(i=>point(pos,i)),[a,b,c]=points
      while(p+1<owned.length&&owned[p].end<=tri[0])p++
      const n=cross(sub(b,a),sub(c,a)),d=Math.hypot(...n)
      if(!(d>1e-11)||tri.some(i=>!(dot(n,point(norm,i))<-.5*d)))issues.add('winding '+who(owned[p]))
      for(const box of keep)if(clip(points,box))issues.add('clearance '+who(owned[p]))
    }
  }
  if(counts[0])assert.equal(off,5)
  for(const hit of skins(t,parts))if(hit.includes('@'))issues.add(hit)
  for(const group of islands(t,parts)){
    const extra=group.filter(q=>q.method.startsWith('@'))
    if(extra.length)issues.add('detached '+extra.length+' '+extra.slice(0,4).map(who).join(' '))
  }
  if(delta>[0,4200,7400][level])issues.add('budget')
  if(w.lamps.length>original.lamps.length+3)issues.add('lighting')
  console.log(theme,f,level,'cost',original.g.idx.length/3,'->',t.idx.length/3,'(+',delta,')','parts',counts.join('/'),
    ...(counts[0]?['old loose',off,'peak gap',maxGap.toFixed(4),'fit residual',maxResidual.toExponential(2)]:[]),'flags',issues.size)
  for(const issue of [...issues].slice(0,25))console.log(' ',issue)
  checks++
  flags+=issues.size
}
const create={width:3*W+2*gap,height:3*H+2*gap,channels:3,background:'#20272d'}
assert.equal(tiles.length,9)
await sharp({create}).composite(tiles).jpeg({quality:94,chromaSubsampling:'4:4:4'}).toFile(process.argv[2]??'quayside.jpg')
console.log('Top CA switching gallery. Middle B1 hose, inspection, supply bays. Bottom CA receiving, B1 clamps, Copper A2 manifold.')
console.log({checks,flags})
assert.equal(checks,14)
assert.equal(flags,0)
