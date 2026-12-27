// The input is a deterministic camera course, independent of how fast a
// particular GPU renders it. Distances are metres and velocities are m/s.
export function course({seed,steps,speed,profile,rate=30}){
  let x=seed>>>0
  const random=()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296)
  const heading=random()*2*Math.PI, turn=(random()<.5?-1:1)*Math.PI
  const phase=random()*Math.PI*2
  const points=[{east:0,south:0,up:0,seconds:0}]
  for(let i=1;i<=steps;i++){
    const u=(i-.5)/steps
    const bend=turn*(u-Math.sin(2*Math.PI*u)/(2*Math.PI))
    const yaw=heading+bend+.17*Math.sin(phase+u*7)
    // Enter and leave the local geometry twice on a repeatable vertical
    // traverse. Long orbital sweeps use a coarser simulated step than
    // flights near the ground. Record both intervals with the evidence.
    let climb=.38*Math.sin(u*2*Math.PI)+.08*Math.sin(u*6*Math.PI)
    let distance=speed/rate
    if(['orbit','entry','cloud','return'].includes(profile)){
      const extent=profile==='orbit'?155000:profile==='return'?19000:profile==='entry'?11000:4600
      const next=extent*(1-Math.cos(Math.PI*2*i/steps))*.5
      const change=next-points[i-1].up
      distance=Math.max(distance,Math.abs(change)/.994)
      climb=change/distance
    }else if(profile==='sweep'){
      climb=.32*Math.sin(u*Math.PI*4)+.05*Math.sin(u*8*Math.PI)
    }else if(profile==='hold'){
      distance=climb=0
    }
    if(profile==='return'&&i>steps/2){
      // Retrace exactly the same hills in the opposite direction.
      const back=points[steps-i]
      const a=points[i-1],leg=Math.hypot(a.east-back.east,a.up-back.up,a.south-back.south)
      points.push({...back,seconds:a.seconds+(leg?leg/speed:1/rate)})
      continue
    }
    const across=distance*Math.sqrt(Math.max(0,1-climb*climb))
    const prev=points[i-1]
    points.push({
      east:prev.east+Math.cos(yaw)*across,south:prev.south+Math.sin(yaw)*across,
      up:prev.up+distance*climb,seconds:prev.seconds+(distance?distance/speed:1/rate)
    })
  }
  return points
}

// Each 8x8 tile is compared with a small search window in the preceding
// frame. Camera movement shifts detail. Newly appearing geometry and
// illumination changes leave a residual even after alignment.
export function analyse(previous,current,width,height){
  const step=8
  let sum=0, blacks=0,high=0,total=0,hard=0,worst=0,energy=0,peak
  const jumps=[]
  for(let y=step;y+step*2<=height;y+=step)for(let x=step;x+step*2<=width;x+=step){
    let dark=0,mean=0,was=0
    for(let v=0;v<step;v++)for(let u=0;u<step;u++){
      const i=(y+v)*width+x+u,c=current[i]
      mean+=c;was+=previous[i]
      if(c<6)dark++
      energy+=Math.abs(c-current[i+1])+Math.abs(c-current[i+width])
    }
    mean/=64;was/=64;sum+=mean;total++
    let best=Infinity
    for(let dy=-6;dy<=6;dy+=2)for(let dx=-6;dx<=6;dx+=2){
      let d=0
      for(let v=0;v<step;v+=2){
        const pos=(y+v)*width+x
        for(let i=pos;i<pos+step;i+=2)d+=Math.abs(current[i]-previous[i+dy*width+dx])
        if(d>=best)break
      }
      best=Math.min(best,d)
    }
    best/=16
    const gone=dark>53 && was>34 && best>24
    if(gone)blacks++
    if(best>34)hard++
    if(best>worst){worst=best;peak=[x,y]}
    if(best>18)high++
    if(gone||best>36)jumps.push({x,y,best,gone})
  }
  return {mean:sum/total,detail:energy/(total*128),blacks,hard:hard/total,
    changed:high/total,worst,peak,jumps:jumps.sort((a,b)=>b.best-a.best).slice(0,5)}
}
/** Compute the altitude curve ONCE from the initial survey, before flight.
 * Following the currently drawn triangles instead would hide precisely the
 * errors we want to find. Keep the path and real clearance in the evidence.
 * A course can still intersect a sub-grid peak. Report those separately.
 */
