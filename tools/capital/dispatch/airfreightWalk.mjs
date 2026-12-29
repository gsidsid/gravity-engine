// Hosted only. THEMES=ice node tools/capital/dispatch/airfreightWalk.mjs seatplan/live.json [wicketWalk-survey.json]
// Plan local courier views against every physical surface in the installed
// building. Report each sampled part by name, with independent foreground
// obstruction, missing-surface and lens margin checks. All eyes at 1.65 m.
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

const {packing}=await library('merchants/trades/airfreightPress.ts')
const sections=new Map(),lease=(p,x)=>p.side*(p.start+x)
const live=process.argv[3]?JSON.parse(readFileSync(process.argv[3],'utf8')):[]
const original=[]
const tasks=['sorter','reader','transfer']

// Each tuple is the central sample patch on an actual part, in metres.
function appliance(p,id){
  const span=p.right-p.left,w=min(2.706,span*.331)
  const near=d=>p.hand===1?p.left+d:p.right-d
  const rig=near(span-1.796),large=p.scheme===1?-1:1
  const loads=packing(p)
  const stamp=(j,x,y,z,k)=>{
    const [dx,dy,dz]=({carrier:[0,.127,.185],flask:[-.04,.211,.16],case:[-.053,.17,.1845]})[loads[j]]
    return [loads[j],x+k*dx,y+k*dy,z+k*dz+.0032,.107*k,.07*k]
  }
  if(id==='reader'){
    const a=near(.641),u=near(.279+w*.5+.382),z=p.depth-.464
    return {target:[(a+u)*.5,1.175,z+.095],half:[abs(a-u)*.5+.476,.512],patches:[
      stamp(2,u,1.03,z,.793),['lcd',a-.041,1.384,z+.0765,.232,.121],
      ['receipt',a,.911,z,.186,.062],['tare',u, .964,z+.239,.184,.036]]}
  }
  if(id==='transfer'){
    const rest=span-3.746,d=rest<4.484?rest:2.913,x=near(.238+d-.726)
    const h=p.scheme===1?1.232:1.345
    const bed=(p.index+p.scheme)%2?['bag',x+.034,h+.157,.63,.148,.074]:
      ['tote',x,h+.198,.696,.154,.063]
    return {target:[x,1.823,.483],half:[.753,.91],patches:[
      bed,['sheave-L',x-.355,2.331,.485,.046,.046],['sheave-R',x+.355,2.331,.485,.046,.046],
      ['interlock',x,2.541,.7275,.39,.049],['tray',x,h-.056,.8055,.601,.018]]}
  }
  const u=rig+(p.scheme===1?.247:-.243)
  return {target:[rig,1.348,.491],half:[1.667,.822],patches:[
    stamp(0,rig+.998*large,.887,.443,1),stamp(1,rig-.997*large,.887,.439,.747),
    ['scanner',u,1.879,.806,.48,.078],['mailer',u,.911,.595,.332,.037]]}
}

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


