// Hosted Node 24. Ray replay of Copper #337 and Frost #336 street elevations.
// node tools/capital/dispatch/oppositeBlocks.mjs tools/capital/plans/dustport.json
// This deliberately includes only street building submissions. Kiosks,
// street furniture and traffic in front of them are transparent to these rays.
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
const frost=city.gate[6]===2
const shots=frost?[{"name":"riva","wi":81,"from":[4453.815019176278,481.347242,-2016.6218144674099],"at":[4456.85853881624,480.70423999999997,-2011.288912476308],"fov":0.6616049995268748,"pix":[125,219,117,277,187,258,236,253,267,286,303,212,421,262,467,176,580,247,646,184,707,188,758,127,790,174,812,243,886,152,969,160,1028,238,1137,288,1196,265,1299,238,1303,306,1372,254],"models":"28/0/1:14245 31/0/1:39457 32/0/1:60412 34/0/1:17737 35/0/1:39912 37/0/1:34781 39/0/1:40883 54/0/1:12378 59/0/1:10207 60/0/1:11940 62/0/1:18348 63/0/1:19505 66/0/1:19941 73/0/1:13401 98/0/1:8705 31/0/2:104743 98/0/2:56749","queue":"154/0/1:201 162/0/1:110 145/0/1:474 92/0/1:171 103/0/1:250 129/0/1:210 157/0/1:247 97/0/1:284 96/0/1:96 90/0/1:455 155/0/1:389 151/0/1:310 0/0/1:263 66/0/2:181 156/0/1:185 152/0/1:259 148/0/1:320 158/0/1:159 159/0/1:354 153/0/1:196 150/0/1:121 135/0/1:118 149/0/1:329 4/2/1:153 63/0/2:23 35/0/2:85 62/0/2:26 0/1/1:408 137/0/1:182 128/0/1:384"},{"name":"ordo","wi":1326,"from":[-897.8135267070953,361.0493518,-6199.579179503695],"at":[-899.6427737109599,360.88436,-6205.476174907222],"fov":0.6645384999844482,"pix":[22,293,89,333,163,321,198,383,239,329,375,314,398,149,495,225,731,180,839,108,1064,85,1178,246,1235,289,1278,395,1311,406,1418,211],"models":"16/0/1:33059 17/0/1:29931 23/0/1:18691 75/0/1:12418 16/0/2:90260","queue":"146/0/1:249 126/0/1:33 145/0/1:167 132/0/1:220 92/0/1:96 125/0/1:91 124/0/1:77 129/0/1:199 90/0/1:176 0/0/1:263 135/0/1:90 4/2/1:302 140/0/1:138 0/1/1:251 128/0/1:207 133/0/1:281 144/0/1:90 17/0/2:18 21/0/2:59 134/0/1:112 127/0/1:272 147/0/1:440 141/0/1:355 75/0/2:38 20/0/2:92 144/0/2:93 1/2/1:117 8/1/1:151 4/0/1:185 2/1/1:221 7/0/2:87 7/0/1:84 135/0/2:93 1/1/1:116 126/0/2:36 91/0/1:231 130/0/1:151 124/0/2:80 23/0/2:73 125/0/2:94 139/0/1:185 8/0/1:295 131/0/1:341 0/2/1:301 8/2/1:244 1/0/1:198"}]:[
{name:'vesper',wi:931,family:17,level:1,from:[869.390743530379,432.6784586,-6017.715643184189],at:[865.5298660742304,432.70423999999997,-6014.945033248433],fov:.8853715777941633,
 pix:[523,233,534,315,573,256,538,124,551,168,661,90,759,139,830,161,930,176,982,223,1031,237,1124,272,1239,260,1277,335,1293,421,1363,421,1379,367,1421,427,38,225,172,269],
 models:'17/0/1:30984 24/0/1:54401 27/0/1:44831 28/0/1:14795 29/0/1:32481 32/0/1:57882 74/0/1:7240 94/0/1:10995 94/0/2:67768',queue:''},
{name:'nami',wi:424,family:143,level:2,from:[627.6573965246713,361.384868,5722.558586934958],at:[628.07443572168,360.88436,5727.578943412119],fov:.821912561660654,
 pix:[258,137,279,328,283,382,323,367,362,282,376,190,380,109,454,75,498,99,505,138,529,191,546,85,671,125,772,34,838,95,890,163,1001,118,1062,177,1134,197,1187,263,1360,285],
 models:'24/0/1:54401 25/0/1:41227 26/0/1:28782 28/0/1:14795 29/0/1:32481 33/0/1:48706 45/0/1:32545 71/0/1:10120 73/0/1:14021 74/0/1:7240 94/0/1:10995 95/0/1:10518 95/0/2:63494 143/0/2:76755',queue:''}]
