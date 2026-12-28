// Node 24, against the actual buildingWorks material wrapper. No GPU.
import {Works,library} from '../terrace/load.mjs'
import {readFileSync,writeFileSync} from 'node:fs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'
const {address}=await library('../urban/fronts/site.ts')
const {buildingWorks}=await library('fabric/surfaces.ts')
const {arcade}=await library('fitout/supports.ts')
const {shopJamb,threshold}=await library('fitout/supportsStore.ts')
const {entryReader,kickPlate}=await library('fitout/supportsWear.ts')
const {nameCase}=await library('fitout/supportsCase.ts')
const {setLine,standardOf}=await library('letterpress/measure.ts')
const {district,jamb}=await library('../urban/estates/returns.ts')
const {clients,firstAddition,familyLimit}=await library('../urban/estates/ledger.ts')
const {drawing}=await library('../urban/estates/drawing.ts')
const {estatePier}=await library('fitout/supportsEstate.ts')
const {arcade:pier}=await library('stackskin/arcade.ts')
const {address:stack}=await library('../urban/stacks/frame.ts')
const {stackBays,flankBays}=await library('../urban/promenade/openings.ts')
const {address:lotAt,building}=await library('../urban/chart.ts')
const {streetPlan}=await library('projectors/plan.ts')
const {passage}=await library('../urban/fronts/passage.ts')
const {sub,dot,cross}=await library('../vessel/geometry.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const levels=process.env.DETAIL??'012'
const flags=new Set(),cost=new Map()
const issues=new Map()
// Attribute exactly one copy to the prototype and count its placements below.
// Original signed bill before this pass, at chambers.tip. A box has 12
// triangles. Two, three and four clipped stations use 28, 44 and 60.
function charge(theme,f,d,w,previous,copies=1){
  const key=theme+'/'+f+'/'+d,r=issues.get(key)??{old:0,fresh:0}
  r.old+=previous*copies
  r.fresh+=w.g.idx.length/3*copies
  issues.set(key,r)
}
const xyz=p=>p.map(v=>+v.toFixed(4)).join(',')
const ref=p=>p.method+'('+xyz(p.low.map((v,i)=>(v+p.high[i])*.5))+')'
const at=(a,i)=>a.slice(3*i,3*i+3)
let count=0,through=0,faces=0
function clips(path,box){
  for(const [i,[min,max]] of box.entries())for(const sign of [1,-1]){
    const out=[],edge=sign===1?min:max
    for(let r=0;r<path.length;r++){
      const p=path[r],q=path[(r+1)%path.length],x=sign*(p[i]-edge),y=sign*(q[i]-edge)
      if(x>=0)out.push(p)
      if((x>=0)!==(y>=0))out.push(p.map((v,k)=>v+(q[k]-v)*x/(x-y)))
    }
    if(!out.length)return false
    path=out
  }
  return !!path.length
}
// Contact and coplanarity are evaluated on the built piece, separate
// from the surrounding shop signs and trademark decals. Exercise both
// hands, intermediate variants and all individual corner treatments.
function probe(id,kind,w,parts,bounds,seat,walk,budget){
  count++
  const g=w.g,{pos,norm,idx}=g
  const {finish,uv}=g.content()
  const add=msg=>flags.add(id+' '+msg)
  if(!pos.length||![pos,norm,finish,uv].every(l=>l.every(Number.isFinite)))add('buffer')
  const low=[1e6,1e6,1e6],top=low.map(x=>-x)
  for(let i=0;i<pos.length;i++){
    const k=i%3
    low[k]=Math.min(low[k],pos[i]);top[k]=Math.max(top[k],pos[i])
  }
  if(bounds.some(([a,b],i)=>low[i]<a-.0001||top[i]>b+.0001))add('bounds '+xyz(low)+' / '+xyz(top))
  if(seat!==null&&(low[1]>.0001||top[1]<seat-.0001))add('unseated '+low[1]+' / '+top[1])
  let k=0
  for(let j=0;j<idx.length;j+=3){
    const ids=idx.slice(j,j+3),[a,b,c]=ids.map(i=>at(pos,i))
    if(parts){
      while(k+1<parts.length&&parts[k].end<=ids[0])k++
      const n=cross(sub(b,a),sub(c,a)),ar=Math.hypot(...n)
      if(!(ar>1e-10)||ids.some(i=>dot(n,at(norm,i))>-.62*ar))add('winding '+ref(parts[k]))
    }
    if(walk&&Math.min(a[1],b[1],c[1])<=walk[1][1]&&clips([a,b,c],walk))add('walk '+xyz(a))
  }
  if(walk)through++
  if(parts){
    for(const hit of skins(g,parts))add('overlap '+hit)
    for(const group of islands(g,parts))add('loose '+group.length+' '+group.slice(0,4).map(ref).join(' '))
  }
  const n=idx.length/3
  faces+=n
  if(n>budget)add('budget '+n+' > '+budget)
  const c=cost.get(kind)??{draws:0,lo:Infinity,hi:0,total:0,peakVertices:0}
  c.draws++;c.lo=Math.min(c.lo,n);c.hi=Math.max(c.hi,n);c.total+=n
  c.peakVertices=Math.max(c.peakVertices,pos.length/3)
  cost.set(kind,c)
}
for(const theme of themes)for(const level of levels)for(let i=0;i<12;i++){
  const d=+level,id=theme+'/'+(90+i)+'/'+level,key=theme+'/'+level
  const w=new Works(),b=address(buildingWorks(w,theme),theme,i,d)
  passage(b)
  const {u,v,base,ceiling}=b
  probe(id,key+' passage',w,null,[[-u,u],[0,base+.08],[-v,v]],null,[[-3.2,3.2],[.04,2.48],[-v,v]],Infinity)
  if(!d)continue
  // The old street case had a canopy loft, an extruded housing, a
  // backing sheet, the same set of letters and exposed rod fittings.
  // Charge complete installed names here. shopSigns tests each fitting.
  for(const s of [-1,1])for(const sheltered of [true,false]){
    const frame=new Works(),a=address(buildingWorks(frame,theme),theme,i,d)
    const wide=Math.min(11.81,(sheltered?a.front-a.back:a.edge-a.side)*.396)
    const label=(sheltered?a.plan.hall:a.plan.street)[s<0?0:1]
    nameCase(a,0,wide,s,label,sheltered,a.ink,a.light)
    const {sorts}=setLine(standardOf(a.g),label[0],wide-.148,sheltered?.57:.763,true)
    const printed=d===1&&sheltered,raised=d===2&&!sheltered
    const letters=printed?2:sorts.reduce((n,{form:[,xy,,lid]})=>n+lid.length/3+(raised?xy.length:0),0)
    charge(theme,i+90,d,frame,14+letters+(sheltered?0:60)+(d===2?12:0)+
      (raised?48+(a.ice||a.dry?Math.floor(wide/1.131)*12:0):0))
  }
  for(const s of [-1,1])for(const end of [true,false]){
    const w=new Works(),done=capture(w),b=address(buildingWorks(w,theme),theme,i,d)
    arcade(b,s,end)
    const kind=end?' corner':' aisle',axis=s<0?[-u,-3.2]:[3.2,u]
    probe(id+kind+s,key+kind,w,done(),[axis,[0,ceiling+.081],[b.front,v]],ceiling,null,d===1?275:1290)
    charge(theme,90+i,d,w,44+(d===2?60+36+(b.ice?12:0)+(b.dry||i>=9?36:12)+(end?12:0):0))
  }
  if(d!==2)continue
  for(const s of [-1,1])for(const inside of [true,false]){
    const w=new Works(),done=capture(w),b=address(buildingWorks(w,theme),theme,i,d)
    const q=inside?1.831:2.061,kind=inside?' sheltered':' outside'
    shopJamb(b,0,q,s,b.ink,inside)
    probe(id+kind+s,key+kind,w,done(),[[-q/2,q/2],[0,ceiling+.023],[-.15,.398]],ceiling,null,390)
    charge(theme,90+i,d,w,48,2)
  }
  for(const s of [-1,1]){
    const w=new Works(),done=capture(w),b=address(buildingWorks(w,theme),theme,i,d)
    // Reuse the installed door stops as parents for new gaskets.
    for(const r of [-1,1]){
      b.box(b.p.frame,r*1.692,1.516,-.69,.149,3.006,.32)
      b.box(b.p.frame,r*.822,1.497,-.728,1.642,2.994,.147)
      kickPlate(b,r*.822,s>0,r)
    }
    b.box(b.p.flank,0,2.993,-.666,3.517,.216,.361)
    b.t.face([[-1.781,0,-.941],[-1.781,3.212,-.941],[-1.781,3.212,0],[-1.781,0,0]],b.p.flank,[1,0,0])
    entryReader(b,0,s>0)
    threshold(b,0,s>0)
    probe(id+' threshold '+s,key+' threshold',w,done(),[[-2.027,1.781],[0,3.212],[-.941,.179]],null,[[-1.49,1.49],[.084,2.48],[-.431,.161]],820)
    charge(theme,90+i,d,w,114,2)
  }
}
function sideWall(theme,d,f,name,side,span,h){
  const {pier,end,runs}=flankBays(name,side,span)
  const key=theme+'/'+d+' return'
  let edge=-span*.5
  function post(width,corner){
    const w=new Works(),done=capture(w),b=district(buildingWorks(w,theme),theme,d,h,side)
    jamb(b,edge,edge+width,corner)
    const kind=corner?' end':' pier',id=key+' '+name+'/'+side+kind+' '+edge
    probe(id,key+kind,w,done(),[[edge,edge+width],[0,h],[-.074,.2095]],h,null,d===2?265:8)
    charge(theme,f,d,w,d===1?4:corner?54:52)
    const lamps=corner&&d===2?1:0
    if(w.lamps.length!==lamps||w.lamps.some(l=>Math.abs(l.at[2]-.215)>.0001))flags.add(id+' lamps')
    edge+=width
  }
  post(end,true)
  for(const [i,[,width]] of runs.entries()){
    if(i)post(pier,false)
    edge+=width
  }
  post(span/2-edge,true)
}
for(const theme of themes)for(const level of levels){
  const d=+level,key=theme+'/'+d
  if(!d)continue
  for(let i=0;i<16;i++){
    const st=stack(new Works(),theme,i,d)
    const edge=st.u-.398,z=st.v-(st.copper?2.364:st.ice?1.881:2.034)
    const {span,width,bays}=stackBays(i,edge,theme)
    for(const sign of [-1,1]){
      sideWall(theme,d,52+i,st.plan.name,sign,2*st.v-4.337-.284,5.383)
      for(let j=0;j<=bays;j++){
        const w=new Works(),done=capture(w),b=stack(buildingWorks(w,theme),theme,i,d)
        const x=sign*(j===bays?edge-1.467:span+width*j),a=j===0?1.657:b.ice?.925:b.copper?.363:.573
        const id=key+'/'+(52+i)+'/'+sign+'/'+j,kind=j?' stack':' lobby'
        pier(b,x,!j,5.383)
        const front=z+Math.max(.989,(b.ice?1.299:b.copper?1.154:1.203)*.5+.396)
        probe(id,key+kind,w,done(),[[x-a,x+a],[0,5.457],[z-.653,front]],5.383,null,d===1?274:j?524:765)
        const old=d===1?100+(st.ice?24:12):116+(st.ice?24:48)+36+(j?0:48)
        charge(theme,52+i,d,w,old)
      }
    }
  }
  for(const [i,{name,size:[u,v]}] of clients.entries())for(const s of [-1,1]){
    const legacy=clients.length+firstAddition-familyLimit
    const f=i<legacy?16+i:firstAddition+i-legacy
    sideWall(theme,d,f,name,s,2*v-2.85-.514,6)
    const w=new Works(),done=capture(w),site=drawing(buildingWorks(w,theme),theme,i,d)
    const x=s*(u-.6-2.1),z=v-2.85+.6
    estatePier(site,x,z,s)
    const kind=site.lease.direction===s?' riser':' cabinet'
    probe(key+' '+name+kind,key+kind,w,done(),[[x-.62,x+.62],[0,5.22],[z-.655,z+.655]],5.095,null,d===2?658:174)
    charge(theme,f,d,w,12)
  }
}
// Optional seatplan/live.json seatplan/alternate.json. Draw demand before
// sector, frustum, occlusion and asynchronous residency culls, not a GPU
// frame-time estimate. Use the same oriented parcel distance as capital.ts.
function demand(city,theme,eye){
  const seen=new Set(),mid={copies:0,delta:0},near={copies:0,delta:0}
  let old=0,fresh=0,residentDelta=0
  for(const ward of city.wards){
    if((ward[0]-eye[0])**2+(ward[1]-eye[2])**2>=1640**2)continue
    for(let i=ward[8];i<ward[8]+ward[9];i++){
      const [x,z,u,v,y,h,c,s,f]=building(ward,lotAt(city,i))
      if(!h)continue
      const a=eye[0]-x,b=eye[2]-z,t=eye[1]-y
      const dist=Math.hypot(Math.max(0,Math.abs(c*a-s*b)-u),Math.max(0,Math.abs(s*a+c*b)-v),Math.max(0,t-h,-t))
      if(dist>=Math.min(954,396+2.4*h))continue
      const close=dist<Math.max(96,h*.47),key=theme+'/'+f+'/'+(close?2:1)
      const entry=issues.get(key)
      if(!entry)continue
      const bin=close?near:mid
      old+=entry.old;fresh+=entry.fresh;bin.copies++
      bin.delta+=entry.fresh-entry.old
      if(!seen.has(key)){residentDelta+=entry.fresh-entry.old;seen.add(key)}
    }
  }
  return {models:seen.size,mid,near,trianglesAdded:fresh-old,residentDelta}
}
async function tickets(city,theme){
  const {inventory,furnish}=await library('../urban/fittings.ts')
  const {setback,footprints}=await library('../urban/pavement/survey.ts')
  const kit=inventory(theme),surveys=new Map()
  const [gx,gz,gy,,gc,gs]=city.gate
  const gate=([x,y,z])=>[(x-gx)*gc-(z-gz)*gs,y-gy,(x-gx)*gs+(z-gz)*gc].map(v=>+v.toFixed(4))
  const found=new Map(),wide=[]
  for(const [ward,w] of city.wards.entries()){
    if(w[10]<4||!w[9])continue
    let count=0
    for(let j=w[8];j<w[8]+w[9];j++){
      const lot=building(w,lotAt(city,j)),[x,z,,,,h,,,f]=lot
      if(!h||!issues.has(theme+'/'+f+'/2'))continue
      count++
      const distance=(x-gx)**2+(z-gz)**2
      const group=found.get(f)??[]
      if(group.length<12||distance<group.at(-1).distance){
        group.push({lot,distance,ward,j})
        group.sort((a,b)=>a.distance-b.distance)
        if(group.length>12)group.pop()
        found.set(f,group)
      }
    }
    if(count>=3)wide.push({ward,count,score:Math.hypot(w[0]-gx,w[1]-gz)-Math.min(count,12)*240})
  }
  // Test every eye and its sight line against placed furnishings and
  // adjacent leased volumes. Work in the ward frame of those surveys.
  function clear(ward,eye,target,own=-1){
    const w=city.wards[ward],[x,z,u,v,h,,c,s]=w
    const local=([a,b,q])=>[(a-x)*c-(q-z)*s,b-h,(a-x)*s+(q-z)*c]
    const p=local(eye),r=local(target)
    if(Math.abs(p[0])>u-.65||Math.abs(p[2])>v-.65)return false
    if(!surveys.has(ward)){
      const rows=[]
      for(const item of furnish(w,city,kit)){
        const {x,z,y,turn,piece:{width:a,height:b,depth:d}}=item
        const u=(turn%2?d:a)*.5+.126,v=(turn%2?a:d)*.5+.126
        rows.push({box:[[x-u,x+u],[y-.126,y+b+.126],[z-v,z+v]]})
      }
      for(let j=w[8];j<w[8]+w[9];j++){
        const [x,z,a,b,h,,,turn]=lotAt(city,j)
        if(!h)continue
        const u=(turn%2?b:a)+.316,v=(turn%2?a:b)+.316
        rows.push({j,box:[[x-u,x+u],[-.08,h+.3],[z-v,z+v]]})
      }
      surveys.set(ward,rows)
    }
    return surveys.get(ward).every(o=>o.j===own||!clips([p,r],o.box))
  }
  const plates=[],made=new Set()
  function shot(name,ward,eye,target,fov,family,j){
    if(made.has(name)||!clear(ward,eye,target,j))return
    made.add(name);plates.push([name,gate(eye),gate(target),fov])
    console.log(theme,name,'ward',ward,'lot',j??'-','family',family,'above street',
      +(eye[1]-city.wards[ward][4]).toFixed(3),'all-direction demand',JSON.stringify(demand(city,theme,eye)))
  }
  for(const {ward,count} of wide.sort((a,b)=>a.score-b.score).slice(0,16)){
    const w=city.wards[ward],[x,z,u,,h,,c,s]=w
    const world=(a,b,q)=>[x+a*c+q*s,h+b,z-a*s+q*c]
    const {street}=setback(footprints(city,w))
    for(const d of [-1,1])for(const side of [1,-1]){
      shot('column-boulevard',ward,world(-d*u*.765,13.88,side*1.21),
        world(d*u*.12,5.36,side*(street-.504)),.99,count+' in block')
      for(const along of [.833,.562,.411,.257])for(const shift of [1.237,2.394,3.272]){
        if(street-shift<6.53)continue
        shot('column-walk',ward,world(-d*u*along,1.65,side*(street-shift)),
          world(-d*(u*along-22.23),2.416,side*(street-.312)),1.022,count+' in block')
      }
    }
    if(made.has('column-boulevard')&&made.has('column-walk'))break
  }
  function add(ids,view){
    for(const f of ids)for(const {lot,ward,j} of found.get(f)??[]){
      const [x,z,u,v,y,,c,s]=lot
      const world=([a,b,q])=>[x+a*c+(q+v)*s,y+b,z-a*s+(q+v)*c]
      const list=view(f,u,v)
      for(const [name,from,to,fov] of list)
        shot(name,ward,world(from),world(to),fov,f,j)
      if(list.every(([name])=>made.has(name)))return
    }
  }
  add([94,93,95,90,91,92,96,97,98,99,100,101],(f,u)=>[
    ['fork-approach',[.52,1.65,5.747],[8.873,3.161,-1.813],1.086],
    ['fork-close',[2.328,1.65,.915],[5.137,2.19,-1.791],1.112],
    ['fork-corner',[u-7.735,1.65,2.853],[u-2.494,2.638,-1.942],1.021],
    ['shop-service',[1.239,1.65,-11.82],[4.283,1.804,-5.91],1.023],
  ])
  add([52,54,53,57,58,62,67],(f,u)=>{
    const {span:x,width}=stackBays(f-52,u-.398,theme)
    return [
      ['column-lobby',[x-4.793,1.65,1.719],[x+.143,2.41,-1.865],1.037],
      ['column-arcade',[x+width-6.891,1.65,4.177],[x+width,2.697,-2.14],.988]
    ]
  })
  add([16,124,18,19,20,29,41],(f,u)=>{
    const e=f<firstAddition?f-16:f+clients.length-familyLimit
    const s=clients[e].direction,k=s*(u-2.7)
    return [
      ['column-leader',[k-3.082*s,1.65,.771],[k,1.996,-1.837],1.04],
      ['column-boot',[-k+1.989*s,.711,-.083],[-k,1.337,-1.903],1.028],
      ['column-return',[s*(u+2.379),1.65,-.632],[s*(u-.452),2.289,-4.503],.983]
    ]
  })
  return plates
}
for(const path of process.argv.slice(2).filter(v=>v.endsWith('.json'))){
  const data=JSON.parse(readFileSync(path,'utf8')),city=streetPlan(data.capital??data)
  const theme=['alpine','badlands','ice'][city.gate[6]]
  if(!themes.includes(theme))continue
  const shots=await tickets(city,theme)
  const target='supports-'+theme+'-'+(path.includes('alternate')?'alternate':'live')+'.json'
  console.log('cameras',target,JSON.stringify(shots))
  writeFileSync(target,JSON.stringify(shots))
}
for(const [name,c] of cost)console.log(name,{...c,mean:Math.round(c.total/c.draws)})
for(const f of [...flags].slice(0,+(process.env.LIMIT??110)))console.log(f)
console.log({count,through,faces,flags:flags.size})
if(process.env.STRICT!=='0'&&flags.size)process.exitCode=1
