// Hosted Node. THEMES=ice node tools/capital/dispatch/diningTrade.mjs
// Isolate only the inserts and their actual receiving faces. The access
// test also visits the signed commons editions rather than guessed lots.
import {Works,library} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {islands} from '../infrastructure/contact.mjs'
import {skins} from '../terrace/skins.mjs'
const {workshop,front}=await library('shops/joinery.ts')
const {presswork}=await library('shops/bench.ts')
const {menu}=await library('shops/wake/identity.ts')
const {district,room}=await library('../urban/estates/returns.ts')
const common=await library('../urban/commons/district.ts')
const {concession,courtyardDining}=await library('merchants/diningSides.ts')
const {marketReturn}=await library('merchants/diningDirectory.ts')
const {trade}=await library('merchants/diningTrades.ts')
const {diningTrade}=await library('merchants/diningPlan.ts')
const {sub,dot,cross,Y}=await library('../vessel/geometry.ts')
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
  jobs++;tris+=(g.idx.length-start)/3
  const code=key.split(' ')[1]
  kinds.set(code,(kinds.get(code)??0)+1)
  if(issues.size){
    failed++
    if(failed<18)console.log(key,issues.size+' flags',JSON.stringify([...issues].slice(0,13)))
  }
}
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
for(const theme of themes){
  for(const fine of [false,true]){
    sample(theme+' Wake '+fine,w=>{
      const s=workshop(w,theme,fine)
      if(theme==='alpine')s.g.box(s.m.frame,[0,0,-.056],[.211,.657,.097],.021)
      if(theme==='ice')s.g.box(s.m.frame,[0,.937,-.105],[.113,1.662,.169],.024)
      if(theme==='badlands')presswork(s,s.m.frame,[0,0,-.09],front,.243,.624,.216,.071,.014)
      return s
    },(_,s)=>menu(s,[0,0,0]),([x,y,z])=>abs(x)>.267||abs(y)>.433||z<-.061||z>.18?'station limits':'')
  }
  for(const hand of [-1,1])for(const key of ['BINDERY','FITTINGS','COFFEE','FLOWERS','LINEN','WATER','CIDER']){
    const d=theme==='badlands'?4.016:3.154,l=hypot(.531,d),width=min(1.737,l*.482)
    const n=[-hand*d/l,0,.531/l],u=[n[2],0,-n[0]]
    sample(theme+' jamb '+hand+' '+key,w=>{
      const b=room(district(w,theme,2,6,hand),-6,6,'market',key,hand)
      w.g.box(b.d.p.frame,n.map((v,k)=>k===1?1.531:-v*.069),[width,1.591,.138],0,[u,Y,n])
      return b
    },(_,b)=>marketReturn(b,[0,0,0],n,width),p=>
      abs(dot(u,p))>width*.5+.002||p[1]<.73||p[1]>2.332||dot(n,p)>.148?'cabinet limits':'')
  }
  for(const lod of [1,2])for(const span of [2.275,3.411,5.192,6.358,8.72])for(const key of ['COFFEE','JUICE','']){
    const hand=key?1:-1
    sample(theme+' counter '+span+' '+key+' '+lod,w=>{
      const m=span*.5+5.117*.5+.531
      const b=room(district(w,theme,lod,6,hand),-m,m,'market',key,hand,'ASSEMBLY')
      const u=trade(b)
      if(!diningTrade(u.name))throw Error('tenant resolution '+u.name)
      w.g.box(b.d.p.frame,[0,b.sill*.5,b.z*.5],[m*2,b.sill,-b.z])
      return b
    },(_,b)=>concession(b,b.x+b.s*2.368,span,trade(b).name),([x,y,z],b)=>
      abs(x-b.x-b.s*2.368)>span*.5+.004||z>-.106||z<b.z-.06||y>b.cap?'lease':'')
  }
  for(let e=0;e<4;e++)for(let role=0;role<8;role++)for(const lod of [1,2]){
    const base=common.district(new Works(),theme,role,lod,e)
    for(const [i,row] of base.plan.houses.entries()){
      const owner=common.house(base,row,i)
      if(owner.lo!==0||!diningTrade(owner.name))continue
      const side=common.wall(owner,owner.street)
      if(!side.shop||side.sin&&side.cos)continue
      const z=-min(side.w*.466/max(side.a0,side.b0,.5),base.ice?2.189:base.dry?3.465:2.924)
      const a=-side.w+max(1.593,-z*side.a0),c=side.w-max(1.593,-z*side.b0)
      const width=c-a,q=(a+c)*.5,sill=.032+i*.004
      const count=max(2,Math.ceil(width/4.141)),posts=[]
      for(let j=0;j<=count;j++){
        const x=a+.228+j*(width-.456)/count
        if(abs(x-q)>=3.377)posts.push(x)
      }
      sample(theme+' courtyard '+owner.name+' '+role+' '+e+' '+lod,w=>{
        const host=common.district(w,theme,role,lod,e)
        w.g.box(host.p.frame,[q,sill*.5,z*.5],[width,sill,-z])
        w.g.box(host.p.frame,[q,1.732,z-.039],[width,3.464,.078])
        return common.wall(common.house(host,row,i),owner.street)
      },(_,b)=>courtyardDining(b,z,sill,width,q,posts),([x,y,d])=>
        abs(x-q)<3.37?'door':posts.some(u=>abs(x-u)<.224)?'post':
        x<a||x>c||d>0||d<z-.061||y>owner.streetHead-.56?'bay':'')
    }
  }
}
console.log({jobs,kinds:Object.fromEntries(kinds),tris,failed})
if(failed||!kinds.get('courtyard'))process.exitCode=1