function evaluate(item,p,eye,q){
  const tris=room(item,p),ref=p.front+p.depth,d=eye[2]-ref
  const samples=[]
  for(const [id,x,y,z,width,height] of q.patches){
    for(let u=-2;u<=2;u++)for(let v=-2;v<=2;v++){
      const a=lease(p,x+width*.25*u)
      let b=y+height*.25*v,w=z
      if(id==='receipt'){
        // wicketReader.scale feeds a bowed strip out of the slot. Sample
        // the upper face on both runs, from the tear edge to its free end.
        // The datum at z+.17 sits 79 mm BEHIND the protruding paper.
        const t=.247-height*.25*(v+2)
        w=z+t
        b=y+(t<.22?.116+(.22-t)*.012/.041:.081+(.249-t)*.035/.029)
      }
      const depth=eye[2]-p.front-w
      samples.push([eye[0]+(a-eye[0])*d/depth,eye[1]+(b-eye[1])*d/depth,0,depth])
    }
  }
  const l=min(...samples.map(s=>s[0])),r=max(...samples.map(s=>s[0]))
  const low0=min(...samples.map(s=>s[1])),high0=max(...samples.map(s=>s[1]))
  for(let j=0;j<tris.length;j+=9){
    const a=1/(eye[2]-tris[j+2]),b=1/(eye[2]-tris[j+5]),c=1/(eye[2]-tris[j+8])
    if(a<=0||b<=0||c<=0)continue
    const x=eye[0]+(tris[j]-eye[0])*d*a,y=eye[1]+(tris[j+1]-eye[1])*d*a
    const bx=eye[0]+(tris[j+3]-eye[0])*d*b,by=eye[1]+(tris[j+4]-eye[1])*d*b
    const cx=eye[0]+(tris[j+6]-eye[0])*d*c,cy=eye[1]+(tris[j+7]-eye[1])*d*c
    const ux=bx-x,uy=by-y,vx=cx-x,vy=cy-y,det=ux*vy-uy*vx
    if(abs(det)<1e-13)continue
    const lo=min(x,bx,cx),hi=max(x,bx,cx),low=min(y,by,cy),high=max(y,by,cy)
    if(hi<l||lo>r||low>high0||high<low0)continue
    for(const s of samples){
      if(s[0]<lo||s[0]>hi||s[1]<low||s[1]>high)continue
      const u=((s[0]-x)*vy-(s[1]-y)*vx)/det,v=(ux*(s[1]-y)-uy*(s[0]-x))/det
      if(u<0||v<0||u+v>1)continue
      s[2]=max(s[2],a+(b-a)*u+(c-a)*v)
    }
  }

  const visibility=q.patches.map(([id],j)=>{
    let occluded=0,missed=0
    const pts=samples.slice(j*25,(j+1)*25)
    for(const [,,inv,depth] of pts){
      const delta=1/inv-depth
      if(delta<-.032)occluded++
      if(delta>.033)missed++
    }
    return {id,clear:25-occluded-missed,occluded,missed}
  })
  return {triangles:tris.length/9,visibility,worst:min(...visibility.map(v=>v.clear)),
    total:visibility.reduce((n,s)=>n+s.clear,0)}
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
      if(p&&p.use==='dispatch'&&p.m.business==='courier'&&!/^(TRAVEL|BAGS|BAGGAGE)$/.test(p.word))tenants.push({item,p})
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

const options=[]
for(const row of wards)for(const {item,p} of row.tenants)options.push({item,p,row})
for(const a of live){
  const id=a.name.split('-wicket-')[1]
  if(!tasks.includes(id))continue
  const site=options.find(({item,p,row})=>row.i===a.ward&&item.id===a.owner&&p.side===a.side&&p.index===a.index)
  if(site)original.push({name:a.name,...evaluate(site.item,site.p,a.eye,appliance(site.p,id))})
}
function frame({item,p,row},id){
  const {w,i:ward}=row,{lot}=item
  const front=p.front+p.depth
  const near=surroundings(row).filter(a=>a!==item&&a.lot[4]<lot[4]+5.424&&a.lot[4]+a.lot[5]>lot[4]+.2&&
    hypot(lot[0]-a.lot[0],lot[1]-a.lot[1])<hypot(lot[2],lot[3])+hypot(a.lot[2],a.lot[3])+24)

  const q=appliance(p,id),[cx,y,z]=q.target,[a,b]=q.half
  const x=lease(p,cx),point=[x,y,p.front+z]
  const plane=point[2]+(id==='reader'?.147:.303)
  const bounds=[x-a,x+a].flatMap(u=>[y-b,y+b].map(v=>[u,v,plane]))
  const work=q.patches.map(([,u,v,t])=>[lease(p,u),v,p.front+t])
  const safe=[...bounds,...work,point].map(c=>world(lot,c))
  const gap=id==='reader'?1.888:id==='transfer'?2.131:2.49
  let best
  for(const d of [1,.828,1.23])for(const slant of [.174,-.175,.069,-.061,.277,-.312,.003]){
    const eye=[x+slant*gap,1.65,front+gap*d]
    const from=world(lot,eye),at=world(lot,point),here=local(w,from)
    if(abs(here[0])>w[2]-.49||abs(here[2])>w[3]-.49||abs(here[1]-1.65)>.091){
      failure(id+' outside');continue
    }
    const f=unit(sub(point,eye)),right=unit(cross([0,1,0],f)),up=cross(f,right)
    let fov=.362
    for(const c of bounds.concat(work)){
      const u=sub(c,eye)
      fov=max(fov,2*atan(1.047*max(abs(dot(u,up)),abs(dot(u,right))/1.624)/dot(u,f)))
    }
    if(fov>1.16){failure(id+' crop');continue}
    if(near.some(a=>inBox(a.lot,from,from,.365)||safe.some(c=>inBox(a.lot,from,c,.063)))){
      failure(id+' neighbor');continue
    }
    const result=evaluate(item,p,eye,q)
    const score=10*result.worst+result.total-abs(abs(slant)-.174)-abs(1-d)
    if(best&&score<best.score)continue
    const name=town+'-airfreight-'+id
    best={score,pose:{name,from:round(from),at:round(at),metric:true,fov:+fov.toFixed(5),wait:176},
      survey:{name,owner:item.id,index:p.index,side:p.side,shop:p.m.name,ward,eye:round(eye),
        height:+here[1].toFixed(5),target:round(point),packing:packing(p),...result}}
    if(result.worst===25)return best
  }
  return best
}

for(const id of tasks){
  let best,seen=0
  const sites=new Map()
  for(const site of options){
    const k=[site.item.f,site.item.k,site.p.side].join('/')
    if(sites.has(k))continue
    const result=frame(site,id)
    if(!result)continue
    if(!best||best.score<result.score)best=result
    sites.set(k,true)
    if(best.survey.worst===25||++seen>=6)break
  }
  if(!best)continue
  plans.push(best.pose);diagnostic.push(best.survey);poses.add(id)
}
const missing=tasks.filter(id=>!poses.has(id))
const measurements={theme,available:options.length,original,diagnostic,missing,failures}
console.log(JSON.stringify(measurements,null,2))
writeFileSync('airfreightWalk.json',JSON.stringify(plans,null,2)+'\n')
writeFileSync('airfreightWalk-survey.json',JSON.stringify(measurements,null,2)+'\n')
assert.equal(missing.length,0)
for(const row of diagnostic)assert(row.worst>=22,row.name+' obstructed target')
