// Hosted field.mjs camera adapter. Capture the models the actual traffic
// batches submit. Never issue a trip, change an LOD cap or advance a clock.
export function fleetViews({ r, gate }) {
  if (!r?.length || r.length < 2) throw Error('No surveyed express route')
  const length=[0]
  for(let i=1;i<r.length;i++)length.push(length[i-1]+Math.hypot(r[i][0]-r[i-1][0],r[i][2]-r[i-1][2]))
  function start(t,hand){
    const run=length.at(-1)*t
    const k=Math.max(1,length.findIndex(v=>v>=run))
    const a=r[k-1],b=r[k],span=length[k]-length[k-1]
    const dx=hand*(b[0]-a[0])/span,dz=hand*(b[2]-a[2])/span
    const u=a[0]+(b[0]-a[0])*(run-length[k-1])/span
    const v=a[2]+(b[2]-a[2])*(run-length[k-1])/span
    const p=(z,h)=>[u+z*dx-6.18*dz,a[1]+h,v+z*dz+6.18*dx]
    return {from:p(-8,4.8),at:p(18,1.4)}
  }
  // Strict names. A trip to a different cab is never counted as a
  // photograph of an absent sweeper or cold-chain truck.
  const legacy=[
    ['reefer',  5,.652,-1,'street', .94, .88,1.04,.704],
    ['sweeper', 1,.232, 1,'street', .91, .76, .83,.697],
    ['tractor', 2,.413,-1,'street', .98,-.91,1.22,.715],
    ['shuttle', 3,.508, 1,'street',1.03, .78, .96,.715],
    ['estate',  4,.794,-1,'express',.92,-.84,1.01,.728],
    ['hire',    0,.269, 1,'express',.84, .88, .86,.728],
  ]
  const additions=[
    ['parcel',   6,.215, 1,'street',1.04,-.79,1.06,.736],
    ['linecrew', 7,.474,-1,'street',1.02,-.81,1.35,.749],
    ['staff',    8,.642, 1,'street',1.09, .74, .91,.725],
    ['pickup',   9,.369,-1,'express',.97,-.73,1.27,.734],
  ]
  const marques=[
    ['vesper',10,.286, 1,'express',.96,.89,.86,.742],
    ['nami',  11,.518,-1,'street',1.11,.598,.841,.75],
    ['d7',    12,.721,-1,'street',.932,-.794,1.121,.74],
  ]
  const consul=[
    ['consul',13,.273,1,'express',.922,.916,.882,.78],
    ['consul-tail',13,.583,-1,'express',.976,-.76,1.094,.779],
    ['consul-quarter',13,.762,1,'express',1.004,.328,1.269,.822],
  ]
  const mica=[
    ['mica',14,.163,1,'street',.968,1.03,.878,.802],
    ['mica-loader',14,.483,-1,'street',1.077,-.749,1.077,.802],
    ['mica-profile',14,.766,1,'street',1.085,.286,1.215,.832],
  ]
  const d2=[
    ['d2',15,.148,1,'express',.866,1.046,.782,.782],
    ['d2-skid',15,.536,-1,'express',.926,-.868,1.163,.809],
    ['d2-crew',15,.798,1,'express',1.109,.256,.785,.824],
  ]
  const h82=[
    ['h82',16,.174,1,'street',.968,1.04,.92,.781],
    ['h82-spool',16,.523,-1,'street',.817,-1.019,1.164,.791],
    ['h82-hoist',16,.736,1,'street',1.07,-.287,1.483,.795],
  ]
  const soji=[
    ['soji-front',8,.224,1,'street',.186,1.151,.577,.827],
    ['soji-door',8,.601,-1,'street',.862,.127,.588,.881],
    ['soji',8,.372,1,'street',.962,.963,.878,.822],
  ]
  const keys=process.env.WORKSHOP
  const shots=!keys||keys==='soji'?soji:keys==='h82'?h82:keys==='d2'?d2:keys==='mica'?mica:keys==='consul'?consul:keys==='1'?additions:keys==='marques'?marques:keys==='all'?[...additions,...legacy,...marques]:legacy
  const cap=Math.max(9,Math.min(60,Number(process.env.CONVOY_LIMIT)||24))
  const reverse=process.env.BODY_REVERSE==='1'?-1:1
  return shots.map(([title,id,t,hand,lane,side,along,height,fill],index)=>({
    name:'fleet-'+title, metric:true, fov:.844, wait:5,...start(t,hand),
    fleet:{id,index,title,lane,side,along:along*reverse,height,fill,cap,
      theme:gate?.[6],road:r,alt:start(1-t,-hand)}
  }))
}

