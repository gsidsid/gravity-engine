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
  // Priority lists are preferences. They prevent a rare body (the sweeper
  // never drives on elevated roads) from making an entire visit unusable.
  const shots=[
    ['hire',   [0,4,3,5,2,1],.269, 1,'express', .80, .94, .84,.68],
    ['reefer', [5,2,3,4,1,0],.651,-1,'express', .93,-.92,1.25,.65],
    ['shuttle',[3,1,4,5,2,0],.481, 1,'street', 1.05, .74,1.43,.66],
    ['convoy', [2,4,5,3,0,1],.794,-1,'express', .77,-1.72,2.29,.43],
  ]
  // Explicitly raise this to 32 on a workerless browser. The ordinary
  // worker route normally needs one issue, one reply and one upload.
  const cap=Math.max(6,Math.min(40,Number(process.env.CONVOY_LIMIT)||14))
  return shots.map(([title,order,t,hand,lane,side,along,height,fill],index)=>({
    name:'fleet-'+title, metric:true, fov:.844, wait:4,...start(t,hand),
    fleet:{id:null,order,index,title,lane,side,along,height,fill,cap,
      theme:gate?.[6],road:r,alt:start(1-t,-hand)}
  }))
}

// Serialize the whole observer into the temporary Vite module. Retain
// no game objects or mutable traffic state between views.
function convoy(cam,time,observed,express,spec,eye,loading,preparing) {
  const cfg=cam.fleet, road=cfg.road, group=cfg.title==='convoy'
  const previous=cam.track
  const frames=cam.visits=(cam.visits??0)+1
  const global=globalThis
  const history=global.__convoySubjects??=([])
  const used=history.filter((entry,index)=>entry&&index!==cfg.index)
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
  const candidates=[]
  for(const [car,detail] of cars){
    const {id,number,p}=car
    const lane=onHighway.has(car)?'express':'street'
    const gap=previous?distance(previous.center,p):Infinity
    const same=previous?.id===id&&previous.number===number&&previous.lane===lane&&gap<64
    const roadFit=corridor(p)
    // Lifts, portal corners and gates can surround an otherwise visible car.
    if(lane==='express'&&roadFit.end<86&&!same)continue
    if(Math.abs(p.grade)>.112||Math.abs(p.bend)>.052)continue
    const already=used.some(u=>u.id===id&&u.number===number&&u.lane===lane&&distance(u.center,p)<98)
    const repeats=used.filter(u=>u.id===id).length
    const distanceCost=Math.sqrt(car.range)
    let score=distanceCost*.71+cfg.order.indexOf(id)*53+Math.abs(p.grade)*227+Math.abs(p.bend)*240
    if(lane!==cfg.lane)score+=cfg.lane==='street'?201:264
    if(lane==='express'&&roadFit.nearest>13)score+=91
    if(already)score+=830
    score+=repeats*159
    if(same)score-=2100
    if(preparing&&loading===id&&!same)score-=38
    if(detail===2)score-=frames>=8?2700:53
    candidates.push({car,detail,lane,same,score,roadFit})
  }
  candidates.sort((a,b)=>a.score-b.score)
  let chosen
  for(const candidate of candidates.slice(0,16)){
    const {car,lane,same,roadFit}=candidate
    const {p,id}=car,[length,width,h]=spec[id]
    const radius=Math.min(1.19,Math.max(.87,length/5.38))
    const ahead=cfg.along*5.26*radius
    const lateral=Math.min(5.2,cfg.side*4.92*radius)
    const thumb=group?1.895:0
    const aim=[0,h*.5+.03,thumb+.08*Math.sign(ahead)]
    const at=projected(p,aim)
    const height=group?4.16+Math.min(.9,h*.25):Math.max(1.47,1.07+h*.46)*cfg.height
    const near=cars.filter(([other])=>other!==car&&distance([p.x,p.y,p.z],other.p)<22)
    const known=lane==='express'&&roadFit.nearest<12.6&&Math.abs(roadFit.offset)>1.2
    // The physical median is only 2.42m off the inner wheel track.
    // Choose a neighbouring lane on the same carriageway, never a
    // camera on the far side of a central barrier or in a side wall.
    for(const hand of [1,-1]){
      const side=hand*lateral
      const offset=roadFit.offset+side
      const slots=known&&(Math.abs(offset)<.98||Math.abs(offset)>11.57||offset*roadFit.offset<0)
      if(slots)continue
      const from=projected(p,[side,height,ahead])
      let blocked=0
      for(const [other] of near)for(const u of [-1,0,1])
        if(crosses(from,projected(p,[0,h*(u?.37:.61),u*.391*length]),other))blocked++
      const turn=same&&hand!==previous.hand?42:0
      const score=candidate.score+turn+blocked*750+(!known&&hand<0?11:0)
      if(chosen&&chosen.score<=score)continue
      // Project all eight corners into a body-aligned camera. Select
      // the tighter horizontal or vertical fit at the actual film ratio.
      const vx=at[0]-from[0],vy=at[1]-from[1],vz=at[2]-from[2]
      const depth=Math.hypot(vx,vy,vz),wide=Math.hypot(vx,vz)
      let mx=0,my=0
      const aspect=global.__convoyAspect||16/9
      for(const x of [width/2,-width/2])for(const y of [0,h])for(const z of [-length/2,length/2]){
        const corner=projected(p,[x,y,z])
        const a=corner[0]-from[0],b=corner[1]-from[1],c=corner[2]-from[2]
        const t=Math.max(.2,(vx*a+vy*b+vz*c)/depth)
        mx=Math.max(mx,Math.abs(a*vz-c*vx)/(wide*t))
        my=Math.max(my,Math.abs(b*wide-vy*(vx*a+vz*c)/wide)/(depth*t))
      }
      const fov=Math.max(.455,Math.min(1.022,2*Math.atan(Math.max(mx/(aspect*cfg.fill),my/(group?.54:.767)))))
      chosen={...candidate,score,from,at,hand,blocked,fov,fill:[mx/(aspect*Math.tan(fov/2)),my/Math.tan(fov/2)]}
    }
  }
  cam.proof=null
  if(chosen){
    const {car:{id,number,p,range},lane,detail,from,at,hand,blocked,fov,same,roadFit,fill}=chosen
    const center=[p.x,p.y,p.z]
    const stable=same&&hand===previous.hand?previous.frames+1:1
    Object.assign(cam,{from,at,fov})
    cam.track={time,id,number,lane,hand,center,detail,grade:p.grade,bank:p.bank||0,tangent:[p.dx,p.dz],
      frames:stable,samples:frames,from,at,fov,fill,blocked,roadFit,observer:[eye.x,eye.y,eye.z],
      body:['hire','sweeper','tractor','shuttle','estate','reefer'][id],
      geometry:global.__convoyGeometry?.[id+'/'+detail],
      workerWaits:global.__convoyWaits?.[id]??0,
      range:Math.sqrt(range),submitted:cars.length,near:cars.filter(([,l])=>l===2).length}
    if(detail===2&&stable>=2&&blocked===0){
      cam.proof=cam.track
      history[cfg.index]={id,number,lane,center}
    }
  }else{
    cam.track=undefined
    if(frames===1||frames===4)Object.assign(cam,cfg.alt)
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
    console.log('CONVOY',cam.name,JSON.stringify(cam.track??{frames,seen:cars.length,failed:true}))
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
  if(src.includes('mesh.parent = root'))
    after('mesh.parent = root',`(globalThis.__convoyGeometry??={})[id+'/'+lod]={
      mesh:mesh.name,triangles:mesh.getTotalIndices()/3,vertices:mesh.getTotalVertices()
    }`)
  after('posts.begin(time)','const observations = globalThis.__cityReview?.fleet ? [] : undefined')
  for(const [i,batch] of ['distant','street','detail'].entries())
    after(batch+'.submit(car)','observations?.push([car,'+i+'])')
  after('glow?.update(visible)',
    'if(observations) ('+convoy.toString()+')(globalThis.__cityReview,time,observations,express,spec,eye,loading,!!pending)')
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
