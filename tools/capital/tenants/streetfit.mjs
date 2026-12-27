// Isolate each mounted campaign and compare the live inventory mesh with
// its signed seat. Use only complete host models, never a scene or canvas.
import { Works, library } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { islands } from '../infrastructure/contact.mjs'
import { skins } from '../terrace/skins.mjs'
const { inventory } = await library('../urban/fittings.ts')
const { streetPosters } = await library('tenants/streets.ts')
const { dot, cross, sub } = await library('../vessel/geometry.ts')
// name, normal (1 +X, -1 -X, 3 +Z, -3 -Z), centre, printed size,
// edge allowance, minimum usable outside depth before leaving stock.
const sites=[
 ['pavilion TOOL HIRE',3,3.4,3.23,-1.24,1.091,1.84,.024,.72],
 ['shopfront-chain-house',3,1.661,3.056,1.8635,.861,.241,.027,.148,'alpine'],
 ['shopfront-chain-house',3,-1.238,.615,1.6845,.874,.2,.03,.138,'ice'],
 ['shopfront-chain-house',3,1.282,3.171,2.0035,.907,.184,.034,.131,'badlands'],
 ['shopfront-wire-bench',3,-1.083,.505,.3605,.391,.118,.018,.093,'badlands'],
 ['shopfront-gasket-exchange',3,.684,.254,.36,.509,.096,.018,.103,'ice'],
 ['shopfront-lamp-works',3,.02,.572,-.0065,.477,.159,.02,.137,'alpine'],
 ['shelter 2',-3,2.833,1.367,-.947,3.14,1.55,.06,.12],
 ['shelter 1',-3,-4.02,1.39,-1.0165,4.44,1.99,.06,.12],
 ['shelter 0',-3,1.59,1.519,-.979,2.58,1.42,.06,.12],
 ['shelter 3',-3,-.39,1.437,-1.067,4.74,2.02,.06,.12],
 ['shelter 2',3,3.821,1.379,-.879,1.135,1.54,.06,.12],
 ['pavilion BATHS',1,2.07,1.82,-.803,1.38,2.02,.055,.12],
 ['pavilion STEAM PRESS',1,4.886,1.952,.152,1.81,2.59,.055,.12],
 ['pavilion BROTH',-3,0,4.177,-1.369,3.78,.817,.055,.12],
 ['pavilion STEAM PRESS',-3,0,3.703,-1.579,6.723,.693,.055,.12],
 ['pavilion BATHS',-3,0,4.177,-2.004,3.531,.817,.055,.12],
 ['shopfront-leaf-press',-3,.739,1.47,-1.8905,2.951,1.631,.045,.085],
 ['shopfront-ember-flatbread',-3,-.739,1.47,-1.7155,2.524,1.639,.045,.085],
 ['shopfront-grain-mill',-3,-.683,1.47,-1.7755,2.823,1.742,.045,.085],
 ['shopfront-stitch-loft',-3,.711,1.47,-1.9625,2.628,1.681,.045,.085],
 ['shopfront-bond-store',-3,-.717,1.47,-2.2785,2.967,1.739,.045,.085],
 ['shopfront-survey-yard',-3,.749,1.47,-2.1045,2.964,1.844,.045,.085],
 ['shopfront-shard-kiln',-3,.757,1.47,-2.2105,2.942,1.765,.045,.085],
]
function cutto(p,axis,s,b) {
 const r=[]
 for(let i=0;i<p.length;i++){
  const a=p[i],z=p[(i+1)%p.length],A=a[axis]*s-b,Z=z[axis]*s-b
  if(A<=0)r.push(a)
  if((A>0)!==(Z>0))r.push(a.map((v,j)=>v+(z[j]-v)*A/(A-Z)))
 }
 return r
}
const [match='.',climates='alpine,ice,badlands',levels='0,1,2']=process.argv.slice(2)
const scheduled=sites.filter(([id])=>/^(shelter |pavilion (BATHS|STEAM PRESS|BROTH)|shopfront-(leaf-press|ember-flatbread|grain-mill|stitch-loft|survey-yard|shard-kiln))/.test(id))
const names=new Set(scheduled.map(a=>a[0]).filter(k=>new RegExp(match).test(k)))
const fmt=x=>+x.toFixed(5),same=(a,b)=>Math.abs(a-b)<1e-6
const tagged=g=>g.flats.filter(([at,count])=>count===4&&g.content().uv[at*2+1]<=-40).map(([at])=>at)
const mountedRows=new Map()
let uvCorners=0,connected=0
let issues=0,draws=0,runs=0,least=1,spare=1,rows=new Set(),cost=[0,0,0]
for(const theme of climates.split(',')){
 const inventoryDraw=inventory(theme)
 for(const id of names){
  const item=inventoryDraw.shelters.find(q=>q.id===id)??inventoryDraw.entries.get(id)
  if(!item){console.log('unavailable',theme,id);continue}
  const slots=scheduled.filter(q=>q[0]===id)
  for(const lod of levels.split(',').map(Number)){
   if(!lod&&!item.far)continue
   const host=new Works(),solo=new Works(),read=capture(solo)
   const g=host.g,t=solo.g
   const fail=(...p)=>{issues++;console.log(theme,id,lod,...p)}
   if(lod)item.build(host,lod===2)
   else item.far(host)
   streetPosters(solo,theme,id,lod)
   const pieces=read(),a=tagged(g),b=tagged(t)
   if(!a.length||a.length!==b.length){fail('missing panes',a,b);continue}
   const offset=a[0]-b[0],end=offset+t.pos.length/3
   if(!t.pos.every((v,i)=>same(v,g.pos[i+3*offset])))fail('stale body')
   const collisions=skins(t,pieces)
   if(collisions.length)fail('coplanar',collisions.slice(0,4))
   // The isolated hardware never touches y=0. One connected triangle
   // assembly must account for every registered image plus its backing.
   const groups=islands(t,pieces).length+1
   if(groups!==slots.length)fail('attachment',groups,slots.length)
   connected+=groups
   const uv=t.content().uv,installed=g.content().uv
   const pt=i=>t.pos.slice(i*3,i*3+3)
   for(let i=0;i<t.idx.length;i+=3){
    const [x,y,z]=t.idx.slice(i,i+3).map(pt)
    const axis=cross(sub(y,x),sub(z,x))
    if(!(dot(axis,t.norm.slice(t.idx[i]*3,t.idx[i]*3+3))<0))fail('triangle',i/3)
   }
   cost[lod]=Math.max(cost[lod],t.idx.length/3)
   for(const [,n,x,y,z,width,height,bezel,dmax] of slots){
    const sign=Math.sign(n),d=Math.abs(n)-1,u=d?sign:-sign,centre=[x,y,z]
    const screen=b.filter(i=>same(t.norm[3*i+d],sign))
    const project=(g,i)=>[u*(g.pos[3*i+2-d]-centre[2-d]),g.pos[3*i+1]-y,sign*(g.pos[3*i+d]-centre[d])]
    let area=0,low=Infinity,high=-Infinity
    const aspect=width/height
    if(screen.length!==(aspect>6.3?2:1))fail('strip count',screen.length)
    for(const [strip,i] of screen.entries()){
      const p=project(t,i),q=project(t,i+2)
      const row=Math.floor((-uv[2*i+1]-40)*12)
      const key=[theme,id,n].join('/')
      if(row<0||row>=12||mountedRows.has(key)&&mountedRows.get(key)!==row)fail('campaign drift',key,row)
      mountedRows.set(key,row);rows.add(row)
      const [sx,sy,sw,sh,portrait]=aspect<1.11?[584,8,336,240,true]:aspect>3.32?[1544,8+104*strip,496,88]:[8,8,560,240]
      for(let j=0;j<4;j++){
        const r=+(j===1||j===2),v=+(j>=2),p=(i+offset+j)*2
        const x=-(installed[p]+1.06)*2048/.4,y=(-installed[p+1]-40)*3072-256*row
        if(!same(x,sx+sw*(portrait?v:r))||!same(y,sy+sh*(portrait?1-r:v)))fail('atlas',i,j,x,y)
        uvCorners++
      }
      if(!same(p[1],height/2)||!same(q[1],-height/2)||p[2]<.05||q[2]>.081||p[0]>q[0])fail('orientation',i,p,q)
      area+=(q[0]-p[0])*(p[1]-q[1])
      low=Math.min(low,p[0]);high=Math.max(high,q[0])
    }
    if(!same(area,width*height)||!same(low,-width/2)||!same(high,width/2))fail('coverage',area,low,high)
    const bite=id.startsWith('shopfront-') ? .014 : .019
    let frame=0,contact=0,peak=-Infinity
    for(let j=0;j<t.pos.length/3;j++){
      const p=project(t,j)
      if(p[2]<-bite-.00001)continue
      frame++
      if(Math.abs(p[0])>width/2+bezel+.00001||Math.abs(p[1])>height/2+bezel+.00001||p[2]>dmax+.00001){
        fail('outside signed area',p);break
      }
      if(Math.abs(t.pos[3*j])>item.width/2+.00001||Math.abs(t.pos[3*j+2])>item.depth/2+.00001||t.pos[3*j+1]>item.height+.00001||t.pos[3*j+1]<0){
        fail('outside asset',pt(j));break
      }
    }
    if(!frame)fail('no frame')
    for(let j=0;j<g.idx.length;j+=3){
     const k=g.idx[j]
     if(k>=offset&&k<end)continue
     let p=[project(g,k),project(g,g.idx[j+1]),project(g,g.idx[j+2])]
     if(Math.max(p[0][2],p[1][2],p[2][2])< -bite)continue
     for(const s of [-1,1]){
      p=cutto(p,0,s,width/2)
      p=cutto(p,1,s,height/2)
     }
     if(p.length<3)continue
     for(const q of p)peak=Math.max(peak,q[2])
     if(g.norm[3*k+d]*sign<.88)continue
     p=cutto(p,2,-1,bite)
     for(let k=2;k<p.length;k++)contact+=Math.abs(cross(sub(p[k-1],p[0]),sub(p[k],p[0]))[2])/2
    }
    const support=contact/(width*height)
    const available=(id.startsWith('shopfront-') ? .049 : .074)-peak
    least=Math.min(least,support);spare=Math.min(spare,available)
    if(support<.9||available<.003)fail('fit',n,fmt(support),'gap',fmt(available))
    runs++
   }
   draws++
  }
 }
}
console.log({draws,runs,connected,uvCorners,campaigns:rows.size,maxTris:cost,minSupport:fmt(least),clear:fmt(spare),issues})
if(issues)process.exitCode=1