// The field truck is rare. Survey only the middle lanes, where no
// elevator transfer can replace a trip. This is a private read of the
// real schedule. Never add a vehicle to the production visibility list.
export function staffStands(city,time,route,departures,choose){
  const positions=[],visible={visible:()=>true}
  for(const road of city.motorways??[]){
    const path=route(city,road)
    const lane={...path,lanes:path.lanes.filter(l=>l.lane===1)}
    const read=departures([lane],visible,()=>{})
    const found=new Set()
    const steps=Math.max(1,Math.ceil(path.length/2100))
    for(let k=0;k<steps;k++){
      const centre=((k+.5)/steps-.5)*path.length
      const origin={x:path.x+path.c*centre,y:path.y,z:path.z-path.s*centre}
      for(const car of read(time,origin)){
        const {number,id,p}=car
        if(id!==3||choose(id,number,true)!==15||Math.abs(p.bend)>.012)continue
        const key=[number,p.x,p.z].join('/')
        if(found.has(key))continue
        found.add(key)
        const clear=Math.min(...[road[0],road.at(-1)].map(([x,,z])=>Math.hypot(p.x-x,p.z-z)))
        if(clear<104)continue
        positions.push({number,p,road,ward:road[0][3]-1,cost:Math.abs(p.bend)*1200-Math.min(1e3,clear)})
      }
    }
    if(positions.length>30)break
  }
  return positions.sort((a,b)=>a.cost-b.cost).slice(0,12)
}

// Determine camera addresses from the real road survey. This private
// index only yields numbers. No predicted car is ever added to traffic,
// the render queue, physics or the list of photographed subjects.
function stands(city,theme,masks,time){
  const read=it=>{
    for(let step=it.next();;step=it.next())if(step.done)return step.value
  }
  const {wards,gate}=city,locations=Array.from({length:6+coachworks.length},()=>[])
  if(globalThis.__cityReview?.fleet?.id===15){
    locations[15]=photoDuties(city,time,photoRoute,photoDepartures,coachSlot)
    return locations
  }
  const rows=read(photoRoads(city,masks??photoSills(city)))
  const sorted=[[],[],[],[]]
  for(const row of rows){
    if(row.length<86)continue
    const a=wards[row.blocks[0].ward]
    sorted[a[10]-4].push(row)
  }
  const score=row=>{
    const w=wards[row.blocks[0].ward]
    const d=Math.hypot(w[0]-gate[0],w[1]-gate[1])
    // Prefer broad streets away from the underside of the spaceport.
    return Math.abs(d-6370)-Math.min(1800,row.length)*.64+(row.trunk?600:0)
  }
  for(const list of sorted)list.sort((a,b)=>score(a)-score(b))
  const priorities=[[1,5,2,6,7,14,16],[5,3,8,6,14,16],[0,4,9,...coachworks.slice(4,7).map((_,i)=>i+10)],[3,8]]
  let kit
  for(const [i,zone] of [3,1,0,2].entries()){
    for(const line of sorted[zone].slice(0,32)){
      if(priorities[i].every(id=>locations[id].length>=3))break
      const stops=new Map()
      if(line.trunk){
        kit??=photoInventory(theme)
        for(const {ward} of line.blocks){
          const w=wards[ward]
          if(!(w[11]&2))continue
          stops.set(ward,photoFurnish(w,city,kit,true)
            .filter(s=>s.piece.id.startsWith('shelter '))
            .map(s=>({at:s.x,side:Math.sign(s.z)})))
        }
      }
      const roads=[false,true].map(back=>photoLanes(wards,line,stops,back))
      for(const driver of read(photoSchedule(wards,line,roads))){
        const {number}=driver.trip,id=coachSlot(driver.trip.id,number)
        if(locations[id].length>=6)continue
        const p=photoDrive(driver,time)
        if(Math.abs(p.grade)>.001||Math.abs(p.bend)>.012)continue
        for(const {ward,west,east,side} of line.blocks){
          const [x,z,u,,y,,c,s]=wards[ward]
          const along=side*((p.x-x)*c-(p.z-z)*s),cross=(p.x-x)*s+(p.z-z)*c
          if(Math.abs(p.y-y)>.05||Math.abs(Math.abs(cross)-2.35)>.2)continue
          if(along < -u+west+19||along > u-east-19)continue
          const centre=p.dx*c-p.dz*s
          if(Math.abs(centre)<.997||Math.abs(along)<11)continue
          locations[id].push({p,number,ward,category:wards[ward][10]})
          break
        }
      }
    }
  }
  return locations
}

