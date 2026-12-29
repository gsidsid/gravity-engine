// Hosted Node 24. Real port approach, upper landing and levelling profile.
// THEMES=ice ... portCharge.mjs seatplan/live.json seatplan/alternate.json
import {readFileSync} from 'node:fs'
import {Works,library} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands,contact,tri} from '../infrastructure/contact.mjs'
const {airport,towers,roadside}=await library('mobility/arterial.ts')
const {approachPlan}=await library('mobility/approach.ts')
const {pointOn}=await library('mobility/lines.ts')
const {highwayBoxes}=await library('mobility/highwaySurvey.ts')
const {regionalBoxes}=await library('mobility/survey.ts')
const {capitalBoxes}=await library('../urban/chart.ts')
const {portEV,gateCut,driveway,source,socket,operator,gateBay,courtX,courtZ}=await library('garages/portPlan.ts')
const {portStation}=await library('garages/portStation.ts')
const {directory}=await library('garages/portGuard.ts')
const {portSeats}=await library('garages/portContacts.ts')
const {interline}=await library('interline/index.ts')
const {tower}=await library('interline/atriumTower.ts')
const {commandYard}=await library('fabric/command.ts')
const {motorpost}=await library('interline/motorpost.ts')
const {spec,rolling,axles}=await library('../urban/fleet/schedule.ts')
const {chassis}=await library('mobility/workshop/identity.ts')
const {sub,cross,dot}=await library('../vessel/geometry.ts')
const files=process.argv.slice(2).filter(f=>f.endsWith('.json'))
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const at=(a,k)=>a.slice(k*3,k*3+3)
const fmt=v=>v.map(x=>+x.toFixed(4)).join(',')
const ref=p=>p.method+'('+fmt(p.low.map((x,i)=>(x+p.high[i])*.5))+')'
const eps=1e-6
let cities=0,draws=0,triangles=0,bodyChecks=0,tyres=0,fronts=0,plates=0,bad=0
function hits(path,axes){
  for(const [i,[a,b]] of axes.entries())for(const s of [-1,1]){
    const next=[],end=s===1?a:b
    for(let j=0;j<path.length;j++){
      const p=path[j],q=path[(j+1)%path.length],x=s*(p[i]-end),y=s*(q[i]-end)
      if(x>=0)next.push(p)
      if((x>=0)!==(y>=0))next.push(p.map((v,k)=>v+(q[k]-v)*x/(x-y)))
    }
    if(!next.length)return false
    path=next
  }
  return true
}
function ray([a,b,c],eye,d){
  const u=sub(b,a),v=sub(c,a),t=sub(eye,a),k=cross(d,v),det=dot(u,k)
  if(Math.abs(det)<1e-11)return
  const X=dot(t,k)/det
  if(X< -1e-8||X>1+1e-8)return
  const q=cross(t,u),Y=dot(d,q)/det
  if(Y< -1e-8||X+Y>1+1e-8)return
  return dot(v,q)/det
}
const near=(a,b,pad=0)=>a.low.every((x,i)=>x<=b.high[i]+pad&&a.high[i]>=b.low[i]-pad)
function proof(file,city,theme,line,detail){
  const tag=[file,theme,detail].join('/'),issues=new Set(),fail=k=>issues.add(k)
  const ev=portEV(line),{x,y,z,dx,dz}=ev
  const seat=([a,h,b])=>[(a-x)*dx+(b-z)*dz,h-y,(b-z)*dx-(a-x)*dz]
  const match=(a,b)=>Math.hypot(...sub(a,b))<eps
  for(const [k,v] of Object.entries({bay:gateBay,charger:source,interaction:operator,connector:socket}))
    if(!match(seat(ev[k]),v))fail('socket '+k)
  if(!match(pointOn(line,courtX,courtZ),[x,y,z])||
    !match(ev.turnIn.at(-1),ev.bay)||!match(ev.turnOut[0],ev.bay)||
    Math.abs(seat(ev.turnIn[ev.edgeIndex])[2]-11.8)>eps||
    Math.abs(seat(ev.turnOut[ev.exitIndex])[2]-11.8)>eps)fail('registration')
  const plan=approachPlan(line),upper=towers(line)[0]
  if(!upper.station||!ev||plan.checks.some(q=>q.at<143))fail('wrong station or control')
  for(let d=0;d<=116;d++)if(Math.abs(pointOn(line,d)[1]-y)>eps)fail('road grade')
  for(const [i,p] of ev.poses.entries()){
    const q=driveway.poses[i],local=seat([p.x,p.y,p.z])
    if(!match(local,[q.x,0,q.z])||Math.abs(p.s*dx+p.c*dz-q.s)>eps||
      Math.abs(p.c*dx-p.s*dz-q.c)>eps)fail('basis')
    if(i>0&&i<ev.poses.length-1){
      const a=ev.poses[i-1],b=ev.poses[i+1]
      const u=p.x-a.x,v=p.z-a.z,r=b.x-p.x,t=b.z-p.z
      const R=Math.hypot(u,v)*Math.hypot(r,t)*Math.hypot(u+r,v+t)/(2*Math.abs(u*t-v*r))
      if(!(R>=6.199)||Math.hypot(r,t)>.376||(p.s*r+p.c*t)<=0)fail('steering '+i+' '+R)
    }
  }
  const region={x,z,radius:78,exact:true},boxes=[]
  function collect(name,source){
    for(const {box:[a,b,u,v,h,k,c,s]} of source){
      const [X,Y,Z]=seat([a,h,b]),C=c*dx-s*dz,S=-c*dz-s*dx
      if(Y>8||Y+k<-.05||Math.abs(X)>29+u+v||Math.abs(Z)>49+u+v)continue
      boxes.push({name,X,Y,Z,u,v,k,C,S})
    }
  }
  collect('A1',highwayBoxes(city,region))
  collect('regional',regionalBoxes(city,region))
  collect('capital',capitalBoxes(city,false,region))
  const volumes=Array.from(portSeats(theme))
  const w=new Works(),g=w.g,done=capture(w)
  portStation(w,theme,detail)
  const first=done().length,nt=g.idx.length/3
  function add(name,draw,X,Y,Z,sx=1,rise=0){
    const start=g.pos.length,old=done().length
    draw()
    for(let i=start;i<g.pos.length;i+=3){
      const a=g.pos[i]
      g.pos[i]=X+a*sx
      g.pos[i+1]+=Y+rise*a
      g.pos[i+2]+=Z
      const u=(g.norm[i]-g.norm[i+1]*rise)/sx
      const length=Math.hypot(u,g.norm[i+1],g.norm[i+2])
      g.norm[i]=u/length
      g.norm[i+1]/=length;g.norm[i+2]/=length
    }
    for(const p of done().slice(old))p.source=name
  }
  let cuts=0,lamps=0
  for(const p of plan.course){
    if(p.at-p.length*.5>115)break
    const gap=gateCut(line,p.at,p.length),wear=gap||p.wearing>=5?p.wearing:0
    if(gap)cuts+=Math.min(32,gap.b)*p.length/64-Math.max(-32,gap.a)*p.length/64
    add('road',()=>interline(w,theme,detail,1,wear,undefined,gap),
      ...seat([p.x,p.y,p.z]),p.length/64,p.rise/64)
  }
  if(Math.abs(cuts-26)>eps)fail('cut length '+cuts)
  for(const q of roadside(line)){
    const offset=seat([q.x,q.y,q.z])
    if(!q.approach||Math.abs(offset[0])>38)continue
    if(q.opening)lamps++
    add('lamp',()=>motorpost(w,theme,detail,q.route,q.approach,q.opening),...offset)
  }
  const parts=done(),{pos,norm,idx}=g,mesh=g.content()
  if(!idx.length||![pos,norm,mesh.finish,mesh.uv].every(a=>a.every(Number.isFinite)))fail('buffers')
  const outside=new Map()
  for(const p of parts){
    p.low=[Infinity,Infinity,Infinity];p.high=[-Infinity,-Infinity,-Infinity];p.faces=[]
    for(let j=p.start;j<p.end;j++){
      const v=at(pos,j)
      for(let k=0;k<3;k++){p.low[k]=Math.min(p.low[k],v[k]);p.high[k]=Math.max(p.high[k],v[k])}
      if(!p.source&&!volumes.some(([a,b,d,e,h,i])=>v[0]>=a-eps&&v[0]<=b+eps&&
        v[1]>=h-eps&&v[1]<=i+eps&&v[2]>=d-eps&&v[2]<=e+eps)){
        const zone=v[1]<0?'girder':v[2]<-9.45?'rear':v[0]<-9.6?'west':v[0]>11.2?'east':
          v[1]>4.65?'canopy':'deck'
        const r=outside.get(zone)??{lo:v.slice(),hi:v.slice(),count:0,parts:new Set()}
        for(let k=0;k<3;k++){r.lo[k]=Math.min(r.lo[k],v[k]);r.hi[k]=Math.max(r.hi[k],v[k])}
        r.parts.add(p);r.count++
        outside.set(zone,r)
      }
    }
  }
  let k=0
  for(let i=0;i<idx.length;i+=3){
    const ids=idx.slice(i,i+3),abc=Array.from(ids,j=>at(pos,j)),[a,b,c]=abc
    while(k+1<parts.length&&ids[0]>=parts[k].end)k++
    const n=cross(sub(b,a),sub(c,a)),mag=Math.hypot(...n)
    if(mag<1e-11||ids.some(j=>dot(n,at(norm,j))>-.56*mag))fail('winding '+ref(parts[k]))
    parts[k].faces.push(abc)
  }
  for(const hit of skins(g,parts))fail('overlap '+hit)
  // Lift the complete approach for the fixture's support test, including
  // the girts. A detached brace below the slab is a real failure.
  const solids=parts.map(p=>({...p,low:[p.low[0],p.low[1]+20,p.low[2]],high:[p.high[0],p.high[1]+20,p.high[2]]}))
  const loose=islands({pos:pos.map((x,i)=>i%3===1?x+20:x),idx},solids)
  const detached=new Set(loose.flat())
  function film(p){
    if(!['face','sweep'].includes(p.method)||!p.faces.length)return false
    const n=at(norm,p.start).map(x=>-x)
    const nearParts=solids.filter(q=>!detached.has(q)&&near(p,q,.021))
    for(const face of p.faces){
      const centre=face[0].map((x,i)=>(x+face[1][i]+face[2][i])/3)
      for(const point of [centre,...face]){
        const sample=point.map((v,i)=>v*.984+centre[i]*.016)
        if(!nearParts.some(q=>q.faces.some(t=>{
          const d=ray(t,sample,n);return d>0&&d<.021
        })))return false
      }
    }
    plates++
    return true
  }
  for(const group of loose)if(!group.every(film))
    fail('loose '+group.length+' '+group.slice(0,4).map(p=>ref(parts[solids.indexOf(p)])).join(' '))
  // Verify the overhung beam actually intersects the tower's lower
  // transverse gallery and both saddle rows sit on the highway soffit.
  const bearings=parts.slice(0,first).filter(p=>p.low[0]< -30.95)
  const host=new Works()
  tower(commandYard(host,theme,detail),-upper.depth)
  let keyed=false
  for(let j=0;j<host.g.idx.length&&!keyed;j+=3){
    const unit=Array.from(host.g.idx.slice(j,j+3),i=>sub(at(host.g.pos,i),[courtX,0,courtZ]))
    const q=tri(...unit)
    keyed=bearings.some(p=>near(p,q)&&p.faces.some(t=>contact(q,tri(...t))))
  }
  if(!keyed)fail('tower seat')
  const soffits=parts.filter(p=>p.source==='road'&&p.low[1]<-7.46)
  for(const X of [-11.7,-3.9,3.9,11.7])for(const Z of [18.474,33.503]){
    if(!parts.slice(0,first).some(p=>p.low[0]<=X&&p.high[0]>=X&&p.low[2]<=Z&&p.high[2]>=Z&&
      soffits.some(q=>near(p,q)&&q.faces.some(t=>p.faces.some(r=>contact(tri(...r),tri(...t)))))))
      fail('bearing '+X+' '+Z)
  }
  const floorParts=parts.filter(p=>p.low[1]<=.02&&p.high[1]>=-.02)
  const block=parts.filter(p=>p.high[1]>.038&&p.low[1]<4.63)
  function floor(name,X,Z){
    tyres++
    if(!floorParts.some(p=>p.low[0]<=X+eps&&p.high[0]>=X-eps&&p.low[2]<=Z+eps&&p.high[2]>=Z-eps&&
      p.faces.some(t=>Math.abs(ray(t,[X,.12,Z],[0,-1,0])-.12)<.001)))
      fail(name+' missing tread '+fmt([X,Z]))
    if(!boxes.some(p=>Math.abs(p.Y+p.k)<eps&&Math.abs((X-p.X)*p.C+(Z-p.Z)*p.S)<=p.u+eps&&
      Math.abs((Z-p.Z)*p.C-(X-p.X)*p.S)<=p.v+eps))fail(name+' missing survey '+fmt([X,Z]))
  }
  function body(name,x,z,c,s,W,L,H){
    bodyChecks++
    const A=Math.abs(c),B=Math.abs(s),hx=W*A+L*B,hz=L*A+W*B
    for(const p of block){
      if(p.low[0]>x+hx||p.high[0]<x-hx||p.low[2]>z+hz||p.high[2]<z-hz||p.low[1]>=H)continue
      if(p.faces.some(t=>hits(t.map(([a,h,b])=>[(a-x)*c-(b-z)*s,h,(b-z)*c+(a-x)*s]),
        [[-W,W],[.041,H],[-L,L]])))fail(name+' strikes '+ref(p))
    }
    for(const {name:owner,X,Y,Z,u,v,k,C,S} of boxes){
      if(Y+k<.041||Y>=H)continue
      const a=X-x,b=Z-z,l=Math.abs(c*C-s*S),r=Math.abs(s*C+c*S)
      if(Math.abs(a*c-b*s)>W+u*l+v*r||Math.abs(b*c+a*s)>L+v*l+u*r||
        Math.abs(a*C+b*S)>u+W*l+L*r||Math.abs(b*C-a*S)>v+W*r+L*l)continue
      fail(name+' enters '+owner+' '+fmt([X,Y,Z,u,k,v]))
    }
  }
  for(const id of [0,1,2,3,4,5,6,7,8,9]){
    const m=chassis(id),[l,w,h]=spec[m]
    for(const {x,z,c,s} of driveway.poses){
      body('drive '+id,x,z,c,s,w/2+.061,l/2+.061,h+.12)
      for(const a of axles[m])for(const hand of [-1,1]){
        const u=hand*rolling[m][1]
        floor('drive '+id,x+c*u+s*a,z-s*u+c*a)
      }
    }
  }
  for(const d of [-9.9,-4.5,4.5,9.9]){
    body('through '+d,0,d-courtZ,0,1,1.77,26,3.98)
    for(let j=-25;j<=25;j++)floor('A1',j,d-courtZ)
  }
  body('reader',operator[0],operator[2],1,0,.41,.437,2.39)
  body('walk to reader',7.95,7.46,1,0,2.391,.647,2.31)
  for(let i=0;i<=30;i++)floor('walk',5.6+i*.152,7.38)
  // Sight lines aimed at every front-facing triangle of the direction
  // plates, including the operating voltage, tariff and instruction.
  function sight(name,from,to){
    const d=sub(to,from)
    fronts++
    for(const p of block){
      if(p.low.some((a,i)=>a>Math.max(from[i],to[i])||p.high[i]<Math.min(from[i],to[i])))continue
      if(p.faces.some(t=>{const u=ray(t,from,d);return u>1e-6&&u<.999998}))
        fail('hidden '+name+' '+fmt(from)+' behind '+ref(p))
    }
  }
  let heading=0,exit=0
  for(const p of parts.slice(0,first)){
    if(p.method!=='face'||p.end-p.start!==3)continue
    const to=p.faces[0][0].map((v,i)=>(v+p.faces[0][1][i]+p.faces[0][2][i])/3)
    if(Math.abs(to[0]-directory.x-.002)<eps&&Math.abs(to[2]-directory.z)<2.19&&norm[p.start*3]>.999){
      heading++
      for(const a of [23,29,35])sight('EV',[a,1.39,16.1],to)
    }
    if(Math.abs(to[0]+1.736)<eps&&Math.abs(to[2]-8.238)<1.3&&norm[p.start*3]<-.999){
      exit++
      sight('EXIT',[-6.2,1.38,4.6],to)
    }
  }
  if(!heading||!exit)fail('missing directions')
  if(detail>0)for(const a of [-.19,.19])for(const h of [1.3,1.72]){
    const from=[operator[0]+a,h,operator[2]]
    sight('coupler',from,socket)
    sight('tariff',from,[source[0]+.14,1.363,source[2]+.358])
  }
  for(const [zone,r] of outside){
    console.log(tag,'outside',zone,r.count,'vertices from',fmt(r.lo),'to',fmt(r.hi))
    for(const p of r.parts)fail('outside '+zone+' '+ref(p)+' '+fmt(p.low)+' to '+fmt(p.high))
  }
  console.log(tag,nt,'station triangles',first,'parts',volumes.length,'seats',cuts,'cut',lamps,'mast sides',
    heading,exit,'letter faces',keyed?'tied':'missing tie',issues.size,'issues')
  for(const line of [...issues].slice(0,+(process.env.LIMIT??65)))console.log(tag,line)
  bad+=issues.size;draws++;triangles+=nt
}
for(const file of files){
  const raw=JSON.parse(readFileSync(file,'utf8')),city=raw.capital??raw.site?.capital??raw
  const theme=['alpine','badlands','ice'][city.gate[6]]
  if(!themes.includes(theme))continue
  const {roads}=airport(city)
  if(!portEV(roads[0])||roads.slice(1).some(line=>!!portEV(line)))throw Error('arrival registration '+file)
  cities++
  const ev=portEV(roads[0])
  console.log(theme,file,'socket',JSON.stringify(ev.connector))
  if(process.env.VIEWS==='1'&&!file.includes('alternate')){
    const {x,y,z,dx,dz}=ev,name={alpine:'range',badlands:'copper',ice:'frost'}[theme]
    const world=([a,h,b])=>[x+dx*a-dz*b,y+h,z+dz*a+dx*b].map(k=>+k.toFixed(4))
    const views=[
      ['gate',[34.26,1.63,16.26],[1.917,3.027,10.915],.713],
      ['entry',[11.31,1.595,14.161],[6.54,2.663,-.492],.913],
      ['service',[6.854,1.687,8.861],[source[0]+.216,1.683,5.512],.837],
      ['coupler',[source[0]-.078,1.476,7.285],[source[0]-.013,1.354,6.128],.921],
      ['lane',[6.086,1.603,4.255],[4.419,2.54,-9.963],.966],
      ['return',[-5.321,1.592,-2.354],[-6.198,1.626,7.018],.895],
      ['profile',[35.184,17.288,25.925],[1.284,3.686,-1.081],1.035],
      ['ties',[28.409,-17.615,-28.226],[-1.934,-4.079,2.54],1.063],
    ].map(([kind,eye,focus,fov])=>({name:name+'-a1-ev-'+kind,metric:true,
      from:world(eye),at:world(focus),fov,wait:165}))
    console.log('cameras',JSON.stringify(views))
  }
  for(const n of process.env.DETAIL??'012')proof(file,city,theme,roads[0],+n)
}
console.log({cities,draws,triangles,bodyChecks,tyres,fronts,plates,bad})
if(!cities||(bad&&process.env.STRICT!=='0'))process.exitCode=1
