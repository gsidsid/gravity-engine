// Hosted Node 24, THEMES=alpine|ice|badlands. Inspect the vertices read by
// the renderer, including operating clearances on inherited equipment views.
import { Works, library } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { islands } from '../infrastructure/contact.mjs'
import { skins } from '../terrace/skins.mjs'

const { add, sub, mul, dot, cross } = await library('../vessel/geometry.ts')
const { outlines } = await library('../frontage/sign.ts') // former plate clearance and cost only
const { setLine, standardOf } = await library('letterpress/measure.ts')
const { finishedWorks, codeField } = await library('surface.ts')
const { asset } = await library('asset.ts')
const { stamp, chalk, blackened } = await library('civic/joinery.ts')
const { place } = await library('civic/fabrication.ts')
const { tilt } = await library('civic/events/stock.ts')
const { print } = await library('foundry/vehicles/coachwork.ts')
const { coachShell } = await library('foundry/vehicles/street.ts')
const { tag, number } = await library('infrastructure/precision.ts')
const { foundry } = await library('infrastructure/stock.ts')
const { yard, nose } = await library('mobility/coachwork.ts')
const { code, side, top, back, clock, at } = await library('mobility/machining.ts')
const { pressure } = await library('fabric/bastion.ts')
const { commandYard, flightYard } = await library('fabric/command.ts')
const { marketHall } = await library('civic/marketHall.ts')
const { mono } = await library('mobility/mono.ts')
const { landing } = await library('../urban/admiralty/apron/landings.ts')
const { finish } = await library('../frontage/stock.ts')
const { frames, stations } = await library('harbours/hullFrames.ts')
const { axis } = await library('harbours/hullStock.ts')
const { number:portNumber, floorNumber, finishes } = await library('../berths/markings.ts')
const { carriage } = await library('../berths/carriage.ts')
const { caisson } = await library('../berths/caisson.ts')
const { transport } = await library('../berths/transport.ts')
const { field } = await library('../berths/reserve.ts')

const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const flags=new Set()
const fail=(label,what)=>flags.add(label+' '+what)
const v=(a,i)=>a.slice(3*i,3*i+3)
const xyz=p=>p.map(x=>Math.round(x*1e7)).join(',')
const tri=points=>points.map(xyz).sort().join('/')
const width=(text,h)=>outlines(text).width*h
const tiltAxes=[[0,.6,-.8],[-1,0,0],[0,.8,.6]]
let sites=0,physical=0,lids=0,returns=0,samples=0

// Reconstruct in the local plate frame. Require exactly the master
// triangles, including both counters, for the chosen standard and weight.
// For the isolated cuts check the complete extrusion and normals as well.
function casting(g,label,theme,words,p,b,w,h,cap,bold,embed) {
  const [n,u,r]=b
  const line=setLine(theme,words,w,h,bold)
  const wanted=new Set(),rim=new Map()
  const local=t=>{const d=sub(t,p);return [dot(d,u),dot(d,r),dot(d,n)]}
  for(const {x,form:[,xy,ends,lid]} of line.sorts){
    const front=[]
    for(let j=0;j<xy.length;j+=2){
      const a=[(xy[j]+x)*line.scale,xy[j+1]*line.scale+line.baseline,cap]
      if(Math.abs(a[0])>w*.5+1e-8||Math.abs(a[1])>h*.5+1e-8)fail(label,'master outside frame')
      front.push(a)
    }
    for(let j=0;j<lid.length;j+=3)wanted.add(tri(lid.slice(j,j+3).map(i=>front[i])))
    let start=0
    for(const end of ends){
      for(let i=start;i<end;i++){
        const a=front[i],b=front[i+1<end?i+1:start]
        rim.set([xyz(a),xyz(b)].sort().join('/'),2)
      }
      start=end
    }
  }
  const total=wanted.size
  const region=q=>Math.abs(q[0])<=w*.5+1e-8&&Math.abs(q[1])<=h*.5+1e-8
  const edgeCount=rim.size
  let sideCount=0
  for(let i=0;i<g.idx.length;i+=3) {
    const j=g.idx[i],q=local(v(g.pos,j))
    if(!region(q))continue
    const ids=g.idx.slice(i,i+3)
    const points=ids.map(k=>local(v(g.pos,k)))
    const front=points.every(t=>Math.abs(t[2]-cap)<1e-8)
    if(!front&&embed===undefined)continue
    if(!front&&points.every(t=>t[2]<cap-1e-8))continue
    const [a,b,c]=ids.map(k=>v(g.pos,k))
    const m=cross(sub(b,a),sub(c,a)),size=Math.hypot(...m)
    if(!(size>1e-13)||ids.some(k=>dot(m,v(g.norm,k))>-.99999*size))fail(label,'winding '+xyz(q))
    if(front) {
      if(!wanted.delete(tri(points)))fail(label,'unexpected cap '+xyz(q))
      if(ids.some(k=>dot(n,v(g.norm,k))<.999999))fail(label,'cap normal')
      continue
    }
    if(points.some(t=>!region(t)||Math.min(Math.abs(t[2]-cap),Math.abs(t[2]+embed))>1e-8))
      fail(label,'loose edge '+xyz(q))
    const ends=[...new Set(points.map(([x,y])=>xyz([x,y,cap])))].sort().join('/')
    if(!rim.has(ends))fail(label,'internal or duplicate return')
    else if(rim.get(ends)===1)rim.delete(ends)
    else rim.set(ends,1)
    sideCount++
  }
  if(!total||wanted.size)fail(label,'missing '+wanted.size+'/'+total+' cap triangles')
  if(embed!==undefined&&rim.size)fail(label,'missing '+rim.size+' contour edges')
  lids+=total-wanted.size
  returns+=sideCount
  sites++
  return total+2*edgeCount
}

