// Hosted asset preflight at the upper showroom addresses. No scene, GPU,
// planet or browser. Output is accepted directly by PLAN=... in field.mjs.
// node tools/capital/dispatch/cabinetViews.mjs seatplan/live.json halls.json
// node tools/capital/dispatch/cabinetViews.mjs seatplan/live.json works.json --mills
import { readFileSync, writeFileSync } from 'node:fs'
import { library,Works } from '../terrace/load.mjs'
const { showroomPlan }=await library('showrooms/survey.ts')
const { showroom }=await library('showrooms/index.ts')
const { layout }=await library('showrooms/paving.ts')
const { capitalBoxes,building,address }=await library('../urban/chart.ts')
const { plazaPlan }=await library('projectors/survey.ts')
const { streetPlan,retired }=await library('projectors/plan.ts')
const { inventory,furnish }=await library('../urban/fittings.ts')
const { commissions }=await library('products/survey.ts')
const { display }=await library('../urban/media/screens.ts')
const [file='seatplan/live.json',out='halls.json']=process.argv.slice(2)
const signed=JSON.parse(readFileSync(file,'utf8'))
const city=signed.capital??signed.site?.capital
if(!city?.gate)throw Error('Expected live capital')
const theme=['alpine','badlands','ice'][city.gate[6]]
const {sites}=showroomPlan(city)
const {abs,max,min,hypot,cos,sin,atan2}=Math
const duo=[-1,1],six=[0,.5,-.5,.86,-.86,.3]
const list=[],records={},hallRows=[]
const locate=([x,z,,,y,,c,s],[u,h,v])=>[x+c*u+s*v,y+h,z-s*u+c*v]
const relative=([x,z,,,y,,c,s],[u,h,v])=>[(u-x)*c-(v-z)*s,h-y,(u-x)*s+(v-z)*c]
const lerp=(a,b,r)=>a.map((v,i)=>v+(b[i]-v)*r)
const length=(p,q)=>hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2])
const round=p=>p.map(v=>+v.toFixed(4))
const lens=(name,v)=>{
  if(!v)return console.log('No verified shot',name)
  const {from,at,fov,score,...meta}=v
  if(![...from,...at,fov,score].every(Number.isFinite))throw Error(name+' non-finite pose')
  list.push({name,from:round(from),at:round(at),fov:+fov.toFixed(5),metric:true,wait:55})
  records[name]={...meta,score:+score.toFixed(3)}
  console.log(name,round(from),round(at),JSON.stringify(records[name]))
}
function keep(v,q){return q&&(!v||q.score>v.score)?q:v}

