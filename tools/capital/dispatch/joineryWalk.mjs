// Hosted only. THEMES=badlands node tools/capital/dispatch/joineryWalk.mjs seatplan/live.json
// PAIR=0 for only wide views. Optional SASH=tea,bistro subset.
// PLAN consumes joineryWalk.json. Every pose is fixed at walking height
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


const {diningRoom}=await library('merchants/diningPlan.ts')
const {addressModel}=await library('../urban/models.ts')
const {estateIndex,clients,firstAddition}=await library('../urban/estates/ledger.ts')
const {isBranch}=await library('branches/survey.ts')
const roles=['bread','tea','grill','bistro','coffee','steam']
const trades=process.env.SASH?.split(',')??roles
for(const id of trades)assert(roles.includes(id),'unknown trade '+id)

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
  const left=min(lease(p,0),lease(p,p.width)),right=left+p.width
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
    const {x:mid,width,bottom,top}=p.panes[index]
    const v=max(bottom+.095,.538),high=min(top-.131,2.143)
    for(let col=-3;col<=3;col++)for(let j=0;j<8;j++){
      const u=mid+(width-.187)*col*.136
      samples.push([p.side*u,v+(high-v)*j/7,0])
    }
  }
  // The apparent centre of a large doorway from an oblique angle lies
  // on the outside joint. Aim past it, into the centre of the real opening.
  const doorway=eye[0]+(p.side*p.door-eye[0])*d/(d+.279)
  samples.push([doorway,1.498,0])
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
  const evaluation={triangles:tris.length/9,profiles,entry:+hatch.toFixed(4)}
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
      const p=diningRoom(theme,index,side)
      if(p&&trades.includes(p.sash))tenants.push({item,p})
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
function door(row,item,p,nearby) {
  const {lot}=item,{w}=row,k=p.sash
  const a=p.panes[2],x=(p.door*.38+a.x*.62)*p.side
  // Include the entire first light and the access pocket. A little
  // extra headroom shows the mounting of the header beneath the sign.
  const ends=[p.inner-.23,a.x+a.width*.5+.154].map(t=>t*p.side)
  const front=p.front+p.depth
  const corners=ends.flatMap(u=>[.083,3.291].map(y=>[u,y,front+.281]))
  const target=[x,1.536,front-.212],at=world(lot,target)
  const through=[...corners,[p.side*p.door,1.44,front],[p.side*a.x,1.537,front],[p.side*p.galley,1.486,front]]
    .map(q=>world(lot,q))
  for(const r of [4.208,3.744,5.093,3.46]){
    for(const offset of [-.188,.206,.051,-.037,.326]){
      const eye=[x+p.side*offset*r,1.65,front+r],from=world(lot,eye),here=local(w,from)
      if(abs(here[0])>w[2]-.46||abs(here[2])>w[3]-.46||abs(here[1]-1.65)>.091)continue
      const lens=fit(eye,target,corners)
      if(lens>1.185)continue
      if(nearby.some(a=>inBox(a.lot,from,from,.4)||through.some(q=>inBox(a.lot,from,q,.055))))continue
      const info=readings(item,p,eye,[2]),s=info.profiles[0]
      if(info.entry<1.091||s.open<35||s.far<8||s.work<5)continue
      const name=town+'-joinery-'+k+'-door'
      return {pose:{name,from:round(from),at:round(at),fov:+lens.toFixed(5),metric:true,wait:174},
        stats:{name,ward:row.i,tenant:p.word,owner:item.id,height:+here[1].toFixed(5),eye:round(eye),
          frontage:p.width,side:p.side,firstWidth:a.width,...info}}
    }
  }
}

function fit(eye,target,corners){
  const f=unit(sub(target,eye)),b=unit(cross([0,1,0],f)),up=cross(f,b)
  let fov=.424
  for(const c of corners){
    const ray=sub(c,eye)
    fov=max(fov,2*atan(1.057*max(abs(dot(up,ray)),abs(dot(b,ray))/1.666)/dot(f,ray)))
  }
  return fov
}

const pairs=process.env.PAIR!=='0'