// Exercise the real nested views. Each wrapper owns only its transform or
// weathering, and all must inherit the commission without mutating the owner.
function specimen(theme,kind,text,h,b,detail) {
  const name=[theme,kind,text,detail].join('/')
  const w=new Works(),done=capture(w),home=[.126,1.373,-.25],yaw=.972
  const second=finishedWorks(w,theme==='alpine'?'ice':'alpine','interleaved')
  const orient=([x,y,z])=>[x*Math.cos(yaw)+z*Math.sin(yaw),y,-x*Math.sin(yaw)+z*Math.cos(yaw)]
  const world=b.map(d=>orient(at([0,0,0],tiltAxes,...d)))
  const size=width(text,h)
  if(Math.abs(codeField(text,h)-size)>1e-10)fail(name,'stud field')
  let d=.0026,rear=.00025
  const prototype=asset('public-space','proof-panel',[6,6,5],{use:'proof',clearance:[0,0,0,0]},(view,climate,fine)=>{
    const local=place({w:view,g:view.g},home,yaw)
    const a=tilt(yard(local.w,climate,fine),[0,0,0],tiltAxes)
    if(standardOf(a.g)!==theme||standardOf(second.g)===theme||standardOf(w.g)!=='flight')
      fail(name,'incorrect shell commission')
    a.g.box(blackened,mul(b[0],-.018),[.036,size+.062,h+.064],0,b)
    const p=[0,0,0]
    if(kind==='stock'){
      d=.0013;rear=.0008
      number(foundry(a.w,theme,fine),text,p,b,h,chalk)
    }else if(kind==='vehicle'){
      d=rear=Math.min(h*.052,.0011)
      code(a,p,b,text,h,chalk)
    }else if(kind==='fleet'){
      d=Math.min(.0013,.023*h)
      print(coachShell(a.g,fine),chalk,p,b,text,h)
    }else{
      d=h>.6?.047:.0026
      stamp(a.g,text,p,h,chalk,b[1],b[2],d)
    }
  })
  prototype.draw(w,theme,detail)
  const g=w.g,parts=done()
  if(![g.pos,g.norm,g.uv,g.finish,g.tint].every(arr=>arr.every(Number.isFinite)))fail(name,'buffer')
  if(islands(g,parts).length)fail(name,'unseated letter')
  for(const hit of skins(g,parts))fail(name,'same-face '+hit)
  const cost=casting(g,name,theme,text,home,world,size,h,d,true,rear)
  if(cost+12!==g.idx.length/3)fail(name,'unexpected extra faces '+(g.idx.length/3-cost))
  if(standardOf(w.g)!=='flight'||w.lamps.length||w.faces.length)fail(name,'owner changed')
  const former=outlines(text).paths.length*(kind==='vehicle'?10:kind==='stock'?12:6)
  if(kind==='vehicle'&&cost>650)fail(name,'vehicle badge budget '+cost)
  return [cost,former]
}

