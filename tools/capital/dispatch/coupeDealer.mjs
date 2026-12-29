// Hosted Node 24. Full street, sales addresses edition 2, both sides of
// the glass, all working routes and all three levels of the loaded model.
// CARS=1 includes the registered fleet. SHEET=1 adds a camera contact sheet.
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'
const {salesGarage}=await library('garages/salesGarage.ts')
const {salesLayout}=await library('garages/salesPlan.ts')
const {salesGlass,salesPanes}=await library('garages/salesGlass.ts')
const {manufacturer}=await library('mobility/marques/registry.ts')
const {addressModel}=await library('../urban/models.ts')
const {garageBoxes}=await library('garages/contacts.ts')
const {rampX,rampHalf,garageAxis,garageEV,step}=await library('garages/plan.ts')
const {property,landing}=await library('garages/parcel.ts')
const {chassis,coachworks}=await library('mobility/workshop/identity.ts')
const fleet=process.env.CARS==='1'?(await library('../urban/fleet.ts')).fleet:undefined
const {spec,rolling,axles}=await library('../urban/fleet/schedule.ts')
if(fleet&&spec.length+coachworks.length!==18)throw Error('18 models expected')
for(const k of [2,3]){
  const {cars,positions}=salesLayout(100,k)
  if(cars.map(x=>x.id).join(',')!==(k===3?'17,14,8':'11,6,8'))throw Error('lost SEN floor')
  const ids=positions.map((v,j)=>16*j+v.id)
  if(new Set(ids).size!==ids.length||Math.max(...ids)>=128)throw Error('dealer registration aliases '+ids)
}
const {sub,dot,cross,unit}=await library('../vessel/geometry.ts')
const at=(a,i)=>a.slice(i*3,i*3+3)
const xyz=p=>p.map(k=>+k.toFixed(4)).join(',')
const ref=p=>p.method+'('+xyz(p.low.map((x,i)=>(x+p.high[i])*.5))+')'
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const levels=process.env.DETAIL??'012'
const sharp=process.env.SHEET==='1'?createRequire(new URL('station.ts',root))('sharp'):null
const W=897,H=513,gap=6,tiles=[]
let sweeps=0,tyres=0,rays=0,draws=0,bad=0,triangles=0,film=0
let displays=0,panes=0,vehicles=0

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
function ray([a,b,c],p,d){
  const u=sub(b,a),v=sub(c,a),t=sub(p,a),k=cross(d,v),det=dot(u,k)
  if(Math.abs(det)<1e-12)return
  const X=dot(t,k)/det
  if(X< -1e-9||X>1+1e-9)return
  const q=cross(t,u),Y=dot(d,q)/det
  if(Y< -1e-9||X+Y>1+1e-9)return
  return dot(v,q)/det
}
async function check(theme,f,d,edition){
  const tag=theme+'/'+f+'/'+d,issues=new Set()
  const w=new Works(),finish=capture(w)
  const {u,v,h,run,end,start}=property(f)
  const plan=salesLayout(f,edition),cells=plan.positions
  const survey=Array.from(garageBoxes([0,0,u,v,0,h,1,0,f],true,edition),o=>o.box)
  salesGarage(w,theme,f,d,edition)
  const parts=finish(),{pos,norm,idx}=w.g,raw=w.g.content()
  const bounds=[[-u,u],[0,h],[-v,v]]
  const fail=k=>issues.add(k)
  const actual=new Works()
  addressModel(actual,theme,f,edition,d)
  const sample=sharp&&edition===3&&d===+levels.at(-1)
  const subjects=[{g:actual.g}]
  if(actual.g.idx.length!==idx.length||actual.g.pos.length!==pos.length||
    actual.g.pos.some((x,i)=>Math.abs(x-pos[i])>.0002))fail('unbound address model')
  if(!idx.length||![pos,norm,raw.uv,raw.finish].every(l=>l.every(Number.isFinite)))fail('buffers')
  for(const p of parts){
    p.clearanceFaces=[]
    for(let i=0;i<3;i++)if(p.high[i]>bounds[i][1]+.0001||p.low[i]<bounds[i][0]-.0001)
      fail('bounds '+ref(p)+' '+xyz(p.low)+' '+xyz(p.high))
  }
  let j=0
  for(let i=0;i<idx.length;i+=3){
    const ids=Array.from(idx.slice(i,i+3)),tri=ids.map(k=>at(pos,k)),[a,b,c]=tri
    while(j+1<parts.length&&ids[0]>=parts[j].end)j++
    const n=cross(sub(b,a),sub(c,a)),area=Math.hypot(...n)
    if(!(area>1e-11)||ids.some(k=>dot(at(norm,k),n)>-area*.62))
      fail('wind '+ref(parts[j])+' '+xyz(a)+' '+xyz(b)+' '+xyz(c))
    parts[j].clearanceFaces.push(tri)
  }
  for(const issue of skins(w.g,parts))fail('overlap '+issue)
  // The visible letterpress and reflective paint float a few mm off the
  // host to prevent depth fighting. Require an actual backing under every
  // corner and centre, not just an AABB or an exemption by material.
  const groups=islands(w.g,parts),loose=new Set(groups.flat())
  function print(p){
    if(!['face','sweep'].includes(p.method)||!p.clearanceFaces.length)return false
    const n=at(norm,p.start).map(x=>-x)
    if(p.method==='sweep'){
      // Works.sheet writes raw coplanar pane vertices and no Shell.face.
      // A molded solid or tube cannot pass the flat coating test.
      const a=at(pos,p.start)
      for(let k=p.start+1;k<p.end;k++)
        if(Math.abs(dot(n,sub(at(pos,k),a)))>1e-6||dot(n,at(norm,k))>-.9999)return false
    }
    const close=parts.filter(q=>!loose.has(q)&&p.low.every((x,i)=>x<q.high[i]+.021&&p.high[i]>q.low[i]-.021))
    for(const abc of p.clearanceFaces){
      const centre=abc[0].map((x,i)=>(x+abc[1][i]+abc[2][i])/3)
      for(const target of [centre,...abc]){
        const sample=target.map((x,i)=>x*.989+centre[i]*.011)
        if(!close.some(q=>q.clearanceFaces.some(t=>{
          const d=ray(t,sample,n);return d>0&&d<=.021
        })))return false
      }
    }
    film++
    return true
  }
  for(const group of groups)if(!group.every(print))
    fail('loose '+group.length+' '+group.slice(0,5).map(ref).join(' '))
  // For a tilted grade rotate the clearance box around the wheel datum.
  // Survey tread is tested separately against its analytic grade below.
  function body(name,x,y,z,c,s,W,L,low,high,pitch=0,contact=true){
    const a=Math.abs(c),b=Math.abs(s),hx=W*a+L*b,hz=W*b+L*a
    const axes=[[-W,W],[low,high],[-L,L]]
    sweeps++
    for(const p of parts){
      if(p.high[0]<x-hx||p.low[0]>x+hx||p.high[2]<z-hz||p.low[2]>z+hz||
        p.high[1]<y+low-L*Math.abs(pitch)||p.low[1]>y+high+L*Math.abs(pitch))continue
      if(p.clearanceFaces.some(tri=>clips(tri.map(([X,Y,Z])=>{
        const q=(X-x)*s+(Z-z)*c
        return [(X-x)*c-(Z-z)*s,Y-y-q*pitch,q]
      }),axes)))fail(name+' render '+ref(p))
    }
    if(!contact)return
    for(const [X,Z,U,V,Y,H] of survey){
      if(Y+H<=y+low||Y>=y+high||Math.abs(X-x)>U+hx||Math.abs(Z-z)>V+hz)continue
      if(Math.abs((X-x)*c-(Z-z)*s)>W+U*a+V*b||Math.abs((X-x)*s+(Z-z)*c)>L+U*b+V*a)continue
      fail(name+' survey '+xyz([X,Y,Z,U,H,V]))
    }
  }
  function floor(name,x,y,z,tolerance){
    let error=Infinity
    tyres++
    for(const p of parts){
      if(x<p.low[0]||x>p.high[0]||z<p.low[2]||z>p.high[2]||
        p.high[1]<y-.2||p.low[1]>y+.2)continue
      for(const tri of p.clearanceFaces){
        const hit=ray(tri,[x,y+.2,z],[0,-1,0])
        if(hit>=0&&hit<=.4)error=Math.min(error,hit-.2)
      }
    }
    if(Math.abs(error)>tolerance)fail(name+' floor '+xyz([x,y,z])+' diff '+error.toFixed(4))
  }
  body('public way',0,0,0,1,0,3.185,v+.001,.12,3.2)
  body('foyer entry',3.114,.044,v-2.119,1,0,3.021,.69,.078,2.28)
  body('ticket machine',5.553,.044,v-1.416,1,0,.693,1.417,.078,2.28)
  for(let x=0;x<5.67;x+=.21)floor('porch',x,.044,v-2.119,.038)
  for(let i=-v;i<=v;i+=1.5)floor('public way',0,.039,i,.01)
  for(const {x,y,z,c,s,id} of cells){
    const k=chassis(id),[len,wid,ht]=spec[k]
    body('park '+id,x,y,z,c,s,wid*.5,len*.5,.006,ht,0,false)
    for(const q of axles[k])for(const hand of [-1,1]){
      const u=hand*rolling[k][1]
      floor('park '+id,x+u*c+q*s,y,z-u*s+q*c,.009)
    }
  }
  function walk(name,path){
    for(let i=1;i<path.length;i++){
      const [x,y,z]=path[i-1],[u,h,v]=path[i],len=Math.hypot(x-u,z-v)
      if(!len)continue
      const c=(v-z)/len,s=(u-x)/len
      body(name,(x+u)*.5,Math.min(y,h),(z+v)*.5,c,s,.43,len*.5,.081,2.324)
      const n=Math.ceil(len/.161)
      for(let j=0;j<=n;j++)for(const q of [-.387,0,.387])
        floor(name,x+(u-x)*j/n+q*c,y+(h-y)*j/n,z+(v-z)*j/n-q*s,.009)
    }
  }
  walk('customer',plan.customer)
  walk('payment',plan.payment)
  walk('through',plan.through)
  for(const [j,row] of plan.viewing.entries())walk('window '+j,row)
  function sight(label,from,dest){
    const dir=sub(dest,from)
    rays++
    for(const p of parts){
      if(p.low.some((v,i)=>v>Math.max(from[i],dest[i])||p.high[i]<Math.min(from[i],dest[i])))continue
      if(p.clearanceFaces.some(t=>{const r=ray(t,from,dir);return r>0&&r<.99995}))
        fail(label+' hidden by '+ref(p))
    }
  }
  const stake=new Float32Array(16),glass=[]
  stake[0]=stake[10]=.8;stake[2]=-.6;stake[8]=.6
  stake[5]=stake[15]=1;stake[12]=2357;stake[13]=312;stake[14]=-1178
  salesGlass({set:(...args)=>glass.push(args)},stake,0,f)
  if(glass.length!==plan.cars.length*2)fail('glass count')
  for(const [j,q] of plan.cars.entries()){
    const {x,y,z,c,s,id}=q
    if(manufacturer(id)!==plan.owner)fail('manufacturer '+id)
    const k=chassis(id),[len,wid,ht]=spec[k]
    if(ht>q.head||Math.abs(c)*wid/2+Math.abs(s)*len/2>q.u||
      Math.abs(s)*wid/2+Math.abs(c)*len/2>q.v)fail('survey body '+id)
    if(fleet){
      if(k!==chassis(id))fail('chassis '+id)
      const car=new Works()
      fleet(car,theme,id,d)
      if(sample)subjects.push({g:car.g,x,y,z,c,s})
      const points=car.g.pos,all=points.length/3
      if(!all||!points.every(Number.isFinite))fail('vehicle '+id)
      let touched=0
      for(let i=0;i<points.length;i+=3){
        const [a,h,b]=points.slice(i,i+3),X=a*c+b*s,Z=b*c-a*s
        if(h>q.head||h<-.0001||Math.abs(X)>q.u||Math.abs(Z)>q.v)fail('vehicle extents '+id)
        if(h<=.0001){floor('tread '+id,x+X,y,z+Z,.001);touched++}
      }
      if(!touched)fail('airborne '+id)
      vehicles++
    }
    const bay=salesPanes(f)[j],p=plan.mullions
    if(bay.width!==p[j+1]-p[j]-.105||Math.abs(bay.x-x)>bay.width*.5-1.48)fail('glass size '+id)
    for(const [panel,a,b,h,dx,dz] of glass.slice(2*j,2*j+2)){
      if(panel!==bay.panel||Math.abs((a-2357)*.8-(h+1178)*.6-bay.x)>.0001||
        Math.abs((a-2357)*.6+(h+1178)*.8-bay.z+.008*Math.sign(dx))>.0001||
        Math.abs(.8*dz-.6*dx)>.0001||b!==312)fail('pane placement '+id)
      panes++
    }
    for(const offset of [-1.52,0,1.52])for(const eye of [1.38,1.68])
      for(const u of [-.768,0,.768])for(const v0 of [.439,.794,1.196])
        sight('window '+id,[x+offset,eye,v+4.211],[x+u,y+v0,z])
    displays++
  }
  for(const h of [1.219,1.523,1.797])for(const q of [-.197,0,.197])
    sight('reader',[plan.desk[0]+q,h,plan.desk[2]],plan.reader)
  const ev=garageEV(f)
  // Read the actual cast letters. A front-facing driver should see both
  // number plates, the two lane signs and the EV and service entrances.
  if(d>0){
    const bySign=new Map()
    for(const part of parts){
      if(part.method!=='face'||part.end-part.start!==3||
         part.low[2]<v-.3||part.low[1]<3.2||norm[part.start*3+2]<.999)continue
      const [X,Y,Z]=part.low.map((a,i)=>(a+part.high[i])*.5)
      const heading=X< -18?(Y>5.05?'P':'headroom'):X< -10.57?
        (Y>5.3?'parking':X<rampX?'out':'in'):X< -3.38?'EV':X<3.38?'walk':X<7.555?'fee':'showroom'
      const list=bySign.get(heading)??[]
      const [a,b,c]=part.clearanceFaces[0]
      list.push(a.map((k,i)=>(k+b[i]+c[i])/3))
      bySign.set(heading,list)
    }
    for(const [name,x] of [['P',-20.2],['headroom',-20.2],['parking',rampX],['out',rampX-1.65],
      ['in',rampX+1.65],['EV',-6.98],['walk',0],['fee',5.57],['showroom',f===99?17.06:f===100?11.382:13.366]]){
      if(!bySign.has(name)){
        if(name==='walk'&&d===1)continue
        fail('missing '+name)
        continue
      }
      const list=bySign.get(name)
      const near=Math.min(...list.map(q=>q[2]))
      const front=parts.filter(p=>p.high[2]>near+.00001&&p.high[1]>1.29&&p.low[1]<7.78)
      for(const offset of [-4.2,0,6.3]){
        const from=[x+offset,offset===0?1.679:1.31,v+(offset===0?8.299:10.65)]
        for(const dest of list){
          const dir=sub(dest,from)
          rays++
          for(const p of front){
            if(p.high[2]<dest[2]+.00001||p.low[1]>dest[1]||p.high[0]<Math.min(from[0],dest[0])||
              p.low[0]>Math.max(from[0],dest[0])||p.high[1]<from[1])continue
            if(p.clearanceFaces.some(t=>{const k=ray(t,from,dir);return k>0&&k<.99999}))
              fail('sign '+name+' '+ref(p))
          }
        }
      }
    }
  }
  const [ox,oy,oz]=ev.charger,[ix,iy,iz]=ev.interaction
  body('operator',ix,iy,iz,1,0,.365,.397,.04,2.1)
  body('passage',-3.37,iy,iz,1,0,1.21,.487,.064,2.1)
  floor('operator',ix,iy,iz,.017)
  if(d>0){
    // Sight lines to the active card reader, display and receipt slot.
    for(const h of [1.286,1.474,1.736])for(const offset of [-.177,.177]){
      const from=[5.553+offset,h,v-1.955]
      for(const [a,y,q] of [[.423,1.298,.297],[-.139,1.514,.274],[0,.978,.277],[0,2.076,.171]]){
        const dest=[5.553+a,y,v-3.33+q],dir=sub(dest,from)
        rays++
        for(const p of parts){
          if(p.high[2]<dest[2]||p.low[2]>from[2]||p.high[0]<Math.min(from[0],dest[0])||
            p.low[0]>Math.max(from[0],dest[0])||p.low[1]>Math.max(from[1],dest[1])||
            p.high[1]<Math.min(from[1],dest[1]))continue
          if(p.clearanceFaces.some(t=>{const k=ray(t,from,dir);return k>0&&k<.999}))
            fail('pay station '+ref(p))
        }
      }
    }
    for(const eye of [1.29,1.62,1.82])for(const offset of [-.16,.16])
      for(const row of [1.363,1.479])for(let i=-4;i<=4;i++){
        const from=[ix+offset,iy+eye,iz],dest=[ox+.136+i*.039,oy+row,oz+.3578]
        const dir=sub(dest,from)
        rays++
        for(const p of parts){
          if(p.high[2]<dest[2]||p.low[2]>from[2]||p.high[0]<Math.min(from[0],dest[0])||
            p.low[0]>Math.max(from[0],dest[0])||p.low[1]>Math.max(from[1],dest[1])||
            p.high[1]<Math.min(from[1],dest[1]))continue
          if(p.clearanceFaces.some(t=>{const k=ray(t,from,dir);return k>0&&k<.999}))
            fail('tariff '+ref(p))
        }
      }
  }
  // Run the entire approach, not just the straight final meters. Clip
  // against both solid ends of the curb at its actual street elevation.
  for(const edge of [11,13,15,16]){
    const {turnIn,turnOut,approach,edgeIndex,exitIndex,bay,turnRadius}=garageEV(f,edge)
    const curb=v+edge-6.07
    if(turnIn[edgeIndex]!==approach[0]||Math.abs(approach[0][2]-curb)>.00001)
      fail('missing edge')
    if(turnOut[0]!==bay||Math.abs(turnOut[exitIndex][2]-curb)>.00001||
      turnOut.at(-1)[0]>=turnOut.at(-2)[0]||turnOut.at(-1)[2]!==turnIn[0][2])fail('departure')
    for(const path of [turnIn,turnOut])for(let i=1;i+1<path.length;i++){
      const [a,,b]=sub(path[i],path[i-1]),[c,,d]=sub(path[i+1],path[i])
      const twiceArea=Math.abs(a*d-b*c)
      const R=Math.hypot(a,b)*Math.hypot(c,d)*Math.hypot(a+c,b+d)/(2*twiceArea)
      if(!(R>=6.099))fail('turn radius '+edge+'/'+i+' '+R)
    }
    for(const id of [0,4,6,9]){
      const k=chassis(id),[len,wid,ht]=spec[k],W=wid*.5,L=len*.5
      const name='charge '+id+'/'+edge
      for(const path of [turnIn,turnOut])for(const [i,p] of path.entries()){
        const q=sub(path[Math.min(path.length-1,i+1)],path[Math.max(0,i-1)])
        const mag=Math.hypot(q[0],q[2]),c=q[2]/mag,s=q[0]/mag,[x,y,z]=p
        body(name+(path===turnIn?' in':' out'),x,y,z,c,s,W,L,.086,ht)
        const corners=[[-W,-L],[-W,L],[W,L],[W,-L]].map(([u,t])=>[x+c*u+s*t,z-s*u+c*t])
        for(const interval of [[-u,garageAxis-6.85],[garageAxis+6.85,u]])
          if(clips(corners,[interval,[curb-.29,curb+.035]]))fail(name+' kerb at '+i+' '+xyz(p))
        for(const q of axles[k])for(const hand of [-1,1]){
          const u=hand*rolling[k][1],X=x+c*u+s*q,Z=z-s*u+c*q
          if(Z<v-.001)floor(name,X,step(v-Z),Z,.017)
        }
      }
      if(Math.hypot(W,L)>turnRadius-.05)fail(name+' diameter')
      if(edge===13)for(let j=0;j<=72;j++){
        const a=j*Math.PI/72
        body(name+' turning',...bay,-Math.cos(a),Math.sin(a),W,L,.078,ht)
      }
    }
  }
  // The upper public apron needs to accommodate the longest fleet body.
  for(const hand of [-1,1])for(const id of [4,5]){
    const [len,wid,ht]=spec[id],L=len*.5,W=wid*.5
    const x=rampX+hand*1.656
    for(let j=0;j<=80;j++){
      const z=start+(end-start)*j/80
      const gradient=(run(z+L)-run(z-L))/(2*L)
      const base=(run(z+axles[id][0])+run(z+axles[id].at(-1)))*.5
      body('ramp '+id,x,base,z,1,0,W,L,.129,ht,gradient,false)
      for(const s of [-1,1])floor('ramp',x+s*rolling[id][1],run(z),z,d===0?.035:.018)
    }
  }
  const lo=rampX-rampHalf+.12,hi=u-2.49
  body('upper aisle',.5*(lo+hi),landing,-v+4.98,1,0,.5*(hi-lo),2.98,.106,3.22)
  for(const p of survey)if(!p.every(Number.isFinite)||p[2]<=0||p[3]<=0||p[5]<=0)fail('survey malformed')
  console.log(tag,idx.length/3,'tri',pos.length/3,'vertices',survey.length,'boxes',cells.length,'vehicles',issues.size,'issues')
  for(const item of [...issues].slice(0,+(process.env.LIMIT??80)))console.log(tag,item)
  draws++;triangles+=idx.length/3;bad+=issues.size
  if(sample){
    if(fleet)for(const q of plan.positions)if(q.y===landing){
      const car=new Works()
      fleet(car,theme,q.id,Math.min(1,d))
      subjects.push({...q,g:car.g})
    }
    const a=plan.cars.find(c=>c.id>12)
    const views=[
      [[5.131,1.678,v+19.721],[u*.391+3.743,2.835,v-.36],.999],
      [[a.x-2.121,1.535,v+3.329],[a.x+.086,1.394,a.z+.411],.813],
      [[a.x-2.463,1.473,v-1.664],[a.x+1.112,1.487,a.z-2.013],.966],
    ]
    for(const [col,view] of views.entries()){
      const {pixels,width,height}=picture(subjects,...view)
      const input=await sharp(pixels,{raw:{width,height,channels:3}}).resize(W,H).png().toBuffer()
      tiles.push({input,left:col*(W+gap),top:(f-99)*(H+gap)})
    }
  }
}
for(const theme of themes){
  tiles.length=0
  for(const f of [99,100,101])for(const edition of [2,3])for(const ch of levels)await check(theme,f,+ch,edition)
  if(sharp){
    const out='sales-'+theme+'.jpg'
    const create={width:3*W+2*gap,height:3*H+2*gap,channels:3,background:'#26292b'}
    await sharp({create}).composite(tiles).jpeg({quality:95,chromaSubsampling:'4:4:4'}).toFile(out)
    console.log(out,'Rows ROTHE, SEN, HARROW. Columns street, display, entrance. Static model paint,',
      fleet?'fleet loaded.':'empty platforms.','Geometry only. Glass and lighting shaders require live flight.')
  }
}
console.log({draws,sweeps,tyres,rays,triangles,film,displays,panes,vehicles,bad})
if(bad&&process.env.STRICT!=='0')process.exitCode=1

