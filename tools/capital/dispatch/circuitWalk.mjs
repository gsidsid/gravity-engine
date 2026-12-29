// Hosted only. THEMES=badlands node tools/capital/dispatch/circuitWalk.mjs seatplan/live.json
// PLAN consumes circuitWalk.json. Every pose is fixed at walking height
// and measures occupied room depth through the installed glass.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Works,library} from '../terrace/load.mjs'
const {inventory,furnish}=await library('../urban/fittings.ts')
const {address,building}=await library('../urban/chart.ts')
const {streetPlan}=await library('projectors/plan.ts')
const {interchanges}=await library('mobility/interchanges.ts')
const {sub,dot,cross,unit}=await library('../vessel/geometry.ts')
const signed=JSON.parse(readFileSync(process.argv[2],'utf8'))
const city=signed.capital??signed.site.capital
const [gx,gz,,,,,code]=city.gate
const theme=['alpine','badlands','ice'][code],town=['range','copper','frost'][code]
if(process.env.THEMES)assert(process.env.THEMES.split(',').includes(theme),'seatplan climate mismatch')
const street=streetPlan(city),kit=inventory(theme),turns=[1,0,-1,0]
interchanges(street)
const {abs,min,max,hypot,atan}=Math
const plans=[],diagnostic=[],poses=new Set(),failures={}
const round=p=>p.map(v=>+v.toFixed(5))
const failure=k=>{failures[k]=(failures[k]??0)+1;return false}
function world([a,b,,,floor,,c,s],[x,y,z]){return [a+x*c+z*s,floor+y,b-x*s+z*c]}
function local([x,z,,,y,,c,s],[u,a,v]){return [(u-x)*c-(v-z)*s,a-y,(u-x)*s+(v-z)*c]}
function fixture(w,{piece:p,x,y,z,turn}){
  const a=turns[turn],b=turns[(turn+3)%4],c=w[6],s=w[7]
  const [X,Y,Z]=world(w,[x,y,z])
  return {lot:[X,Z,p.width*.5,p.depth*.5,Y,p.height,c*a-s*b,c*b+s*a],piece:p,id:p.model??p.id}
}
function inBox(lot,a,b,pad=.08){
  const [,,w,h,,height]=lot
  const x=local(lot,a),q=local(lot,b)
  let l=0,r=1
  for(let i=0;i<3;i++){
    const low=i===1?-pad:-(i===0?w:h)-pad,high=(i===0?w:i===1?height:h)+pad
    const d=q[i]-x[i]
    if(abs(d)<1e-7){if(x[i]<low||x[i]>high)return false;continue}
    const p=(low-x[i])/d,e=(high-x[i])/d
    l=max(l,min(p,e));r=min(r,max(p,e))
    if(l>r)return false
  }
  return true
}


const {tenancy}=await library('merchants/trades/plan.ts')
const {addressModel}=await library('../urban/models.ts')
const {estateIndex,clients,firstAddition}=await library('../urban/estates/ledger.ts')
const {isBranch}=await library('branches/survey.ts')
const {serviceOffset}=await library('merchants/trades/circuitFeed.ts')
const roles=['cells']
const trades=process.env.TASKS?.split(',')??roles
for(const id of trades)assert(roles.includes(id),'unknown trade '+id)
const full=process.env.WIDE==='1',wideOnly=process.env.WIDE==='only'
const sections=new Map(),coverage=new Map()
const lease=(p,x)=>p.side*(p.start+x)

