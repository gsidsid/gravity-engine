// Hosted Node 24. Ray replay of Copper #129 expressway and #125 kiosk backgrounds.
// node tools/capital/dispatch/wallCast.mjs tools/capital/plans/dustport.json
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
const city=plan.capital??plan
const select=commissionsForStreet(),halls=showroomPlan(city),sites=constructionPlan(city),plazas=plazaPlan(city)
const [hx,hz]=city.wards[3547]
assert.ok(Math.abs(hx-8269.0421)+Math.abs(hz-6644.86955)<.01,'Expected seatplan dustport 52276763862')
// from/at from fleet-*.json or itinerary.json, models from each *-models.json
// [family/commission/lod:live triangles], queue uses requested distance + priority.
const shots=[
  {"name":"hire","from":[8189.662236900743,361.531556,6691.418709238453],"at":[8187.859046910813,360.72974,6696.712269624013],"fov":0.8288249922704857,"pix":[450,99,618,85,737,131,764,94,794,117,843,100,926,106,977,127,234,193,273,158,93,206,1103,176],"models":"16/0/1:17757 17/0/1:23751 26/0/1:14900 27/0/1:20024 29/0/1:13907 35/0/1:15398 64/0/1:11873 71/0/1:10184 74/0/1:7300 82/2/1:3966","queue":"168/0/1:316 166/0/1:277 101/0/1:465 147/0/1:17 139/0/1:86 84/2/1:409 103/0/1:375 86/1/1:215 143/0/1:143 140/0/1:262 138/0/1:87 83/1/1:261 128/0/1:217 127/0/1:233 132/0/1:91 147/0/2:20 35/0/2:25 146/0/2:87 146/0/1:84 136/0/2:94 136/0/1:91 88/3/1:106 82/2/2:16 29/0/2:22 158/0/2:89 158/0/1:86 132/0/2:94 83/0/1:106 145/0/1:262 141/0/1:396 84/1/1:456 94/0/1:187 144/0/1:265 84/0/1:190 124/0/1:300 87/1/1:395 139/0/2:89 138/0/2:90"},
  {"name":"shuttle","from":[8585.349410750696,362.18936,6471.497475481601],"at":[8584.05832582638,361.2464,6478.148457061482],"fov":0.91978822867291,"pix":[64,133,151,169,446,41,717,68,852,113,1010,125],"models":"17/0/1:23751 18/0/1:15239 20/0/1:24804 21/0/1:24447 25/0/1:27812 27/0/1:20024 29/0/1:13907 35/0/1:15398 64/0/1:11873 71/0/1:10184 82/2/1:3966","queue":"168/0/1:321 166/0/1:433 101/0/1:188 147/0/1:305 139/0/1:383 84/2/1:271 103/0/1:23 140/0/1:26 138/0/1:313 128/0/1:298 127/0/1:292 132/0/1:495 146/0/1:171 136/0/2:94 136/0/1:91 88/3/1:190 158/0/1:443 83/0/1:260 125/0/1:23 126/0/1:52 150/0/1:92 94/0/1:419 84/0/1:282 124/0/1:264 110/0/1:161 87/1/1:433 109/0/1:404 92/0/1:341 85/0/1:219 133/0/1:346 82/0/1:219 91/0/1:388 103/0/2:26 125/0/2:26 126/0/2:55 140/0/2:29 18/0/2:92 150/0/2:95 27/0/2:84"},
  {"name":"reefer","from":[6493.34208728244,410.50937600000003,-805.4838946054828],"at":[6500.4923366181265,409.38386,-804.1191340611033],"fov":1.0172689176668905,"pix":[44,125,81,217,155,112,304,78,715,50,781,152,826,176],"models":"23/0/1:19226 26/0/1:14900 28/0/1:9581 29/0/1:13907 35/0/1:15398 38/0/1:10201 40/0/1:21936 41/0/1:17102 42/0/1:13621 45/0/1:24657 54/0/1:8833 62/0/1:11802 69/0/1:10589 71/0/1:10184","queue":"168/0/1:18 166/0/1:455 101/0/1:209 147/0/1:428 143/0/1:451 138/0/1:250 128/0/1:346 127/0/1:215 132/0/1:166 136/0/1:274 158/0/1:430 126/0/1:461 150/0/1:407 144/0/1:402 124/0/1:171 131/0/1:264 91/0/1:245 95/0/1:335 142/0/1:379 93/0/1:350 151/0/1:350 130/0/1:16 100/0/1:138 161/0/1:208 4/0/1:282 160/0/1:225 169/0/1:11 163/0/1:82 162/0/1:152 164/0/1:83 99/0/1:211 171/0/1:85 165/0/1:353 168/0/2:21 169/0/2:14 170/0/1:157 171/0/2:88 42/0/2:78 0/2/2:83 0/2/1:80 40/0/2:19 130/0/2:19 4/1/1:282 167/0/1:106 163/0/2:85 164/0/2:86 7/0/2:85 7/0/1:82 156/0/1:121 137/0/1:136 90/0/2:81 90/0/1:78 2/2/1:124 117/0/1:340 135/0/1:287 1/0/1:424 3/1/1:360 149/0/1:485 152/0/1:222 153/0/1:159 159/0/1:290 154/0/1:339 97/0/1:464 0/1/1:349 115/0/1:431"},
  {"name":"estate","from":[9134.261563054837,361.972794,6160.098149674259],"at":[9132.799321259194,360.90986000000004,6165.613037807598],"fov":0.9247916316387367,"pix":[494,149,833,121,885,134,936,132],"models":"16/0/1:17757 17/0/1:23751 19/0/1:19120 20/0/1:24804 21/0/1:24447 22/0/1:20120 23/0/1:19226 26/0/1:14900 27/0/1:20024 28/0/1:9581 35/0/1:15398 103/0/1:10548","queue":"105/0/1:371 84/2/1:341 143/0/1:360 83/1/1:34 128/0/1:280 127/0/1:230 132/0/1:175 146/0/1:449 125/0/1:231 145/0/1:402 141/0/1:305 84/1/1:312 124/0/1:268 110/0/1:269 89/0/1:394 88/0/1:431 82/1/1:302 92/0/1:118 85/0/1:291 133/0/1:201 82/0/1:157 131/0/1:279 129/0/1:294 91/0/1:302 95/0/1:270 135/0/1:329 103/0/2:11 86/2/1:158 83/1/2:37 26/0/2:32"},
  {"name":"aid","from":[1347.23972,457.65,-2689.19988],"at":[1347.337,458.96624,-2686.7679],"fov":1.15665,"pix":[70,158,163,95,286,147,368,150,596,130,612,104,789,80],"models":"25/0/1:27812 27/0/1:20024 28/0/1:9581 29/0/1:13907 31/0/1:21406 35/0/1:15398 37/0/1:20934 52/0/1:7996 60/0/1:11029 64/0/2:45892 66/0/2:56344 36/0/2:62614 145/0/2:44802 28/0/2:42873 62/0/2:40516","queue":"139/0/1:229 94/0/1:247 136/0/1:384 146/0/1:412 137/0/1:309 111/2/1:433 147/0/1:176 138/0/1:355 140/0/1:302 132/0/1:305 130/0/1:102 48/0/1:192 31/0/2:98 37/0/2:95 143/0/1:181 125/0/1:259 7/2/1:410 124/0/1:371 144/0/1:438"},
  {"name":"charge","from":[3251.30326,457.65,4463.45937],"at":[3255.36744,461.00171,4469.23542],"fov":0.74302,"pix":[267,137,451,85,668,108,796,117,935,142],"models":"30/0/1:23628 31/0/1:21406 32/0/1:28564 33/0/1:23407 35/0/1:15398 38/0/1:10201 39/0/1:17383 73/0/1:10645 97/0/1:7721 36/0/2:62614 31/0/2:66085 73/0/2:46075 32/0/2:93077 33/0/2:88804 98/0/2:47260 98/0/1:8025 151/0/1:14077 154/0/1:11158","queue":"155/0/1:192 128/0/1:331 135/0/1:453 1/0/1:423 8/1/1:184 96/0/1:215 148/0/1:236 129/0/1:248 104/0/1:310 157/0/1:274 158/0/1:304 159/0/1:309"},
  {"name":"broth","from":[945.05899,457.65,-2739.36998],"at":[944,460.2376,-2744.857],"fov":0.79359,"pix":[42,160,202,109,277,129,966,273],"models":"16/0/1:17757 25/0/1:27812 26/0/1:14900 28/0/1:9581 29/0/1:13907 31/0/1:21406 33/0/1:23407 34/0/1:12016 35/0/1:15398 39/0/1:17383 59/0/1:9573 62/0/1:11802 64/0/1:11873 72/0/1:9556 137/0/1:8367 72/0/2:49491 140/0/1:10149 111/2/2:232852 138/0/2:35986 24/0/2:62948 140/0/2:37049","queue":"92/0/1:424 163/0/1:295 139/0/1:331 94/0/1:424 97/0/1:294 136/0/1:238 146/0/1:205 90/0/1:149 147/0/1:153 48/0/1:242 95/0/1:420 126/0/1:435 141/0/1:396 128/0/1:254 93/0/1:478"},
  {"name":"bread","from":[1158.29142,457.65,-2664.84058],"at":[1158.177,457.58178,-2667.701],"fov":1.17,"pix":[99,47,409,26,782,20],"models":"16/0/1:17757 20/0/1:24804 24/0/1:18898 25/0/1:27812 29/0/1:13907 31/0/1:21406 33/0/1:23407 34/0/1:12016 39/0/1:17383 59/0/1:9573 62/0/1:11802 64/0/1:11873 72/0/1:9556 66/0/2:56344","queue":"163/0/1:402 139/0/1:415 94/0/1:421 136/0/1:442 146/0/1:390 137/0/1:119 90/0/1:347 111/2/1:246 147/0/1:92 72/0/2:28 138/0/1:168 64/0/2:58 145/0/1:171 147/0/2:95 140/0/1:189 142/0/1:256 132/0/1:171 36/0/2:52 25/0/2:71 35/0/2:87 130/0/1:242 48/0/1:168"},
  {"name":"archive","from":[3877.19135,481.65,-3279.31062],"at":[3875.95021,482.43719,-3281.2852],"fov":1.17,"pix":[47,78,430,59,611,74,906,63],"models":"17/0/1:23751 30/0/1:23628 31/0/1:21406 32/0/1:28564 34/0/1:12016 35/0/1:15398 37/0/1:20934 38/0/1:10201 39/0/1:17383 54/0/1:8833 59/0/1:9573 62/0/1:11802 63/0/1:18947 66/0/1:16620 67/0/1:18714 73/0/1:10645 97/0/1:7721 90/0/1:5973 36/0/2:62614 8/1/1:422 1/1/1:584 0/1/1:478 73/0/2:46075 153/0/1:11076 32/0/2:93077 98/0/1:8025 151/0/1:14077 148/0/1:8500 154/0/1:11158 67/0/2:57861 64/0/2:45892 30/0/2:79244","queue":"92/0/1:385 124/0/1:200 144/0/1:465 141/0/1:423 128/0/1:121 135/0/1:314 157/0/1:302 158/0/1:142 159/0/1:180 132/0/1:309 149/0/1:220 152/0/1:350 150/0/1:132 109/0/1:250 156/0/1:215 7/0/1:258 4/0/1:284 8/2/1:267 8/0/1:368 131/0/1:409 164/0/1:410 2/2/1:417"}
]
const round=n=>Math.round(n*1000)/1000,show=a=>a.map(round).join(',')
const sum=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]]
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const mul=(a,k)=>[a[0]*k,a[1]*k,a[2]*k]
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const unit=a=>mul(a,1/Math.hypot(...a))
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a]
const bend=([x,y,z])=>[x,y-(x*x+z*z)/2e6,z]
const parse=s=>Object.fromEntries(s.split(' ').map(x=>x.split(':')))
const range=780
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
  drawStreet(g,{theme:'badlands',family:o.f,variant:o.k,level:o.level})
  return {...g.g.content(),idx:g.g.idx}
}
function wards(shot){
  const rows=[],[ex,ey,ez]=shot.from
  const models=parse(shot.models),queue=parse(shot.queue)
  for(const [wi,w] of city.wards.entries()){
    if(Math.hypot(ex-w[0],ez-w[1])>range+Math.hypot(w[2],w[3])+42)continue
    const plaza=plazas.at.get(w)
    for(let j=w[8];j<w[8]+w[9];++j){
      if(plaza&&retired(plaza,j))continue
      const a=address(city,j),[x,z,u,v,y,h,c,s,f]=building(w,a)
      const k=halls.orders.get(j)??(sites.has(j)?1:select(w,a))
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
  const rows=wards(shot),scale=Math.tan(.5*shot.fov)/324
  console.log('\n',shot.name,shot.from)
  for(let i=0;i<shot.pix.length;i+=2){
    const x=shot.pix[i],y=shot.pix[i+1]
    const d=unit(sum(F,sum(mul(R,(x+.5-576)*scale),mul(U,(323.5-y)*scale))))
    const hit=ray(eye,d,rows)
    if(!hit){console.log(x,y,'no wall within',range);continue}
    const {o,a,point,area,normal,color,uv,t}=hit
    if(!witness.has(o.id))witness.set(o.id,new Map())
    const trace=witness.get(o.id)
    if(!trace.has(a))trace.set(a,hit)
    console.log(x,y,o.wi+'#'+o.j,o.name,o.id,'eye→box',round(o.dist),'ray',round(t),'point',show(point),'n',show(normal),'#'+color,'uv',show(uv),'vertex',a,'triArea',round(area),'triangles',cache.get(o.id).idx.length/3,'live',o.count??'-','request',o.pending??'-')
    if(shot.name==='hire'&&x>700&&x<980)reference.add(o.id)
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
assert.ok(reference.size,'Camera missed the Copper hire backdrop')
console.log('Copper hire wall candidates',Array.from(reference))

