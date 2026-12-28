// Hosted only, Node 24. Run from the actual address and roof dispatcher.
// Trace actual civic labels and compare installed front and plan relief.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {registerHooks,stripTypeScriptTypes} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'

const procs=new Map([['executive','watchDesk'],['headworks','barrageMark']].map(
  ([f,s])=>[new URL('citykit/crowns/'+f+'.ts',root).href,s]))
const hook=registerHooks({load(url,ctx,next){
  if(!procs.has(url))return next(url,ctx)
  const k=procs.get(url),src=readFileSync(new URL(url),'utf8')
  const mark=src.replace('  code(b,','  globalThis.plateInk(code,b,')
  assert.notEqual(mark,src)
  const source=mark.replace('export function '+k+'(', 'function issue(')+
    '\nexport function '+k+'(b){return globalThis.traceDesk(b,issue)}\n'
  return {format:'module',source:stripTypeScriptTypes(source),shortCircuit:true}
}})
const {drawStreet}=await library('../view/streetModels.ts')
const {loggia}=await library('../urban/citadels/plant.ts')
const {code}=await library('../urban/citadels/shop.ts')
const {tile}=await library('../port/kit.ts')
const {sub,dot,cross,unit}=await library('../vessel/geometry.ts')
hook.deregister()
let legacy=false,structure,ink
globalThis.plateInk=(draw,b,...args)=>{
  const {t}=b
  const first=t.pos.length/3,begin=t.idx.length
  draw(b,...args)
  ink={first,begin,last:t.pos.length/3,end:t.idx.length,args}
}
globalThis.traceDesk=(b,draw)=>{
  const {t}=b
  const first=t.pos.length/3,begin=t.idx.length
  if(!legacy)draw(b)
  else if(b.id===0){
    loggia(b,-18,533,-12,147,37,1,tile.glazing)
    globalThis.plateInk(code,b,'CA',-34,583,-18.946,13.33,b.light)
  }else globalThis.plateInk(code,b,'A2',-55,246.44,-8.951,2.23,b.glow)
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
  const poses=f===46?[[0,[-175,612,172],[-28,548,-9],.891]]:
    [[1,[209,301,196],[108,223,-13],.747],[2,[-309,283,82],[-204,230,-17],.894]]
  for(const [row,eye,aim,focus] of poses){
    const {data}=image(t,eye,aim,focus,2*W,2*H)
    const input=await sharp(data,{raw:{width:2*W,height:2*H,channels:3}}).resize(W,H).png().toBuffer()
    tiles.push({input,left:(W+gap)*col,top:(H+gap)*row})
  }
}
// Occlusion uses every triangle of the actual drawing, tested double-sided.
// The plate is intentionally relieved from its backing. Check all glyph
// centroids have hard contact behind and a free segment to each approach.
function hit(p,d,[a,u,v]){
  const q=cross(d,v),det=dot(u,q)
  if(Math.abs(det)<1e-11)return Infinity
  const s=sub(p,a),x=dot(s,q)/det
  if(x< -1e-7||x>1.0000001)return Infinity
  const w=cross(s,u),y=dot(d,w)/det
  if(y< -1e-7||x+y>1.0000001)return Infinity
  const t=dot(v,w)/det
  return t>1e-7?t:Infinity
}
function sight(t,mark,f) {
  const {begin,end,args:[name,x,y,z,h]}=mark
  const eyes=f===46?[[-387,895,435],[387,895,435],[-377,689,233],[302,689,233],[-17,679,115],[-23,930,189]]:
    [[-207,486,442],[216,486,442],[-182,315,194],[69,315,194],[-69,289,108],[-49,387,78]]
  assert.equal(name,f===46?'CA':'A2')
  const faces=[],backs=[],front=[]
  for(let i=0;i<t.idx.length;i+=3) {
    const a=point(t.pos,t.idx[i]),b=point(t.pos,t.idx[i+1]),c=point(t.pos,t.idx[i+2])
    if(i>=begin&&i<end){
      const p=a.map((q,k)=>(q+b[k]+c[k])/3)
      assert.ok(Math.abs(p[2]-z)<1e-6&&Math.abs(p[0]-x)<h&&Math.abs(p[1]-y)<h)
      faces.push(p)
      continue
    }
    if(Math.max(a[1],b[1],c[1])<y-h)continue
    const min=Math.min(a[2],b[2],c[2]),max=Math.max(a[2],b[2],c[2])
    if(max<z-.55)continue
    const tri=[a,sub(b,a),sub(c,a)]
    if(min<z&&Math.min(a[1],b[1],c[1])<=y+h)backs.push(tri)
    if(max>z)front.push(tri)
  }
  assert.ok(faces.length>2)
  let detached=0
  for (const p of faces) {
    let closest=Infinity
    for (const tri of backs)closest=Math.min(closest,hit(p,[0,0,-1],tri))
    if(closest>.4||closest<.09)detached++
  }
  const blocked=eyes.map(eye=>faces.filter(p=>{
    const d=sub(eye,p)
    return front.some(tri=>hit(p,d,tri)<.999999)
  }).length)
  return {count:faces.length,detached,blocked}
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
const regions={
  46:{face:[2,-138,78,508,588,-14],shoulder:[1,-166,-118,-102,-16,474],apron:[1,-124,66,-11,15,474]},
  48:{face:[2,-198,198,196,262,-78],forebay:[1,-191,191,-3,37,195],drive:[1,99,197,-73,-5,195],
    west:[1,-241,-199,-59,29,221],east:[1,199,241,-59,29,221]}
}
const themes=['alpine','ice','badlands'],scans=new Map()
let flags=0,checks=0,oldOcclusion=0
for (const [col,theme] of themes.entries())for(const family of [46,48])for(const level of [0,1,2]) {
  const spec={family,theme,level,variant:0},prev=new Works(),obj=new Works()
  legacy=true;ink=undefined;drawStreet(prev,spec)
  const old=sight(prev.g,ink,family)
  oldOcclusion+=old.blocked.reduce((v,n)=>v+n,0)
  const done=capture(obj),t=obj.g
  legacy=false;structure=ink=undefined;drawStreet(obj,spec)
  const parts=done(),issues=new Set(),proof=sight(t,ink,family)
  if(proof.detached||proof.blocked.some(n=>n>0))issues.add('plate')
  if(level===2)await snapshot(t,family,col)
  const low=family===46?473.82:243,high=family===46?592:250
  const width=family===46?222:244,depthLimit=family===46?142:98
  const {first,last,begin,end}=structure
  const kit=parts.filter(p=>p.start>=first&&p.end<=last)
  assert.ok(kit.length)
  for(const p of kit)p.method=(p.start>=ink.first&&p.end<=ink.last?'#':'@')+p.method
  for(let i=first;i<last;i++) {
    const [x,y,z]=point(t.pos,i)
    if(!Number.isFinite(x+y+z+t.uv[2*i]+t.uv[2*i+1])||Math.abs(Math.hypot(...point(t.norm,i))-1)>.0001)issues.add('invalid normal or UV')
    if(Math.abs(x)>width||Math.abs(z)>depthLimit||y<low||y>high)issues.add('bounds '+[x,y,z])
  }
  for(let j=begin,k=0;j<end;j+=3){
    const tri=t.idx.slice(j,j+3),p=tri.map(i=>point(t.pos,i)),[a,b,c]=p
    while(k+1<kit.length&&kit[k].end<=tri[0])k++
    const n=cross(sub(b,a),sub(c,a)),d=Math.hypot(...n)
    if(!(d>1e-11)||tri.some(i=>!(dot(n,point(t.norm,i))<-.5*d)))issues.add('winding '+who(kit[k]))
    if(family===46&&theme==='alpine'&&clip(p,[-111,49,511.19,514.23,5.112,7.903]))issues.add('access '+who(kit[k]))
  }
  for(const h of skins(t,parts))if(h.includes('@')||h.includes('#'))issues.add(h)
  for(const group of islands(t,parts)){
    const row=group.filter(p=>p.method.startsWith('@'))
    if(row.length)issues.add('detached '+row.length+' '+row.slice(0,3).map(who).join(' '))
  }
  for(const [name,params] of Object.entries(regions[family])) {
    const key=family+'/'+level+'/'+name
    if(!scans.has(key))scans.set(key,[])
    scans.get(key).push(depth(t,...params))
  }
  const extra=(t.idx.length-prev.g.idx.length)/3
  if(extra>[1400,3100,6200][level])issues.add('budget')
  console.log(theme,family,level,'total',t.idx.length/3,'wall change',extra,'ink',proof.count,'backing',proof.detached,
    'old blocked',old.blocked.join('/'),'now',proof.blocked.join('/'),'flags',issues.size)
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
assert.ok(oldOcclusion>0,'expected to reproduce obstructed CA tag')
assert.equal(tiles.length,9)
const create={width:3*W+2*gap,height:3*H+2*gap,channels:3,background:'#20272d'}
await sharp({create}).composite(tiles).jpeg({quality:94,chromaSubsampling:'4:4:4'}).toFile(process.argv[2]??'ridge.jpg')
console.log('Rows CA lookout, A2 intake, A2 west end. Columns Range, Frost, Copper.')
console.log({checks,flags})
assert.equal(flags,0)
