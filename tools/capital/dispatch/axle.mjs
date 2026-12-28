// Hosted Node 24. Inspect individual articulated wheel groups so a
// floating rim cannot pass the island test by touching a nearby wing.
import {Works,library} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {tri,contact,islands} from '../infrastructure/contact.mjs'
const {cross,sub,dot}=await library('../vessel/geometry.ts')
const {vehicle,spec}=await library('../urban/fleet/schedule.ts')
const {wheels}=await library('mobility/motor/wheels.ts')
const {wheelFace}=await library('mobility/roadWheel.ts')
const {roadDish,beadLock}=await library('mobility/motor/pressworkWheels.ts')
const {gauge}=await library('mobility/heavy/chassis.ts')
const {chariotFrame}=await library('mobility/motor/chariot.ts')
const {estateFrame}=await library('mobility/motor/estate.ts')
const {tramFrame}=await library('mobility/motor/tram.ts')
const {steerLock}=await library('../motorpool/chassis.ts')
const {rotateDrive}=await library('../motorpool/finish.ts')
const {prepareWorks}=await library('../port/prepared.ts')
const themes=(process.env.THEMES||'alpine,ice,badlands').split(',')
const flags=new Set(),tau=2*Math.PI
const fail=(name,info)=>{
  if(!flags.has(name)&&flags.size<80)console.log('FAIL',name,info)
  flags.add(name)
}
const text=p=>p.map(x=>+x.toFixed(6))
const pos=(p,i)=>p.slice(3*i,3*i+3)
const ref=p=>p.method+'('+text(p.low.map((x,j)=>(x+p.high[j])*.5)).join(',')+')'
const tally=()=>({tri:0,vertices:0,wheels:0})
let draws=0,sets=0,cycles=0,samples=0,bolted=0,contacts=0,roof=Infinity,fender=Infinity
for(const fragment of ['uv.x * 4., -32.-uv.y','motorPhase.x:motorPhase.y','mat2(1.,-t,t,1.)'])
  if(!rotateDrive.includes(fragment))fail('drive shader convention',fragment)

function sourceCost(b,s,z){
  // Previous active close and approach builders remain in the checkout.
  const q=vehicle(new Works(),b.theme,b.model,b.fine?2:1)
  if(q.fine&&q.model!==4)wheelFace(q,s,z)
  else roadDish(q,s,z)
  if(q.fine)beadLock(q,s,z)
  return [q.t.idx.length/3,q.t.pos.length/3]
}

// Orthographic probe through the axle. Find both daylight passages and
// metal webs and confirm a recessed brake surface behind every opening.
function faceDepth(id,b,points,idx,s,z){
  const core=[.246,.313,.291,.328,.258,.292][b.model]+(z<0&&[1,2,3,5].includes(b.model)?.026:0)
  const seat=[.66,.548,.571,.627,.694,.596][b.model]
  const at=points.map(([x,y,v])=>[(s*x-b.track)/b.halfTyre,(y-b.r)/b.r,(v-z)/b.r])
  function cast(r,theta){
    const u=r*Math.cos(theta),v=r*Math.sin(theta)
    let d=-Infinity
    for(let i=0;i<idx.length;i+=3){
      const a=at[idx[i]],c=at[idx[i+1]],e=at[idx[i+2]]
      const l=c[1]-a[1],p=c[2]-a[2],m=e[1]-a[1],q=e[2]-a[2]
      const den=l*q-m*p
      if(Math.abs(den)<1e-13)continue
      const t=((u-a[1])*q-(v-a[2])*m)/den,j=((v-a[2])*l-(u-a[1])*p)/den
      if(t>=-1e-8&&j>=-1e-8&&t+j<=1.00000001)
        d=Math.max(d,a[0]+t*(c[0]-a[0])+j*(e[0]-a[0]))
    }
    samples++
    return d
  }
  let open=0,peak=-Infinity,depth=Infinity
  const n=127
  for(let i=0;i<n;i++){
    const a=(i+.397)*tau/n
    const r=(core+seat-.073)*.5
    const d=cast(r,a)
    if(d<.43)open++
    peak=Math.max(peak,d)
    depth=Math.min(depth,d)
    if(i%4===0){
      const bead=cast(seat-.016,a),side=cast(.802,a)
      if(bead<1.016||side<.967)fail(id+' tyre and lip',text([a,bead,side]))
    }
  }
  if(open/n<.084||open/n>.89||depth<.17||peak-depth<.423)
    fail(id+' brake relief',text([open/n,peak,depth]))
}