// Exterior and interior use one perspective projection. Clip at the eye
// before division, including the floor and ceiling the viewer stands between.
function picture(subjects,eye,target,angle){
  const width=2*W,height=2*H,focal=height/(2*Math.tan(angle*.5))
  const ahead=unit(sub(target,eye)),right=unit(cross(ahead,[0,1,0])),up=unit(cross(right,ahead))
  const depth=new Float32Array(width*height).fill(Infinity)
  const pixels=Buffer.alloc(3*depth.length,178)
  const near=.074,half=width*.5,centre=height*.5
  function draw(a,b,c){
    const A=1/a[2],B=1/b[2],C=1/c[2]
    const x=half+focal*a[0]*A,y=centre-focal*a[1]*A
    const u=half+focal*b[0]*B-x,t=centre-focal*b[1]*B-y
    const v=half+focal*c[0]*C-x,w=centre-focal*c[1]*C-y
    const det=u*w-t*v
    if(det<1e-8)return
    const l=Math.max(0,Math.floor(x+Math.min(0,u,v))),r=Math.min(width,Math.ceil(x+Math.max(0,u,v)))
    const low=Math.max(0,Math.floor(y+Math.min(0,t,w))),high=Math.min(height,Math.ceil(y+Math.max(0,t,w)))
    for(let j=low;j<high;j++)for(let i=l;i<r;i++){
      const dx=i+.5-x,dy=j+.5-y,f=(dx*w-dy*v)/det,h=(dy*u-dx*t)/det
      if(f<0||h<0||f+h>1)continue
      const aa=A*(1-f-h),bb=B*f,cc=C*h,d=1/(aa+bb+cc),k=j*width+i
      if(d>=depth[k])continue
      depth[k]=d
      for(let q=0;q<3;q++)pixels[k*3+q]=Math.min(255,Math.round(d*(aa*a[q+3]+bb*b[q+3]+cc*c[q+3])))
    }
  }
  for(const {g,x=0,y=0,z=0,c=1,s=0} of subjects){
    const buffer=[]
    const orient=(a,b,d)=>[a*c+d*s,b,d*c-a*s]
    for(let i=0;i<g.pos.length;i+=3){
      const p=orient(g.pos[i],g.pos[i+1],g.pos[i+2])
      const u=sub([x+p[0],y+p[1],z+p[2]],eye)
      const n=orient(g.norm[i],g.norm[i+1],g.norm[i+2]),k=i/3
      const emissive=g.finish[k*2+1]===70
      const soft=Math.max(0,.41*n[0]+.744*n[1]+.527*n[2])
      const facing=Math.max(0,-dot(u,n)/Math.max(.001,Math.hypot(...u)))
      const gain=255*(emissive?1.46:.526+.535*soft+.247*facing)
      buffer.push([dot(u,right),dot(u,up),dot(u,ahead),
        g.tint[k*4]*gain,g.tint[k*4+1]*gain,g.tint[k*4+2]*gain])
    }
    for(let i=0;i<g.idx.length;i+=3){
      const a=buffer[g.idx[i]],b=buffer[g.idx[i+1]],h=buffer[g.idx[i+2]]
      if(Math.min(a[2],b[2],h[2])>=near){draw(a,b,h);continue}
      if(Math.max(a[2],b[2],h[2])<near)continue
      const poly=[]
      let prev=h
      for(const v of [a,b,h]){
        if((prev[2]<near)!==(v[2]<near)){
          const t=(near-prev[2])/(v[2]-prev[2])
          poly.push(prev.map((x,k)=>x+t*(v[k]-x)))
        }
        if(v[2]>=near)poly.push(v)
        prev=v
      }
      for(let j=2;j<poly.length;j++)draw(poly[0],poly[j-1],poly[j])
    }
  }
  const taps=[-1,1,-width,width,-width-1,-width+1,width-1,width+1]
  for(let i=0;i<depth.length;i++){
    if(!Number.isFinite(depth[i]))continue
    let gain=1
    for(const k of taps){
      if(depth[i+k]+.012<depth[i])gain-=.035
      if(depth[i+k*5]+.071<depth[i])gain-=.022
      if(depth[i+k*18]+.233<depth[i])gain-=.018
    }
    for(let j=0;j<3;j++)pixels[3*i+j]=Math.round(pixels[3*i+j]*gain)
  }
  return {pixels,width,height}
}
