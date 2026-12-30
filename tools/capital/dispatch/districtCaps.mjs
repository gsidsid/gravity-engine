// Reconstruct real #425 site camera charts. Count the actual roof areas at
// reading distance by geometry stock and lease. No ground, debris or actors.
import {readFileSync,writeFileSync} from 'node:fs'
import {library,Works} from '../terrace/load.mjs'
const {address,building}=await library('../urban/chart.ts')
const {clients,estateIndex,familyLimit}=await library('../urban/estates/ledger.ts')
const {crowns}=await library('../urban/estates/sections.ts')
const {addressModel}=await library('../urban/models.ts')
const {secondHouse}=await library('../view/streetModels.ts')
const {commissionsForStreet}=await library('../urban/commons/commission.ts')
const {plazaPlan}=await library('projectors/survey.ts')
const {retired}=await library('projectors/plan.ts')
const {showroomPlan}=await library('showrooms/survey.ts')
const {constructionPlan}=await library('buildsites/survey.ts')
const {sub,add,mul,dot,unit,cross,Y}=await library('../vessel/geometry.ts')
const file=process.argv.find(x=>x.endsWith('.json'))??'seatplan/live.json'
const raw=JSON.parse(readFileSync(file,'utf8')),city=raw.capital??raw.site?.capital??raw
const theme=['alpine','badlands','ice'][city.gate[6]]
const plazas=plazaPlan(city),edition=commissionsForStreet(),halls=showroomPlan(city),sites=constructionPlan(city)
const wards=(process.env.WARDS??'').split(',').filter(Boolean).map(Number)
if(!wards.length)wards.push(...({alpine:[10088,3717],ice:[6196,6857],badlands:[13155,5512]})[theme])
const shots=[]
for(const j of wards){
  const w=city.wards[j]
  if(!w){console.log('No such ward',j);continue}
  const [x,z,u,v,y,,c,s,start,n]=w
  let mx=0
  for(let i=start;i<start+n;i++)if(!retired(plazas.at.get(w),i))mx=Math.max(mx,address(city,i)[4])
  const aim=[x,y+mx*.19,z]
  const from=[x+(.68*u)*c-1.15*v*s,y+mx+135,z-(.68*u)*s-1.15*v*c]
  shots.push([j,from,aim,1.048])
}
const W=544,H=306,L=H,range=+(process.env.RANGE??747)
const fmt=p=>p.map(x=>+x.toFixed(2))
const get=f=>f>=16&&f<46||f>=124&&f<familyLimit?clients[estateIndex(f)]:undefined
const summary=[],cache=new Map()
for(const [name,eye,at,fov] of shots){
  const front=unit(sub(at,eye)),left=unit(cross(Y,front)),up=cross(front,left),K=H*.5/Math.tan(fov*.5)
  const wall=new Int32Array(W*L).fill(-1),z=new Float64Array(W*L)
  const cut=new Uint8Array(W*L),materials=new Uint8Array(W*L),colours=new Uint32Array(W*L)
  const owner=new Map(),lotHits=new Map()
  for(const [wi,ward] of city.wards.entries()){
    if(Math.hypot(ward[0]-eye[0],ward[1]-eye[2])>Math.hypot(ward[2],ward[3])+range+96)continue
    for(let i=ward[8];i<ward[8]+ward[9];i++){
      if(retired(plazas.at.get(ward),i))continue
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
      if(q< -radius||Math.abs(dot(b,A))>q*W*.5/K+radius*2||Math.abs(dot(b,B))>q*H*.5/K+radius*1.24)continue
      const detail=dist<(f>=9&&f<=15?260:Math.max(96,h*.47))?2:dist<Math.min(954,396+2.4*h)?1:0
      const alt=f<=2&&secondHouse(ward,i),entry=get(f)
      const id=[f,k,detail].join('/')+(alt?'+':'')
      if(!cache.has(id)){
        const proto=new Works()
        addressModel(proto,theme,f,k,detail,alt)
        const {pos,idx,norm,finish,tint}=proto.g
        cache.set(id,{pos,idx,norm,finish,tint})
      }
      owner.set(i,{name:entry?.name??'',usage:entry?.use??(f<3?0:-1),crown:crowns[entry?.name]??'',model:id,i,wi,lot:fmt(lot.slice(0,10)),o:fmt(o),dist:+dist.toFixed(1),P:D,R:A,U:B})
      const g=cache.get(id),p=g.pos,t=g.idx
      const points=new Float32Array(p.length)
      for(let j=0;j<p.length;j+=3){
        const a=p[j]-o[0],b=p[j+1]-o[1],e=p[j+2]-o[2]
        const r=1/(D[0]*a+D[1]*b+D[2]*e)
        points[j]=W*.5-(A[0]*a+A[1]*b+A[2]*e)*K*r
        points[j+1]=H*.5-(B[0]*a+B[1]*b+B[2]*e)*K*r
        points[j+2]=r
      }
      for(let j=0;j<t.length;j+=3){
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
          cut[index]=Number(g.norm[a+1]>.68&&p[a+1]>h*.34)
          materials[index]=g.finish[2*t[j]+1]
          const start=t[j]*4
          colours[index]=((g.tint[start]*255)<<16)|((g.tint[start+1]*255)<<8)|(g.tint[start+2]*255)
        }
      }
    }
  }
  for(let j=0;j<wall.length;j++){
    const i=wall[j]
    if(i<0)continue
    const x=j%W,y=Math.floor(j/W),a=owner.get(i)
    const item=lotHits.get(i)??{n:0,x0:W,y0:L,x1:0,y1:0,low:[Infinity,Infinity,Infinity],high:[-Infinity,-Infinity,-Infinity]}
    if(cut[j]){
      item.deck=(item.deck??0)+1
      const key=materials[j]+'#'+colours[j].toString(16).padStart(6,'0')
      const stocks=item.stocks??={}
      stocks[key]=(stocks[key]??0)+1
    }
    item.n++;item.x0=Math.min(item.x0,x);item.x1=Math.max(item.x1,x);item.y0=Math.min(item.y0,y);item.y1=Math.max(item.y1,y)
    const p=add(a.o,mul(add(a.P,add(mul(a.R,(W*.5-x-.5)/K),mul(a.U,(H*.5-y-.5)/K))),1/z[j]))
    for(let k=0;k<3;k++){item.low[k]=Math.min(item.low[k],p[k]);item.high[k]=Math.max(item.high[k],p[k])}
    lotHits.set(i,item)
  }

  const visible=[...lotHits.entries()].filter(([,a])=>a.deck>13).sort((a,b)=>b[1].deck-a[1].deck)
  console.log(theme,name,'eye',fmt(eye),'aim',fmt(at),'distinct roofs',visible.length)
  const top=[]
  for(const [i,a] of visible){
    const o=owner.get(i),{model,name:title,usage,crown,lot,wi}=o
    const colour=Object.entries(a.stocks).sort((a,b)=>b[1]-a[1]).slice(0,5)
    const mid=[Math.round((a.x0+a.x1)*1.25),Math.round((a.y0+a.y1)*1.25)]
    top.push({name:title,usage,crown,model,lot,i,wi,mid,deck:a.deck,colour})
    if(a.deck>85)console.log(model,title,'use',usage,crown,'at',mid.join(','),'pixels',a.deck,'surface',colour.map(q=>q.join(':')).join(' '))
  }
  summary.push({name,eye,at,fov,top})
}
writeFileSync('district-caps-'+theme+'.json',JSON.stringify(summary))
