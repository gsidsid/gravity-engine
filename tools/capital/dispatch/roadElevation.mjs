// Hosted diagnostic. Replay the street-building meshes only. Cabins, moving traffic,
// railings and temporary street furniture are transparent in this test.
// node tools/capital/dispatch/roadElevation.mjs tools/capital/plans/{dustport,spaceport}.json (one site)
// #348 front and side have different poses AND different resident detail.
// #356 uses identical posed repeats with residency sampled from #351 Range / #358 Copper.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Works,library} from '../terrace/load.mjs'
const {building,address}=await library('../urban/chart.ts')
const {drawStreet}=await library('../view/streetModels.ts')
const {commissionsForStreet,drawing}=await library('../urban/commons/commission.ts')
const {clients,estateIndex}=await library('../urban/estates/ledger.ts')
const {showroomPlan,hallFor}=await library('showrooms/survey.ts')
const {constructionPlan}=await library('buildsites/survey.ts')
const {retired}=await library('projectors/plan.ts')
const {plazaPlan}=await library('projectors/survey.ts')
const plan=JSON.parse(readFileSync(process.argv[2]??new URL('../plans/dustport.json',import.meta.url),'utf8'))
const city=plan.capital??plan.site?.capital??plan
const select=commissionsForStreet(),halls=showroomPlan(city),sites=constructionPlan(city),plazas=plazaPlan(city)
const {roofStudy}=await library('../urban/daylight/relief.ts')
const {garagePlot}=await library('garages/plan.ts')
const {branchPlan,isBranch}=await library('branches/survey.ts')
const {isGarage}=await library('garages/plan.ts')
const banks=branchPlan(city), mission=process.argv[2]??'dustport.json'
const theme=mission.includes('spaceport')?'alpine':'badlands'
const shots=[
{"name":"sumi","width":1264,"from":[8637.452246294166,361.45274428,6448.490384563237],"at":[8635.333357036807,360.622712,6454.156699186604],"fov":0.640116268709156,"pix":[13,55,57,132,107,74,149,89,185,22,212,73,234,90,248,154,331,198,353,70,390,99,431,93,474,63,554,33,613,144,669,54,731,99,760,61,817,144,883,128,949,60,949,165,1054,142,1113,51,1135,88,1179,119,1225,149,1251,55],"models":"17/0/1:30984 18/0/1:34257 20/0/1:47634 21/0/1:47463 25/0/1:41227 27/0/1:44831 29/0/1:32481 64/0/1:14580 71/0/1:10120 140/0/1:23192 103/0/2:37686 140/0/2:65521","queue":"105/0/1:295 168/0/1:358 166/0/1:482 101/0/1:193 147/0/1:354 139/0/1:439 84/2/1:224 143/0/1:280 138/0/1:343 128/0/1:245 127/0/1:236 146/0/1:122 136/0/2:83 136/0/1:80 88/3/1:247 82/2/1:431 83/0/1:317 125/0/1:52 126/0/1:108 150/0/1:120 145/0/1:242 141/0/1:310 94/0/1:468 84/0/1:328 124/0/1:301 110/0/1:153 87/1/1:458 109/0/1:399 82/1/1:435 92/0/1:304 125/0/2:55 85/0/1:162 133/0/1:289 27/0/2:32 25/0/2:44 28/0/2:88 18/0/2:92 82/0/1:163 131/0/1:453 129/0/1:486 91/0/1:337"},
{"name":"sumi-profile","width":1264,"from":[8634.016809468892,361.27761272,6449.813592088769],"at":[8635.333357036807,360.622712,6454.156699186604],"fov":0.8413201072723709,"pix":[23,110,53,41,69,113,156,161,186,114,225,98,240,42,255,179,318,90,356,121,374,175,482,46,511,113,578,166,610,134,638,78,678,43,717,25,732,88,734,128,732,164,775,198,804,109,835,148,856,53,915,14,964,59,984,129,1103,188,1146,137,1169,72,1218,123,1252,70],"models":"17/0/1:30984 18/0/1:34257 19/0/1:27185 20/0/1:47634 21/0/1:47463 27/0/1:44831 28/0/1:14795 64/0/1:14580 140/0/1:23192 136/0/1:27469 103/0/2:37686 27/0/2:134132 140/0/2:65521 25/0/2:118748","queue":"105/0/1:296 168/0/1:355 166/0/1:478 101/0/1:193 147/0/1:350 139/0/1:436 84/2/1:227 143/0/1:282 138/0/1:341 128/0/1:249 127/0/1:240 146/0/1:125 136/0/2:83 88/3/1:243 82/2/1:427 83/0/1:313 126/0/1:105 150/0/1:118 145/0/1:244 141/0/1:313 94/0/1:465 84/0/1:325 124/0/1:299 110/0/1:154 87/1/1:457 109/0/1:400 82/1/1:438 92/0/1:306 85/0/1:166 133/0/1:293 28/0/2:90 18/0/2:91 82/0/1:167 131/0/1:456 129/0/1:490 91/0/1:340"},
{"name":"sumi-tail","width":1264,"from":[8629.862935866724,361.90953071999996,6452.970347304946],"at":[8635.193260286234,360.622712,6454.233983728909],"fov":0.8352581521299529,"pix":[263,128,355,134,483,101,569,127,644,46,678,151,685,159,697,70,728,48,787,58,834,89,854,162,885,23,920,83,968,126,991,178,1018,23,1093,82,1126,107,1175,176,1239,66,947,222,1011,232],"models":"16/0/1:32409 17/0/1:32288 18/0/1:34917 19/0/1:28405 20/0/1:48736 21/0/1:48365 22/0/1:46986 23/0/1:20093 27/0/1:45557 28/0/1:15371 35/0/1:38341 103/0/2:37686 103/0/1:11832 140/0/2:66415 25/0/2:119574","queue":"105/0/1:299 141/0/1:318 143/0/1:287 145/0/1:248 82/1/1:442 128/0/1:254 92/0/1:309 101/0/1:193 147/0/1:347 84/2/1:231 88/3/1:238 83/0/1:308 125/0/1:45 126/0/1:100 85/0/1:171 133/0/1:298 146/0/1:129 136/0/1:80 150/0/1:114 82/0/1:172 127/0/1:245 110/0/1:153 131/0/1:460 129/0/1:494 91/0/1:344 124/0/1:407 109/0/1:399 168/0/1:353 166/0/1:475 139/0/1:431 82/2/1:422 138/0/1:429 125/0/2:48 27/0/2:39 28/0/2:91 136/0/2:83 18/0/2:89"},
{"name":"ordo-profile","width":1264,"from":[8946.802290949538,361.297595,6262.804048304139],"at":[8948.499575689335,360.88436,6267.282215894711],"fov":0.866401471510347,"pix":[5,60,15,97,23,150,43,87,58,119,62,238,132,202,932,237,1025,237,1049,192,1106,121,1123,172,1150,209,1184,195,1201,143,1238,128,1239,190,1246,243],"models":"16/0/1:32409 17/0/1:32288 19/0/1:28405 21/0/1:48365 22/0/1:46986 23/0/1:20093 29/0/1:33197 35/0/1:38341 92/0/1:11937 125/0/1:30844 133/0/2:112451 20/0/2:123398 21/0/2:110193","queue":"105/0/1:266 141/0/1:162 143/0/1:196 145/0/1:227 82/1/1:262 128/0/1:110 84/2/1:188 83/0/1:427 85/0/2:83 85/0/1:80 146/0/1:244 136/0/1:345 150/0/1:459 82/0/1:135 127/0/1:100 110/0/1:280 131/0/1:271 129/0/1:275 91/0/1:197 124/0/1:206 109/0/1:470 132/0/1:378 89/0/1:432 86/2/1:371 83/1/1:241 92/0/2:32 22/0/2:46 84/1/1:458 95/0/1:317"},
{"name":"copper356@358","width":1360,"from":[7039.5293,409.716,650.1208],"at":[7026.749557267337,410.776,665.920742268469],"fov":1.018,"pix":[70,244,93,201,115,264,139,213,162,278,193,175,220,186,241,219,274,237,313,144,326,292,398,82,1234,222],"models":"16/0/1:32409 17/0/1:32288 18/0/1:34917 20/0/1:48736 29/0/1:33197 31/0/1:39220 33/0/1:49422 34/0/1:18803 35/0/1:38341 42/0/1:20640 45/0/1:33237 62/0/1:20503 71/0/1:10634 74/0/1:7778 94/0/1:11449 99/0/1:8948 101/3/2:101214 42/0/2:88095 164/0/2:93564 162/0/2:88682 0/1/1:478 166/0/2:113300 161/0/2:108599","queue":"133/0/1:461 141/0/1:474 92/0/1:454 96/0/1:385 90/0/1:416 130/0/1:405 93/0/1:292 3/1/1:240 146/0/1:206 4/0/1:192 1/1/1:129 8/2/1:204 7/2/1:148 4/2/1:160 171/0/1:144 169/0/1:156 160/0/1:373 101/0/1:202 100/0/1:280 91/0/1:294 126/0/1:349 139/0/1:361 127/0/1:346 137/0/1:444"},
{"name":"range356@351","width":1360,"from":[-4631.356,361.716,-382.1578],"at":[-4642.976580094275,362.776,-365.4868036808672],"fov":1.018,"pix":[86,231,122,195,157,173,157,252,169,312,194,280,222,237,268,169,283,282,296,317,322,284,418,113,483,123,789,170],"models":"41/0/1:29927 42/0/1:19785 44/0/1:33381 45/0/1:31679 160/0/1:25864 101/0/1:10087 99/0/1:8223 166/0/1:28842 161/0/1:27787 41/0/2:121004 100/3/2:87298 42/0/2:86963 45/0/2:115939 44/0/2:119532 3/1/1:256 8/0/1:358 101/0/2:65873 99/0/2:79653 165/0/2:116022","queue":"162/0/1:275 100/0/1:349 91/0/1:405 169/0/1:275 0/2/1:191 100/1/1:211 0/1/1:227 168/0/1:226 4/1/1:280 167/0/1:349 1/2/1:230 132/0/1:379 4/0/1:373 171/0/1:260 128/0/1:221 129/0/1:417"}
].filter(p=>p.name.startsWith('range')===(theme==='alpine'))
const round=n=>Math.round(n*1000)/1000,show=a=>a.map(round).join(',')
const sum=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]]
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const mul=(a,k)=>[a[0]*k,a[1]*k,a[2]*k]
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const unit=a=>mul(a,1/Math.hypot(...a))
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a]
const bend=([x,y,z])=>[x,y-(x*x+z*z)/2e6,z]
const parse=s=>Object.fromEntries(s.split(' ').map(x=>x.split(':')))
const range=260
const cache=new Map(),witness=new Map(),reference=new Set()
function mold(o,trace){
  const g=new Works()
  if(trace){
    const vertex=g.g.vertex
    g.g.vertex=function(...args){
      const i=this.pos.length/3
      if(trace.has(i)){
        const chain=new Error().stack.split('\n').slice(2)
          .map(x=>x.trim().replace(/file:.*?sandbox\//,'').replace(/^at /,''))
          .filter(x=>!x.includes('geometry.ts')&&!x.includes('surfaces.ts')&&!x.includes('port/kit.ts'))
        trace.get(i).chain=chain.slice(0,4).join(' -> ')
      }
      return vertex.apply(this,args)
    }
  }
  drawStreet(g,{theme,family:o.f,variant:o.k,level:o.level,roof:o.f>=90&&o.f<102&&!isGarage(o.f,o.k)&&!isBranch(o.f,o.k)?roofStudy(o.f,o.k,o.u,o.v,o.h):undefined})
  return {...g.g.content(),idx:g.g.idx}
}
function wards(shot){
  const rows=[],[ex,ey,ez]=shot.from
  const models=parse(shot.models),queue=parse(shot.queue)
  for(const [wi,w] of city.wards.entries()){
    if(Math.hypot(ex-w[0],ez-w[1])>range+Math.hypot(w[2],w[3])+42)continue
    const plaza=plazas.at.get(w),garage=plaza?null:garagePlot(city,w),branch=banks.get(w)
    for(let j=w[8];j<w[8]+w[9];++j){
      if(plaza&&retired(plaza,j))continue
      const a=address(city,j),[x,z,u,v,y,h,c,s,f]=building(w,a)
      const k=branch?.i===j?1:garage?.i===j?garage.variant:halls.orders.get(j)??(sites.has(j)?1:select(w,a))
      const dx=Math.max(0,Math.abs((ex-x)*c-(ez-z)*s)-u)
      const dz=Math.max(0,Math.abs((ex-x)*s+(ez-z)*c)-v)
      const dist=Math.hypot(dx,dz,Math.max(0,ey-y-h,y-ey))
      if(dist>range)continue
      const commission=f>=9&&f<=15&&!hallFor(f,k),near=dist<Math.min(954,396+2.4*h)
      const key=f+'/'+k+'/',full=near&&dist<(commission?260:Math.max(96,h*.47))
      const level=full&&models[key+2]?2:near&&!commission&&models[key+1]?1:0
      const name=(f>=16&&f<=45||f>=124)?clients[estateIndex(f)]?.name:
          f>=82&&f<=89?drawing(f-82,k)?.name:''
      rows.push({x,z,y,u,v,h,c,s,wi,j,f,k,level,id:key+level,dist,name,
        pending:queue[key+(full?2:1)],count:models[key+level]})
    }
  }
  return rows
}
function enter(o,eye,d){
  const {x,y,z,c,s,u,v,h}=o
  const local=([X,Y,Z])=>[c*X-s*Z,Y,s*X+c*Z]
  const E=local(sub(eye,bend([x,y+h*.5,z]))),D=local(d),b=[u+3,h*.5+9,v+3]
  let t0=0,t1=range
  for(let a=0;a<3;a++){
    if(Math.abs(D[a])<1e-10){
      if(Math.abs(E[a])>b[a])return Infinity
      continue
    }
    const t=-E[a]/D[a],r=b[a]/Math.abs(D[a])
    t0=Math.max(t0,t-r)
    t1=Math.min(t1,t+r)
    if(t1<t0)return Infinity
  }
  return t0
}
function ray(eye,d,rows){
  let best=range,row
  const order=rows.map(o=>[enter(o,eye,d),o]).filter(([t])=>t<range).sort(([a],[b])=>a-b)
  for(const [t0,o] of order){
    if(t0>best)break
    const {x,y,z,c,s,id}=o
    if(!cache.has(id))cache.set(id,mold(o))
    const {idx,pos,norm,uv,tint}=cache.get(id)
    const world=o.world??[],local=o.local??[]
    if(!o.world)for(let i=0;i<pos.length;i+=3){
      const X=pos[i],Y=pos[i+1],Z=pos[i+2]
      local.push([X,Y,Z])
      world.push(bend([x+c*X+s*Z,y+Y,z-s*X+c*Z]))
    }
    o.world=world;o.local=local
    for(let i=0;i<idx.length;i+=3){
      const a=idx[i],b=idx[i+1],c=idx[i+2],A=world[a]
      const e=sub(world[b],A),f=sub(world[c],A),h=cross(d,f),det=dot(h,e)
      if(Math.abs(det)<1e-9)continue
      const p=sub(eye,A),u=dot(p,h)/det
      if(u<0||u>1)continue
      const q=cross(p,e),v=dot(q,d)/det
      if(v<0||u+v>1)continue
      const t=dot(f,q)/det
      if(t<.015||t>=best)continue
      best=t
      const base=local[a],B=local[b],C=local[c]
      row={o,t,a,point:sum(base,sum(mul(sub(B,base),u),mul(sub(C,base),v))),
        area:Math.hypot(...cross(e,f))*.5,normal:norm.slice(3*a,3*a+3),uv:uv.slice(2*a,2*a+2),
        color:tint.slice(4*a,4*a+3).map(v=>Math.round(255*v).toString(16).padStart(2,'0')).join('')}
    }
  }
  return row
}
for(const shot of shots){
  const eye=bend(shot.from),F=unit(sub(bend(shot.at),eye)),R=unit([-F[2],0,F[0]]),U=cross(R,F)
  const rows=wards(shot),W=shot.width*.5,H=W*9/16,scale=Math.tan(.5*shot.fov)/H
  console.log('\n',shot.name,shot.from)
  for(let i=0;i<shot.pix.length;i+=2){
    const x=shot.pix[i],y=shot.pix[i+1]
    const d=unit(sum(F,sum(mul(R,(x+.5-W)*scale),mul(U,(H-.5-y)*scale))))
    const hit=ray(eye,d,rows)
    if(!hit){console.log(x,y,'no wall within',range);continue}
    const {o,a,point,area,normal,color,uv,t}=hit
    if(!witness.has(o.id))witness.set(o.id,new Map())
    const trace=witness.get(o.id)
    if(!trace.has(a))trace.set(a,hit)
    console.log(x,y,o.wi+'#'+o.j,o.name,o.id,'eye→box',round(o.dist),'ray',round(t),'point',show(point),'n',show(normal),'#'+color,'uv',show(uv),'vertex',a,'triArea',round(area),'triangles',cache.get(o.id).idx.length/3,'live',o.count??'-','request',o.pending??'-')
    if(o.level&&o.count)reference.add(shot.name+":"+o.id)
  }
}
for(const [id,trace] of witness){
  const {o}=trace.values().next().value
  mold(o,trace)
  console.log('\n',id,o.name,show([o.u*2,o.h,o.v*2]))
  const chains=new Map()
  for(const [v,{chain}] of trace)chains.set(chain,[...(chains.get(chain)??[]),v])
  for(const [chain,vertices] of chains)console.log(vertices.join(','),chain)
}
console.log('Active walls',Array.from(reference))
assert.ok(shots.length&&reference.size>0,'No active wall found')
