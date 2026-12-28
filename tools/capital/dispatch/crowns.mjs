// Hosted only, Node 24. Run from the actual address and roof dispatcher.
// Capture the original two factory banks and their replacements separately.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {registerHooks,stripTypeScriptTypes} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'
const procs=new Map([['exchange','exchangeRoof'],['slip','slipRoof'],['barrage','dryCrest'],['weirs','regionalCrest']].map(
  ([f,s])=>[new URL('citykit/crowns/'+f+'.ts',root).href,s]))
const hook=registerHooks({load(url,ctx,next){
  if(!procs.has(url))return next(url,ctx)
  const k=procs.get(url),src=readFileSync(new URL(url),'utf8')
  const source=src.replace('export function '+k+'(', 'function issue(')+
    '\nexport function '+k+'(b){return globalThis.traceRoof(b,issue)}\n'
  return {format:'module',source:stripTypeScriptTypes(source),shortCircuit:true}
}})
const {drawStreet}=await library('../view/streetModels.ts')
const {plant}=await library('../urban/citadels/plant.ts')
const {gallery}=await library('../urban/citadels/shop.ts')
const {tile}=await library('../port/kit.ts')
const {socket}=await library('products/survey.ts')
const {sub,dot,cross,unit}=await library('../vessel/geometry.ts')
hook.deregister()
let original=false,block=null
globalThis.traceRoof=(b,draw)=>{
  const {t}=b
  const first=t.pos.length/3,begin=t.idx.length
  if(original){
    if(b.id===0){plant(b,133,474,26,5);plant(b,-76,504,78,4)}
    if(b.id===2){
      if(!b.dry){
        for(const side of [-1,1])gallery(b,side*220,-16,19,44,221,241,b.shell,tile.ribbon)
        gallery(b,-55,-42,98,32,248,262,b.shell,tile.transit)
      }
      plant(b,142,195,-56,6)
    }
    if(b.id===5){plant(b,87,348,27,7);plant(b,-93,348,27,6)}
  }else draw(b)
  block={first,begin,last:t.pos.length/3,end:t.idx.length}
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
async function snapshot(t,f,col){
  const poses=f===46?[[0,[-387,895,435],[-9,494,4],1.105]]:
    f===51?[[1,[-333,761,414],[0,377,0],1.047]]:
    [[2,[-207,486,442],[0,204,0],.879]]
  for(const [row,eye,aim,focus] of poses){
    const {data}=image(t,eye,aim,focus,2*W,2*H)
    const input=await sharp(data,{raw:{width:2*W,height:2*H,channels:3}}).resize(W,H).png().toBuffer()
    tiles.push({input,left:(W+gap)*col,top:(H+gap)*row})
  }
}
const floors={
  46:[222,142,594,[-31,592,-63,83],[[91,171,474,36.62],[-136,64,504,83]]],
  48:[244,98,264,[-55,262,-42,97.29],[[-182,182,195,4.18]]],
  51:[209,116,454,[0,452,-59,153.29],[[-136,136,348,56.18]]],
}
const variants=new Map()
let checks=0,flags=0
for(const [col,theme] of ['alpine','ice','badlands'].entries())
for(const f of [46,51,48])
for(const level of [0,1,2]){
  const [u,v,h,[cx,cy,cz,w],paths]=floors[f]
  const src={theme,family:f,variant:0,level}
  const old=new Works()
  block=null;original=true
  drawStreet(old,src)
  const before=block?(block.end-block.begin)/3:0
  const output=new Works(),t=output.g,done=capture(output)
  block=null;original=false
  drawStreet(output,src)
  const parts=done(),issues=new Set()
  assert.equal(!!block,true,'programme dispatch '+theme+'/'+f+'/'+level)
  const bill=t.idx.length/3
  if(level===2)await snapshot(t,f,col)
  const {first,last,begin,end}=block
  const {pos,idx,norm}=t
  const lot=[0,0,u,v,0,h,1,0,f,0]
  const [left,right,z]=socket(lot,theme)
  const routes=[...paths,[cx-w+9,cx+w-9,cy,cz+4.52]].map(([l,r,y,q])=>[l,r,y+.245,y+3.923,q-1.422,q+1.422])
  const keep=[left,right].map(x=>[x-1.289,x+1.289,h-1.745,h+.05,z-1.289,z+1.289])
  const lamps=output.lamps.filter(v=>Math.abs(v.at[1]-(h-.39))<.001)
  for(const x of [left,right])if(!lamps.some(l=>Math.hypot(l.at[0]-x,l.at[2]-z)<1e-6))issues.add('lost beacon')
  const low=[Infinity,Infinity,Infinity],high=low.map(x=>-x),inks=new Set()
  const row=parts.filter(p=>p.start>=first&&p.end<=last)
  assert.ok(row.length&&idx.slice(begin,end).every(x=>x>=first&&x<last))
  for(const p of row)p.method='@'+p.method
  let broad=0
  const profile=new Uint8Array(32)
  for(let i=first;i<last;i++){
    const v=point(pos,i)
    for(let j=0;j<3;j++){low[j]=Math.min(low[j],v[j]);high[j]=Math.max(high[j],v[j])}
    inks.add(t.finish[i*2+1])
    if(!Number.isFinite(v[0]+v[1]+v[2]+t.uv[2*i]+t.uv[2*i+1])||
      Math.abs(Math.hypot(...point(norm,i))-1)>.0001)issues.add('normal or UV')
    if(v[1]<h-5){
      const k=Math.floor(16+15.999*v[0]/u)
      profile[k]=Math.max(profile[k],Math.round(v[1]-h+155))
    }
  }
  for(let j=begin,k=0;j<end;j+=3){
    const tri=idx.slice(j,j+3),points=tri.map(i=>point(pos,i)),[a,b,c]=points
    while(k+1<row.length&&row[k].end<=tri[0])k++
    const n=cross(sub(b,a),sub(c,a)),d=Math.hypot(...n)
    if(!(d>1e-11)||tri.some(i=>!(dot(n,point(norm,i))<-.5*d)))issues.add('winding '+who(row[k]))
    if(n[1]<-.99*d)broad=Math.max(broad,d*.5)
    for(const box of keep)if(clip(points,box))issues.add('projector aperture '+who(row[k]))
    for(const box of routes)if(clip(points,box))issues.add('service path '+who(row[k]))
  }
  const key=f+'/'+level
  if(!variants.has(key))variants.set(key,new Set())
  variants.get(key).add(String(profile))
  if(low[0]<-u||low[2]<-v||high[0]>u||high[2]>v||low[1]<0||high[1]>h-.32)issues.add('envelope')
  if(inks.size<4)issues.add('material separation')
  for(const hit of skins(t,parts))if(hit.includes('@'))issues.add(hit)
  // Include the host building in the narrow phase. A separated crown
  // machine does not pass simply because its own pieces touch each other.
  for(const group of islands(t,parts)){
    const extra=group.filter(q=>q.method.startsWith('@'))
    if(extra.length)issues.add('detached '+extra.length+' '+extra.slice(0,3).map(who).join(' '))
  }
  const cost=(end-begin)/3
  if(theme==='ice'){
    const warm=(output.heated??[]).filter(([a,b])=>a>=first&&b<=last)
    if(warm.length<(f===46?(level?4:3):2))issues.add('cold maintenance path')
  }
  if(cost>[2350,6500,15500][level])issues.add('budget')
  if(output.lamps.length>old.lamps.length+3)issues.add('lighting')
  console.log(theme,f,level,'total',old.g.idx.length/3,'->',bill,'roof',before,'->',cost,'broad',
    Math.round(broad),'peak',high[1].toFixed(2),'new lights',output.lamps.length-old.lamps.length,'flags',issues.size)
  for(const issue of [...issues].slice(0,22))console.log('  '+issue)
  checks++
  flags+=issues.size
}
for(const [key,set] of variants)if(set.size!==3){
  console.log(key,'missing district silhouette');flags++
}
const create={width:3*W+2*gap,height:3*H+2*gap,channels:3,background:'#20272d'}
await sharp({create}).composite(tiles).jpeg({quality:94,chromaSubsampling:'4:4:4'}).toFile(process.argv[2]??'crowns.jpg')
console.log('Rows CA exchange, B1 slip, A2 barrage. Columns Range, Frost, Copper.')
console.log({checks,flags})
assert.equal(flags,0)