// Work in the signed address frame. Include both walls and furnishings
// of the real assembled building, including details facing away.
function room(item,p){
  const key=[item.f,item.k,p.side].join('/')
  if(sections.has(key))return sections.get(key)
  const t=new Works()
  addressModel(t,theme,item.f,item.k,2)
  const {pos,idx}=t.g
  const left=min(lease(p,0),lease(p,p.w)),right=left+p.w
  const xy=[]
  for(let j=0;j<idx.length;j+=3){
    const a=3*idx[j],b=3*idx[j+1],c=3*idx[j+2]
    if(max(pos[a],pos[b],pos[c])<left-1.14||min(pos[a],pos[b],pos[c])>right+1.14||
      min(pos[a+1],pos[b+1],pos[c+1])>2.964||max(pos[a+1],pos[b+1],pos[c+1])<.037||
      max(pos[a+2],pos[b+2],pos[c+2])<p.front-.045)continue
    for(const k of [a,b,c])xy.push(pos[k],pos[k+1],pos[k+2])
  }
  if(sections.size>=12)sections.delete(sections.keys().next().value)
  const drawing=Float32Array.from(xy)
  sections.set(key,drawing)
  return drawing
}

// Project the room onto the glass from this actual eye. Perspective-
// correct first depths separate a visible machine from the rear liner.
function readings(item,p,eye,lights){
  const k=[item.f,item.k,p.side,lights.join('-'),...round(eye)].join('/')
  if(coverage.has(k))return coverage.get(k)
  const tris=room(item,p),ref=p.front+p.depth,d=eye[2]-ref
  const samples=[]
  for(const index of lights){
    const {l,r,sill,lintel}=p.bays[index]
    const mid=(l+r)*.5,v=max(sill+.081,.428),high=min(lintel-.122,2.439)
    for(let col=-3;col<=3;col++)for(let j=0;j<8;j++){
      const u=mid+(r-l-.124)*col*.138
      samples.push([lease(p,u),v+(high-v)*j/7,0])
    }
  }
  const offset=serviceOffset(p.right-p.left),center=(p.left+p.right)*.5
  const appliances=[
    ['switch',center-p.hand*offset,1.78,.47,.218,.365],
    ['resistor',center+p.hand*offset,2.34,.38,.353,.167],
    ['ammeter',center+(p.index%2?-1:1)*.544-.128,1.31,.816,.14,.142],
  ]
  for(const [,x,y,z,w,h] of appliances){
    const k=d/(eye[2]-p.front-z)
    for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
      const xx=lease(p,x+i*w*.5),yy=y+j*h*.5
      samples.push([eye[0]+k*(xx-eye[0]),eye[1]+k*(yy-eye[1]),0])
    }
  }
  samples.push([lease(p,p.door),1.491,0])
  for(let j=0;j<tris.length;j+=9){
    const a=1/(eye[2]-tris[j+2]),b=1/(eye[2]-tris[j+5]),c=1/(eye[2]-tris[j+8])
    if(a<=0||b<=0||c<=0)continue
    const x=eye[0]+(tris[j]-eye[0])*d*a,y=eye[1]+(tris[j+1]-eye[1])*d*a
    const bx=eye[0]+(tris[j+3]-eye[0])*d*b,by=eye[1]+(tris[j+4]-eye[1])*d*b
    const cx=eye[0]+(tris[j+6]-eye[0])*d*c,cy=eye[1]+(tris[j+7]-eye[1])*d*c
    const ux=bx-x,uy=by-y,vx=cx-x,vy=cy-y,det=ux*vy-uy*vx
    if(abs(det)<1e-13)continue
    const lo=min(x,bx,cx),hi=max(x,bx,cx),low=min(y,by,cy),high=max(y,by,cy)
    for(const s of samples){
      if(s[0]<lo||s[0]>hi||s[1]<low||s[1]>high)continue
      const u=((s[0]-x)*vy-(s[1]-y)*vx)/det,v=(ux*(s[1]-y)-uy*(s[0]-x))/det
      if(u<0||v<0||u+v>1)continue
      s[2]=max(s[2],a+(b-a)*u+(c-a)*v)
    }
  }
  function depth(s){return s[2]===0?-99:1/s[2]-d}
  const hatch=depth(samples.pop())
  const profiles=lights.map((index,i)=>{
    const clear=samples.slice(i*56,(i+1)*56).map(depth)
    let open=0,near=0,far=0,work=0,over=0
    const relief=new Set()
    for(const z of clear){
      if(z<.031){over++;continue}
      if(z<.126||z>p.depth+.137)continue
      open++
      if(z>.987)far++
      if(z<p.depth-.192){
        work++
        if(z<.925)near++
        relief.add(Math.floor(z/.12))
      }
    }
    return {index,open,near,far,work,over,intervals:relief.size}
  })
  const mechanism={}
  for(const [j,[label,,,z]] of appliances.entries()){
    const a=lights.length*56+j*25
    mechanism[label]=samples.slice(a,a+25).filter(sample=>abs(depth(sample)+z-p.depth)<.18).length
  }
  const evaluation={triangles:tris.length/9,profiles,mechanism,entry:+hatch.toFixed(4)}
  coverage.set(k,evaluation)
  return evaluation
}
const wards=[]
for(const [i,w] of street.wards.entries()){
  if(!w[9])continue
  const lots=[],tenants=[]
  for(let j=w[8];j<w[8]+w[9];j++){
    const a=address(street,j)
    if(!a[4])continue
    const f=a[5],k=a[6],index=estateIndex(f)
    const item={lot:building(w,a),f,k,id:'address '+j+' '+f}
    lots.push(item)
    if(f<16||(f>=46&&f<firstAddition)||!clients[index])continue
    for(const side of [-1,1]){
      if(isBranch(f,k)&&side===(f===35?1:-1))continue
      const p=tenancy(theme,index,side)
      if(p&&trades.includes(p.m.business))tenants.push({item,p})
    }
  }
  const rank=min(w[9],16)*.62+min(210,w[2],w[3])*.051-min(15,hypot(w[0]-gx,w[1]-gz)/1620)
  wards.push({i,w,lots,tenants,rank})
}
wards.sort((a,b)=>b.rank-a.rank)
function surroundings(row){
  if(!row.all){
    row.fixtures=furnish(row.w,street,kit).filter(x=>x.y<17).map(s=>fixture(row.w,s))
    row.all=row.lots.concat(row.fixtures)
  }
  return row.all
}
const accepted=new Map()
// Apparatus bounds include the machine and local work light at the back.
const heights={cells:[.419,3.128]}
function frame({row,item,p},wide){
  const {w,i:ward}=row,{lot}=item
  const id=p.m.business,key=wide?id+'-street':id
  const centre=lease(p,p.w*.5),front=p.front+p.depth,span=p.right-p.left
  const near=surroundings(row).filter(a=>a!==item&&a.lot[4]<lot[4]+5.424&&a.lot[4]+a.lot[5]>lot[4]+.2&&
    hypot(lot[0]-a.lot[0],lot[1]-a.lot[1])<hypot(lot[2],lot[3])+hypot(a.lot[2],a.lot[3])+24)
  const bays=p.bays.map(({l,r},i)=>({i,x:(l+r)*.5,width:r-l}))
  const axis=serviceOffset(span)
  const desired=p.left+.5*span
  bays.sort((a,b)=>abs(a.x-desired)-abs(b.x-desired))
  const step=p.hand*(p.scheme===1?-1:1)
  const sway=wide?[.129,-.164,.034]:[.05,-.033,.019,0]
  const gap=wide?max(7.224,p.w*.82):1.704
  let result
  for(const bay of bays.slice(0,1)){
    const mid=wide?centre:lease(p,desired)
    const active=wide?bays.map(a=>a.i):[bay.i]
    const [lower,upper]=wide?[.037,4.994]:heights[id]
    const half=wide?p.w*.5+.139:axis+.43
    const plane=wide?front+.055:p.front+.705
    const point=[mid,wide?2.416:(lower+upper)*.5,wide?front-.056:p.front+.483]
    const bounds=[mid-half,mid+half].flatMap(x=>[lower,upper].map(y=>[x,y,plane]))
    for(const gain of [1,1.156,.831])for(const angle of sway){
      const dist=gap*gain
      const eye=[mid+p.side*step*angle*dist,1.65,front+dist]
      // The fuse rail and discharge rack must both lie inside the hero
      // opening at the front and the back edges of each post flange.
      const m=p.bays[bay.i]
      const limit=(m.r-m.l)*.5-.096
      const spread=max(...[.109,-.113].flatMap(delta=>[-1,1].map(side=>{
        const k=(dist-delta)/(dist+p.depth-.6)
        return abs((eye[0]-mid)*(1-k)+k*(axis+.396)*side)
      })))
      if(!wide&&spread>limit){failure(key+' post');continue}
      const from=world(lot,eye),at=world(lot,point),here=local(w,from)
      if(abs(here[0])>w[2]-.49||abs(here[2])>w[3]-.49||abs(here[1]-1.65)>.091){
        failure(key+' outside');continue
      }
      const f=unit(sub(point,eye)),right=unit(cross([0,1,0],f)),up=cross(f,right)
      let fov=wide?.579:.419
      for(const c of bounds){
        const d=sub(c,eye)
        fov=max(fov,2*atan(1.052*max(abs(dot(up,d)),abs(dot(right,d))/1.666)/dot(f,d)))
      }
      if(fov>1.201){failure(key+' crop');continue}
      const safe=bounds.concat([point,[mid,1.654,front]]).map(a=>world(lot,a))
      if(near.some(a=>inBox(a.lot,from,from,.365)||safe.some(c=>inBox(a.lot,from,c,.063)))){
        failure(key+' neighbor');continue
      }
      const info=readings(item,p,eye,active)
      if(!wide&&min(...Object.values(info.mechanism))<17){failure(key+' equipment');continue}
      if(wide&&info.entry<1.134){failure(key+' closed entry');continue}
      const usable=info.profiles.filter(a=>a.open>=33&&a.far>=9&&a.work>=5&&a.over<13)
      if(!usable.length){failure(key+' no visible equipment');continue}
      const score=max(...usable.map(a=>a.work*1.25+a.intervals*2+min(a.near,7)+a.far*.413+a.open*.16))
        +min(4,abs(angle)*16)-abs(gain-1)*8
      if(result&&result.score>=score)continue
      const name=town+'-circuit-'+key
      result={score,pose:{name,from:round(from),at:round(at),fov:+fov.toFixed(5),metric:true,wait:176},
        survey:{name,owner:item.id,ward,index:p.index,tenant:p.word,shop:p.m.name,business:p.m.business,
          side:p.side,lot:round(lot),eye:round(eye),height:+here[1].toFixed(5),target:round(point),
          frontage:p.w,clearance:wide?null:+(limit-spread).toFixed(4),
          view:wide?'street':'window',samples:56,...info}}
      if(score>(wide?53:68))return result
    }
  }
  return result
}

