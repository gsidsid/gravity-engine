// Replay the measured eye and fixed pixel positions of 93 / 94. Trace
// both shared wall registers, including the published fixture stand poses.
// Vehicles, sky, media and road geometry are absent by design.
import {readFileSync} from 'node:fs'
import {Works,library} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
const {furnish,inventory}=await library('../urban/fittings.ts')
const {forecourt}=await library('layers/forecourt.ts')
const {streetPlan}=await library('projectors/plan.ts')
const {addressModel}=await library('../urban/models.ts')
const {address,building}=await library('../urban/chart.ts')
const {cross,sub,add,dot,mul,unit,Y}=await library('../vessel/geometry.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const cameras={
  alpine:[
    ['reefer',[-5057.45403665,362.509376,-955.483957155],[-5063.57857793,361.38386,-959.4182463],1.0172689],
    ['sweeper',[-5192.116378866,337.810784,-1437.349206989],[-5196.778095164,337.14212,-1439.5822564],1.0748612],
    ['counter',[-2040.18131589,385.65,1184.12368368],[-2039.46075,385.952,1180.676],1.18],
    ['stop',[-2027.0330536,385.65,1205.3561003],[-2023.8565,385.39,1206.02],1.18]],
  ice:[
    ['reefer',[-4870.97239865,338.509376,3379.56139124],[-4873.93394508,337.38386,3372.91173864],1.0172689],
    ['sweeper',[-4407.86821213,313.810784,-4983.31262639],[-4403.03879812,313.14212,-4985.15514337],1.0748612],
    ['counter',[2606.1813159,481.65,1825.87631632],[2605.46075,481.952,1829.324],1.18],
    ['stop',[3190.83061686,505.65,-472.5956967],[3193.963402389,505.39,-473.44240237],1.18]],
  badlands:[
    ['reefer',[6493.34208728,410.509376,-805.483894606],[6500.49233662,409.38386,-804.11913406],1.0172689],
    ['sweeper',[6745.30591010,409.810784,-482.75536468],[6740.14764304,409.14212,-483.08761381],1.0748612],
    ['counter',[952.41368368,457.65,-2606.59743411],[948.966,457.952,-2607.318],1.18],
    ['stop',[1156.6438997,457.65,-2673.0330536],[1155.98,457.39,-2669.8565],1.18]]
}
const at=(p,i)=>p.slice(3*i,3*i+3)
const fmt=p=>p.map(t=>+t.toFixed(3)).join(',')
const paths=process.argv.slice(2).filter(x=>x.endsWith('.json'))
if(!paths.length)paths.push('seatplan/live.json')
function inventoryAt(city,kit,theme,from,eyes){
  const sites=[]
  function candidate(id,x,y,z,c,s,a,b,h,draw,lot){
    const here=([i,j,k])=>[i*c-k*s,j,k*c+i*s]
    const origin=here(sub(from,[x,y,z])),o=origin
    const d=Math.hypot(Math.max(0,Math.abs(o[0])-a),Math.max(0,Math.abs(o[2])-b),Math.max(0,o[1]-h,-o[1]))
    if(d>84)return
    const rays=[]
    for(const [key,v] of eyes){
      const l=here(v)
      let near=0,far=86
      for(let i=0;i<3;i++){
        const p=([-a-.21,-.39,-b-.21][i]-o[i])/(l[i]||1e-12)
        const q=([a+.21,h+.3,b+.21][i]-o[i])/(l[i]||1e-12)
        near=Math.max(near,Math.min(p,q));far=Math.min(far,Math.max(p,q))
      }
      if(near<far)rays.push([key,l,near])
    }
    if(rays.length)sites.push({id,d,origin,draw,rays,lot})
  }
  for(const [wi,w] of city.wards.entries()){
    const [x,z,a,b,y,,c,s]=w
    if(Math.hypot(x-from[0],z-from[2])>Math.hypot(a,b)+104)continue
    for(let j=w[8];j<w[8]+w[9];j++){
      const [x,z,u,v,y,h,c,s,f,k]=building(w,address(city,j))
      if(h>0)candidate('f'+f+'.'+k,x,y,z,c,s,u,v,h,(g,d)=>addressModel(g,theme,f,k,d),j)
    }
    if(Math.abs(y-from[1])>56||w[10]<4)continue
    for(const e of furnish(w,city,kit)){
      const p=e.piece,cos=[1,0,-1,0][e.turn],sin=[0,1,0,-1][e.turn]
      candidate(p.model??p.id,x+e.x*c+e.z*s,y+e.y,z-e.x*s+e.z*c,c*cos-s*sin,c*sin+s*cos,
        p.width*.5,p.depth*.5,p.height,(g,d)=>{
          if(d===1&&p.far)return p.far(g)
          p.build(g,d===2);forecourt(g,theme,p,d===2)
        },'w'+wi)
    }
  }
  return sites.sort((a,b)=>a.d-b.d)
}
function trace(item,level,hits){
  const {id,lot,origin}=item,rays=item.rays.filter(([key,,d])=>d<(hits.get(key)?.d??86))
  if(!rays.length)return
  const w=new Works(),record=capture(w)
  item.draw(w,level)
  const parts=record(),{pos,idx}=w.g
  let cursor=0
  for(let i=0;i<idx.length;i+=3){
    while(cursor+1<parts.length&&parts[cursor].end<=idx[i])cursor++
    const a=at(pos,idx[i]),b=at(pos,idx[i+1]),c=at(pos,idx[i+2])
    const u=sub(b,a),v=sub(c,a),h=sub(origin,a),m=cross(h,u),z=dot(v,m)
    for(const [key,l] of rays){
      const q=cross(l,v),den=dot(u,q)
      if(Math.abs(den)<1e-9)continue
      const d=z/den
      if(d<.21||d>=(hits.get(key)?.d??86))continue
      const j=dot(h,q)/den,k=dot(m,l)/den
      if(j<0||k<0||j+k>1)continue
      const p=parts[cursor]
      hits.set(key,{id,lot,d,point:add(origin,mul(l,d)),bound:p?p.method+' '+fmt(p.low)+' → '+fmt(p.high):'raw '+fmt(a)})
    }
  }
}
for(const path of paths){
  const raw=JSON.parse(readFileSync(path,'utf8')),city=streetPlan(raw.capital??raw)
  const theme=['alpine','badlands','ice'][city.gate[6]]
  if(!themes.includes(theme))continue
  const kit=inventory(theme)
  for(const [name,eye,target,fov] of cameras[theme]){
    // view/scene.ts sets Babylon's right handed system. The road
    // vanishing point in the reefer shot lies on the positive side.
    const f=unit(sub(target,eye)),r=unit(cross(f,Y)),u=unit(cross(r,f)),m=Math.tan(fov/2)/324
    const samples=new Map()
    const push=(x,y)=>samples.set([x,y].join(':'),add(f,add(mul(r,(x-576)*m),mul(u,(324-y)*m))))
    for(let y=34;y<=534;y+=83)for(let x=31;x<1152;x+=56)push(x,y)
    const focus=name==='reefer'?[[144,78],[162,214],[140,303],[185,338],[181,161],[206,198],[320,120],[426,166],[634,175],[819,192],[936,228]]:
      name==='sweeper'?[[37,101],[213,131],[516,154],[801,202],[946,201],[1037,236]]:
      [[45,183],[133,201],[233,243],[831,223],[921,203],[1021,239],[1092,313]]
    for(const q of focus)push(...q)
    const sites=inventoryAt(city,kit,theme,eye,samples)
    console.log(theme,name,'near',sites.slice(0,13).map(s=>s.id+'@'+s.d.toFixed(1)))
    for(const level of [1,2]){
      const hits=new Map(),stats=new Map()
      for(const s of sites)trace(s,level,hits)
      for(const v of hits.values())stats.set(v.id,(stats.get(v.id)??0)+1)
      console.log(level,'coverage',Object.fromEntries([...stats].sort((a,b)=>b[1]-a[1])))
      for(const q of focus){
        const hit=hits.get(q.join(':'))
        if(hit)console.log(q.join(':'),hit.id,hit.lot,hit.d.toFixed(2),fmt(hit.point),hit.bound)
      }
    }
  }
}