// Compare the actual dynamic draw's uploaded four corners against the
// measured patch under every tyre, including the middle tandem axle.
function imprint(root,observed,car,projected,axles,rolling,spec){
  const field=root.getScene().meshes.find(m=>m.parent===root&&m.name==='Urban • tyre contact')
  if(!field?.isVisible||!field.subMeshes.length)return {valid:false,error:'no contact mesh'}
  const vertices=field.getVerticesData('position')
  const body=field.getVerticesData('car'),steer=field.getVerticesData('stations')
  const count=field.subMeshes[0].indexCount/6
  const countExpected=observed.filter(([v])=>v.range<226**2).length
  if(!vertices||!body||!steer||!count)return {valid:false,error:'empty contact batch',count,countExpected}
  const {p,id}=car
  const center=projected(p,[0,.008,0])
  let best=Infinity,index=-1
  for(let j=0;j<count;j++){
    const i=j*12
    const delta=center.map((x,k)=>x-(vertices[i+k]+vertices[i+k+9])*.5)
    const d=Math.hypot(...delta)
    if(d<best){best=d;index=j}
  }
  if(index<0)return {valid:false,error:'contact coordinates',count,countExpected}
  const v=index*12,k=index*16
  const [length,width]=spec[id],[r,track]=rolling[id]
  const axes=axles[id]
  const preset=[width*.5,length*.5,track,r,axes[0],axes[1],axes[2]??axes[1],p.bend]
  const written=[...body.slice(k,k+4),...steer.slice(k,k+4)]
  const discrepancy=Math.max(...preset.map((x,i)=>Math.abs(x-written[i])))
  const errors=[]
  for(const x of [-track,track])for(const z of axes){
    const u=.5+x/(width+1.36),w=.5+z/(length+1.36)
    const projectedPoint=projected(p,[x,.008,z])
    const delta=projectedPoint.map((c,i)=>{
      const a=vertices[v+i]*(1-u)+vertices[v+3+i]*u
      const b=vertices[v+6+i]*(1-u)+vertices[v+9+i]*u
      return c-((1-w)*a+w*b)
    })
    errors.push(Math.hypot(...delta))
  }
  const max=Math.max(...errors)
  const ready=field.subMeshes[0].effect?.isReady?.()??field.material?.getEffect()?.isReady?.()??null
  return {valid:count===countExpected&&best<.008&&max<.008&&discrepancy<.0001&&ready!==false,
    count,countExpected,slot:index,tyres:errors.length,mesh:field.name,ready,
    centreErrorMM:+(best*1e3).toFixed(3),maxTyreErrorMM:+(max*1e3).toFixed(3),
    seatOffsetMM:8,gaugeMM:Math.round(2000*track),discrepancy}
}