// First hit of a ray perpendicular to the original panel, sampled once
// per lid triangle. Check the pier screws, service rail and moulded rim
// right in the production mesh with no special-case exclusions.
function noCover(g,name,[x,y,z],w,h) {
  const plane=[],ahead=[]
  for(let i=0;i<g.idx.length;i+=3){
    const ids=g.idx.slice(i,i+3)
    if(ids.every(j=>g.pos[3*j+2]<z-1e-7))continue
    if(ids.every(j=>g.pos[3*j]<x-w/2)||ids.every(j=>g.pos[3*j]>x+w/2)||
       ids.every(j=>g.pos[3*j+1]<y-h/2)||ids.every(j=>g.pos[3*j+1]>y+h/2))continue
    const [a,b,c]=ids.map(j=>v(g.pos,j))
    if([a,b,c].every(t=>Math.abs(t[2]-z)<1e-7))plane.push(mul(add(a,add(b,c)),1/3))
    else if(Math.max(a[2],b[2],c[2])>z+1e-7)ahead.push([a,sub(b,a),sub(c,a)])
  }
  if(!plane.length)fail(name,'no visible caps')
  for(const pt of plane){
    samples++
    for(const [p,u,v] of ahead){
      const det=u[0]*v[1]-u[1]*v[0]
      if(Math.abs(det)<1e-13)continue
      const [a,b]=sub(pt,p)
      const s=(a*v[1]-b*v[0])/det,t=(u[0]*b-u[1]*a)/det
      if(s>=0&&t>=0&&s+t<=1&&p[2]+s*u[2]+t*v[2]>z+1e-7)fail(name,'covered at '+xyz(pt))
    }
  }
}

// Inlay is a partition, not another painted surface on top of a floor.
// Check every square metre against the 236 m bearing, including the centre
// removed by plating() and filled separately by landing(). Check partial
// overlap of the paint, ceramic keys and heater in the registration field.
function inlay(theme,lod,s){
  const w=new Works(),done=capture(w),d=flightYard(w,theme,lod)
  const text=s<0?'U1':'U2',name=[theme,'skid',lod,text].join('/')
  landing(d,s)
  const g=w.g,parts=done(),x=s*196,z=443
  const ink=[],near=[]
  let area=0
  for(let i=0;i<g.idx.length;i+=3){
    const ids=g.idx.slice(i,i+3),[a,b,c]=ids.map(j=>v(g.pos,j))
    const m=cross(sub(b,a),sub(c,a))
    if(!(m[1]<-1e-12)||ids.some(j=>g.norm[3*j+1]<.999999))fail(name,'floor orientation')
    if([a,b,c].some(p=>Math.abs(p[1])>1e-9||Math.abs(p[0]-x)>118.000001||
        Math.abs(p[2]-356)>118.000001))fail(name,'stand extent')
    area-=m[1]*.5
    if([a,b,c].every(p=>Math.abs(p[0]-x)>19||Math.abs(p[2]-z)>11.6))continue
    near.push(...ids)
    if(w.uniforms.some(([a,b,process])=>process===finish.paint&&ids[0]>=a&&ids[0]<b))ink.push(...ids)
  }
  if(Math.abs(area-236*236)>.001)fail(name,'floor coverage '+area)
  for(const hit of skins({pos:g.pos,idx:near},parts))fail(name,'registration '+hit)
  casting({pos:g.pos,norm:g.norm,idx:ink},name,'flight',text,[x,0,z],top,29.2,18.17,0,true)
  if(near.length/3>750)fail(name,'registration cost '+near.length/3)
  console.log(name,'registration/total',near.length/3,g.idx.length/3,'area',area.toFixed(6))
  physical++
}

// Reorient the sampled surface for a normal sight line. Restrict the
// cargo frame to its own bay, as a camera between adjacent bulkheads.
function view(g,b,test=()=>true){
  const pos=[],idx=[]
  for(let i=0;i<g.pos.length/3;i++){
    const q=v(g.pos,i)
    pos.push(dot(q,b[1]),dot(q,b[2]),dot(q,b[0]))
  }
  for(let i=0;i<g.idx.length;i+=3){
    const keys=g.idx.slice(i,i+3)
    if(keys.some(j=>test(v(pos,j))))idx.push(...keys)
  }
  return {pos,idx}
}

