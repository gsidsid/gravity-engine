// Called in the running scene. field.mjs serializes this function into
// its temporary Vite transform. Keep the function entirely self-contained.
export function liftLens(cam,time,paths,links,chunks,stop) {
  if(!Number.isFinite(time))throw Error('No expressway clock')
  let rig=globalThis.__liftAuditRuntime
  if(rig?.paths!==paths){
    const banks=[],mouths=[]
    for(const [id,p] of paths.entries()){
      if(!p.lifts)continue
      for(const end of [1,-1]){
        const start=end===1
        const [x,y,z]=p.road[start?0:p.road.length-1]
        const landing=p.lifts[start?0:1],floor=landing.y-.568
        const run=start?p.intervals[1]:p.length-p.intervals[p.intervals.length-2]
        for(const lane of p.lanes){
          if(!lane.clock||lane.lane!==2)continue
          const hand=lane.hand
          // X points from the terminal into the elevated road.
          // Positive lateral distance points toward this side's lift.
          const point=(a,b,w)=>[x+a*end*p.c+w*hand*p.s,b,z-a*end*p.s+w*hand*p.c]
          banks.push({id,end,lane,hand,point,floor,y,rise:y-floor,run,key:[id,end,hand].join('/')})
        }
      }
    }
    for(const batch of chunks)for(const span of batch.spans){
      const g=span.a.opening
      if(!g||!links.openings.has(g))continue
      const path=paths[g.road]
      const lane=path.lanes.find(l=>l.lane===2&&l.hand===g.hand)
      const x=(path.intervals[g.station-1]+path.intervals[g.station])*.5
      const at=(g.hand>0?x:path.length-x)-lane.berth
      const point=(a,b,w)=>[g.x+g.tx*a-g.tz*w,g.y+b,g.z+g.tz*a+g.tx*w]
      const project=p=>({x:(p.x-g.x)*g.tx+(p.z-g.z)*g.tz,w:(p.z-g.z)*g.tx-(p.x-g.x)*g.tz})
      mouths.push({g,lane,at,point,project,lanes:batch.lanes,span,key:g.road+'/'+g.station})
    }
    if(!banks.length||!mouths.length)throw Error('No surveyed freight lifts or ring connections')
    rig=globalThis.__liftAuditRuntime={paths,banks,mouths}
  }
  const shot=(kind,from,at,fov,wait,proof)=>({
    name:'lift-'+kind,from,at,fov,wait,lift:kind,metric:true,proof:{...proof,time}
  })

  // Stay in the open median under the first complete straight. The
  // camera sees both fixed rack lines and the two lower transfer doors.
  function shaft(){
    let chosen,score=Infinity
    for(const bank of rig.banks){
      const {rise,run,lane}=bank
      const cost=Math.abs(rise-104)+Math.max(0,rise+43-run)*5+(links.host.has(lane)?0:12)
      if(cost<score){score=cost;chosen=bank}
    }
    const {point,key,rise,floor}=chosen
    const d=rise*.89+22
    return shot('shaft',point(d+7.26,floor+.405*rise,2.8),
      point(7.26,floor+.461*rise,0),2*Math.atan((rise*.585+5)/d),44,{key,rise})
  }

  // Query the same carrier and dispatch slots as the live motorway.
  // Follow a loaded moving machine, never a free or reloading pallet.
  function pallet(kind='pallet'){
    let best,score=-Infinity
    for(const bank of rig.banks){
      const {lane,end,hand,y,rise,floor,key}=bank
      const outward=end===hand,now=time+lane.phase
      const age=outward?now:lane.duration-now
      const motion=stop(lane.clock,end===1,age)
      if(!motion.loaded||motion.retreat>.001||motion.drop<22||y-motion.drop-floor<13)continue
      const next=stop(lane.clock,end===1,age+(outward ? .05 : -.05))
      const speed=(motion.drop-next.drop)/.05
      if(Math.abs(speed)<1.5)continue
      const height=y-motion.drop
      const count=Math.max(2,Math.round((rise-7.5)/12.4))
      const pitch=(rise-8.713)/count
      const index=Math.floor((height+1.12-floor-4.311)/pitch)
      const tie=floor+4.311+(index+.5)*pitch
      const clear=Math.abs(height+1.12-tie)
      const active=links.host.get(lane)
      const weight=(cam?.lock===key?500:0)+(active?64:0)+(outward?17:0)+
        Math.abs(speed)+Math.min(6,clear)*1.3-Math.abs(motion.drop-rise*.51)*.17
      if(weight<=score)continue
      const slot=(outward?1:-1)*(Math.floor(age/lane.period)+1)
      const driver=active?.(slot,time,outward?0:lane.duration)?.driver
      score=weight
      best={bank,height,speed,slot,driver,clear}
    }
    if(!best)throw Error('No moving, loaded carrier in the current survey')
    const {bank:{key,point,rise},height,speed,slot,driver,clear}=best
    if(cam)cam.lock=key
    const side=clear>3.45
    const proof={key,slot,rise,height,speed,side,loaded:true,id:driver?.id,plate:driver?.number}
    const target=point(7.26,height+1.02,9.94)
    if(kind==='level')return shot(kind,point(7.04,height+2.31,-.74),target,.672,33,proof)
    if(kind==='across')return shot(kind,point(6.48,height+4.71,28.12),target,.758,34,proof)
    if(kind==='hoist')return shot(kind,point(29.57,height+8.8,22.44),target,.873,32,proof)
    if(kind==='well')return shot(kind,point(40.16,height-12.1,1.14),point(7.26,height+1.1,1.15),.966,36,proof)
    // A cross-member can interrupt a side view. At those heights
    // look through the open end of the well between the guide rails.
    const from=side?point(11.61,height+3.08,.31):point(18.12,height+3.81,8.08)
    return shot('pallet',from,point(7.26,height+1.02,9.94),side ? .604 : .65,34,
      {key,slot,rise,height,speed,side,loaded:true,id:driver?.id,plate:driver?.number})
  }

  // Prefer two drivers exchanging lanes, then one crossing. A stopped
  // flight clock can put every freight lift between exchanges. In that
  // case frame a real driver traversing the opening on the ring itself.
  function merge(){
    let best,score=-Infinity,nearby
    for(const m of rig.mouths){
      const {g,lane,at,span,lanes,key,project}=m
      const assignment=links.openings.get(g)
      const actors=[]
      const now=time+lane.phase
      for(let s=Math.ceil((now-lane.duration)/lane.period);s<=Math.floor(now/lane.period);s++){
        if(!Number.isInteger((s-assignment.first)/assignment.step))continue
        const trip=links.host.get(lane)(s,time,now-s*lane.period)
        if(!trip||Math.abs(trip.distance-at)>52)continue
        actors.push({...(trip.p?project(trip.p):{x:trip.distance-at,w:9.94}),
          crossing:!!trip.p,plate:trip.driver.number,id:trip.driver.id})
      }
      const mid=(span.entry+span.exit)*.5
      for(const l of lanes){
        const clock=(time*l.speed+l.index*67)/28.12
        const center=Math.round((mid-clock)/l.step)
        const service=links.ring.get(l)
        const bound=service?1:0
        for(let slot=center-bound;slot<=center+bound;slot++){
          const phase=clock+slot*l.step
          const trip=service?.(slot,time,phase)
          if(trip?.p){
            actors.push({...project(trip.p),crossing:true,plate:trip.driver.number,id:trip.driver.id})
            continue
          }
          const tick=trip?.phase??phase
          if(tick<span.entry||tick>span.exit){
            // If all mouths happen to be empty, keep the actual car
            // on the approach in view. Follow its real curved chord.
            if(l.index!==1)continue
            const section=chunks.find(q=>q.lanes===lanes&&tick>=q.start&&tick<q.end)
            const chord=section?.spans.find(s=>tick>=s.entry&&tick<s.exit)
            if(!chord)continue
            const {a,b,initial,acceleration,entry}=chord
            const dt=tick-entry,u=dt*(initial+dt*acceleration*.5)/a.length
            const q=project({x:a.x+u*(b.x-a.x),z:a.z+u*(b.z-a.z)})
            if(!nearby||Math.abs(q.x)<Math.abs(nearby.x))nearby={m,visible:[q],...q,turns:0}
            continue
          }
          const x=(tick-mid)*span.initial
          actors.push({x,w:18.8+l.offset,crossing:false,plate:trip?.driver.number,id:trip?.driver.id})
        }
      }
      if(!actors.length)continue
      const paired=actors.filter(a=>a.crossing)
      const visible=paired.length?paired:actors.sort((a,b)=>Math.abs(a.x)-Math.abs(b.x)).slice(0,1)
      const x=visible.reduce((n,p)=>n+p.x,0)/visible.length
      const w=visible.reduce((n,p)=>n+p.w,0)/visible.length
      const weight=paired.length*120-Math.abs(x)+(cam?.lock===key?36:0)
      if(weight>score){score=weight;best={m,visible,x,w,turns:paired.length}}
    }
    best??=nearby
    if(!best)throw Error('No occupied approach in the current survey')
    const {m:{point,key},visible,x,w,turns}=best
    if(cam)cam.lock=key
    const back=turns===2?39:28
    const from=point(x+back,turns===2?14.2:9.1,4.6)
    return shot('merge',from,point(x-3,.96,w),turns===2 ? .771 : .748,40,{key,turns,visible})
  }
  if(!cam)return [shaft(),pallet(),pallet('level'),pallet('across'),pallet('hoist'),pallet('well'),merge()]
  const pose=cam.lift==='shaft'?cam:cam.lift==='merge'?merge():pallet(cam.lift)
  globalThis.__liftProof={...pose.proof,time,from:pose.from,at:pose.at,fov:pose.fov}
  return pose
}

export function liftViews(anchors){
  const rows=anchors?.lifts
  if(!Array.isArray(rows)||rows.length!==7)throw Error('Live lift views unavailable')
  for(const row of rows){
    if(!row.metric||!row.lift||![...row.from,...row.at,row.fov,row.wait].every(Number.isFinite))
      throw Error('Invalid lift survey '+row.name)
  }
  return rows
}