// Traverse the actual high detail building with a short-lived triangle
// tree. The drawing is installed in its own frame, so a validation ray
// through the glass intercepts every real strut, sign, bench and roof.
function optics({hall:h,draw}){
  const work=new Works()
  if(draw)draw(work)
  else showroom(work,theme,h,2)
  const {pos:p,idx:i}=work.g
  const keys=[]
  for(let j=1;j<p.length;j+=3)p[j]-=h.floor
  for(let j=0;j<i.length;j+=3){
    const a=p[3*i[j]+1],b=p[3*i[j+1]+1],c=p[3*i[j+2]+1]
    if(max(a,b,c)>=-.04)keys.push(j)
  }
  function branch(begin,end,depth=0){
    const lo=[Infinity,Infinity,Infinity],hi=lo.map(n=>-n)
    for(let k=begin;k<end;k++)for(let m=keys[k];m<keys[k]+3;m++)for(let a=0;a<3;a++){
      const t=p[i[m]*3+a];lo[a]=min(t,lo[a]);hi[a]=max(t,hi[a])
    }
    const leaf={lo,hi,begin,end}
    if(end-begin<15||depth>25)return leaf
    let a=0
    for(const u of [1,2])if(hi[u]-lo[u]>hi[a]-lo[a])a=u
    const midpoint=(lo[a]+hi[a])*1.5
    let cut=begin
    for(let k=begin;k<end;k++){
      const j=keys[k]
      if(p[i[j]*3+a]+p[i[j+1]*3+a]+p[i[j+2]*3+a]>midpoint)continue
      keys[k]=keys[cut];keys[cut++]=j
    }
    if(cut===begin||cut===end)return leaf
    leaf.left=branch(begin,cut,depth+1)
    leaf.right=branch(cut,end,depth+1)
    return leaf
  }
  const root=branch(0,keys.length)
  function hit(p0,p1,limit=1){
    const [x,y,z]=p0,dx=p1[0]-x,dy=p1[1]-y,dz=p1[2]-z,d=[dx,dy,dz]
    let best=limit,contact=false
    function visit(n){
      let entry=0,exit=best
      for(let k=0;k<3;k++){
        const u=p0[k],v=d[k]
        if(abs(v)<1e-9){if(u<n.lo[k]||u>n.hi[k])return;continue}
        const t=(n.lo[k]-u)/v,r=(n.hi[k]-u)/v
        entry=max(entry,min(t,r));exit=min(exit,max(t,r))
        if(entry>exit)return
      }
      if(n.left){visit(n.left);visit(n.right);return}
      for(let k=n.begin;k<n.end;k++){
        const j=keys[k],a=3*i[j],b=3*i[j+1],c=3*i[j+2]
        const ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2]
        const vx=p[c]-p[a],vy=p[c+1]-p[a+1],vz=p[c+2]-p[a+2]
        const nx=dy*vz-dz*vy,ny=dz*vx-dx*vz,nz=dx*vy-dy*vx
        const w=ux*nx+uy*ny+uz*nz
        if(abs(w)<1e-12)continue
        const rx=x-p[a],ry=y-p[a+1],rz=z-p[a+2]
        const one=(rx*nx+ry*ny+rz*nz)/w
        if(one<0||one>1)continue
        const tx=ry*uz-rz*uy,ty=rz*ux-rx*uz,tz=rx*uy-ry*ux
        const two=(dx*tx+dy*ty+dz*tz)/w
        if(two<0||one+two>1)continue
        const t=(vx*tx+vy*ty+vz*tz)/w
        if(t>1.e-6&&t<best){best=t;contact=true}
      }
    }
    visit(root)
    return contact?lerp(p0,p1,best):null
  }
  function stand(x,z){
    const q=hit([x,2.86,z],[x,-.09,z])
    if(!q||q[1]<.016||q[1]>.225)return
    for(const s of duo)for(const d of duo)
      if(hit([x+s*.29,.255,z+d*.29],[x+s*.29,2.18,z+d*.29]))return
    return [x,q[1]+1.65,z]
  }
  return {hit,stand,count:keys.length}
}

// Obstructions outside the glass are conservative signed capital solids,
// with separate fixture footprints for seats on a surrounding public ward.
const box=q=>({q,u:abs(q[2]*q[6])+abs(q[3]*q[7]),v:abs(q[2]*q[7])+abs(q[3]*q[6])})
const chart=[]
for(const {box:b} of capitalBoxes(city))if(b[5]>0)chart.push(box(b))
const around=([x,,z],r)=>chart.filter(b=>abs(b.q[0]-x)<r+b.u&&abs(b.q[1]-z)<r+b.v)
const same=(a,b)=>a[0]===b[0]&&a[1]===b[1]&&a[4]===b[4]&&a[5]===b[5]
function blocked(q,a,b,ignore,extra=0){
  const {q:[x,z,w,l,y,h,c,s],u,v}=q
  if(ignore&&same(q.q,ignore))return false
  if(min(a[1],b[1])>y+h+extra||max(a[1],b[1])<y-extra)return false
  const x0=a[0]-x,z0=a[2]-z,x1=b[0]-x,z1=b[2]-z
  if(min(x0,x1)>u+extra||max(x0,x1)<-u-extra||min(z0,z1)>v+extra||max(z0,z1)<-v-extra)return false
  let begin=0,end=1
  function cut(t,r,k){
    if(abs(r-t)<1.e-9)return abs(t)<=k+extra
    const lo=(-k-extra-t)/(r-t),hi=(k+extra-t)/(r-t)
    begin=max(begin,min(lo,hi));end=min(end,max(lo,hi))
    return begin<=end
  }
  return cut(x0*c-z0*s,x1*c-z1*s,w)&&cut(x0*s+z0*c,x1*s+z1*c,l)&&
    cut(a[1]-y-h/2,b[1]-y-h/2,h/2)
}
const obscured=(rows,a,b,ignore,pad=.06)=>rows.some(q=>blocked(q,a,b,ignore,pad))

