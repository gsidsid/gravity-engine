// Hosted upper-silhouette catalogue. Project actual signed buildings
// through recorded vehicle cameras. Occlusion is building-on-building.
// THEMES=badlands node tools/capital/dispatch/skylineSites.mjs seatplan/live.json
import {readFileSync,writeFileSync} from 'node:fs'
import {library,Works} from '../terrace/load.mjs'
const {address,building}=await library('../urban/chart.ts')
const {clients,estateIndex}=await library('../urban/estates/ledger.ts')
const {addressModel}=await library('../urban/models.ts')
const {commissionsForStreet}=await library('../urban/commons/commission.ts')
const {streetPlan}=await library('projectors/plan.ts')
const {showroomPlan}=await library('showrooms/survey.ts')
const {constructionPlan}=await library('buildsites/survey.ts')
const {sub,add,mul,dot,unit,cross,Y}=await library('../vessel/geometry.ts')
const shots={
  alpine:[
    ['cinema',[-3472.12342,361.65,2582.94615],[-3466.350703503078,364.17,2602.580592804576],1.018],
    ['terrace',[-4631.356,361.716,-382.1578],[-4642.976580094275,362.776,-365.4868036808672],1.018],
    ['main',[-2914.8545362,505.661,3180.0262104],[-2940.32303691,506.822,3184.05998779],1.04],
    ['restaurant',[-3023.47536,505.65,3211.06966],[-3023.9126665883555,506.91,3231.900271199573],1.018],
    ['workyard',[-3594.7628,337.65,940.79574],[-3597.167686493648,339.93,961.9500899298057],1.018]
  ],
  badlands:[
    ['arches',[7507.1206589,361.661,-4138.3591473],[7489.956833720001,362.822,-4129.804945039999],1.04]
  ],
}
const p=process.argv.find(x=>x.endsWith('.json'))??'seatplan/live.json'
const raw=JSON.parse(readFileSync(p,'utf8')),native=raw.capital??raw,city=streetPlan(native)
const theme=['alpine','badlands','ice'][city.gate[6]]
if(!shots[theme]){ console.log('No camera in',theme);process.exit(0) }
const edition=commissionsForStreet(),halls=showroomPlan(native),sites=constructionPlan(native)
const W=320,H=180,L=129,range=+(process.env.RANGE??146)
const fmt=p=>p.map(x=>+x.toFixed(2))
const cabin=f=>f>=16&&f<46||f>=124?clients[estateIndex(f)]?.name:''
const summary=[]
for(const [name,eye,at,fov] of shots[theme]){
  const front=unit(sub(at,eye)),left=unit(cross(Y,front)),up=cross(front,left),K=H*.5/Math.tan(fov*.5)
  const wall=new Int32Array(W*L).fill(-1),z=new Float64Array(W*L)
  const cut=globalThis.horizonTrace?new Uint8Array(W*L):undefined
  const owner=new Map(),lotHits=new Map()
  for(const [wi,ward] of city.wards.entries()){
    if(Math.hypot(ward[0]-eye[0],ward[1]-eye[2])>Math.hypot(ward[2],ward[3])+range+96)continue
    for(let i=ward[8];i<ward[8]+ward[9];i++){
      const a=address(city,i),lot=building(ward,a)
      const [x,v,u,d,y,h,c,s,f]=lot
      const k=halls.orders.get(i)??(sites.has(i)?1:edition(ward,a))
      if(!h)continue
      const local=([a,b,e])=>[a*c-e*s,b,e*c+a*s]
      const o=local(sub(eye,[x,y,v])),D=local(front),A=local(left),B=local(up)
      const dist=Math.hypot(Math.max(0,Math.abs(o[0])-u),Math.max(0,Math.abs(o[2])-d),Math.max(0,o[1]-h,-o[1]))
      if(dist>range)continue
      const radius=Math.hypot(u,d,h*.5)+3
      const b=sub([0,h*.5,0],o),q=dot(b,D)
      if(q< -radius||Math.abs(dot(b,A))>q*W*.5/K+radius*2||dot(b,B)<-radius*1.1)continue
      const detail=dist<(f>=9&&f<=15?260:Math.max(96,h*.47))?2:dist<Math.min(954,396+2.4*h)?1:0
      const id=[f,k,detail].join('/')
      const w=new Works()
      addressModel(w,theme,f,k,detail)
      owner.set(i,{name:cabin(f),model:id,i,wi,lot:fmt(lot.slice(0,10)),o:fmt(o),dist:+dist.toFixed(1),P:D,R:A,U:B})
      const g=w.g,p=g.pos,t=g.idx
      const witness=globalThis.horizonTrace?.get(g.idx)??[]
      let rangeIndex=0
      const points=new Float32Array(p.length)
      for(let j=0;j<p.length;j+=3){
        const a=p[j]-o[0],b=p[j+1]-o[1],e=p[j+2]-o[2]
        const r=1/(D[0]*a+D[1]*b+D[2]*e)
        points[j]=W*.5-(A[0]*a+A[1]*b+A[2]*e)*K*r
        points[j+1]=H*.5-(B[0]*a+B[1]*b+B[2]*e)*K*r
        points[j+2]=r
      }
      for(let j=0;j<t.length;j+=3){
        while(rangeIndex<witness.length&&j>=witness[rangeIndex][1])rangeIndex++
        const fresh=rangeIndex<witness.length&&j>=witness[rangeIndex][0]
        const a=t[j]*3,b=t[j+1]*3,e=t[j+2]*3
        if(Math.min(points[a+2],points[b+2],points[e+2])<=0)continue
        const x=points[a],y=points[a+1],dx=points[b]-x,dy=points[b+1]-y,du=points[e]-x,dv=points[e+1]-y
        const area=dx*dv-dy*du
        if(area<1e-6)continue
        const x0=Math.max(0,Math.floor(Math.min(x,x+dx,x+du))),x1=Math.min(W,Math.ceil(Math.max(x,x+dx,x+du)))
        const y0=Math.max(0,Math.floor(Math.min(y,y+dy,y+dv))),y1=Math.min(L,Math.ceil(Math.max(y,y+dy,y+dv)))
        for(let row=y0;row<y1;row++)for(let col=x0;col<x1;col++){
          const px=col+.5-x,py=row+.5-y
          const r=(px*dv-py*du)/area,s=(py*dx-px*dy)/area
          if(r<0||s<0||r+s>1)continue
          const depth=points[a+2]*(1-r-s)+points[b+2]*r+points[e+2]*s
          const index=row*W+col
          if(depth<=z[index])continue
          wall[index]=i;z[index]=depth
          if(cut)cut[index]=Number(fresh)
        }
      }
    }
  }
  for(let j=0;j<wall.length;j++){
    const i=wall[j]
    if(i<0)continue
    const x=j%W,y=Math.floor(j/W),a=owner.get(i)
    const item=lotHits.get(i)??{n:0,x0:W,y0:L,x1:0,y1:0,low:[Infinity,Infinity,Infinity],high:[-Infinity,-Infinity,-Infinity]}
    if(cut)item.detailPixels=(item.detailPixels??0)+cut[j]
    item.n++;item.x0=Math.min(item.x0,x);item.x1=Math.max(item.x1,x);item.y0=Math.min(item.y0,y);item.y1=Math.max(item.y1,y)
    const p=add(a.o,mul(add(a.P,add(mul(a.R,(W*.5-x-.5)/K),mul(a.U,(H*.5-y-.5)/K))),1/z[j]))
    for(let k=0;k<3;k++){item.low[k]=Math.min(item.low[k],p[k]);item.high[k]=Math.max(item.high[k],p[k])}
    lotHits.set(i,item)
  }
  const list=[...lotHits.entries()].sort((a,b)=>b[1].n-a[1].n)
  if(process.env.AIM==='1'){
    for(const [x,y] of ({
      Linecrew:[[107,21],[124,38],[138,11],[160,25],[182,46]],
      Reefer:[[154,24],[184,36],[226,26],[273,42],[237,14]],
      'Reefer-tail':[[128,20],[185,23],[248,53],[289,65],[312,16]],
      Tractor:[[82,21],[116,19],[220,43],[295,45]],
    })[name]){
      const j=y*W+x,i=wall[j],a=owner.get(i)
      if(!a)continue
      const p=add(a.o,mul(add(a.P,add(mul(a.R,(W*.5-x-.5)/K),mul(a.U,(H*.5-y-.5)/K))),1/z[j]))
      console.log('aim',name,x,y,i,a.model,fmt(p).join(','),fmt(a.o).join(','))
    }
  }
  if(cut){
    const visible=list.filter(([,a])=>a.detailPixels)
    const total=list.reduce((s,[,a])=>s+a.n,0), newCount=cut.reduce((s,v)=>s+v,0)
    const byBuilding=visible.map(([i,a])=>owner.get(i).model+'='+a.detailPixels+'/'+a.n).join(' ')
    console.log(theme,name,'upper skyline',newCount,'new samples of',total,'occupied',byBuilding)
    if(!newCount)process.exitCode=1
  }
  console.log(theme,name,'sites',list.length,'models',owner.size)
  const top=[]
  for(const [i,m] of list.slice(0,10)){
    const {name:title,model,wi,lot,o,dist}=owner.get(i)
    console.log(model,title,'i',i,'ward',wi,'pixels',m.n,'col',m.x0,m.x1,'row',m.y0,m.y1,
      'distance',dist,'bounds',fmt(m.low).join(','),fmt(m.high).join(','),'eye',o.join(','),'lot',lot.join(','))
    top.push({model,title,i,wi,lot,o,dist,...m,low:fmt(m.low),high:fmt(m.high)})
  }
  summary.push({name,eye,at,fov,top})
}
writeFileSync('skyline-'+theme+'.json',JSON.stringify(summary))