const round=n=>Math.round(n*1000)/1000,show=a=>a.map(round).join(',')
const sum=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]]
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const mul=(a,k)=>[a[0]*k,a[1]*k,a[2]*k]
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const unit=a=>mul(a,1/Math.hypot(...a))
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a]
const bend=([x,y,z])=>[x,y-(x*x+z*z)/2e6,z]
const parse=s=>Object.fromEntries(s.split(' ').map(x=>x.split(':')))
const range=112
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
  drawStreet(g,{theme:frost?'ice':'badlands',family:o.f,variant:o.k,level:o.level,roof:o.f>=90&&o.f<99?roofStudy(o.f,o.k,o.u,o.v,o.h):undefined})
  return {...g.g.content(),idx:g.g.idx}
}
function wards(shot){
  const rows=[],[ex,ey,ez]=shot.from
  const models=parse(shot.models),queue=parse(shot.queue)
  for(const [wi,w] of city.wards.entries()){
    if(Math.hypot(ex-w[0],ez-w[1])>range+Math.hypot(w[2],w[3])+42)continue
    const plaza=plazas.at.get(w),garage=garagePlot(city,w)
    for(let j=w[8];j<w[8]+w[9];++j){
      if(plaza&&retired(plaza,j))continue
      const a=address(city,j),[x,z,u,v,y,h,c,s,f]=building(w,a)
      const k=garage?.i===j?garage.variant:halls.orders.get(j)??(sites.has(j)?1:select(w,a))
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
    const world=[],local=[]
    for(let i=0;i<pos.length;i+=3){
      const X=pos[i],Y=pos[i+1],Z=pos[i+2]
      local.push([X,Y,Z])
      world.push(bend([x+c*X+s*Z,y+Y,z-s*X+c*Z]))
    }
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
  const rows=wards(shot),scale=Math.tan(.5*shot.fov)/409.5
  console.log('\n',shot.name,shot.from)
  for(let i=0;i<shot.pix.length;i+=2){
    const x=shot.pix[i],y=shot.pix[i+1]
    const d=unit(sum(F,sum(mul(R,(x+.5-728)*scale),mul(U,(409-y)*scale))))
    const hit=ray(eye,d,rows)
    if(!hit){console.log(x,y,'no wall within',range);continue}
    const {o,a,point,area,normal,color,uv,t}=hit
    if(!witness.has(o.id))witness.set(o.id,new Map())
    const trace=witness.get(o.id)
    if(!trace.has(a))trace.set(a,hit)
    console.log(x,y,o.wi+'#'+o.j,o.name,o.id,'eye→box',round(o.dist),'ray',round(t),'point',show(point),'n',show(normal),'#'+color,'uv',show(uv),'vertex',a,'triArea',round(area),'triangles',cache.get(o.id).idx.length/3,'live',o.count??'-','request',o.pending??'-')
    if((frost&&o.level>0&&o.count)||(!frost&&o.wi===shot.wi&&o.f===shot.family&&o.level===shot.level&&o.count))reference.add(shot.name)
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
console.log('Witnessed active drawings',Array.from(reference))
assert.ok(reference.size>=2,'No matching resident facade in a frame')
