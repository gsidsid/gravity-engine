// Hosted only. THEMES=alpine node tools/capital/dispatch/dining.mjs
// Door sweep, view into the installed room, signed glazing and fitted work.
import {Works,library} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'
const {clients,estateIndex,firstAddition,familyLimit}=await library('../urban/estates/ledger.ts')
const {housing,frontage,shopfront}=await library('../urban/estates/front.ts')
const {diningRoom,diningGlass,hasDining}=await library('merchants/diningPlan.ts')
const {roomDrawing}=await library('merchants/diningStreet.ts')
const {bench}=await library('tenants/workbench.ts')
const {packLights}=await library('tenants/returnsFilm.ts')
const {cross,sub,dot}=await library('../vessel/geometry.ts')
const {min,max,abs,hypot}=Math
const at=(a,i)=>a.slice(i*3,i*3+3)
const fmt=a=>a.map(x=>+x.toFixed(4)).join(',')
const ref=p=>p.method+'('+fmt(p.low.map((v,i)=>(v+p.high[i])*.5))+')'
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
let jobs=0,flagged=0,rooms=0,rays=0,sheets=0,metal=0
function structure(p,theme,lod,issues){
  const w=new Works(),end=capture(w),g=w.g
  roomDrawing(bench(w,theme,lod,[0,0,0],[0,0,1]),p)
  const cuts=end()
  if(!g.pos.length||![g.pos,g.norm,g.tint,g.finish].every(a=>a.every(Number.isFinite)))issues.add('invalid buffer')
  const overlaps=skins(g,cuts)
  for(const t of overlaps.slice(0,18))issues.add('overlap '+t)
  for(const a of islands(g,cuts))issues.add('unseated '+a.length+' '+a.slice(0,3).map(ref).join(' '))
  let j=0,warm=0
  for(let i=0;i<g.idx.length;i+=3){
    const ids=g.idx.slice(i,i+3),[a,b,c]=ids.map(k=>at(g.pos,k))
    const n=cross(sub(b,a),sub(c,a)),area=hypot(...n)
    while(j<cuts.length-1&&cuts[j].end<=ids[0])j++
    if(!(area>1e-12)||ids.some(k=>dot(n,at(g.norm,k))>-.42*area))issues.add('winding '+ref(cuts[j]))
    if(g.finish[ids[0]*2+1]===70)warm++
    for(const [x,y,z] of [a,b,c]){
      if(x*p.side<p.start-.119||x*p.side>p.end+.119||y<-.001||y>6.02||z<-.061||z>2.85){
        issues.add('outside lease '+ref(cuts[j]))
        break
      }
    }
  }
  if(!warm)issues.add('dark counter')
  metal+=g.idx.length/3
  return g.idx.length/3
}
function installed(p,theme,lod,issues){
  const w=new Works()
  if(clients[p.index].use===0)housing(w,theme,p.index,lod)
  else if(lod===2)frontage(w,theme,p.index)
  else shopfront(w,theme,p.index)
  const {pos,idx}=w.g,tri=[]
  const door=p.door,outer=p.outer
  const swept=(lo,hi,test)=>lo.every((v,i)=>v<test[i+3]&&hi[i]>test[i])
  const entry=[door-.55,.063,.842,door+.55,2.16,p.depth+.174]
  const aisle=[door-.28,.063,.844,p.end-.24,1.92,1.429]
  let stops=0
  for(let i=0;i<idx.length;i+=3){
    const pts=[]
    for(let j=i;j<i+3;j++){
      const k=idx[j]*3
      pts.push([pos[k]*p.side,pos[k+1],pos[k+2]-p.front])
    }
    const [a,b,c]=pts
    const lo=a.map((v,i)=>min(v,b[i],c[i])),hi=a.map((v,i)=>max(v,b[i],c[i]))
    if(hi[0]<p.start||lo[0]>p.end||hi[1]<.04||lo[1]>3||hi[2]<-.091)continue
    if(swept(lo,hi,entry)||swept(lo,hi,aisle)){
      if(stops++<3)issues.add((swept(lo,hi,entry)?'entry':'aisle')+' blocked '+fmt(lo)+'...'+fmt(hi))
    }
    const u=sub(b,a),v=sub(c,a),det=u[0]*v[1]-u[1]*v[0]
    if(abs(det)>1e-10)tri.push({a,u,v,det,lo,hi})
  }
  function behind(x,y){
    let z=-Infinity
    for(const t of tri){
      if(x<t.lo[0]||x>t.hi[0]||y<t.lo[1]||y>t.hi[1]||t.hi[2]<=z)continue
      const {a,u,v,det}=t,dx=x-a[0],dy=y-a[1]
      const r=(dx*v[1]-dy*v[0])/det,s=(u[0]*dy-u[1]*dx)/det
      if(r>=0&&s>=0&&r+s<=1)z=max(z,a[2]+r*u[2]+s*v[2])
    }
    rays++
    return p.depth-z
  }
  const sight=[]
  for(const m of p.panes){
    if(m.x<outer)continue
    const samples=[]
    for(let i=0;i<7;i++)for(let j=0;j<9;j++)
      samples.push(behind(m.x+m.width*(i-3)*.127,.923+.138*j))
    const thru=samples.filter(v=>v>1.55&&v<p.depth+.15).length
    if(!thru||samples.filter(v=>v<.036).length>4)issues.add('screened dining room '+fmt([m.x,min(...samples),max(...samples),thru]))
    sight.push(thru)
  }
  if(behind(door,1.65)<p.depth-.84)issues.add('door closed at eye level')
  const hot=[]
  for(let j=0;j<9;j++)hot.push(behind(p.galley+(j-4)*.216,1.512))
  if(!hot.some(d=>d>1.55&&d<p.depth-.22))issues.add('kitchen hidden '+fmt(hot))
  return sight
}
function sign(theme,f,k,issues){
  const index=estateIndex(f)
  const stakes=new Float32Array(32)
  stakes.set([.6,0,-.8,0,0,1,0,0,.8,0,.6,0,2017,437,4031,1],16)
  const a=[],expected=[]
  diningGlass({set:(panel,x,y,z,c,s)=>a.push({panel,x,y,z,c,s})},stakes,1,theme,f,k)
  for(const side of [-1,1]){
    if(k===1&&((side===1&&f===35)||(side===-1&&f===37)))continue
    const p=diningRoom(theme,index,side)
    if(!p)continue
    for(const m of p.panes)expected.push({m,p})
  }
  if(a.length!==expected.length){issues.add('frame count '+a.length+' expected '+expected.length);return}
  if(!a.length)return
  const {p,axis,uv,spec,index:idx}=packLights(a,a.length,theme)
  if(idx.length!==a.length*6)issues.add('glass index count')
  for(let j=0;j<a.length;j++){
    const {m,p:b}=expected[j]
    if(m.panel!==a[j].panel)issues.add('collector recreated registration')
    for(let l=0;l<4;l++){
      const o=j*12+l*3
      const x=p[o]-2017,z=p[o+2]-4031,y=p[o+1]-437
      const u=b.side*m.x+(l===0||l===3?-.5:.5)*m.width
      if(abs(.6*x-.8*z-u)>.00032||abs(.8*x+.6*z-b.front-b.depth)>.00032||
        abs(y-(l<2?m.bottom:m.top))>.00005||abs(.8*axis[o]+.6*axis[o+2]-1)>.000001||
        abs(uv[o+1]-(l<2?0:m.top-m.bottom))>.000002||spec[16*j+4*l+3]!==5*Number(!!m.panel.reed))
        issues.add('glass registration f'+f+' #'+j+' vertex '+l)
    }
    sheets++
  }
}
for(const theme of themes){
  for(let f=16;f<familyLimit;f++){
    if(f>=46&&f<firstAddition)continue
    const index=estateIndex(f),notes=new Set()
    sign(theme,f,0,notes)
    if(f===35||f===37)sign(theme,f,1,notes)
    for(const side of [-1,1]){
      const p=diningRoom(theme,index,side)
      if(!p){
        if(hasDining(index,side))notes.add('food lease omitted '+f+' '+side)
        continue
      }
      rooms++
      if(p.outer-p.inner<1.4||p.seats.length<1)notes.add('insufficient entry or covers')
      for(const lod of [1,2]){
        const issues=new Set()
        const tri=structure(p,theme,lod,issues)
        const sight=installed(p,theme,lod,issues)
        console.log(theme,f,side,p.word,lod,tri+' triangles',sight.join('/')+' of 63 kitchen rays per bay',issues.size+' issues')
        if(issues.size){console.log([...issues].slice(0,22));flagged++}
        jobs++
      }
    }
    if(notes.size){console.log(theme,f,[...notes].slice(0,24));flagged++}
  }
}
console.log({rooms,jobs,flagged,rays,sheets,metal})
if(!rooms||flagged)process.exitCode=1
