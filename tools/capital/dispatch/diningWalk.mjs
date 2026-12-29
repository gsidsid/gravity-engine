// Hosted only. THEMES=badlands node tools/capital/dispatch/diningWalk.mjs seatplan/live.json
// PLAN consumes diningWalk.json. Every pose is fixed at walking height
// and measures occupied room depth through the installed glass.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Works,library} from '../terrace/load.mjs'
const {inventory,furnish}=await library('../urban/fittings.ts')
const {forecourt}=await library('layers/forecourt.ts')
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
const {abs,min,max,hypot,tan,atan}=Math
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
const {kioskPlan}=await library('merchants/diningKiosk.ts')
const {addressModel}=await library('../urban/models.ts')
const {estateIndex,clients,firstAddition}=await library('../urban/estates/ledger.ts')
const {isBranch}=await library('branches/survey.ts')
const orders=['galley','stove','tables','corner','lunch','cafe']
const rooms=new Map(),used=new Set(),layout=new Set()

// Intersect both sides of the full installed building. Working in the
// signed drawing frame keeps far-away ward coordinates out of the ray.
function walls(item,view){
  const id=item.piece?item.id:[item.f,item.k,view.side].join('/')
  if(rooms.has(id))return rooms.get(id)
  const t=new Works()
  if(item.piece){item.piece.build(t,true);forecourt(t,theme,item.piece,true)}
  else addressModel(t,theme,item.f,item.k,2)
  const {pos,idx}=t.g,polys=[]
  const at=k=>pos.slice(k,k+3)
  const {front,n,range}=view
  for(let i=0;i<idx.length;i+=3){
    const a=idx[i]*3,j=idx[i+1]*3,k=idx[i+2]*3
    if(max(pos[a],pos[j],pos[k])<range[0]-1||min(pos[a],pos[j],pos[k])>range[1]+1||
      min(pos[a+1],pos[j+1],pos[k+1])>2.59||max(pos[a+1],pos[j+1],pos[k+1])<.33||
      max(n*pos[a+2],n*pos[j+2],n*pos[k+2])<front*n-2.89)continue
    const x=at(a),u=sub(at(j),x),v=sub(at(k),x),face=cross(u,v)
    polys.push({x,u,v,face})
  }
  const result={triangles:polys.length,first(eye,b){
    const d=sub(b,eye)
    let time=Infinity
    for(const {x,u,v,face} of polys){
      const det=dot(d,face)
      if(abs(det)<1e-10)continue
      const a=sub(x,eye),t=dot(a,face)/det
      if(t<.000001||t>=time)continue
      const b=cross(a,d)
      const r=dot(v,b)/det,s=-dot(u,b)/det
      if(r>=0&&s>=0&&r+s<=1)time=t
    }
    return Number.isFinite(time)?abs(d[2])*(time-1):-999
  }}
  rooms.set(id,result)
  return result
}

