// Hosted Node 24. The shader animates a physical annulus on the tender.
// Sample the installed airframe and its actual two source drawings (the
// distant reductions inherit the lighter one). No scene or GPU required.
import {readFileSync} from 'node:fs'
import {registerHooks,stripTypeScriptTypes} from 'node:module'
import {root,library} from '../terrace/load.mjs'
import {islands,tri,contact} from '../infrastructure/contact.mjs'
import {skins} from '../terrace/skins.mjs'
const {add,mul,sub,dot,cross}=await library('../vessel/geometry.ts')
const {finish}=await library('../view/slices.ts')
const {setLine}=await library('letterpress/measure.ts')
const load=file=>readFileSync(new URL(file,root),'utf8')
const entry=new URL('view/liftCraft.ts',root)
const point=(a,i)=>a.slice(i*3,i*3+3)
const txt=p=>p.map(v=>+v.toFixed(5)).join(',')
const average=p=>p.low.map((x,i)=>(x+p.high[i])*.5)
const ref=p=>p.method+'('+txt(average(p))+')'
const flags=new Set(),ranges=[]
let rays=0,components=0,coverage=0,total=0
const fail=(name,error)=>flags.add(name+' '+error)
const shade=load('light/craft.ts')
if(!shade.includes('ring<.655')||!shade.includes('.225*fans[i].z'))fail('shader','fan plane changed')

// Watch just the two production insertions. Mark the complete range of
// each machining operation, including partial rings and outer skin tiles.
globalThis.__rotorCapture=(g,at,r,s,paint)=>{
  const base=g.pos.length/3,start=g.idx.length,parts=[]
  const save={}
  let depth=0
  for(const key of ['turn','pipe','band','loft','box','beam','face','tile','skin','hose']){
    const fn=save[key]=g[key]
    g[key]=function(...args){
      const begin=g.pos.length/3
      depth++
      const result=fn.apply(this,args)
      depth--
      if(!depth&&begin<g.pos.length/3){
        const low=[Infinity,Infinity,Infinity],high=low.map(v=>-v)
        for(let i=begin*3;i<g.pos.length;i++){
          const value=g.pos[i]
          low[i%3]=Math.min(low[i%3],value)
          high[i%3]=Math.max(high[i%3],value)
        }
        parts.push({method:key,start:begin-base,end:g.pos.length/3-base,low,high})
      }
      return result
    }
  }
  paint()
  for(const [key,fn] of Object.entries(save))g[key]=fn
  ranges.push({parts,base,start,last:g.idx.length,end:g.pos.length/3,at,r,s})
}
const hook=registerHooks({load(url,ctx,next){
  if(url!==entry.href)return next(url,ctx)
  const source=load('view/liftCraft.ts')
    .replace(/tenderStage\(g,\s*at,\s*r,\s*s\)/,m=>'globalThis.__rotorCapture(g,at,r,s,()=>'+m+')')
    .replace(/tenderDeck\(g,\s*s\)/,m=>'globalThis.__rotorCapture(g,null,0,0,()=>'+m+')')
  return {format:'module',source:stripTypeScriptTypes(source),shortCircuit:true}
}})
const {liftCraft}=await import(entry)
hook.deregister()

function contacts(g,r,name){
  const {parts,base,start,last,end}=r
  const mesh={pos:g.pos.slice(base*3,end*3),idx:g.idx.slice(start,last).map(x=>x-base)}
  islands(mesh,parts)
  const groups=new Map()
  for(const p of parts){
    let q=p
    while(parts[q.root]!==q)q=parts[q.root]
    if(!groups.has(q))groups.set(q,[])
    groups.get(q).push(p)
  }
  components+=groups.size
  for(const hit of skins(mesh,parts))fail(name,'overlap '+hit)
  // A group can be continuous internally while floating above its host.
  // Locate an actual contact triangle on the surrounding skin or nacelle.
  const waiting=new Set(groups.values())
  const near=(a,b)=>a.low.every((v,j)=>v<=b.high[j]+.00012&&a.high[j]>=b.low[j]-.00012)
  const bounds={low:[0,1,2].map(k=>Math.min(...parts.map(p=>p.low[k]))),
    high:[0,1,2].map(k=>Math.max(...parts.map(p=>p.high[k])))}
  for(let k=0;k<g.idx.length&&waiting.size;k+=3){
    if(k>=start&&k<last)continue
    const other=tri(...g.idx.slice(k,k+3).map(i=>point(g.pos,i)))
    if(!near(bounds,other))continue
    for(const group of waiting)
      if(group.some(p=>near(other,p)&&p.tris.some(face=>contact(face,other))))waiting.delete(group)
  }
  for(const group of waiting)fail(name,'floating '+group.length+' '+group.slice(0,3).map(ref).join(' '))
  return groups.size
}