export function followSurvey(path,ground,height,speed,margin){
  if(!margin)return path
  let distance=0
  const metric=path.map((p,i)=>{
    const a=path[i-1]??p
    distance+=Math.hypot(p.east-a.east,p.south-a.south)
    const surface=ground(p.east,p.south)
    const floor=Number.isFinite(surface)?surface-height+margin:-Infinity
    return {distance,floor}
  })
  // Raise the approach to a ridge in advance and come down gradually.
  for(let i=path.length-2;i>=0;i--){
    const a=metric[i],b=metric[i+1]
    a.floor=Math.max(a.floor,b.floor-.58*(b.distance-a.distance))
  }
  for(let i=1;i<metric.length;i++){
    const a=metric[i-1],b=metric[i]
    b.floor=Math.max(b.floor,a.floor-.58*(b.distance-a.distance))
  }
  const plan=[]
  for(let i=0;i<path.length;i++){
    const p=path[i],a=plan[i-1],m=metric[i]
    // No teleport at the beginning of a recording, even at low altitude.
    const up=Math.max(p.up,Math.min(.72*m.distance,m.floor))
    const length=i?Math.hypot(up-a.up,p.east-a.east,p.south-a.south):0
    plan.push({...p,up,seconds:i?a.seconds+(length?length/speed:p.seconds-path[i-1].seconds):0})
  }
  return plan
}

/** Equal-area random samples, well-defined even across the date line. */
export function locations(count,seed){
  let state=seed>>>0
  const uniform=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
  return Array.from({length:count},()=>{
    const lat=(Math.asin(uniform()*2-1)*180/Math.PI).toFixed(6)
    const lon=(360*uniform()-180).toFixed(6)
    const height=Math.round(140+uniform()**2*4900)
    return 'badlands&globe=1&at='+lat+','+lon+','+height+'&day='+(1+Math.floor(155*uniform()))
  })
}

/** A black flash smaller than one 8x8 matching window. It must have bright
 * neighbours on all sides, and be absent in both adjacent frames. */
export function droppedPixels(a,b,c,width,height) {
  let count=0
  const examples=[]
  for(let y=3;y<height-3;y++)for(let x=3;x<width-3;x++){
    const p=y*width+x
    if(b[p]>5||a[p]<55||c[p]<55)continue
    if(Math.min(b[p-3],b[p+3],b[p-width*3],b[p+width*3])<35)continue
    count++
    if(examples.length<6)examples.push([x,y])
  }
  return {count,examples}
}

export function summarise(frames){
  const first=(find)=>frames.find(find)?.ms??null
  const samples=frames.filter(f=>f.at>=0)
  const tracked=samples.filter(f=>f.active&&f.clearance!==null)
  return {
    firstVisibleMs:first(()=>true),coveredMs:first(f=>f.active&&f.tiles?.covered),
    focusedMs:first(f=>f.active&&f.tiles?.focused),
    portMs:first(f=>f.port),portCompleteMs:first(f=>f.port&&f.portShare===1),
    settledMs:first(f=>f.active&&f.tiles?.settled),wholeMs:first(f=>f.whole),
    mappedMs:first(f=>f.mapped),flightSeconds:samples.at(-1)?.sim??null,
    samples:tracked.length,underGround:tracked.filter(f=>f.clearance<0).length,
    largestRise:Math.max(0,...tracked.map(f=>f.rise||0)),
    peakGPUBytes:Math.max(0,...frames.map(f=>f.tiles?.gpuBytes||0)),
    slowestFrameMs:Math.max(0,...frames.slice(1).map((f,i)=>f.ms-frames[i].ms)),
  }
}