function berths(theme){
  for(const lod of [0,1,2]){
    for(const s of [-1,1])inlay(theme,lod,s)
    if(theme!=='badlands')continue
    const w=new Works()
    frames(flightYard(w,theme,lod))
    for(const [i,z] of stations.entries()){
      const text='F0'+(i+1),label=theme+'/hold/'+lod+'/'+text
      if(!lod){
        if(w.g.pos.some((v,i)=>i%3===2&&Math.abs(v-z+7.66)<1e-8))fail(label,'distant badge')
        continue
      }
      casting(w.g,label,'flight',text,[axis+.46,-159.63,z-7.51],back,16.28,5.83,.15,true)
      noCover(view(w.g,back,v=>Math.abs(v[2]+z)<14),label,[-axis-.46,-159.63,7.66-z],16.28,5.83)
      physical++
    }
  }
  const {capital:c,pads,bays}=field(theme),p=finishes[theme]
  const decal=(g,id,n,t,b,h)=>{
    const code=String(n).padStart(2,'0')
    return casting(g,theme+'/'+id+'/'+code,'flight',code,t,b,1.387*h,1.016*h,0,true)
  }
  for(let i=0;i<pads.length+bays.length;i++){
    const w=new Works()
    w.heatedFloor(()=>floorNumber(w,i+1,0,.16,0))
    decal(w.g,'pad',i+1,[0,.16,0],top,16.8)
    if(w.heated?.[0]?.[1]!==w.g.pos.length/3)fail(theme,'unheated pad number')
    physical++
  }
  for(const s of [-1,1]){
    const w=new Works(),b=[[0,1,0],[0,0,-s],[-s,0,0]]
    portNumber(w,1,[0,0,0],b[1],mul(b[2],-1),22)
    decal(w.g,'elevator',1,[0,0,0],b,22)
  }
  if(!c)return
  for(const near of [false,true]){
    const w=new Works()
    carriage(w,c,p,0,near)
    decal(w.g,'shutter',4,[0,4.53,0],top,83)
    noCover(view(w.g,top),theme+'/shutter/'+(+near),[0,0,4.53],1.387*83,1.016*83)
    physical++
  }
  const hooks=new Map(),save=(key,draw)=>hooks.set(key,draw)
  const yard={order:save,motion:save,detail:()=>{}}
  caisson(yard,'',c,p)
  transport(yard,'',c,p,()=>[0,0,0])
  const wall=new Works(),deck=new Works()
  hooks.get('end bearings')(wall)
  hooks.get('recovery table')(deck)
  const mid=(c.roof-33)*.496
  decal(wall.g,'caisson',4,[0,mid+21,.91],back,98)
  noCover(view(wall.g,back),theme+'/caisson',[0,mid+21,-.91],1.387*98,1.016*98)
  for(const s of [-1,1]){
    for(let k=-4;k<=4;k++){
      const q=[s*(c.u-93),.092,(c.v-172)*k/4]
      decal(deck.g,'table',k+5,q,[[0,1,0],[0,0,1],[1,0,0]],14.3)
    }
    decal(deck.g,'centre',4,[0,.066,s*61.2],top,21)
  }
  physical+=2
}