function verify(g,r,name){
  const {base,end,start,last,at,r:radius,parts}=r
  if(!parts.length||parts.at(-1).end!==end-base)fail(name,'empty or uncaptured hardware')
  let k=0,up=0,down=0,caps=0
  const hot=[],fan=[],guides=[]
  const seen=new Set()
  for(let i=start;i<last;i+=3){
    const ids=g.idx.slice(i,i+3)
    if(!ids.every(j=>j>=base&&j<end))fail(name,'foreign index')
    while(k+1<parts.length&&parts[k].end<=ids[0]-base)k++
    const part=parts[k]
    const pts=ids.map(j=>point(g.pos,j)),norms=ids.map(j=>point(g.norm,j))
    const key=pts.map(p=>p.map(v=>Math.round(v*1e7)).join(',')).sort().join('/')
    if(seen.has(key))fail(name,'duplicate '+ref(part))
    seen.add(key)
    const [a,b,c]=pts,n=cross(sub(b,a),sub(c,a)),area=Math.hypot(...n)
    if(!(area>1e-10))fail(name,'zero area '+ref(part))
    if(!(dot(n,norms.reduce(add))<-.06*area))fail(name,'winding '+ref(part))
    for(const j of ids){
      const m=g.finish[2*j+1]
      if(m>1.5&&m!==8)fail(name,'non-physical stock '+m)
    }
    if(!at){
      if(part.method==='face'&&part.end-part.start===3&&[.26,.113].includes(g.finish[ids[0]*2+1]))caps++
      continue
    }
    const rel=pts.map(p=>mul(sub(p,at),1/radius))
    if(rel.some(([x,h,z])=>Math.abs(h)>.738||Math.hypot(x,z)>.985))fail(name,'out of cowl '+ref(part))
    if(rel.every(q=>Math.abs(q[1]-.225)<1e-7)){
      if(n[1]>=0)fail(name,'upper disc inverted')
      fan.push(rel)
      up+=area/2
    }else if(g.finish[ids[0]*2+1]===8){
      if(n[1]<=0||rel.some(q=>q[1]<-.48))fail(name,'diffuser inverted or exposed')
      hot.push(rel)
      down+=area/2
    }else{
      guides.push(rel)
      if(rel.some(([x,y,z])=>Math.hypot(x,z)>.222&&Math.hypot(x,z)<.623&&Math.abs(y-.225)<.025))
        fail(name,'rotor clearance '+ref(part))
    }
  }
  const cost=(last-start)/3
  const count=contacts(g,r,name)
  if(at){
    const u=up/(Math.PI*radius*radius*(.654**2-.148**2)),d=down/(Math.PI*radius*radius*(.665**2-.108**2))
    if(Math.min(u,d)<.978||Math.max(u,d)>1.00001)fail(name,'disc areas '+[u,d])
    intake(name,fan,hot,guides)
    if(cost>(g.fine?8500:1450))fail(name,'fan triangles '+cost)
  }else{
    if(g.fine){
      const expected=['AZ 04','NO STEP','NO STEP'].flatMap(w=>setLine('flight',w,1,1,true).sorts)
        .reduce((sum,p)=>sum+p.form[3].length/3,0)
      if(caps!==expected)fail(name,'datum letters '+caps+'/'+expected)
    }
    if(cost>(g.fine?18500:2100))fail(name,'hardware triangles '+cost)
  }
  console.log(name,'triangles',cost,'vertices',end-base,'parts',parts.length,'mounted groups',count)
  total+=cost
}