function verify(kit,b,parts,group,id,q,z,detail,newCost,oldCost){
  const [first,end]=group,t=kit.g
  const range=parts.filter(p=>p.start>=first&&p.end<=end)
  const wheelParts=range.map(p=>({...p,start:p.start-first,end:p.end-first}))
  const support=parts.find(p=>p.end===first)
  if(!support||support.method!=='pipe')return fail(id+' kingpin')
  const idx=[],pin=[]
  const pt=t.pos.slice(3*first,3*end)
  const points=Array.from({length:end-first},(_,i)=>pos(pt,i))
  for(let i=0;i<t.idx.length;i+=3){
    const j=t.idx[i]
    if(j>=support.start&&j<support.end)pin.push(tri(...t.idx.slice(i,i+3).map(k=>pos(t.pos,k))))
    if(j<first||j>=end)continue
    const face=t.idx.slice(i,i+3).map(k=>k-first)
    if(face.some(k=>k<0||k>=points.length))return fail(id+' mixed bearings')
    idx.push(...face)
    const [a,c,e]=face.map(k=>points[k]),n=cross(sub(c,a),sub(e,a)),area=Math.hypot(...n)
    if(!(area>1e-12)||face.some(k=>dot(n,pos(t.norm,k+first))>-.501*area))
      fail(id+' winding',text(a))
  }
  const mesh={pos:pt,idx}
  // The assembly does not use the ground as a mechanical fastener.
  const loose=islands(mesh,wheelParts)
  for(const set of loose)fail(id+' detached',set.slice(0,6).map(ref))
  const roots=new Set()
  for(let p of wheelParts){
    while(wheelParts[p.root]!==p)p=wheelParts[p.root]
    roots.add(p)
  }
  if(roots.size!==1)fail(id+' moving groups',roots.size)
  for(const issue of skins(mesh,wheelParts))fail(id+' coincident',issue)
  sets++
  const {r,halfTyre:d,track,model}=b
  const radial=[chariotFrame.arch,0,0,tramFrame.arch,estateFrame.arch,0][model]||gauge(b).arch
  let radius=0,reach=0,sphere=0
  for(const [x,y,v] of points){
    const dx=Math.abs(x-q*track),h=Math.hypot(y-r,v-z)
    const lock=Math.min(Math.atan2(h,dx),steerLock)
    radius=Math.max(radius,h)
    sphere=Math.max(sphere,Math.hypot(h,dx))
    reach=Math.max(reach,dx*Math.cos(lock)+h*Math.sin(lock))
  }
  if(Math.abs(radius-r)>.000001||sphere>=radial||reach+track>spec[model][1]/2||reach>d+.53*r)
    fail(id+' rolling envelope',text([radius,r,sphere,radial,reach+track,spec[model][1]/2,d+.53*r-reach]))
  fender=Math.min(fender,radial-sphere)
  roof=Math.min(roof,spec[model][1]/2-track-reach)
  const close=[]
  for(let i=0;i<idx.length;i+=3){
    const f=idx.slice(i,i+3)
    if(f.some(j=>q*points[j][0]<track-d*.95))close.push(f)
  }
  // Transport the real wheel to opposite limits of the shader swivel.
  // Even at full lock the nonspinning sleeve must still touch the back
  // of the moving casing. The tyre cannot dip through the contact plane.
  for(const bend of [-steerLock,0,steerLock])for(const spin of [0,.221,1.379,3.726]){
    const h=Math.sin(spin),k=Math.cos(spin),u=Math.cos(bend),v=Math.sin(bend)
    let heel=Infinity
    const pose=points.map(([x,y,a])=>{
      const sx=x-q*track,sy=y-r,sz=a-z
      const y0=r+k*sy-h*sz,z0=h*sy+k*sz
      heel=Math.min(heel,y0)
      return [q*track+u*sx+v*z0,y0,z-v*sx+u*z0]
    })
    const tolerance=r*(1-Math.cos(Math.PI/(detail===2?40:detail?20:12)))+.000001
    if(heel<-.000001||heel>tolerance)fail(id+' contact',text([heel,bend,spin]))
    if(!close.some(f=>{
      const t=tri(...f.map(j=>pose[j]))
      return pin.some(p=>contact(t,p))
    }))fail(id+' detached hub',text([spin,bend]))
    else contacts++
    cycles++
  }
  if(!detail)return
  const [oldT,oldV]=sourceCost(b,q,z)
  oldCost.tri+=oldT;oldCost.vertices+=oldV;oldCost.wheels++
  newCost.tri+=idx.length/3;newCost.vertices+=points.length;newCost.wheels++
  if(detail===2){
    faceDepth(id,b,points,idx,q,z)
    const paint=new Set(),stock=new Set()
    for(let i=first;i<end;i++){
      paint.add(t.tint.slice(4*i,4*i+3).join(','))
      stock.add(t.finish[2*i+1])
    }
    if(![65,66,67,68].every(i=>stock.has(i))||paint.size<14)fail(id+' finishes',[paint.size,[...stock]])
    bolted++
  }
}
for(const theme of themes)for(const detail of [0,1,2]){
  const old=tally(),now=tally()
  for(let model=0;model<6;model++){
    const kit=new Works(),b=vehicle(kit,theme,model,detail),done=capture(kit)
    wheels(b)
    const parts=done(),ranges=kit.uniforms.slice(),name=[theme,model,detail].join('/')
    if(ranges.length!==2*b.axles.length)fail(name+' moving sets',ranges.length)
    for(const q of [-1,1])for(const z of b.axles){
      const id=name+'/'+q+'/'+z
      const groups=ranges.filter(([start,end,g,u])=>Math.abs(g+32+z)<1e-8
        &&Math.abs(u-b.r*.25)<1e-8&&kit.g.pos[start*3]*q>0)
      if(groups.length!==1)fail(id+' pivot',groups.length)
      else verify(kit,b,parts,groups[0],id,q,z,detail,now,old)
    }
    const bake=prepareWorks(kit,false,true)
    let step=bake.next()
    while(!step.done)step=bake.next()
    const {panel,optical,data:{uv,normal,position}}=step.value
    if(!panel||optical||![uv,normal,position,panel].every(a=>a.every(Number.isFinite)))fail(name+' upload')
    for(const [lo,hi,g,u] of ranges)for(let i=lo;i<hi;i++)
      if(Math.abs(uv[2*i]-u)>1e-6||Math.abs(uv[2*i+1]-g)>3e-6)
        fail(name+' missing motion UV',i)
    draws++
  }
  if(detail){
    const budget=text([now.tri/old.tri,now.vertices/old.vertices])
    console.log(theme,detail,'former',old,'new',now,'relative',budget)
    if(budget[0]>1.045||budget[1]>1.125)fail(theme+'/'+detail+' cost',budget)
  }
}
console.log({draws,sets,cycles,contacts,samples,bolted,minimumWidthRoom:roof,minimumArchRoom:fender,issues:flags.size})
if(flags.size&&process.env.STRICT!=='0')process.exitCode=1