const availability={}
for(const id of trades){
  const options=[]
  for(const row of wards)for(const {item,p} of row.tenants)if(p.m.business===id){
    const rank=row.rank+min(p.bays.length,4)*.67
    options.push({item,p,row,rank})
  }
  options.sort((a,b)=>b.rank-a.rank)
  availability[id]=options.length
  for(const wide of wideOnly?[true]:full?[false,true]:[false]){
    const key=wide?id+'-street':id
    const paired=accepted.get(id)
    let best,viable=0
    for(const site of paired?[paired,...options.filter(a=>a!==paired)]:options){
      const result=frame(site,wide)
      if(!result)continue
      if(!best||result.score>best.score)best={...result,site}
      if(paired===site||result.score>=51||++viable>=3)break
    }
    if(!best)continue
    accepted.set(key,best.site)
    plans.push(best.pose)
    diagnostic.push(best.survey)
    poses.add(key)
  }
}
const missing=trades.flatMap(id=>wideOnly?[id+'-street']:full?[id,id+'-street']:[id]).filter(id=>!poses.has(id))
console.log(JSON.stringify({theme,availability,missing,rejected:failures,diagnostic},null,2))
writeFileSync('circuitWalk.json',JSON.stringify(plans,null,2)+'\n')
writeFileSync('circuitWalk-survey.json',JSON.stringify(diagnostic,null,2)+'\n')
assert.equal(missing.filter(k=>availability[k.split('-')[0]]>0).length,0)
assert(plans.length>0,'No matching installed room')