// Serialize the whole observer into the temporary Vite module. Retain
// no game objects or mutable traffic state between views.
function convoy(cam,time,observed,express,spec,eye,loading,preparing,root,locations,axles,rolling,imprint) {
  const cfg=cam.fleet
  const previous=cam.track
  const frames=cam.visits=(cam.visits??0)+1
  const global=globalThis
  const visits=locations[cfg.id]
  const start=cfg.lane==='street'?0:4
  const wanted=Math.max(0,frames-start-1)
  const pause=Math.max(5,Math.floor((cfg.cap-start)/3))
  const seed=visits[(cfg.index+Math.floor(wanted/pause))%Math.max(1,visits.length)]
  const road=seed?.road??cfg.road
  const onHighway=new Set(express)
  const cars=observed.filter(([a])=>a.p&&spec[a.id]&&Number.isFinite(a.range+a.p.grade+a.p.dx+a.p.dz))
  const distance=(a,p)=>Math.hypot(a[0]-p.x,a[1]-p.y,a[2]-p.z)
  // Match seat() in the renderer. The surveyed crossfall rotates the
  // body about the pitched axle chord, the camera horizon stays level.
  const projected=(p,[side,high,forward])=>{
    const bank=p.bank||0,c=1/Math.hypot(1,bank)
    const right=c*(side-bank*high),up=c*(high+bank*side)
    const inv=1/Math.hypot(1,p.grade),d=(forward-p.grade*up)*inv
    return [p.x+right*p.dz+d*p.dx,p.y+(up+p.grade*forward)*inv,p.z-right*p.dx+d*p.dz]
  }
  const spans=[]
  for(let i=1;i<road.length;i++){
    const a=road[i-1],b=road[i],dx=b[0]-a[0],dz=b[2]-a[2]
    const length=Math.hypot(dx,dz)
    if(length>.01)spans.push({a,dx:dx/length,dz:dz/length,length})
  }
  // Endpoint lifts and enclosed approaches are a different photo set.
  // Measure distance to the actual surveyed roadway, not just the ward.
  function corridor(p){
    let nearest=Infinity,offset=0
    for(const {a,dx,dz,length} of spans) {
      const x=p.x-a[0],z=p.z-a[2]
      const d=x*dx+z*dz
      const t=Math.max(0,Math.min(length,d))
      const gap=Math.hypot(x-t*dx,z-t*dz,p.y-a[1])
      if(gap>=nearest)continue
      nearest=gap
      offset=(x*dz-z*dx)*Math.sign(dx*p.dx+dz*p.dz)
    }
    return {nearest,offset,end:Math.min(distance(road[0],p),distance(road.at(-1),p))}
  }
  // Finite segment against a real oriented vehicle box. Test multiple
  // sight lines through the silhouette to avoid masking the lower grille.
  function crosses(a,b,other){
    const {p}=other,[length,width,height]=spec[other.id]
    const local=q=>{
      const x=q[0]-p.x,y=q[1]-p.y,z=q[2]-p.z
      const inv=1/Math.hypot(1,p.grade),bank=p.bank||0,c=1/Math.hypot(1,bank)
      const right=x*p.dz-z*p.dx,d=x*p.dx+z*p.dz,up=(y-p.grade*d)*inv
      return [c*(right+bank*up),c*(up-bank*right),(d+p.grade*y)*inv]
    }
    const v=local(a),w=local(b)
    const lo=[-.5*width-.21,-.02,-.5*length-.19],hi=[-lo[0],height+.19,-lo[2]]
    let start=0,end=1
    for(let i=0;i<3;i++){
      const d=w[i]-v[i]
      if(Math.abs(d)<1e-7){
        if(v[i]<lo[i]||v[i]>hi[i])return false
      }else{
        const l=(lo[i]-v[i])/d,h=(hi[i]-v[i])/d
        start=Math.max(start,Math.min(l,h))
        end=Math.min(end,Math.max(l,h))
        if(end<start)return false
      }
    }
    return true
  }
  // Refine only a small set of candidates near this route. The original
  // distance and the chosen batch detail are observed after production
  // visibility tests, vehicle caps and upload readiness have all run.
  const names=['hire','sweeper','tractor','shuttle','estate','reefer',...coachworks]
  const counts=names.map(body=>({body,street:0,express:0,far:0,mid:0,near:0,contact:0}))
  const candidates=[]
  for(const [car,detail,id] of cars){
    const {number,p}=car
    if(chassis(id)!==car.id||id!==coachSlot(car.id,number,onHighway.has(car)))throw Error('Carriage binding '+[car.id,number,id])
    const lane=onHighway.has(car)?'express':'street'
    const count=counts[id]
    const level=['far','mid','near'][detail]
    const ordinal=count[level]++
    count[lane]++
    if(car.range<226**2)count.contact++
    if(id!==cfg.id)continue
    const gap=previous?distance(previous.center,p):Infinity
    const same=previous?.id===id&&previous.number===number&&previous.lane===lane&&gap<64
    const roadFit=corridor(p)
    // Lifts, portal corners and gates can surround an otherwise visible car.
    if(lane==='express'&&roadFit.end<86&&!same)continue
    if(Math.abs(p.grade)>.112||Math.abs(p.bend)>.052)continue
    const distanceCost=Math.sqrt(car.range)
    const scheduled=seed&&lane===cfg.lane&&seed.number===number&&distance([p.x,p.y,p.z],seed.p)<36
    if(lane==='street'&&p.bend!==0&&Math.abs(p.bend)>.014)continue
    if(seed&&!same&&!scheduled&&distanceCost>72&&frames>start)continue
    let score=distanceCost*.71+Math.abs(p.grade)*227+Math.abs(p.bend)*240
    if(lane!==cfg.lane)score+=23
    if(lane==='express'&&roadFit.nearest>13)score+=91
    if(scheduled)score-=82
    if(same)score-=2100
    if(preparing&&loading===id&&!same)score-=38
    if(detail===2)score-=frames>=8?2700:53
    candidates.push({car,slot:id,detail,lane,same,score,roadFit,ordinal})
  }
  candidates.sort((a,b)=>a.score-b.score)
  let chosen
  for(const candidate of candidates.slice(0,16)){
    const {car,lane,same,roadFit}=candidate
    const {p,id}=car,[length,width,clearance]=spec[id],h=candidate.slot===16?2.857:candidate.slot===15?2.49:candidate.slot===14?1.76:candidate.slot===13?1.635:clearance
    const radius=Math.min(1.19,Math.max(.87,length/5.38))
    const ahead=cfg.along*5.26*radius
    const lateral=Math.min(lane==='street'?4.85:5.2,cfg.side*4.92*radius)
    const aim=cfg.title==='soji-front'?[0,1.287,2.458]:
      cfg.title==='soji-door'?[.954,1.33,0]:[0,h*.474,.08*Math.sign(ahead)]
    const at=projected(p,aim)
    const height=Math.max(1.47,1.07+h*.46)*cfg.height
    const near=cars.filter(([other])=>other!==car&&distance([p.x,p.y,p.z],other.p)<22)
    const known=lane==='express'&&roadFit.nearest<12.6&&Math.abs(roadFit.offset)>1.2
    // The physical median is only 2.42m off the inner wheel track.
    // Choose a neighbouring lane on the same carriageway, never a
    // camera on the far side of a central barrier or in a side wall.
    const openSide=(candidate.slot===11&&cfg.theme===0)||(candidate.slot===16&&cfg.title==='h82-hoist')
    for(const hand of (openSide?[-1,1]:lane==='street'?[1]:[1,-1])){
      const side=hand*lateral
      const offset=roadFit.offset+side
      const slots=known&&(Math.abs(offset)<.98||Math.abs(offset)>11.57||offset*roadFit.offset<0)
      if(slots||cfg.title==='soji-door'&&hand<0)continue
      const from=projected(p,[side,height,ahead])
      let blocked=0
      for(const [other] of near)for(const u of [-1,0,1])
        if(crosses(from,projected(p,[0,h*(u?.37:.61),u*.391*length]),other))blocked++
      if(blocked)continue
      const turn=same&&hand!==previous.hand?42:0
      const score=candidate.score+turn+blocked*750+(openSide?(hand<0?-14:0):!known&&hand<0?11:0)
      if(chosen&&chosen.score<=score)continue
      // Project all eight corners into a body-aligned camera. Select
      // the tighter horizontal or vertical fit at the actual film ratio.
      const vx=at[0]-from[0],vy=at[1]-from[1],vz=at[2]-from[2]
      const depth=Math.hypot(vx,vy,vz),wide=Math.hypot(vx,vz)
      let mx=0,my=0
      const aspect=global.__convoyAspect||16/9
      for(const x of [width/2+.14,-width/2-.14])for(const y of [-.034,h])for(const z of [-length/2-.14,length/2+.14]){
        const corner=projected(p,[x,y,z])
        const a=corner[0]-from[0],b=corner[1]-from[1],c=corner[2]-from[2]
        const t=Math.max(.2,(vx*a+vy*b+vz*c)/depth)
        mx=Math.max(mx,Math.abs(a*vz-c*vx)/(wide*t))
        my=Math.max(my,Math.abs(b*wide-vy*(vx*a+vz*c)/wide)/(depth*t))
      }
      const fov=Math.max(.455,Math.min(1.103,2*Math.atan(Math.max(mx/(aspect*cfg.fill),my/.795))))
      chosen={...candidate,score,from,at,hand,blocked,fov,fill:[mx/(aspect*Math.tan(fov/2)),my/Math.tan(fov/2)]}
    }
  }
  cam.proof=null
  if(chosen){
    const {car:{number,p,range},slot:id,lane,detail,from,at,hand,blocked,fov,same,roadFit,fill}=chosen
    const patch=imprint(root,observed,chosen.car,projected,axles,rolling,spec)
    const submitted=counts.reduce((sum,v)=>sum+v.street+v.express,0)
    const tally=global.__bodyMeshes??{}
    const committed=names.map((_,id)=>[0,1,2].map(lod=>{
      const mesh=tally[id+'/'+lod]
      return mesh?.isVisible?mesh.thinInstanceCount-(mesh.metadata?.parked??0):0
    }))
    const counted=counts.every((c,i)=>[c.far,c.mid,c.near].every((n,j)=>n===committed[i][j]))
    const phases=global.__convoyDye?.[id+'/'+detail]
    const dye=phases?.[4*chosen.ordinal+2]
    const expected=typeof roadDye==='function'?roadDye(id,number):undefined
    const paint={dye,expected,match:expected===undefined||expected===dye}
    const center=[p.x,p.y,p.z]
    const stable=same&&hand===previous.hand?previous.frames+1:1
    Object.assign(cam,{from,at,fov})
    cam.track={time,id,chassis:chosen.car.id,number,lane,hand,center,detail,grade:p.grade,bank:p.bank||0,tangent:[p.dx,p.dz],
      frames:stable,samples:frames,from,at,fov,fill,blocked,roadFit,observer:[eye.x,eye.y,eye.z],
      body:names[id],requested:names[cfg.id],counts,committed,counted,contact:patch,paint,
      surveyed:visits.length,ward:seed&&distance(center,seed.p)<8?seed.ward:null,
      geometry:global.__convoyGeometry?.[id+'/'+detail],
      workerWaits:global.__convoyWaits?.[id]??0,
      range:Math.sqrt(range),submitted,near:cars.filter(([,l])=>l===2).length}
    if(id===cfg.id&&detail===2&&stable>=2&&blocked===0&&counted&&patch.valid&&paint.match&&
       Math.max(...fill)<.952&&submitted===observed.length&&cam.track.geometry?.triangles>0){
      cam.proof=cam.track
    }
  }else{
    cam.track=undefined
    if(seed&&frames>start){
      const p=seed.p,[l,,h]=spec[chassis(cfg.id)]
      cam.from=projected(p,[4.33,1.49+h*.39,cfg.along*l*1.14])
      cam.at=projected(p,[0,h*.47,0])
      cam.fov=.982
    }else if(frames===2||frames===8)Object.assign(cam,cfg.alt)
  }
  global.__fleetAim?.(cam)
  // SwiftShader uses __cityTarget; Metal requests __citySave. Revisit
  // the same live trip until its own hero model has actually committed.
  // A bounded miss is explicit. Never fall back to a mid-distance shot.
  const requested=global.__citySave||global.__cityN>=global.__cityTarget
  if(requested&&!cam.proof&&frames<cfg.cap){
    global.__cityTarget=global.__cityN+1
    global.__citySave=false
  }
  if(requested&&(cam.proof||frames>=cfg.cap))
    console.log('CONVOY',cam.name,JSON.stringify(cam.proof??{frames,seen:cars.length,failed:true,counts,surveyed:visits.length,last:cam.track}))
}

