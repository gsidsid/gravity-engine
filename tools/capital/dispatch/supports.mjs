// Node 24, against the actual buildingWorks material wrapper. No GPU.
import {Works,library} from '../terrace/load.mjs'
import {readFileSync,writeFileSync} from 'node:fs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'
const {address}=await library('../urban/fronts/site.ts')
const {buildingWorks}=await library('fabric/surfaces.ts')
const {arcade}=await library('fitout/supports.ts')
const {shopJamb,threshold,rainTray}=await library('fitout/supportsStore.ts')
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
    for(const r of [-1,1])b.box(b.p.frame,r*1.692,1.516,-.69,.149,3.006,.32)
    b.box(b.p.flank,0,2.993,-.666,3.517,.216,.361)
    threshold(b,0,s>0)
    probe(id+' threshold '+s,key+' threshold',w,done(),[[-1.781,1.781],[0,3.212],[-.941,.147]],null,[[-1.49,1.49],[.084,2.48],[-.431,.161]],340)
    charge(theme,90+i,d,w,48,2)
    const frame=new Works(),close=capture(frame),a=address(buildingWorks(frame,theme),theme,i,d)
    const y=4.324,wide=Math.min(11.81,(a.edge-a.side)*.396),reach=a.plan.porch-.668
    a.box(a.ink,0,y,reach-.17,wide+.724,1.035,.503)
    a.box(a.p.frame,0,y-.464,reach,wide+.792,.078,.301)
    for(const sign of [-1,1]){
      const x=sign*wide*.369
      a.t.beam(a.p.rib,[x,y+.081,reach-.418],[x,ceiling-.072,.064],.091)
      a.t.beam(a.light,[x,y-.214,-.041],[x,y-.231,reach-.412],.103,.083)
    }
    rainTray(a,0,y,wide,reach,s)
    probe(id+' canopy '+s,key+' canopy',frame,close(),[[-wide/2-.441,wide/2+.441],[3.568,ceiling+.036],[-.159,reach+.168]],null,null,248)
    charge(theme,90+i,d,frame,72)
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
for(const [name,c] of cost)console.log(name,{...c,mean:Math.round(c.total/c.draws)})
for(const f of [...flags].slice(0,+(process.env.LIMIT??110)))console.log(f)
console.log({count,through,faces,flags:flags.size})
if(process.env.STRICT!=='0'&&flags.size)process.exitCode=1