function meal(item,p){
  if(!p){
    const q=item.piece.window,a=kioskPlan(q)
    return {n:-1,side:1,front:q.glass,range:[-2.38,2.38],door:-a.door,
      seat:-a.seat,width:a.width-.21,kitchen:.68,scheme:8,word:'BROTH',bay:a.seat}
  }
  const l=p.panes[2],range=[p.side*p.start,p.side*p.end].sort((a,b)=>a-b)
  return {n:1,side:p.side,front:p.front+p.depth,range,door:p.side*p.door,seat:p.side*l.x,
    kitchen:p.side*p.galley,width:l.width-.197,word:p.word,scheme:p.scheme,bay:l.x}
}
function lens(key,item,p,w,ward,others){
  const q=meal(item,p),{n,side,front,range,door,seat,width}=q,{lot}=item
  const wide=key==='galley'||key==='corner',tight=key==='stove'||key==='lunch'
  const centre=item.piece?(wide?0:seat):wide?side*(p.start+min(p.width*.5,5.43)):
    key==='cafe'?q.kitchen:.76*seat+.24*door
  const h=wide?(item.piece?4.9:5.06):tight?2.41:3.251
  const half=wide?(item.piece?2.338:5.013):tight?1.351:2.816
  const focus=[centre,wide?2.281:tight?1.239:1.421,front-n*(wide?.12:tight?.79:.443)]
  const corners=[centre-half,centre+half].flatMap(x=>[.139,h].map(y=>[x,y,front]))
  const near=others.filter(a=>a!==item&&a.lot[4]<lot[4]+5.34&&a.lot[4]+a.lot[5]>lot[4]+.44&&
    hypot(lot[0]-a.lot[0],lot[1]-a.lot[1])<hypot(lot[2],lot[3])+hypot(a.lot[2],a.lot[3])+17)
  const distances=wide?(item.piece?[5.2,4.56,5.97]:[7.87,6.49,9.32]):tight?[2.41,2.946,2.217]:[4.27,3.83,4.67]
  const offset=wide?[-.173,.161,.029]:tight?[.114,-.139,.022]:[.231,-.216,.091]
  for(const r of distances)for(const sway of offset){
    const eye=[centre+side*sway*r,1.65,front+n*r],from=world(lot,eye),at=world(lot,focus)
    const here=local(w,from)
    if(abs(here[0])>w[2]-.45||abs(here[2])>w[3]-.45||abs(here[1]-1.65)>.091){
      failure(key+' outside');continue
    }
    const box=corners.map(x=>world(lot,x))
    if(near.some(a=>inBox(a.lot,from,from,.348)||box.some(b=>inBox(a.lot,from,b,.047)))){
      failure(key+' neighbours');continue
    }
    const f=unit(sub(focus,eye)),right=unit(cross([0,1,0],f)),up=cross(f,right)
    let fov=.634
    for(const c of corners){
      const d=sub(c,eye)
      const extent=max(abs(dot(up,d)),abs(dot(right,d))/1.67)/dot(f,d)
      fov=max(fov,2*atan(extent*1.035))
    }
    if(fov>1.265){failure(key+' crop');continue}
    // Sample a projected grid across the seating and a second one over
    // the hot line. A hidden rack or a glass-painted wall fails here.
    const mesh=walls(item,q)
    let open=0,back=0,low=0
    for(let i=-3;i<=3;i++)for(let j=0;j<8;j++){
      const z=mesh.first(eye,[seat+width*i*.139,.563+.212*j,front])
      if(z>.112&&z<2.851)open++
      if(z>1.481&&z<2.851&&j>2)back++
      if(z>.151&&z<1.451&&j<3)low++
    }
    if(open<35||back<9||low<2){failure(key+' room occlusion');continue}
    const entry=mesh.first(eye,[door,1.43,front])
    if(wide&&entry<1.22){failure(key+' doorway occlusion');continue}
    const name=town+'-dining-'+key
    plans.push({name,from:round(from),at:round(at),fov:+fov.toFixed(5),metric:true,wait:170})
    diagnostic.push({name,owner:item.id,ward,tenant:q.word,scheme:q.scheme,
      lot:round(lot),eye:round(eye),triangles:mesh.triangles,open,back,low,
      entry:+entry.toFixed(3),panes:p?.panes.length??3,height:here[1]})
    poses.add(key)
    if(p){used.add(q.word);layout.add(q.scheme)}
    return true
  }
  return false
}

const wards=[]
for(const [i,w] of street.wards.entries()){
  if(!w[9])continue
  const lots=[],dining=[]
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
      if(p)dining.push({item,p})
    }
  }
  const rank=min(w[9],16)*.62+min(210,w[2],w[3])*.051-min(15,hypot(w[0]-gx,w[1]-gz)/1620)
  wards.push({i,w,lots,dining,rank})
}
wards.sort((a,b)=>b.rank-a.rank)
function surroundings(row){
  if(!row.all){
    row.fixtures=furnish(row.w,street,kit).filter(x=>x.y<17).map(s=>fixture(row.w,s))
    row.all=row.lots.concat(row.fixtures)
  }
  return row.all
}
for(const row of wards){
  const all=surroundings(row)
  for(const item of row.fixtures)if(item.piece.window?.name==='BROTH'){
    for(const key of ['galley','stove'])if(!poses.has(key))lens(key,item,undefined,row.w,row.i,all)
  }
  if(poses.has('galley')&&poses.has('stove'))break
}
// Favour different cooking equipment and seating plans. If a particular
// tenant has no exposed door on this seed, the camera can move to the
// same trade on a different street. It never moves the asset.
for(const key of ['tables','corner','lunch','cafe']){
  const prefer=key==='tables'?[0,4,2]:key==='lunch'?[2,3]:key==='cafe'?[1]:[3,4]
  for(let pass=0;pass<4&&!poses.has(key);pass++){
    for(const row of wards){
      for(const {item,p} of row.dining){
        if(pass<3&&used.has(p.word)||pass<2&&layout.has(p.scheme)||pass===0&&!prefer.includes(p.scheme))continue
        if(lens(key,item,p,row.w,row.i,surroundings(row)))break
      }
      if(poses.has(key))break
    }
  }
}
const missing=orders.filter(k=>!poses.has(k))
console.log(JSON.stringify({theme,missing,rejected:failures,diagnostic},null,2))
writeFileSync('diningWalk.json',JSON.stringify(plans,null,2)+'\n')
writeFileSync('diningWalk-survey.json',JSON.stringify(diagnostic,null,2)+'\n')
assert.equal(missing.length,0)