export function fleetSource(src) {
  function after(key,code) {
    if(src.split(key).length!==2)throw Error('Production traffic camera anchor changed: '+key)
    src=src.replace(key,key+'; '+code)
  }
  // Observe the scheduler's existing yield. No generator is resumed by
  // camera code. A positive count proves the renderer issued a worker job.
  src=src.replace('advance(pending, 0)',`advance(pending, 0, ()=>{
    const waits=globalThis.__convoyWaits??={}
    waits[loading]=(waits[loading]??0)+1
  })`)
  // Read the completed mesh once per prototype. A fallback shot can have
  // a different body from the preferred view name. Keep that explicit.
  src=`
    import { corridors as photoRoads,carriageway as photoLanes } from './carriageways/plan'
    import { drive as photoDrive,timetable as photoSchedule } from './carriageways/timetable'
    import { sills as photoSills } from './terraces'
    import { furnish as photoFurnish,inventory as photoInventory } from './fittings'
    import { route as photoRoute, departures as photoDepartures } from './motorways/timetable'
    import { axles as photoAxles } from './fleet'
  `+src
  after('const traffic = yield* dispatch(city, theme, streets, masks)',
    'let photoAddresses; const photoDuties='+staffStands.toString()+'; const surveyPhotoRoads='+stands.toString())
  after('mesh.parent = root',`(globalThis.__bodyMeshes??={})[id+'/'+lod]=mesh;
    (globalThis.__convoyGeometry??={})[id+'/'+lod]={
      mesh:mesh.name,triangles:mesh.getTotalIndices()/3,vertices:mesh.getTotalVertices()
    }`)
  if(src.includes('registerDye(g,id)'))after('mesh.metadata.parked = standing',
    "(globalThis.__convoyDye??={})[id+'/'+lod]=phase")
  after('posts.begin(time)','const observations = globalThis.__cityReview?.fleet ? [] : undefined')
  for(const [i,batch] of ['distant','street','detail'].entries())
    after(batch+'.submit(car)','observations?.push([car,'+i+',id])')
  after('glow?.update(visible)',
    'if(observations){photoAddresses??=surveyPhotoRoads(city,theme,masks,time);('+
    convoy.toString()+')(globalThis.__cityReview,time,observations,express,spec,eye,loading,!!pending,root,photoAddresses,photoAxles,rolling,'+
    imprint.toString()+') }')
  return src
}