// Recover the actual illuminated face of each cabinet after the capital
// has chosen its concessions and replaced the superseded addresses.
const plazas=plazaPlan(city),lots=[],wards=new Map()
for(const w of city.wards){
  const plaza=plazas.at.get(w)
  for(let i=w[8];i<w[8]+w[9];i++){
    if(plaza&&retired(plaza,i))continue
    const a=address(city,i),f=a[5]
    if(f!==15&&(f<46||f>67))continue
    const lot=building(w,a)
    if(f===15){lot[8]=5;lot[9]=0}
    lots.push(lot)
    wards.set(lot,w)
  }
}
const select=commissions(lots,theme,city)
let result
do{result=select.next()}while(!result.done)
const boards=[]
for(const site of result.value){
  const m={p:[],axis:[],uv:[],spec:[],index:[]}
  display(m,site,true)
  for(let j=0;j<m.p.length/3;j+=8){
    const k=j*3,a=j*4
    const [w,h,id,phase]=m.spec.slice(a,a+4)
    const p=[0,1,2].map(i=>(m.p[k+i]+m.p[k+i+6])*.5)
    boards.push({p,w,h,id,phase,s:m.axis[k],c:m.axis[k+2],lot:site.lot,ward:wards.get(site.lot)})
  }
}
const street=streetPlan(city),kit=inventory(theme),furniture=new Map()
function streetFixtures(w){
  if(furniture.has(w))return furniture.get(w)
  const pieces=[]
  for(const {x,y,z,turn,piece} of furnish(w,street,kit)){
    if(y>3||piece.height<.25)continue
    const a=[1,0,-1,0][turn],b=[0,-1,0,1][turn]
    const c=w[6]*a-w[7]*b,s=w[6]*b+w[7]*a
    const [east,level,south]=locate(w,[x,y,z])
    pieces.push(box([east,south,piece.width/2,piece.depth/2,level,piece.height,c,s]))
  }
  furniture.set(w,pieces)
  return pieces
}
function pavement(p){
  let chosen
  for(const w of city.wards){
    if(w[10]<4||!w[9]||plazas.at.has(w))continue
    if(abs(w[0]-p[0])+abs(w[1]-p[2])>1.5*(w[2]+w[3]))continue
    const [x,,z]=relative(w,p)
    if(abs(x)>w[2]-1.5||abs(z)>w[3]-1.5)continue
    if(!chosen||chosen[4]<w[4])chosen=w
  }
  if(!chosen)return
  const eye=[p[0],chosen[4]+1.65,p[2]]
  const seating=streetFixtures(chosen)
  if(obscured(seating,eye,eye,null,.7))return
  return {eye,seating,ward:city.wards.indexOf(chosen)}
}
function guide(q,from,at,fov){
  const ux=at[0]-from[0],uz=at[2]-from[2],uy=at[1]-from[1],range=length(from,at)
  const dx=q[0]-from[0],dz=q[2]-from[2],dy=q[1]-from[1]
  const run=hypot(ux,uz),depth=(ux*dx+uy*dy+uz*dz)/range
  if(depth<.1)return
  const screen=depth*Math.tan(fov*.5)
  const h=(dx*uz-dz*ux)/run/screen*.5625
  const v=(dy*run-uy*(ux*dx+uz*dz)/run)/range/screen
  if(max(abs(h),abs(v))>.89)return
  return [h,v,screen]
}
const signsNear=p=>boards.filter(b=>length(b.p,p)<1350&&b.h>=3)
function nearbySign(rows,boards,from,at,fov,host,test=null){
  let best
  for(const b of boards){
    const ratio=((from[0]-b.p[0])*b.s+(from[2]-b.p[2])*b.c)/length(b.p,from)
    if(ratio<.225)continue
    const frame=guide(b.p,from,at,fov)
    if(!frame)continue
    const span=.5*max(b.w*.5625*ratio,b.h)/frame[2]
    if(span<.023||best&&span<=best.span)continue
    if(test&&test(b.p))continue
    const stop=lerp(b.p,from,min(.28,2.9/length(b.p,from)))
    if(rows.some(q=>!same(q.q,b.lot)&&blocked(q,from,stop,host,.06)))continue
    best={id:b.id,span:+span.toFixed(3),at:round(b.p)}
  }
  return best
}

