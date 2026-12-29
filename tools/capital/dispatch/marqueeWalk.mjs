// Hosted only. THEMES=badlands node tools/capital/dispatch/marqueeWalk.mjs seatplan/live.json
// PLAN consumes marqueeWalk.json. Every pose is fixed at walking height
// and measures occupied room depth through the installed glass.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Works,library,root} from '../terrace/load.mjs'
import {registerHooks} from 'node:module'

// Capture the actual master on its signed face while the building is drawn.
// Work with whichever Works wrapper the installed model uses.
let installed
globalThis.auditHead=(issue,args)=>{
  if(!installed)return issue(...args)
  const {p,caps}=installed
  const [owner,m,center,,,,,mode]=args
  const g=owner.g,start=g.idx.length,result=issue(...args)
  const [x,y,z]=center
  if(m.name!==p.m.name||x*p.side<p.start||x*p.side>p.start+p.w||z<p.front)return result
  const group=y>3.53?mode:'film'
  const pts=[]
  for(let j=start;j<g.idx.length;j+=3){
    const a=3*g.idx[j],c=3*g.idx[j+1],d=3*g.idx[j+2]
    if([a,c,d].some(i=>Math.abs(g.pos[i+2]-z)>.000015))continue
    pts.push([(g.pos[a]+g.pos[c]+g.pos[d])/3,(g.pos[a+1]+g.pos[c+1]+g.pos[d+1])/3,z])
  }
  pts.sort((a,b)=>a[0]-b[0])
  if(pts.length)caps[group]=Array.from({length:min(21,pts.length)},(_,j)=>pts[Math.round(j*(pts.length-1)/max(1,min(21,pts.length)-1))])
  return result
}
const file=new URL('citykit/merchants/lettering.ts',root).href
const hook=registerHooks({load(url,context,next){
  const f=next(url,context)
  if(url!==file)return f
  const src=typeof f.source==='string'?f.source:new TextDecoder().decode(f.source)
  const patched=src.replace('export function signature(','function issue(')
  assert.notEqual(patched,src)
  return {...f,source:patched+'\nexport function signature(...args){return globalThis.auditHead(issue,args)}\n'}
}})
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
const plans=[],diagnostic=[],failures={}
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

const {picture}=await library('merchants/trades/matineeFilm.ts')
hook.deregister()
const roles=['theatre','sound','nursery']
const sections=new Map(),coverage=new Map()
const lease=(p,x)=>p.side*(p.start+x)