// Fit the complete shop, including its rain hood and both end shoes.
// Restrict the camera to the same signable plot. Five receded windows
// don't count as one big clear window if the door is blocked by a pier.
function frame(row,item,p){
  const {lot}=item,{w}=row
  const id=p.sash,centre=lease(p,p.width*.5),front=p.front+p.depth
  const left=centre-p.width*.5-.174,right=centre+p.width*.5+.174
  const visible=Array.from({length:p.bays-2},(_,j)=>j+2)
  const sides=[left,right].flatMap(x=>[.017,5.185].map(y=>[x,y,front+.283]))
  const safe=sides.concat([[p.side*p.door,1.65,front],[p.side*p.galley,1.28,front]])
  for(const index of visible){
    const a=p.panes[index]
    for(const y of [.87,1.668,2.22])for(const offset of [-.382,0,.382]){
      safe.push([p.side*(a.x+offset*a.width),y,front])
    }
  }
  const bounds=safe.map(pt=>world(lot,pt))
  const reach=max(6.23,p.width*1.196)
  const nearby=surroundings(row).filter(a=>a!==item&&a.lot[4]<lot[4]+5.424&&a.lot[4]+a.lot[5]>lot[4]+.2&&
    hypot(lot[0]-a.lot[0],lot[1]-a.lot[1])<hypot(lot[2],lot[3])+hypot(a.lot[2],a.lot[3])+reach+5)
  const target=[centre,2.233,front-.096],at=world(lot,target)
  let companion
  for(const portion of [.724,.61,.885,.529,1.113]){
    const distance=max(6.327,p.width*portion)
    for(const skew of [-.083,.057,-.178,.142,.004]){
      const eye=[centre+skew*p.width*p.side,1.65,front+distance]
      const from=world(lot,eye),here=local(w,from)
      if(abs(here[0])>w[2]-.45||abs(here[2])>w[3]-.45||abs(here[1]-1.65)>.091){
        failure(id+' outside');continue
      }
      const fov=fit(eye,target,sides)
      if(fov>1.169){failure(id+' crop');continue}
      if(nearby.some(a=>inBox(a.lot,from,from,.46)||bounds.some(t=>inBox(a.lot,from,t,.055)))){
        failure(id+' neighbor');continue
      }
      const info=readings(item,p,eye,visible)
      if(info.entry<1.17){failure(id+' short door');continue}
      const minOpen=min(...info.profiles.map(r=>r.open))
      const minFar=min(...info.profiles.map(r=>r.far))
      if(minOpen<35||minFar<6||info.profiles[0].work<5){
        failure(id+' equipment or posts');continue
      }
      if(pairs){
        companion=door(row,item,p,nearby)
        if(!companion)return failure(id+' matched door')
      }
      const name=town+'-joinery-'+id
      plans.push({name,from:round(from),at:round(at),fov:+fov.toFixed(5),metric:true,wait:185})
      diagnostic.push({name,tenant:p.word,owner:item.id,ward:row.i,lot:round(lot),eye:round(eye),
        side:p.side,height:+here[1].toFixed(5),frontage:p.width,bays:visible.length,minOpen,minFar,
        surfaceSamples:56*visible.length,clearanceSamples:bounds.length,...info})
      if(companion){plans.push(companion.pose);diagnostic.push(companion.stats)}
      poses.add(id)
      return true
    }
  }
  return false
}

const availability={}
for(const id of trades){
  const options=[]
  for(const row of wards)for(const {item,p} of row.tenants)if(p.sash===id)
    options.push({row,item,p,rank:row.rank-.378*abs(p.width-17)})
  options.sort((a,b)=>b.rank-a.rank)
  availability[id]=options.length
  for(const {row,item,p} of options)if(frame(row,item,p))break
}
const missing=trades.filter(k=>!poses.has(k))
console.log(JSON.stringify({theme,availability,missing,rejected:failures,diagnostic},null,2))
writeFileSync('joineryWalk.json',JSON.stringify(plans,null,2)+'\n')
writeFileSync('joineryWalk-survey.json',JSON.stringify(diagnostic,null,2)+'\n')
assert.equal(missing.length,0)