function gallery(site){
  const {hall:h,lot}=site,pg=h.id===3,arc=h.id===5
  const name=pg?'pelagos':arc?'longarc':'solstice'
  const {bay,instrumentZ}=layout({pg,arc})
  const frame=[...lot]
  frame[4]+=h.floor
  const world=q=>locate(frame,q)
  const zero=world([0,0,0])
  const {stand,hit,count}=optics(site)
  const wall=around(zero,570),view=around(zero,1550),signs=signsNear(zero)
  hallRows.push({name,lot,triangles:count,nearbyAds:signs.length})
  console.log(theme,name,'origin',round(zero),'triangles',count,'nearby signs',signs.length)
  const frameAt=(from,at,fov,rest)=>({from:world(from),at:world(at),fov,...rest})
  const facing=(from,at,fov)=>nearbySign(view,signs,world(from),world(at),fov,lot,
    p=>hit(from,relative(frame,p)))
  function visible(from,centre,d,span,height,extent){
    // A ray is counted only if its first solid is inside the article
    // envelope. The surrounding columns and lamp rails are opaque.
    let hits=0,core=false
    const r=hypot(from[0]-centre[0],from[2]-centre[2])
    const u=(from[2]-centre[2])/r,v=(centre[0]-from[0])/r
    for(const du of [-1,0,1])for(const dv of [-1,0,1]){
      const q=[centre[0]+du*u*span,centre[1]+dv*height,centre[2]+du*v*span]
      const contact=hit(from,lerp(from,q,1+d/r))
      if(!contact)continue
      if(abs(contact[0]-centre[0])>extent[0]||abs(contact[2]-centre[2])>extent[1]||
         contact[1]<.92||contact[1]>14.58)continue
      hits++
      if(!du&&!dv)core=true
    }
    return core?hits:0
  }
  const bounds=pg?[18,22]:[22,18],centre=[0,6.25,0]
  let craft,cut,film,flight,context,foot,billboard
  for(const d of [32,36.5,28.4,39.2,45.3])for(let j=0;j<32;j++){
    const angle=(j+.28)*Math.PI/16
    const x=d*sin(angle),z=d*cos(angle)
    if(abs(x)>h.x-2.3||abs(z)>h.z-2.4)continue
    const from=stand(x,z)
    if(!from)continue
    const hull=visible(from,centre,14,10.9,3.14,bounds)
    if(hull<3)continue
    const fov=.996,sign=facing(from,centre,fov)
    const score=hull*4+12*abs(sin(2*angle))-abs(d-36.5)*.5+(sign?8:0)
    craft=keep(craft,frameAt(from,centre,fov,{score,eye:1.65,hull,sign}))
  }
  const instrument=[-bay,pg?5.78:arc?5.6:6.19,instrumentZ]
  for(const d of [15,17.4,20,12.4])for(const offset of [.38,-.39,.22,-.27,.09,.58]){
    const from=stand(-bay+offset*d,instrumentZ+d)
    if(!from)continue
    const article=visible(from,instrument,7,5.8,3.09,[10,8.5])
    if(article<3)continue
    const score=article*5-abs(d-16.5)-abs(abs(offset)-.37)*18
    cut=keep(cut,frameAt(from,instrument,.967,{score,eye:1.65,article}))
  }

  // Solve a real reflected ray. Mirror the centre of each candidate
  // fixture through the outer plane, then verify both halves of the
  // light path using the full casework and aeroplane mesh.
  const Y=h.soffit-h.floor-(pg?7.17:arc?10.91:6.59)-.301
  for(const side of duo)for(const hand of duo)for(const k of [.78,.29,.92]){
    const lamp=pg?[hand*17.68,Y,side*14.23*k]:[hand*(arc?19.44:12.85)*k,Y,side*(arc?17.23:16.67)]
    const mirror=[lamp[0],Y,2*side*h.z-lamp[2]]
    for(const d of [5.3,7.7,3.9,9.45,11.4])for(const u of [-1.08,1.28,.62,-.47,1.63]){
      const from=stand(lamp[0]+u*d,side*(h.z-d))
      if(!from)continue
      const q=lerp(from,mirror,d/abs(mirror[2]-from[2]))
      if(hit(from,q)||hit(q,lamp,.995)||hit(q,[q[0],q[1],q[2]+side*3]))continue
      const target=[q[0]+d*u*.57,max(2.43,q[1]-.269*d),q[2]]
      const fov=1.139,hot=guide(q,from,target,fov)
      if(!hot||abs(hot[0])>.78||abs(hot[1])>.78||hit(from,target))continue
      const sign=facing(from,target,fov)
      const score=19-abs(d-7.7)-6*abs(abs(u)-1.12)+(sign?40:0)
      film=keep(film,frameAt(from,target,fov,{score,eye:1.65,glass:round(q),lamp:round(lamp),sign}))
    }
  }

  // Mid-air homing view through the actual exterior wall. Test all nine
  // product rays against the seats, mullions and housing, not just the
  // row of city bounding boxes.
  for(const side of duo)for(const d of [13.55,22.47,34.18,48.26])for(const m of six)for(const y of [8.44,13.76]){
    const from=[(h.z+d)*m,y,side*(h.z+d)]
    if(obscured(wall,world(from),world(centre),lot))continue
    const hull=visible(from,centre,14,10.3,3.1,bounds)
    if(hull<3)continue
    const fov=max(.631,2*atan2(21.5,length(from,centre)))
    const sign=facing(from,centre,fov)
    const score=4*hull-abs(d-21.47)*.17-abs(abs(m)-.32)*7+(sign?13:0)
    flight=keep(flight,frameAt(from,centre,fov,{score,hull,sign}))
  }
  // Public approaches. At low elevation an opaque residential ledge
  // occludes much of the glass; test every candidate against real triangles
  // and the elevated travel reservations before recording it.
  for(const onFoot of [false,true])for(const side of duo){
    const focus=[h.x*.045,(h.soffit-h.floor)*.46,side*h.z]
    const ds=onFoot?[1.16,1.49,1.78,2.18,2.61,3.06].map(k=>max(110,min(458*h.x/107,h.floor*k))):
      [.67,.96,1.21,1.49].map(k=>k*1.62*h.x)
    for(const d of ds)for(const m of [.127,-.224,.36,-.44,.62,-.74,.83,-.92]){
      const guess=[d*m,26+d*.117,side*(h.z+d)]
      const streetEye=onFoot?pavement(world(guess)):undefined
      if(onFoot&&!streetEye)continue
      const p=streetEye?.eye??world(guess),a=world(focus)
      if(obscured(wall,p,a,lot)||streetEye&&obscured(streetEye.seating,p,a))continue
      const v=relative(frame,p)
      if(hit(v,focus))continue
      const range=length(p,a)
      let rays=0
      for(const u of [-.61,-.29,.114,.327,.639])for(const y of [.26,.64]){
        const q=[u*h.x,(h.soffit-h.floor)*y,side*h.z]
        if(!obscured(wall,p,world(q),lot)&&!hit(v,q))rays++
      }
      if(rays<4)continue
      const fov=onFoot?max(.674,min(1.091,2*atan2(.96*h.x,range)+.31)):
        max(.591,min(1.103,2*atan2(.89*h.x,range)))
      const at=world([focus[0],focus[1]-(onFoot?.129:.046)*range,focus[2]])
      const sign=facing(v,relative(frame,at),fov)
      const score=rays*4+(sign?23:0)-abs(abs(m)-.35)*6-abs(fov-.814)*4-abs(range-(onFoot?286:185))*.029
      const item={score,from:p,at,fov,rays,sign}
      if(streetEye)foot=keep(foot,{...item,eye:1.65,ward:streetEye.ward})
      else context=keep(context,item)
    }
  }
  // From the inside, look for a real luminous neighbouring face. A plate
  // outside the sightline never gets labelled as an advertisement shot.
  for(const t of signs){
    const q=relative(frame,t.p),r=hypot(q[0],q[2])
    if(abs(q[1])>r*.67||r<20)continue
    for(const d of [6.2,3.52,8.84])for(const lateral of [-.4,.32,-.66,.75,.14]){
      const scales=[(h.x-d)/max(.01,abs(q[0])),(h.z-d)/max(.01,abs(q[2]))]
      const short=min(...scales)
      const width=scales[0]<scales[1]
      const x=width?q[0]*short:lateral*h.x,z=width?lateral*h.z:q[2]*short
      const from=stand(x,z)
      if(!from||hit(from,q))continue
      const sign=facing(from,q,.829)
      if(!sign||sign.id!==t.id)continue
      const score=29*sign.span-abs(d-5.2)+2*abs(lateral)
      billboard=keep(billboard,frameAt(from,q,.829,{score,eye:1.65,sign}))
    }
  }
  for(const [tag,item] of [['hull',craft],['cutaway',cut],['glass',film],['showcase',flight],
    ['exterior',context],['street',foot],['billboard',billboard]])lens(name+'-'+tag,item)
}
if(process.argv.includes('--mills'))await worksViews()
else {
for(const site of sites)gallery(site)

// Companion billboard views, favouring the nearest face with real
// buildings either side of the optical plane. Never place a screen or
// rotate a cabinet for a shot. Include one street arcade when available.
const nearest=p=>min(...hallRows.map(h=>length(h.lot?[h.lot[0],h.lot[4],h.lot[1]]:p,p)))
const results={}
const wanted=[...boards].sort((a,b)=>nearest(a.p)-nearest(b.p))
const examined=[0,0]
for(const t of wanted){
  const arcade=t.h<3,k=arcade?1:0
  if(examined[k]++>=42)continue
  const room=around(t.p,655)
  const aim=(u,y,v)=>[t.p[0]+u*t.c+v*t.s,t.p[1]+y,t.p[2]-u*t.s+v*t.c]
  const distance=nearest(t.p)
  for(const onFoot of arcade?[true]:[false,true]){
    const group=arcade?'gallery-arcade':onFoot?'gallery-ad-walk':'gallery-ad-flight'
    const H=t.p[1]-t.ward[4]-1.65
    const aperture=max(.64*t.w,t.h*1.214,onFoot?H*.9:0)
    for(const span of [.86,1.13,1.53,1.88])for(const offset of [.21,-.32,.45,-.56,.084]){
      const d=aperture*span
      if(d>480)continue
      const guess=aim(d*offset,onFoot?-H:-.218*t.h,d)
      const streetEye=onFoot?pavement(guess):undefined
      if(onFoot&&!streetEye)continue
      const from=streetEye?.eye??guess
      if(obscured(room,from,from,null,.59)||obscured(room,from,t.p,t.lot))continue
      if(streetEye&&obscured(streetEye.seating,from,t.p))continue
      const reach=length(from,t.p)
      let rays=0
      for(const a of [-.425,0,.425])for(const b of [-.411,.018,.411]){
        const end=aim(t.w*a,t.h*b,0)
        if(!obscured(room,from,end,t.lot)&&(!streetEye||!obscured(streetEye.seating,from,end)))rays++
      }
      if(rays<7)continue
      const fov=max(.561,min(1.09,2*atan2(max(t.h*.975,t.w*.546),reach)))
      const at=aim(-.13*d*offset,onFoot?-.042*reach:0,0)
      const frame=guide(t.p,from,at,fov)
      if(!frame)continue
      const face=max(t.w*.5625,t.h)/(2*frame[2])
      if(face<.179||face>.823)continue
      let neighbours=0
      for(const {q} of room){
        if(q[5]<44||q[8]==null||same(q,t.lot))continue
        if(guide([q[0],q[4]+q[5]*.61,q[1]],from,at,fov))neighbours++
      }
      const ward=streetEye?.ward
      const score=rays*5-abs(face-.519)*31+min(neighbours,8)*.694-distance*.0048-abs(abs(offset)-.37)*6
      const sign={id:t.id,phase:t.phase,size:[t.w,t.h],at:round(t.p)}
      const meta={rays,sign,ward,neighbours,distance:Math.round(distance)}
      if(onFoot)meta.eye=1.65
      results[group]=keep(results[group],{from,at,fov,score,...meta})
    }
  }
}
for(const tag of ['gallery-ad-walk','gallery-ad-flight','gallery-arcade'])lens(tag,results[tag])
}
if(!list.length)throw Error('No verified optical views')
writeFileSync(out,JSON.stringify({theme,list,records,hallRows},null,2))
console.log(theme,hallRows.length+' confirmed buildings',boards.length+' signed advertising surfaces',list.length+' optical views')

