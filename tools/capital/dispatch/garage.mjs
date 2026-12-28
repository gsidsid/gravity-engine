// Hosted Node 24. Check surveyed and rendered garage clearances with the
// full-size vehicle envelopes, including the steering clearance of mirrors.
import {Works,library} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'
const {garage}=await library('garages/index.ts')
const {garageBoxes}=await library('garages/contacts.ts')
const {rampX,rampHalf,garageAxis,garageEV,step}=await library('garages/plan.ts')
const {property,landing}=await library('garages/parcel.ts')
const {chassis}=await library('mobility/workshop/identity.ts')
const {spec,rolling,axles}=await library('../urban/fleet/schedule.ts')
const {sub,dot,cross}=await library('../vessel/geometry.ts')
const at=(a,i)=>a.slice(i*3,i*3+3)
const xyz=p=>p.map(k=>+k.toFixed(4)).join(',')
const ref=p=>p.method+'('+xyz(p.low.map((x,i)=>(x+p.high[i])*.5))+')'
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const levels=process.env.DETAIL??'012'
let sweeps=0,tyres=0,rays=0,draws=0,bad=0,triangles=0,film=0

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
function check(theme,f,d){
  const tag=theme+'/'+f+'/'+d,issues=new Set()
  const w=new Works(),finish=capture(w)
  const {u,v,h,run,end,start,cells}=property(f)
  const survey=Array.from(garageBoxes([0,0,u,v,0,h,1,0,f],true),o=>o.box)
  garage(w,theme,f,d)
  const parts=finish(),{pos,norm,idx}=w.g,raw=w.g.content()
  const bounds=[[-u,u],[0,h],[-v,v]]
  const fail=k=>issues.add(k)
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
    body('park '+id,x,y,z,c,s,wid*.5,len*.5,.074,ht,0,false)
    for(const q of axles[k])for(const hand of [-1,1]){
      const u=hand*rolling[k][1]
      floor('park '+id,x+u*c+q*s,y,z-u*s+q*c,.009)
    }
  }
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
        (Y>5.3?'parking':X<rampX?'out':'in'):X< -3.38?'EV':X<3.38?'walk':'service'
      const list=bySign.get(heading)??[]
      const [a,b,c]=part.clearanceFaces[0]
      list.push(a.map((k,i)=>(k+b[i]+c[i])/3))
      bySign.set(heading,list)
    }
    const {bed}=property(f)
    for(const [name,x] of [['P',-20.2],['headroom',-20.2],['parking',rampX],['out',rampX-1.65],
      ['in',rampX+1.65],['EV',-6.98],['walk',0],['service',bed]]){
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
}
for(const theme of themes)for(const f of [99,100,101])for(const ch of levels)check(theme,f,+ch)
console.log({draws,sweeps,tyres,rays,triangles,film,bad})
if(bad&&process.env.STRICT!=='0')process.exitCode=1
