// Hosted only, Node 24. Run from the actual address and roof dispatcher.
// Keep both bearing planes and the plant mesh identical around the new B1 hall.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {registerHooks,stripTypeScriptTypes} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'

const file=new URL('citykit/crowns/pierhead.ts',root).href
const hook=registerHooks({load(url,ctx,next){
  if(url!==file)return next(url,ctx)
  const src=readFileSync(new URL(url),'utf8')
  const source=src.replace('export function pierhead(', 'function issue(')+
    '\nexport function pierhead(b){return globalThis.traceHall(b,issue)}\n'
  return {format:'module',source:stripTypeScriptTypes(source),shortCircuit:true}
}})
const {drawStreet}=await library('../view/streetModels.ts')
const {gallery}=await library('../urban/citadels/shop.ts')
const {tile}=await library('../port/kit.ts')
const {sub,dot,cross,unit}=await library('../vessel/geometry.ts')
hook.deregister()
let legacy=false,structure
globalThis.traceHall=(b,draw)=>{
  const {t}=b
  const first=t.pos.length/3,begin=t.idx.length
  if(!legacy)draw(b)
  else gallery(b,0,-59,154,34,414,b.h-2,b.shell,tile.ribbon)
  structure={first,begin,last:t.pos.length/3,end:t.idx.length}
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
  assert.equal(f,51)
  const poses=[[0,[-117,481,247],[-8,424,-41],.759],
    [1,[184,446,-322],[6,426,-68],.742],[2,[-35,427,39],[-26,431,-39],.815]]
  for(const [row,eye,aim,focus] of poses){
    const {data}=image(t,eye,aim,focus,2*W,2*H)
    const input=await sharp(data,{raw:{width:2*W,height:2*H,channels:3}}).resize(W,H).png().toBuffer()
    tiles.push({input,left:(W+gap)*col,top:(H+gap)*row})
  }
}
// Measure visible occupied depth at 2 m intervals independent of paint,
// atlas, triangulation, or hidden parts. Comparisons must survive LOD0.
function depth(t,axis,l,r,lo,hi,floor) {
  const alt=axis===1?2:1,w=Math.ceil((r-l)/2),h=Math.ceil((hi-lo)/2)
  const mesh=new Float32Array(w*h).fill(floor),xyz=t.pos
  for(let i=0;i<t.idx.length;i+=3) {
    const a=t.idx[i]*3,b=t.idx[i+1]*3,c=t.idx[i+2]*3
    if(Math.max(xyz[a+axis],xyz[b+axis],xyz[c+axis])<=floor)continue
    const left=Math.max(0,Math.floor((Math.min(xyz[a],xyz[b],xyz[c])-l)/2))
    const right=Math.min(w-1,Math.floor((Math.max(xyz[a],xyz[b],xyz[c])-l)/2))
    const low=Math.max(0,Math.floor((Math.min(xyz[a+alt],xyz[b+alt],xyz[c+alt])-lo)/2))
    const high=Math.min(h-1,Math.floor((Math.max(xyz[a+alt],xyz[b+alt],xyz[c+alt])-lo)/2))
    if(low>high||left>right)continue
    const ux=xyz[b]-xyz[a],uy=xyz[b+alt]-xyz[a+alt],vx=xyz[c]-xyz[a],vy=xyz[c+alt]-xyz[a+alt]
    const den=ux*vy-uy*vx
    if(Math.abs(den)<1e-9)continue
    for(let j=low;j<=high;j++)for(let k=left;k<=right;k++) {
      const x=l+1+2*k-xyz[a],y=lo+1+2*j-xyz[a+alt],s=(x*vy-y*vx)/den,q=(y*ux-x*uy)/den
      if(s< -1e-7||q< -1e-7||s+q>1.0000001)continue
      const v=xyz[a+axis]*(1-s-q)+xyz[b+axis]*s+xyz[c+axis]*q
      mesh[k+w*j]=Math.max(mesh[k+w*j],v)
    }
  }
  return mesh
}
const regions={face:[2,-145,145,418,448,-68],return:[2,-145,145,418,448,-68]}
const themes=['alpine','ice','badlands'],scans=new Map()
let flags=0,checks=0
for (const [col,theme] of themes.entries())for(const family of [51])for(const level of [0,1,2]) {
  const spec={family,theme,level,variant:0},prev=new Works(),obj=new Works()
  legacy=true;drawStreet(prev,spec)
  const orig=structure
  const done=capture(obj),t=obj.g
  legacy=false;structure=undefined;drawStreet(obj,spec)
  const parts=done(),issues=new Set()
  if(level===2)await snapshot(t,family,col)
  const {first,last,begin,end}=structure
  assert.equal(first,orig.first)
  assert.equal(begin,orig.begin)
  for(const [key,n] of [['pos',3],['norm',3],['finish',2],['uv',2],['tint',4]]){
    assert.deepEqual(t[key].slice(0,first*n),prev.g[key].slice(0,first*n))
    assert.deepEqual(t[key].slice(last*n),prev.g[key].slice(orig.last*n))
  }
  assert.deepEqual(t.idx.slice(0,begin),prev.g.idx.slice(0,begin))
  assert.deepEqual(t.idx.slice(end).map(i=>i-last),prev.g.idx.slice(orig.end).map(i=>i-orig.last))
  assert.deepEqual(obj.lamps.filter(l=>l.at[1]>450),prev.lamps.filter(l=>l.at[1]>450))
  assert.ok(obj.lamps.length<=prev.lamps.length+2)
  const kit=parts.filter(p=>p.start>=first&&p.end<=last)
  assert.ok(kit.length)
  for(const p of kit)p.method='@'+p.method
  const floor=theme==='alpine'?[[-136,136,416.95,420.114,-30.715,-28.311]]:
    theme==='ice'?[[14,36,416.95,420.114,-91.904,-90.069]]:[]
  if(theme==='ice'&&!(obj.heated??[]).some(([a,b])=>a>=first&&b<=last))issues.add('unheated walk')
  for(let i=first;i<last;i++) {
    const [x,y,z]=point(t.pos,i)
    if(!Number.isFinite(x+y+z+t.uv[2*i]+t.uv[2*i+1])||Math.abs(Math.hypot(...point(t.norm,i))-1)>.0001)issues.add('invalid normal or UV')
    if(Math.abs(x)>154.00001||Math.abs(z+59)>34.00001||y<413.99999||y>452.00001)issues.add('bounds '+[x,y,z])
  }
  for(let j=begin,k=0;j<end;j+=3){
    const tri=t.idx.slice(j,j+3),p=tri.map(i=>point(t.pos,i)),[a,b,c]=p
    while(k+1<kit.length&&kit[k].end<=tri[0])k++
    const n=cross(sub(b,a),sub(c,a)),d=Math.hypot(...n)
    if(!(d>1e-11)||tri.some(i=>!(dot(n,point(t.norm,i))<-.5*d)))issues.add('winding '+who(kit[k]))
    for(const box of floor)if(clip(p,box))issues.add('access '+who(kit[k]))
  }
  for(const h of skins(t,parts))if(h.includes('@')||h.includes('#'))issues.add(h)
  for(const group of islands(t,parts)){
    const row=group.filter(p=>p.method.startsWith('@'))
    if(row.length)issues.add('detached '+row.length+' '+row.slice(0,3).map(who).join(' '))
  }
  for(const [name,params] of Object.entries(regions)) {
    const key=level+'/'+name
    if(!scans.has(key))scans.set(key,[])
    // Reverse the transverse coordinate about the gallery centre for the return.
    const mesh=name==='return'?{idx:t.idx,pos:t.pos.map((n,j)=>j%3===2?-118-n:n)}:t
    scans.get(key).push(depth(mesh,...params))
  }
  const extra=(t.idx.length-prev.g.idx.length)/3
  if(extra>[720,2350,4300][level])issues.add('budget')
  console.log(theme,family,level,'total',t.idx.length/3,'former hall',(orig.end-orig.begin)/3,
    'proposed',(end-begin)/3,'change',extra,'flags',issues.size)
  for(const issue of [...issues].slice(0,18))console.log('  '+issue)
  flags+=issues.size;checks++
}
for(const [key,fields] of scans){
  const percentages=[]
  for(const [i,j] of [[0,1],[0,2],[1,2]]) {
    const a=fields[i],b=fields[j]
    let diff=0
    for(let k=0;k<a.length;k++)if(Math.abs(a[k]-b[k])>1.8)diff++
    percentages.push(+(100*diff/a.length).toFixed(2))
  }
  console.log(key,'delta >1.8 m (% Range/Frost, Range/Copper, Frost/Copper)',percentages.join('/'))
  if(Math.min(...percentages)<12)flags++
}
assert.equal(tiles.length,9)
const create={width:3*W+2*gap,height:3*H+2*gap,channels:3,background:'#20272d'}
await sharp({create}).composite(tiles).jpeg({quality:94,chromaSubsampling:'4:4:4'}).toFile(process.argv[2]??'pierhead.jpg')
console.log('Rows B1 crane outlook, rear lift return, service approach. Columns Range, Frost, Copper.')
console.log({checks,flags})
assert.equal(flags,0)