function installed(theme) {
  for(const kind of ['warning','lift','isolation','pressure']){
    const w=new Works(),done=capture(w),name=theme+'/panel/'+kind,L=.24,H=L*.294
    const text={warning:'R12',lift:'LIFT',isolation:'A13',pressure:'BAR'}[kind]
    const h=H*(kind==='lift'?.46:.541),p=[.121*L,1+.067*H,0]
    tag(foundry(w,theme,true),[0,1,0],nose,L,kind)
    const parts=done()
    for(const hit of skins(w.g,parts))fail(name,'same-face '+hit)
    if(islands(w.g,parts).length)fail(name,'disconnected plate')
    casting(w.g,name,theme,text,p,nose,width(text,h),h,.0013,true)
    noCover(w.g,name,[p[0],p[1],.0013],width(text,h),h)
    physical++
  }
  // Public and flight yards share the physical carrier. The two standards
  // remain distinct, including when one was drawn after the other.
  for(const standard of [theme,'flight'])for(const lod of [0,1,2]){
    const w=new Works(),name=theme+'/pier/'+standard+'/'+lod
    const d=(standard==='flight'?flightYard:commandYard)(w,theme,lod)
    pressure(d)
    const center=[56.7,178.71,138.712],cap=139.031
    if(lod){
      casting(w.g,name,standard,'07',center,nose,33.14,24.77,.319,true)
      noCover(w.g,name,[56.7,178.71,cap],33.14,24.77)
    }else if(w.g.pos.some((v,i)=>i%3===2&&Math.abs(v-cap)<1e-8))fail(name,'distant number')
    physical++
  }
  const hall={
    alpine:['MERCANTILE',-.618,5.14,.333,4.19,4.196],
    ice:['RETURN HALL',-2.095,5.085,.266,4.1905,4.195],
    badlands:['WINDING  YARD',.275,5.069,.31,4.195,4.195],
  }[theme]
  for(const fine of [false,true]){
    const w=new Works(),label=theme+'/market/'+(+fine)
    marketHall.draw(w,theme,fine)
    const [text,x,y,h,lo,hi]=hall,width=(text.length*.8875-.13)*h
    const z=fine?hi:lo
    casting(w.g,label,theme,text,[x,y,z],nose,width,h,.0015,false)
    noCover(w.g,label,[x,y,z+.0015],width,h)
    physical++
  }
  for(const fine of [false,true]){
    const w=new Works(),name=theme+'/monowheel/'+(+fine)
    mono.draw(w,theme,fine)
    const g=w.g
    if(!g.idx.length||!g.pos.every(Number.isFinite))fail(name,'empty or invalid mesh')
    let before=0,after=0
    const badge=(text,p,b,h)=>{
      const d=Math.min(h*.052,.0011)
      after+=casting(g,name+'/'+text,theme,text,p,b,width(text,h),h,d,true)
      before+=outlines(text).paths.length*10
    }
    if(theme==='alpine'&&fine){
      for(const s of [-1,1])badge(s===1?'C12':'R31',[.219*s,.659,-.094],side(s),.034)
      badge('R31',[0,.767,-.399],back,.016)
      const w=.119,h=w*.374
      badge('C12',[.138*w,1.065+.057*h,.346],nose,h*.43)
      badge('12',at([0,1.107,.254],tiltAxes,-.029,.008,.003),tiltAxes,.039)
      if(after-before>1400||after>g.idx.length/3*.055)fail(name,'badge budget '+after)
    }else if(theme==='alpine'){
      if(g.pos.some((x,i)=>i%3===0&&Math.abs(Math.abs(x)-.2201)<1e-9&&
         Math.abs(g.pos[i+1]-.659)<.017&&Math.abs(g.pos[i+2]+.094)<.045))
        fail(name,'fine badge retained at distance')
    }
    console.log(name,'triangles',g.idx.length/3,'badge triangles',before,'->',after)
    physical++
  }
}

for(const theme of themes){
  const codes=[
    ['civic','ARC',.691,nose],['civic','RAIL',.047,top],['civic','B02',.081,back],
    ['civic','A1',.029,clock(nose,-.327)],['civic','C3',.028,side(-1)],
    ['fleet','B1',.013,top],['fleet','C12',.043,side(1)],
    ['stock','LIFT',.14,back],['stock','BAR',.037,nose],['stock','R312',.122,top],
    ['stock','0112',.123,side(-1)],['stock','A032',.111,clock(nose,.91)],
    ['vehicle','C12',.034,side(1)],['vehicle','R31',.016,back],['vehicle','12',.039,tiltAxes],
  ]
  let current=0,former=0
  for(const row of codes)for(const detail of ['far','fine','inspection']){
    const [now,old]=specimen(theme,...row,detail)
    if(detail==='fine'){current+=now;former+=old}
  }
  console.log(theme,'sample lettering triangles',former,'->',current)
  installed(theme)
  berths(theme)
}
console.log({sites,physical,lids,returns,samples,issues:flags.size})
for(const msg of [...flags].slice(0,65))console.log(msg)
if(flags.size&&process.env.STRICT!=='0')process.exitCode=1
