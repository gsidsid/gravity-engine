// Hosted under Node 24. Check the actual 12-float ember records and wet
// road emitters. Only replace the pipeline lookup. The draw transform and lamp writer are live.
import {registerHooks} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
const page=new URL('urban/fleet/serviceLight.ts',root)
const lookup=registerHooks({
  resolve(spec,ctx,next){
    if(ctx.parentURL===page.href&&spec==='../../light/pipeline')
      return {url:'data:text/javascript,export%20const%20pipelineOf%3Ds%3D%3Es',shortCircuit:true}
    return next(spec,ctx)
  }
})
const {serviceLight}=await import(page)
lookup.deregister()
const {EMBER}=await library('../light/embers.ts')
const {fleet,lamps}=await library('../urban/fleet.ts')
const {campFleet,campLamps}=await library('../urban/fleet/bodyworkCamp.ts')
const {orient,pickup,cab,platen,truck,saloon,timetable,portService}=await library('../urban/fleet/servicePath.ts')
const {dot,sub}=await library('../vessel/geometry.ts')
const {rearLamp,lowBeam}=await library('mobility/motor/contactLight.ts')
const {fall}=await library('../land/curve.ts')
const {Matrix,Vector3}=await import(new URL('../../node_modules/@babylonjs/core/Maths/math.vector.js',root))
const {abs,hypot,max,min}=Math
const faults=new Set(),check=(ok,...msg)=>{if(!ok&&faults.size<50)faults.add(msg.join(' '))}
function hit(g,axis,hand,h,v){
  const {pos,idx,finish,uv,norm}=g
  let d=-Infinity,mat=-1,band=-1
  for(let j=0;j<idx.length;j+=3){
    const i=idx[j],k=3*i,r=3*idx[j+1],l=3*idx[j+2],x=2-axis
    if(norm[k+axis]*hand<.01)continue
    const u=pos[r+x]-pos[k+x],w=pos[l+x]-pos[k+x],X=h-pos[k+x]
    const a=pos[r+1]-pos[k+1],b=pos[l+1]-pos[k+1],Y=v-pos[k+1]
    const f=u*b-w*a
    if(abs(f)<1e-13)continue
    const c=(X*b-Y*w)/f,e=(u*Y-a*X)/f
    if(c< -1e-7||e< -1e-7||c+e>1+1e-7)continue
    const newD=hand*((1-c-e)*pos[k+axis]+c*pos[r+axis]+e*pos[l+axis])
    if(newD<=d)continue
    d=newD
    mat=finish[2*i+1]
    band=Math.floor((-4-uv[2*i+1])*.5)
  }
  return {d:+d.toFixed(6),mat,band}
}



