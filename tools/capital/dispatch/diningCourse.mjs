// Hosted Node. THEMES=alpine node tools/capital/dispatch/diningCourse.mjs
// Project the physical cookline against an installed rear wall. Compare
// depth only; tint changes must not count as a different machine.
import assert from 'node:assert/strict'
import {Works,library} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {islands} from '../infrastructure/contact.mjs'
import {skins} from '../terrace/skins.mjs'
const {bench}=await library('tenants/workbench.ts')
const {kitchen,cuisine,equipment}=await library('merchants/diningKitchen.ts')
const {diningRoom}=await library('merchants/diningPlan.ts')
const {businesses}=await library('merchants/diningLeases.ts')
const {floor,pendant,steel}=await library('merchants/diningRoom.ts')
const levels=new Map()
const {sub,dot,cross}=await library('../vessel/geometry.ts')
const {abs,hypot,min,max}=Math
const round=p=>p.map(x=>+x.toFixed(5))
const point=(v,i)=>v.slice(i*3,i*3+3)
const ref=a=>a.method+'('+round(a.low.map((v,i)=>(v+a.high[i])*.5)).join(',')+')'
let jobs=0,failed=0,tris=0
const kinds=new Map()
function sample(key,seat,draw,check){
  const w=new Works(),g=w.g,stop=capture(w),t=seat(w)
  const start=g.idx.length
  draw(w,t)
  const parts=stop(),issues=new Set()
  if(g.idx.length<=start||![g.pos,g.norm,g.finish,g.tint].every(a=>a.every(Number.isFinite)))issues.add('absent or bad mesh')
  let k=0
  for(let j=start;j<g.idx.length;j+=3){
    const ii=g.idx.slice(j,j+3),a=point(g.pos,ii[0]),b=point(g.pos,ii[1]),c=point(g.pos,ii[2])
    const n=cross(sub(b,a),sub(c,a)),m=hypot(...n)
    while(k<parts.length-1&&parts[k].end<=ii[0])k++
    if(!(m>1e-13)||ii.some(q=>dot(n,point(g.norm,q))>-.42*m))issues.add('winding '+ref(parts[k]))
    const bad=check(a,t)||check(b,t)||check(c,t)
    if(bad)issues.add(bad+' '+ref(parts[k]))
  }
  for(const s of skins(g,parts))issues.add('plane '+s)
  for(const a of islands(g,parts))issues.add('loose '+a.length+' '+a.slice(0,2).map(ref).join(' '))
  const signature=relief(g,start)
  const signatures=levels.get(key.split(' ')[2])??[]
  signatures.push([key.split(' ')[1],signature])
  levels.set(key.split(' ')[2],signatures)
  jobs++;tris+=(g.idx.length-start)/3
  const code=key.split(' ')[1]
  kinds.set(code,(kinds.get(code)??0)+1)
  if(issues.size){
    failed++
    if(failed<18)console.log(key,issues.size+' flags',JSON.stringify([...issues].slice(0,13)))
  }
}

const pairs=[
  ['TEA','tea'],['CAFE','espresso'],['BAKERY','oven'],['BROTH','cauldron'],
  ['POTS','stockpot'],['DINER','griddle'],['BISTRO','saute'],
]
function relief(g,start){
  const width=54,height=42
  const depth=new Int32Array(width*height)
  const px=x=>x*22+width*.5,py=y=>(y-.935)*24
  for(let i=start;i<g.idx.length;i+=3){
    const [a,b,c]=g.idx.slice(i,i+3).map(k=>point(g.pos,k))
    if(min(a[2],b[2],c[2])>.86)continue
    const u=sub(b,a),v=sub(c,a),det=u[0]*v[1]-u[1]*v[0]
    if(abs(det)<1e-9)continue
    const left=max(0,Math.ceil(px(min(a[0],b[0],c[0]))))
    const right=min(width-1,Math.floor(px(max(a[0],b[0],c[0]))))
    const bottom=max(0,Math.ceil(py(min(a[1],b[1],c[1]))))
    const top=min(height-1,Math.floor(py(max(a[1],b[1],c[1]))))
    for(let y=bottom;y<=top;y++)for(let x=left;x<=right;x++){
      const dx=(x-width*.5)/22-a[0],dy=y/24+.935-a[1]
      const p=(dx*v[1]-dy*v[0])/det,q=(u[0]*dy-u[1]*dx)/det
      if(p<0||q<0||p+q>1)continue
      const k=y*width+x
      depth[k]=max(depth[k],Math.round(1000*(a[2]+p*u[2]+q*v[2])))
    }
  }
  return depth
}
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  levels.clear()
  const leases=new Map()
  for(let index=0;index<businesses.length;index++)for(const side of [-1,1]){
    const p=diningRoom(theme,index,side)
    if(!p)continue
    const scheme=cuisine(theme,p.word)
    assert.equal(scheme,p.scheme,p.word+' culinary lease drift')
    const assignment=equipment(scheme,p.word)
    assert(pairs.some(([,line])=>line===assignment))
    const names=leases.get(assignment)??new Set()
    names.add(p.word)
    leases.set(assignment,names)
  }
  assert(leases.size>=5,'poor actual culinary coverage')
  for(const [word,expected] of pairs)for(const lod of [0,1,2]){
    const scheme=cuisine(theme,word)
    assert.equal(equipment(scheme,word),expected,theme+'/'+word)
    sample(theme+' '+expected+' '+lod,w=>{
      const b=bench(w,theme,lod,[0,0,0],[0,0,1])
      floor(b,0,2.813,2.492,3.183,steel)
      return b
    },(_,b)=>{
      kitchen(b,0,scheme,3.183,2.506,word)
      pendant(b,0,2.044,1.849,3.183,scheme)
    },([x,y,z])=>abs(x)>1.285||y<-.001||y>3.211?'extent':z>.826&&z<1.455?'aisle':'')
  }
  const difference=[]
  for(const [lod,list] of levels){
    let minimum=1
    for(let i=0;i<list.length;i++)for(let j=0;j<i;j++){
      const [a,p]=list[i],[b,q]=list[j]
      let d=0
      for(let k=0;k<p.length;k++)if(abs(p[k]-q[k])>=57)d++
      minimum=min(minimum,d/p.length)
      if(d/p.length<.085){failed++;console.log(theme,lod,a,b,d+'/'+p.length,'same visible equipment')}
    }
    difference.push([lod,+minimum.toFixed(4)])
  }
  console.log(theme,JSON.stringify(Object.fromEntries([...leases].map(([k,n])=>[k,[...n]]))),difference)
}
console.log({jobs,tris,failed})
assert.equal(failed,0)