// field.mjs inserts this immediately before its one sampling of the eye.
// The simulation and traffic survey use flat chart metres. The image AND
// street frustum use the curved planet, sometimes 80+ metres below that
// datum. Return the chart translation to the observer once. Do not lift
// the real lens above the street while street and shadow batches cull.
export const fleetAim=`
  if(frameView.fleet&&globalThis.__cityRoot){
    const chart=([x,y,z])=>V.TransformCoordinates(new V(x,y,z),globalThis.__cityRoot.computeWorldMatrix(true))
    const matrix=camera.getWorldMatrix,own=Object.hasOwn(camera,'getWorldMatrix')
    const observer=matrix.call(camera).clone()
    observer.setTranslation(chart(frameView.from))
    camera.getWorldMatrix=function(){
      if(own)camera.getWorldMatrix=matrix
      else delete camera.getWorldMatrix
      return observer
    }
    globalThis.__convoyAspect=engine.getRenderWidth()/engine.getRenderHeight()
    globalThis.__fleetAim=view=>{
      camera.fov=view.fov
      camera.setTarget(vec(view.at))
      camera.setPosition(vec(view.from))
      camera.getViewMatrix(true)
      if(view.proof){
        const p=vec(view.from)
        view.proof.renderedEye=[p.x,p.y,p.z]
        view.proof.curvature=chart(view.from).y-p.y
        view.proof.lensRestored=camera.getWorldMatrix===matrix
      }
    }
  }else globalThis.__fleetAim=undefined
`