// Actual body apertures in millimetres. At the two cooperatives use the
// middle of the triplet, clear of the zinc bands and the turn circuit.
const gauges = [
  [[552,632.8,128,19],[552,618,131,20],370],
  [[653,626,83,78],[653,626,83,78],93],
  [[677,688,303,34],[690,681,371,47],371],
  [[642.5,687.5,363,21],[679,739,422,24],422],
  [[552,668.5,66,19],[552,611,48,11],370],
  [[714,712,366,46],[714,651,366,46],366],
  [[774,833,100,76],[774,833,100,76],100],
  [[927,990,100,76],[927,990,100,76],100],
]
const scene={lamps:new Set(),haze:{local:new Set()},frame:{sunward:{y:.541},air:{sight_m:12000,precipitation:0}}}
const m=Matrix.RotationYawPitchRoll(-.83,.047,-.023)
m.setTranslation(new Vector3(-2071,198,3187))
const fx=serviceLight({getScene:()=>scene,getWorldMatrix:()=>m,onDisposeObservable:{addOnce(){}}})
const [haze]=scene.haze.local,beams=[...scene.lamps]
const seat=new Float32Array(16)
const point=(x,y,z,M)=>[0,1,2].map(i=>M[12+i]+x*M[i]+y*M[4+i]+z*M[8+i])
const local=(v,M)=>[0,4,8].map(i=>dot(v,[M[i],M[i+1],M[i+2]]))
const unmap=v=>local(sub(v,m.m.slice(12,15)),m.m)
function pose(world) {
  const [x,y,z]=world,free=[x,y+fall(hypot(x,z)),z]
  return local(sub(unmap(free),seat.slice(12,15)),seat)
}
function lampsOf(id){return id===cab?[1.584,1.981,10.554,0]:id<pickup?lamps[id]:campLamps[id-pickup]}
let aperture=0,checked=0,markers=0,rail=0,wet=0,rise=0,crest=0,mouth=0,lanes=0,drift=0,tilt=0
const covered=new Set(),touched=new Set(),mph=new Set()
function test(line,p,range,set){
  fx.submit(line,p,range*range)
  fx.finish()
  orient(seat,0,line,p)
  const {model:id}=p, train=id===cab
  const [gap,h,f,b]=lampsOf(id)
  check(haze.count===(train?2:4),id,'count',haze.count)
  const dip=lowBeam(scene.frame.sunward.y,scene.frame.air)
  for(let end=0;end<(train?1:2);end++){
    const sign=end?-1:1, z=end?b:f, red=train?p.brake===1:end===1
    const [w,y,W,H]=train?[gap,h,0,0]:gauges[id][end].map(n=>n*.001)
    const power=red?rearLamp(p.brake,train?1:dip):train?970:630*dip
    const color=red?[3.96,.181,.042]:[.87,1.02,1.19]
    const radius=train?red?.113:.234:end?max(.131,gauges[id][2]*.001/Math.sqrt(6)):.182
    const add=train?.085:sign*((id===0||id===4) ? .018:.012)
    for(const hand of [-1,1]){
      const j=EMBER*(2*end+Number(hand>0))
      const r=haze.data.slice(j,j+EMBER)
      const [x,u,v]=pose(point(r[0],r[1],r[2],m.m))
      const e=max(abs(x-hand*w),abs(u-y),abs(v-z-add));drift=max(drift,e)
      check(e<.00085,id,'socket',end,hand,x,u,v,e)
      check(abs(r[7]-radius)<1e-6&&r[11]===0,id,'source size or LUT',r[7],r[11])
      check(abs(r[3]-(end?.794:1)*power)<8e-5&&color.every((a,i)=>abs(r[4+i]-a)<1e-6),id,'radiant power')
      const axis=r.slice(8,11)
      const expected=train?[.962*seat[8],.962*seat[9]-.117,.962*seat[10]]:end?
        [0,-.09,-Math.sqrt(1-.09*.09)]:[0,-.117,.962]
      const q=hypot(...sub(train?axis:local(axis,seat),expected));tilt=max(tilt,q)
      check(q<.000001,id,'axis',end,q)
      if(end){
        check(abs(hypot(...axis)-1)<.000001&&r[7]>.13,id,'side or front leak')
        markers++
      }
      // Project back through the exact source in every draw level.
      if(set)for(const [lod,bank] of set.entries())for(const a of [-.4,0,.4])for(const c of [-.35,0,.35]){
        const q=hit(bank[end],2,sign,x+hand*a*W,u+c*H)
        check(q.band===(end?6:5)&&abs(q.d-abs(z))<.001,id,lod,'obstruction',hand,end,a,c,JSON.stringify(q))
        aperture++
      }
    }
    const beam=beams[end],pair=beam.opticalPair
    if(range<=92){
      const A=beam.from.asArray(), B=beam.to.asArray()
      const span=red?.43:train?6.1:3.56
      const overlap=id===0&&!end?w:0
      const D=train?local([seat[8],seat[9]-.08*seat[5],seat[10]],seat):[0,-.08,sign]
      const Z=z+sign*.085, off=overlap/hypot(...D)
      const here=[0,y,Z]
      const place=l=>{
        const [x,y,z]=point(...point(...D.map((v,i)=>here[i]+l*v),seat),m.m)
        return [x,y-fall(hypot(x,z)),z]
      }
      check(hypot(...sub(A,place(off)))<.00006&&hypot(...sub(B,place(span)))<.00006,id,'wet aim',A,B)
      check(beam.reach===(red?2.97:train?12.2:7.42)&&beam.radius===.32,id,'wet reach')
      check(color.every((q,i)=>abs(beam.color[i]-q*power*.000057)<1e-7),id,'wet power')
      if(train)check(pair[3]===0,'train aperture',pair[3])
      else{
        const R=local(local(pair,m.m),seat)
        check(hypot(...sub(R,[w,0,0]))<1e-6&&abs(pair[3]-(end?-1:1+overlap))<1e-6,id,'split lamp',R,pair[3])
      }
      wet++
    }else check(beam.reach===0,'unexpired lamp',id)
  }
  if(train){rail++;touched.add([p.facing,p.brake].join('/'))}
  else covered.add(id)
  checked++
}
function strip(g,z){
  const row=[],s=Math.sign(z)
  for(let k=0;k<g.idx.length;k+=3){
    const a=g.idx[k],b=g.idx[k+1],c=g.idx[k+2]
    if(max(s*g.pos[3*a+2],s*g.pos[3*b+2],s*g.pos[3*c+2])>=abs(z)-.27)row.push(a,b,c)
  }
  return {idx:row,pos:g.pos,norm:g.norm,uv:g.uv,finish:g.finish}
}
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const make=(mode,purpose)=>({mode,purpose,from:3,to:11,x:-875,z:1913,dx:mode===3?-.8:.6,dz:mode===3?.6:.8,
  length:1080,profile:[232,232,244,253,243,233,221,225,227,227],level:[102,113]})