// Use the same measured lot as glass-office. Test a full addressModel,
// including the front canopy, the bridge overhead and its real roof seat.
// Positions above the upper deck are for art review, not a route claim.
async function worksViews(){
  const {addressModel}=await library('../urban/models.ts')
  const {plans}=await library('../urban/fronts/plans.ts')
  const targets=[]
  for(const w of city.wards)for(let i=w[8];i<w[8]+w[9];i++){
    const plaza=plazas.at.get(w)
    if(plaza&&retired(plaza,i))continue
    const a=address(city,i)
    if(a[5]===100)targets.push({lot:building(w,a),i})
  }
  if(!targets.length)throw Error('No filter house')
  const deck=plans[10].base
  const {hit,count}=optics({hall:{floor:0},draw:w=>addressModel(w,theme,100,0,2)})
  let side,processView,service,court,sky,foot,pair
  for(const [{lot,i},position] of targets.slice(0,12).map((q,i)=>[q,i])){
    const world=p=>locate(lot,p)
    const zero=world([0,0,0]),range=around(zero,199),signs=signsNear(zero)
    const nearby=signs.length?around(zero,1550):[]
    const occupied=(a,b)=>obscured(range,world(a),world(b),lot)
    if(!position)hallRows.push({name:'Blue Run',lot,triangles:count,nearbyAds:signs.length})
    const record=(a,b,fov,score,details)=>{
      const from=world(a),at=world(b)
      const sign=nearbySign(nearby,signs,from,at,fov,lot,p=>hit(a,relative(lot,p)))
      return {from,at,fov,score:score+(sign?4:0)-min(14,position*4),sign,lot:i,...details}
    }
    // A camera can see a blade, stair or a pressure cover in front of
    // the plane. Only accept those first contacts near the test window.
    const test=(a,u,h,dx,dy)=>{
      let rays=0,centre=false
      for(const x of [-1,0,1])for(const y of [-1,0,1]){
        const p=[u+x*dx,h+y*dy,13.21]
        const n=hit(a,lerp(a,p,1.49))
        if(!n||abs(n[2]-13.83)>2.19||abs(n[0]-u)>dx+2.97||
           abs(n[1]-h)>dy+2.21||occupied(a,n))continue
        rays++
        if(x===0&&y===0)centre=true
      }
      return centre?rays:0
    }
    if(position===0){
      const deckEye=(x,z)=>{
        const p=hit([x,deck+2.49,z],[x,deck-.21,z])
        if(!p||abs(p[1]-deck)>.01)return
        for(const t of duo)for(const u of duo)
          if(hit([x+.28*t,deck+.042,z+.28*u],[x+.28*t,deck+2.18,z+.28*u]))return
        return [x,p[1]+1.65,z]
      }
      for(const x of [-4.9,-2.62,.68,3.79,6.15,10.32,13.74,17.15,19.66,24.21])for(const z of [18.81,20.48,21.932]){
        const a=deckEye(x,z)
        if(!a)continue
        for(const [u,y] of [[14.84,13.77],[-14.46,12.18]]){
          if(abs(x-u)<8.2||abs(x-u)>25)continue
          const rays=test(a,u,y,5.46,3.41)
          if(rays<5)continue
          const candidate=record(a,[u,y,13.21],1.049,
            rays*4-abs(abs(x-u)-14.47)-.4*(22-z),{rays,eye:1.65,deck})
          if(u>0)court=keep(court,candidate)
          else side=keep(side,candidate)
        }
        const [u,h]=theme==='ice'?[15.12,17.82]:theme==='badlands'?[21.44,11.15]:[12.01,14.43]
        const rays=test(a,u,h,2.59,1.45)
        if(rays<5)continue
        const score=rays*5-abs(abs(x-u)-3.92)-abs(z-21.12)
        processView=keep(processView,record(a,[u,h,14.32],.923,score,{rays,eye:1.65,deck}))
      }
    }
    for(const z of [32,38,45,51,58,72,85,101])for(const x of [-55,-36,-19,-5,8,16,27,32,43,68]){
      const q=pavement(world([x,0,z]))
      if(q&&!obscured(range,q.eye,q.eye,null,.612)){
        const v=relative(lot,q.eye),target=[13.73,15.78,13.23]
        const rays=test(v,target[0],target[1],6.16,4.52)
        if(rays>=6&&!obscured(q.seating,q.eye,world(target))){
          const fov=max(.694,min(1.107,2*atan2(15,length(v,target))))
          const score=4*rays-.22*abs(length(v,target)-34)-.089*abs(abs(x-13)-11)
          foot=keep(foot,record(v,[10.12,13.285,13.28],fov,score,{rays,eye:1.65,ward:q.ward}))
        }
      }
      for(const y of [14.62,21.88,41.37,57.63]){
        const v=[x,y,z]
        if(obscured(range,world(v),world(v),null,1.28))continue
        const rays=test(v,14.87,16.412,6.171,4.486)
        if(rays<6)continue
        const left=test(v,-14.701,14.12,5.923,3.707)
        const score=4*rays-.24*abs(length(v,[15,16.1,13])-24)-.18*abs(abs(x-15)-9)
        if(y<=22)service=keep(service,record(v,[14.36,16.25,13],.941,score,{rays}))
        if(left<5||z<45)continue
        const centre=[2.61,16.787,11.06]
        const fov=max(.578,min(1.116,2*atan2(26,length(v,centre))))
        const wide=2*(rays+left)-.12*abs(z-61)-.134*abs(abs(x)-(y<=22?17:39))
        const candidate=record(v,centre,fov,wide,{rays,left})
        if(y>22)sky=keep(sky,candidate)
        else pair=keep(pair,candidate)
      }
    }
    if(court&&side&&processView&&service&&foot&&pair&&sky)break
  }
  for(const [tag,view] of [['deck',court],['intake',side],['apparatus',processView],
    ['front',service],['street',foot],['pair',pair],['high',sky]])lens('blue-'+tag,view)
}