// Sample the rotating and thermal discs along the real axis. Shafts and
// supporting vanes should cast a shadow over part, never the entire disc.
function height([a,b,c],x,z){
  const u=b[0]-a[0],v=b[2]-a[2],p=c[0]-a[0],q=c[2]-a[2]
  const det=u*q-v*p
  if(Math.abs(det)<1e-12)return
  const t=((x-a[0])*q-(z-a[2])*p)/det,w=(u*(z-a[2])-v*(x-a[0]))/det
  if(t>=0&&w>=0&&t+w<=1)return a[1]+t*(b[1]-a[1])+w*(c[1]-a[1])
}
function intake(name,fan,hot,guides){
  let open=0,light=0,n=0,relief=0,arc=0
  // A full chord can cover the sampled disc with all vertices outside it,
  // particularly the long, single-section steering leaves at medium LOD.
  for(const r of [.276,.422,.548])for(let i=0;i<97;i++){
    const a=(i+.262)*2*Math.PI/97,x=r*Math.sin(a),z=r*Math.cos(a)
    if(!fan.some(t=>height(t,x,z)!==undefined)||!hot.some(t=>height(t,x,z)!==undefined))fail(name,'disc gap')
    let high=.225,low=-.406
    for(const tri of guides){
      const h=height(tri,x,z)
      if(h===undefined)continue
      if(h>high)high=h
      if(h<low)low=h
    }
    if(high===.225)open++
    if(low===-.406)light++
    arc=Math.max(arc,high-.225)
    relief=Math.max(relief,-.406-low)
    n++
  }
  const share=[open/n,light/n]
  if(share.some(v=>v<.24||v>.97)||Math.min(arc,relief)<.14)fail(name,'no stage relief '+txt([...share,arc,relief]))
  coverage+=n
  console.log(name,'inlet and diffuser exposure',txt(share),'relief',txt([arc,relief]))
}

function sight(g,tag,deck){
  const a=1.091,n=[Math.sin(a),0,Math.cos(a)],x=[Math.cos(a),0,-Math.sin(a)]
  const targets=[
    [-.239,2.45,.181,.496],[.099,2.489,.112,.591],
  ]
  // Start at the production camera and a close inspection angle. A lens
  // requires an unobstructed central pupil, not a bright point on its bezel.
  for(const eye of [[10.643,3.852,3.474],[1.881,3.747,1.99]]){
    for(const [u,y,r,stock] of targets)for(const [i,j] of [[0,0],[.28,0],[-.28,0],[0,.28],[0,-.28]]){
      const target=add([-2.4,y+j*r,0],add(mul(n,.628+.355*r),mul(x,u+i*r)))
      const ray=sub(target,eye)
      let best=Infinity,hit=-1
      for(let k=0;k<g.idx.length;k+=3){
        const [a,b,c]=g.idx.slice(k,k+3).map(i=>point(g.pos,i))
        if(a[1]<2.34&&b[1]<2.34&&c[1]<2.34)continue
        const l=sub(b,a),h=sub(c,a),q=cross(ray,h),s=sub(eye,a),t=cross(s,l),det=dot(l,q)
        if(Math.abs(det)<1e-13)continue
        const u=dot(s,q)/det,v=dot(ray,t)/det,z=dot(h,t)/det
        if(z>0&&z<best&&u>=-1e-8&&v>=-1e-8&&u+v<=1.00000001){best=z;hit=g.idx[k]}
      }
      rays++
      if(hit<deck.base||hit>=deck.end||g.finish[2*hit+1]!==stock)
        fail(tag,'optical path '+txt(eye)+' '+txt([u,i,j])+' hits '+(hit>=0?txt(point(g.pos,hit)):'nothing'))
    }
  }
}

for(const fine of [false,true]){
  ranges.length=0
  const g=finish(liftCraft('tender',0,fine))
  const name=fine?'near':'medium'
  if(![g.pos,g.norm,g.finish,g.uv,g.tint].every(a=>a.every(Number.isFinite)))fail(name,'nonfinite buffers')
  const deck=ranges.find(r=>!r.at)
  if(ranges.length!==5||!deck)throw Error('Tender hooks not installed')
  for(const r of ranges)verify(g,r,name+'/'+(r.at?txt(r.at):'bearing'))
  sight(g,name,deck)
  console.log(name,'installed tender',g.idx.length/3,'triangles')
}
for(const role of ['lighter','ferry']){
  ranges.length=0
  finish(liftCraft(role,0,false))
  if(ranges.length)fail(role,'tender hardware leaked into other classes')
}
delete globalThis.__rotorCapture
console.log({rays,coverage,components,total,issues:flags.size})
for(const item of [...flags].slice(0,130))console.log(item)
if(flags.size&&process.env.STRICT!=='0')process.exitCode=1