for(const theme of themes)for(let id=0;id<saloon;id++){
  const bank=[]
  const [, ,f,b]=lampsOf(id)
  for(let d=0;d<3;d++){
    const w=new Works()
    if(id>=pickup)campFleet(w,theme,id-pickup,d)
    else fleet(w,theme,id,d)
    bank.push([strip(w.g,f),strip(w.g,b)])
  }
  const line=make(id>=pickup?3:2,id===2?7:5)
  const plan=timetable(line,id)
  for(const lane of plan.lanes.slice(0,1).concat(plan.lanes.slice(-1))){
    const lift=lane.travel[lane.origin]
    for(const [age,d] of [[-.5*lift-1,2],[-lane.before+.21,30],[.32*lane.road.duration,71],
      [.62*lane.road.duration,114],[lane.road.duration+.53*lane.travel[lane.end]+1,32]]){
      const p=lane.vehicle(7,age,id)
      if(p.x<0||p.x>line.length)mouth++
      if(p.y>115&&p.y<214)rise++
      if(abs(p.slope)>.02)crest++
      mph.add(p.facing)
      scene.frame.sunward.y=p.facing>0?.57:-.268
      test(line,p,d,d===71||d===2?bank:undefined)
    }
  }
}
// Real dispatch selections, not a substitute mapping from the urban roster.
for(const [mode,use] of [[1,0],[2,6],[3,5],[2,7]]){
  const t=timetable(make(mode,use),29)
  for(const lane of t.lanes)for(let j=0;j<28;j++){
    const p=lane.vehicle(j,lane.road.duration*((j*7)%27)/27)
    check(lane.mix.includes(p.model),'unscheduled vehicle',p.model)
    lanes++
    test(t.line,p,23+j*4)
  }
}
// Switchback dwell: opposite driving ends at the two halves of the cycle.
// The cab marker is a dedicated track circuit, independent of road brakes.
for(const t of [timetable(make(2,5),23),portService({...make(2,8),y:127})]){
  for(const train of t.trains)for(const f of [.07,.41,.55,.82]){
    train.sample(train.offset+train.cycle*f,-160,t.line.length,p=>{
      if(p.model===cab)test(t.line,p,15)
    })
  }
}
// Eight nearest emitters only, four surfaces; no stock left in either pool.
const line=make(3,5),lane=timetable(line,23).lanes[0]
for(const id of [saloon,platen,truck])fx.submit(line,{...lane.vehicle(0,0,6),model:id},1)
fx.submit(line,lane.vehicle(0,0,7),187**2)
fx.finish()
check(haze.count===0&&beams.every(b=>!b.reach),'phantom emitter')
for(let i=9;i>=0;i--)fx.submit(line,lane.vehicle(i,0,i%8),4+i)
fx.finish()
check(haze.count===32&&beams.filter(b=>b.reach>0).length===4,'budget')
for(let i=0;i<8;i++)check(abs(haze.data[(4*i+2)*EMBER+7]-max(.131,.001*gauges[i][2]/Math.sqrt(6)))<1e-6,'sorted slot',i)
fx.finish()
check(haze.count===0&&beams.every(b=>!b.reach),'stale pool')
fx.dispose()
check(!scene.haze.local.size&&!scene.lamps.size,'cleanup')
check(aperture>=3456&&rise>=24&&mouth>=12&&crest>=12&&lanes>=300&&covered.size===8&&
  mph.size===2&&rail>=24&&touched.size===4&&wet>600,'coverage')
console.log({aperture,checked,lanes,markers,rail,wet,rise,crest,mouth,models:covered.size,
  heads:[...touched],directions:[...mph],maxMM:drift*1000,tilt,flags:faults.size})
if(faults.size){console.log([...faults]);process.exitCode=1}