// Work in the signed address frame. Include both walls and furnishings
// of the real assembled building, including details facing away.
function room(item,p){
  const key=[item.f,item.k,p.side].join('/')
  if(sections.has(key))return sections.get(key)
  const t=new Works()
  const caps={}
  installed={p,caps}
  addressModel(t,theme,item.f,item.k,2)
  installed=undefined
  const {pos,idx}=t.g
  const left=min(lease(p,0),lease(p,p.w)),right=left+p.w
  const xy=[]
  for(let j=0;j<idx.length;j+=3){
    const a=3*idx[j],b=3*idx[j+1],c=3*idx[j+2]
    if(max(pos[a],pos[b],pos[c])<left-1.14||min(pos[a],pos[b],pos[c])>right+1.14||
      min(pos[a+1],pos[b+1],pos[c+1])>4.891||max(pos[a+1],pos[b+1],pos[c+1])<.037||
      max(pos[a+2],pos[b+2],pos[c+2])<p.front-.045)continue
    for(const k of [a,b,c])xy.push(pos[k],pos[k+1],pos[k+2])
  }
  if(sections.size>=12)sections.delete(sections.keys().next().value)
  const drawing={tris:Float64Array.from(xy),caps}
  sections.set(key,drawing)
  return drawing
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
      if(p&&roles.includes(p.m.business))tenants.push({item,p})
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

const samples=(left,right,bottom,top,z,columns,rows)=>{
  const out=[]
  for(let i=0;i<columns;i++)for(let j=0;j<rows;j++)
    out.push([left+(right-left)*(i+.5)/columns,bottom+(top-bottom)*(j+.5)/rows,z])
  return out
}
function readings(item,p,eye,close){
  const k=[item.f,item.k,p.side,close,...round(eye)].join('/')
  if(coverage.has(k))return coverage.get(k)
  const {tris,caps}=room(item,p),ref=p.front+p.depth,d=eye[2]-ref
  const theatre=p.m.business==='theatre',film=theatre?picture(p):undefined
  const half=theatre?film.w*.45:(p.right-p.left)*.487
  const mid=lease(p,(p.left+p.right)*.5)
  const target=samples(mid-half,mid+half,theatre?1.391:.512,theatre?2.55:2.446,
    theatre?p.front+.26:ref-.75,15,8)
  const ink=close?caps.film:[...(caps.name??[]),...(caps.seal??[]),...(caps.film??[])]
  if(!ink?.length||!caps.name||!caps.seal||theatre&&!caps.film){
    failure('missing actual signs');return
  }
  const all=ink.concat(target)
  const samples0=all.map(([x,y,z])=>{
    const q=d/(eye[2]-z)
    return [eye[0]+(x-eye[0])*q,eye[1]+(y-eye[1])*q,0]
  })
  for(let j=0;j<tris.length;j+=9){
    const a=1/(eye[2]-tris[j+2]),b=1/(eye[2]-tris[j+5]),c=1/(eye[2]-tris[j+8])
    if(a<=0||b<=0||c<=0)continue
    const x=eye[0]+(tris[j]-eye[0])*d*a,y=eye[1]+(tris[j+1]-eye[1])*d*a
    const bx=eye[0]+(tris[j+3]-eye[0])*d*b,by=eye[1]+(tris[j+4]-eye[1])*d*b
    const cx=eye[0]+(tris[j+6]-eye[0])*d*c,cy=eye[1]+(tris[j+7]-eye[1])*d*c
    const ux=bx-x,uy=by-y,vx=cx-x,vy=cy-y,det=ux*vy-uy*vx
    if(abs(det)<1e-13)continue
    const lo=min(x,bx,cx),hi=max(x,bx,cx),low=min(y,by,cy),high=max(y,by,cy)
    for(const s of samples0){
      if(s[0]<lo||s[0]>hi||s[1]<low||s[1]>high)continue
      const u=((s[0]-x)*vy-(s[1]-y)*vx)/det,v=(ux*(s[1]-y)-uy*(s[0]-x))/det
      if(u<0||v<0||u+v>1)continue
      s[2]=max(s[2],a+(b-a)*u+(c-a)*v)
    }
  }

  let blocked=0,visible=0,work=0
  for(const [j,s] of samples0.entries()){
    const z=s[2]===0?-Infinity:eye[2]-1/s[2]
    if(j<ink.length){
      if(abs(z-all[j][2])>.00019)blocked++
    }else if(theatre){
      if(z>=p.front+.245&&z<=p.front+.319)visible++
    }else if(z>p.front+.103&&z<=ref-.126){
      visible++
      if(z>=p.front+.243)work++
    }
  }
  const reading={visible,work,samples:target.length,letters:ink.length,blocked}
  coverage.set(k,reading)
  return reading
}
function propose({row,item,p},close){
  const {w,i:ward}=row,{lot}=item
  const key=close?'film':p.m.business
  const front=p.front+p.depth,center=lease(p,p.w*.5)
  const near=surroundings(row).filter(a=>a!==item&&a.lot[4]<lot[4]+6&&a.lot[4]+a.lot[5]>lot[4]+.16&&
    hypot(lot[0]-a.lot[0],lot[1]-a.lot[1])<hypot(lot[2],lot[3])+hypot(a.lot[2],a.lot[3])+27)
  const art=p.m.business==='theatre'?picture(p):undefined
  const aim=close?[lease(p,art.mid),1.854,p.front+.263]:[center,2.376,front-.078]
  const bounds=close?
    [aim[0]-art.w*.553,aim[0]+art.w*.553].flatMap(x=>[1.075,2.698].map(y=>[x,y,p.front+.221])):
    [center-p.w*.515,center+p.w*.515].flatMap(x=>[.032,4.789].map(y=>[x,y,front+.097]))
  let best
  const sense=p.side*p.hand
  for(const dist of close?[2.509,3.175,2.032]:[max(6.924,p.w*.783),p.w*.927,max(5.86,p.w*.682)]){
    for(const angle of close?[.084,-.112,.203,-.214]:[.127,-.133,.051,-.061]){
      const eye=[aim[0]+sense*dist*angle,1.65,front+dist]
      const from=world(lot,eye),at=world(lot,aim),here=local(w,from)
      if(abs(here[0])>w[2]-.49||abs(here[2])>w[3]-.49||abs(here[1]-1.65)>.091){
        failure(key+' outside');continue
      }
      const f=unit(sub(aim,eye)),right=unit(cross([0,1,0],f)),up=cross(f,right)
      let fov=close?.394:.559
      for(const q of bounds){
        const d=sub(q,eye)
        fov=max(fov,2*atan(1.068*max(abs(dot(up,d)),abs(dot(right,d))/1.675)/dot(f,d)))
      }
      if(fov>1.189){failure(key+' crop');continue}
      const safe=bounds.concat([aim,[aim[0],1.65,front],[aim[0],2.428,front]]).map(a=>world(lot,a))
      if(near.some(a=>inBox(a.lot,from,from,.386)||safe.some(c=>inBox(a.lot,from,c,.082)))){
        failure(key+' neighbor');continue
      }
      const info=readings(item,p,eye,close)
      if(!info||info.blocked){failure(key+' lettering');continue}
      if(info.visible<(art?61:58)||(!art&&info.work<9)){failure(key+' lost display');continue}
      const score=info.visible+.173*info.work+abs(angle)*11
      if(best&&best.score>=score)continue
      const name=town+'-marquee-'+key
      best={score,pose:{name,from:round(from),at:round(at),fov:+fov.toFixed(5),metric:true,wait:196},
        survey:{name,owner:item.id,ward,index:p.index,tenant:p.word,shop:p.m.name,film:art?.show,
          lot:round(lot),eye:round(eye),height:+here[1].toFixed(5),target:round(aim),...info}}
      if(info.visible>92)return best
    }
  }
  return best
}

for(const role of roles){
  const sites=[]
  for(const row of wards)for(const {item,p} of row.tenants)if(p.m.business===role){
    const premiere=role==='theatre'&&['crossing','drift','ore'].includes(picture(p).show)
    sites.push({row,item,p,rank:row.rank+(premiere?50:0)})
  }
  sites.sort((a,b)=>b.rank-a.rank)
  for(const site of sites){
    const wide=propose(site,false)
    if(!wide)continue
    const pair=role==='theatre'?[wide,propose(site,true)]:[wide]
    if(!pair.every(Boolean))continue
    for(const result of pair){plans.push(result.pose);diagnostic.push(result.survey)}
    break
  }
}
console.log(JSON.stringify({theme,failures,diagnostic},null,2))
writeFileSync('marqueeWalk.json',JSON.stringify(plans,null,2)+'\n')
writeFileSync('marqueeWalk-survey.json',JSON.stringify(diagnostic,null,2)+'\n')
assert.equal(plans.length,4)
