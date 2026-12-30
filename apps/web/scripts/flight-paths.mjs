import { depthFault } from './flight-depth.mjs'

// A fixed-pose diagnostic can take longer than the simulated route. It
// must never ask the streaming workers to outrun the prescribed timeline.
export function visualTiming(frames, path) {
  const moving = frames.filter(f => f.at >= 0)
  if (moving.length !== path.length || moving.length < 2) throw Error('Incomplete paced route')
  const start = moving[0].frameBeganMs
  let elapsedMs = -1, lateMs = 0
  for (const [i, f] of moving.entries()) {
    const elapsed = f.frameBeganMs - start
    const lag = elapsed - 1000 * f.sim
    if (f.at !== i || f.sim !== path[i].seconds || !Number.isFinite(lag) ||
        !(elapsed > elapsedMs) || lag < -.01) throw Error('Invalid visual pace at waypoint ' + i)
    elapsedMs = elapsed
    lateMs = Math.max(lateMs, lag)
  }
  return { elapsedMs, lateMs }
}

// The input is a deterministic camera course, independent of how fast a
// particular GPU renders it. Distances are metres and velocities are m/s.
export function course({seed,steps,speed,profile,rate=30,brake=false}){
  if(brake && profile!=='contour')throw Error('Use a low contour flight for braking')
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
    // Sustained fast pass, constant deceleration, then a full stop. Make
    // the hold part of both timed and visual runs so a deferred burst counts.
    const targetMps=brake ? speed*Math.min(1,Math.max(0,(.84-u)/.54)) : speed
    let distance=targetMps/rate
    if(['orbit','entry','cloud','return'].includes(profile)){
      const extent=profile==='orbit'?155000:profile==='return'?19000:profile==='entry'?11000:4600
      const next=extent*(1-Math.cos(Math.PI*2*i/steps))*.5
      const change=next-points[i-1].up
      distance=Math.max(distance,Math.abs(change)/.994)
      climb=change/distance
    }else if(profile==='sweep'){
      climb=.32*Math.sin(u*Math.PI*4)+.05*Math.sin(u*8*Math.PI)
    }else if(profile==='contour'){
      climb=0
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
      up:prev.up+distance*climb,seconds:prev.seconds+(distance?distance/targetMps:1/rate),
      ...(brake?{targetMps}:{})
    })
  }
  return points
}

// Each 8x8 tile is compared with a small search window in the preceding
// frame. Camera movement shifts detail. Newly appearing geometry and
// illumination changes leave a residual even after alignment.
export function analyse(previous,current,width,height,before,now){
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
  const result={mean:sum/total,detail:energy/(total*128),blacks,hard:hard/total,
    changed:high/total,worst,peak,jumps:jumps.sort((a,b)=>b.best-a.best).slice(0,5)}
  if(blacks)result.blackTiles=jumps.filter(j=>j.gone).map(({x,y})=>[x,y])
  // Keep the original score. On a possible jump, test a second hypothesis
  // using the measured camera and a plane through the surveyed ground.
  // No correspondence can excuse a black block or a whole-frame flash.
  if(!before||!now||blacks||result.hard<=.035||Math.abs(result.mean-before.mean)>12)return result
  const valid=(a,n)=>a?.length===n&&a.every(Number.isFinite)
  for(const f of [before,now]){
    if(!f.active||!valid(f.focus,2)||!valid(f.eye,3)||!Number.isFinite(f.height)||
      !valid(f.view,16)||!valid(f.projection,16)||f.projection[11]!==-1)return result
  }
  if(JSON.stringify(now.chart)!==JSON.stringify(before.chart))return result
  const floor=now.ground?.[0]
  if(!Number.isFinite(floor)||floor>=now.height)return result
  const a=before.view,b=before.projection,v=now.view,p=now.projection
  // The scene origin travels with the craft. The camera's local position
  // alone can be stationary even during a 2,140 m/s pass over a city.
  const east=now.focus[0]+now.eye[0]-before.focus[0]-before.eye[0]
  const south=now.focus[1]+now.eye[2]-before.focus[1]-before.eye[2]
  const up=now.height-before.height
  if(Math.hypot(east,south,up)<.01)return result
  // Each comparison uses sixteen 2x2 averages. Single-pixel luminance
  // aliases badly in the 256-wide recording of dense roofs and trees.
  const old=new Uint16Array(width*height),next=new Uint16Array(width*height)
  for(let i=0;i<old.length-width-1;i++){
    old[i]=previous[i]+previous[i+1]+previous[i+width]+previous[i+width+1]
    next[i]=current[i]+current[i+1]+current[i+width]+current[i+width+1]
  }
  let overlap=0,travel=0,features=0,supported=0,quadrants=0,bias=0
  let staticCost=0,alignedCost=0,unmatched=0,severe=0
  for(let y=step;y+step*2<=height;y+=step)for(let x=step;x+step*2<=width;x+=step){
    // Unproject the tile centre, then intersect the local ground plane.
    const u=(2*(x+4)/width-1+p[8])/p[0],d=(1-2*(y+4)/height+p[9])/p[5]
    const vertical=v[4]*u+v[5]*d-v[6]
    if(vertical>-.1)continue
    const t=(floor-now.height)/vertical
    const X=(v[0]*u+v[1]*d-v[2])*t+east,Y=vertical*t+up,Z=(v[8]*u+v[9]*d-v[10])*t+south
    const depth=-(a[2]*X+a[6]*Y+a[10]*Z)
    if(depth<1)continue
    const dx=((a[0]*X+a[4]*Y+a[8]*Z)*b[0]/depth-b[8]+1)*width/2-x-4
    const dy=(1-(a[1]*X+a[5]*Y+a[9]*Z)*b[5]/depth+b[9])*height/2-y-4
    const pixels=Math.hypot(dx,dy)
    if(!(pixels>=2)||x+dx<1||y+dy<1||x+dx>width-9||y+dy>height-9)continue
    travel+=pixels;overlap++
    const start=y*width+x
    const nearby=(scale)=>{
      const left=Math.round(dx*scale),top=Math.round(dy*scale)
      if(x+left<1||y+top<1||x+left>width-9||y+top>height-9)return Infinity
      let best=Infinity
      for(let row=top-1;row<=top+1;row++)for(let col=left-1;col<=left+1;col++){
        const offset=row*width+col
        let cost=0
        for(let j=start;j<start+8*width&&cost<best;j+=2*width)
          for(let i=j;i<j+8;i+=2)cost+=Math.abs(next[i]-old[i+offset])
        best=Math.min(best,cost)
      }
      return best/64
    }
    // Roofs are nearer, valleys farther. Keep all depth alternatives on
    // the projected trajectory, with one pixel of registration tolerance.
    const fixed=nearby(0)
    let flow=nearby(1)
    for(let extra=3;extra<=Math.min(15,pixels*.65);extra+=3){
      flow=Math.min(flow,nearby(1+extra/pixels))
      if(extra<=pixels*.23)flow=Math.min(flow,nearby(1-extra/pixels))
    }
    const offset=Math.round(dy)*width+Math.round(dx)
    for(let j=start;j<start+8*width;j+=2*width)
      for(let i=j;i<j+8;i+=2)bias+=next[i]-old[i+offset]
    if(fixed>10){
      features++
      if(flow<.68*fixed&&flow<25){
        supported++
        quadrants|=1<<((x>=width/2?1:0)+(y>=height/2?2:0))
      }
    }
    const best=Math.min(flow,fixed)
    staticCost+=fixed;alignedCost+=best
    if(best>34)unmatched++
    if(best>50)severe++
  }
  if(!overlap||!features)return result
  // A few coincident edges should never dismiss a jump. Require a
  // majority of changed tiles, spread over at least three quadrants.
  const regions=[1,2,4,8].filter(bit=>bit&quadrants).length
  const likely=overlap>=.6*total&&features>=Math.max(8,.1*overlap)&&regions>=3&&
    supported>=.55*features&&alignedCost<=.55*staticCost&&Math.abs(bias)<6*64*overlap&&
    unmatched<=.1*overlap&&severe<=.035*overlap
  result.motion={likely,overlap:overlap/total,pixels:travel/overlap,features,supported,regions,
    bias:bias/(64*overlap),static:staticCost/overlap,aligned:alignedCost/overlap,
    hard:unmatched/overlap,severe:severe/overlap}
  return result
}
/** Sweep the fixed chase corridor over authored structure envelopes once,
 * before replay. A narrow tower can lie entirely between two 4× samples.
 * Index the short course instead of expanding a city's million addresses.
 * The fixture supplies the application's plan readers, never live meshes. */
export function routeObstacles(path, offset, site, readers, radius = 64) {
  const roofs = new Float64Array(path.length).fill(-Infinity)
  const segments = roofs.slice()
  const points = path.map(p => [p.east + offset[0], p.south + offset[1]])
  function branch(start, end) {
    const b = { start, end, west: Infinity, north: Infinity, east: -Infinity, south: -Infinity }
    for (let i = start; i <= end; i++) {
      const [x,z] = points[i]
      b.west = Math.min(b.west, x)
      b.north = Math.min(b.north, z)
      b.east = Math.max(b.east, x)
      b.south = Math.max(b.south, z)
    }
    if (end - start > 6) {
      const middle = (start + end) >> 1
      b.left = branch(start, middle)
      b.right = branch(middle, end)
    }
    return b
  }
  const tree = branch(0, path.length - 1)
  let crossed = 0
  function visit(x, z, w, l, top, c = 1, s = 0) {
    const u = w + radius, v = l + radius
    const dx = Math.abs(c)*u + Math.abs(s)*v, dz = Math.abs(c)*v + Math.abs(s)*u
    let hit = false
    function scan(b) {
      if (x+dx < b.west || x-dx > b.east || z+dz < b.north || z-dz > b.south) return
      if (b.left) {
        scan(b.left)
        scan(b.right)
        return
      }
      for (let i = b.start + 1; i <= b.end; i++) {
        const [a,d] = points[i-1], [e,f] = points[i]
        const mx = (a+e)/2 - x, mz = (d+f)/2 - z
        const vx = (e-a)/2, vz = (f-d)/2
        const m = c*mx - s*mz, n = s*mx + c*mz
        const p = c*vx - s*vz, q = s*vx + c*vz
        // Separating axes of an oriented rectangle and a line segment.
        if (Math.abs(m) > u + Math.abs(p) || Math.abs(n) > v + Math.abs(q) ||
            Math.abs(m*q-n*p) > u*Math.abs(q)+v*Math.abs(p)) continue
        hit = true
        // Lifting both ends clears the entire leg, even when the closest
        // approach is at an unsampled point. Keep true terrain separate.
        roofs[i-1] = Math.max(roofs[i-1], top)
        roofs[i] = Math.max(roofs[i], top)
        segments[i] = Math.max(segments[i], top)
      }
    }
    scan(tree)
    if (hit) crossed++
    return hit
  }
  const { structures, urbanStructures, address, building } = readers
  const {base, central, districts, services} = site
  for (const { base: datum, block: [x,z,u,v,h] } of structures({base, central, districts, services}))
    visit(x, z, u, v, datum + h)
  for (const [x,z,u,v,,h] of site.terraces ?? []) visit(x, z, u, v, base + h)
  function box([x,z,u,v,y,h,c,s]) {
    return visit(x,z,u,v,y+h,c,s)
  }
  // The same grouped wards used by obstacleAt, including elevated civic
  // buildings, bridge spans, receiving halls and regional station hardware.
  for (const structure of urbanStructures(site, false, undefined, true)) {
    if (!box(structure.box) || !structure.ward) continue
    const ward = structure.ward, first = ward[8], end = first + ward[9]
    for (let i = first; i < end; i++) box(building(ward, address(site.capital, i)))
  }
  return { roofs, segments, crossed, radius }
}

/** Compute the altitude curve ONCE from the initial survey, before flight.
 * Following the currently drawn triangles instead would hide precisely the
 * errors we want to find. Keep the path and real clearance in the evidence.
 * A course can still intersect a sub-grid peak. Report those separately.
 */
export function followSurvey(path,ground,height,speed,margin,roofs,contour=false){
  if(!margin)return path
  let distance=0, climb=.72
  const metric=path.map((p,i)=>{
    const a=path[i-1]??p
    distance+=Math.hypot(p.east-a.east,p.south-a.south)
    const surface=ground(p.east,p.south)
    const roof=roofs?.[i]??-Infinity
    // A departure beside a tower can require a steeper initial climb.
    // Fit the least slope that clears both ends of each swept segment.
    // A blocked first pose stays blocked for the recorder's safety audit.
    if(contour&&distance>0&&roof-height+margin>.72*distance+1e-5)
      climb=Math.max(climb,(roof-height+margin)/distance)
    const top=Math.max(Number.isFinite(surface)?surface:-Infinity,roof)
    const floor=top-height+margin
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
    // On a low pass approach the measured corridor from above as well
    // as below. A high arrival or the vertical arcs of a sweep otherwise
    // put the entire course hundreds of metres above the requested floor.
    const low=contour&&Number.isFinite(m.floor)?-.58*m.distance:p.up
    const up=Math.max(low,Math.min(climb*m.distance,m.floor))
    const length=i?Math.hypot(up-a.up,p.east-a.east,p.south-a.south):0
    plan.push({...p,up,seconds:i?a.seconds+(length?length/(p.targetMps??speed):p.seconds-path[i-1].seconds):0})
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

// Flight uses doubles. A height reconstructed at a mesh vertex can
// differ from its stored float by a few double operations. Admit contact
// only if the two heights represent exactly the same float and the mesh
// actually sampled that vertex. Do not round sloping surface heights.
export function surfaceClearance(altitude, height) {
  if (!Number.isFinite(height)) return null
  const stored = Math.fround(altitude)
  const error = 512 * Number.EPSILON * Math.max(1, Math.abs(stored))
  if (Math.fround(height) === stored && Math.abs(height - stored) <= error) return 0
  return altitude - height
}

export function summarise(frames){
  const first=(find)=>frames.find(find)?.ms??null
  const samples=frames.filter(f=>f.at>=0)
  const tracked=samples.filter(f=>f.active&&f.clearance!==null)
  return {
    firstVisibleMs:first(()=>true),coveredMs:first(f=>f.active&&f.tiles?.covered),
    focusedMs:first(f=>f.active&&f.tiles?.focused),
    portMs:first(f=>f.port),portCompleteMs:first(f=>f.port&&f.portShare===1),
    wholeMs:first(f=>f.whole),
    mappedMs:first(f=>f.mapped),flightSeconds:samples.at(-1)?.sim??null,
    samples:tracked.length,underGround:tracked.filter(f=>f.clearance<0).length,
    largestRise:Math.max(0,...tracked.map(f=>f.rise||0)),
    peakGPUBytes:Math.max(0,...frames.map(f=>f.tiles?.gpuBytes||0)),
    slowestFrameMs:Math.max(0,...frames.slice(1).map((f,i)=>f.ms-frames[i].ms)),
  }
}

// Use the display clock, including render stalls. A slow frame must advance
// the craft just as far as it would travel in live flight. Never extrapolate
// beyond the end of the surveyed corridor. This body is also used in-page.
export function onCourse(path, seconds, hint = 0) {
  const time = Math.min(path.at(-1).seconds, Math.max(0, seconds))
  let i = Math.max(0, Math.min(path.length - 2, hint))
  while (i && path[i].seconds > time) i--
  while (i + 2 < path.length && path[i + 1].seconds <= time) i++
  const a = path[i], b = path[i + 1], dt = b.seconds - a.seconds
  const u = (time - a.seconds) / dt
  const point = { seconds: time }
  for (const k of ['east','south','up','ground']) point[k] = a[k] + (b[k] - a[k]) * u
  return { at: time >= path.at(-1).seconds ? path.length - 1 : i, leg: i + 1, point }
}

// A thin reed can expose a few square pieces of stale colour without
// moving a significant fraction of any one block. On matched native PNGs
// look for NEW right angles on the internal sampling grid. A straight
// horizon, a persistent window frame or a smooth contrast change alone
// should not trigger this. These counts are review hints, not object IDs.
function gridCorners(a, b, width, height, sourceWidth, sourceHeight) {
  const luma = rgb => {
    const p = new Uint8Array(width * height)
    for (let i=0, j=0; i<p.length; i++, j+=3)
      p[i] = Math.round(.299*rgb[j] + .587*rgb[j+1] + .114*rgb[j+2])
    return p
  }
  const before = luma(a), after = luma(b)
  const length = Math.min(width/sourceWidth, height/sourceHeight) >= 1.4 ? 4 : 3
  const boundary = (i, source, pixels) =>
    Math.floor((i-.5)*source/pixels) !== Math.floor((i+.5)*source/pixels)
  const columns = []
  for (let x=length; x<=width-length; x++)
    if (boundary(x, sourceWidth, width)) columns.push(x)

  // Both legs must separate light from dark in the same direction.
  function corner(p, start, across, down) {
    const edge = p[start] - p[start-across]
    if (Math.abs(edge) < 44) return 0
    const sign = Math.sign(edge)
    if (sign*(p[start]-p[start-down]) < 44) return 0
    for (let i=1; i<length; i++) {
      const x = start + i*across, y = start + i*down
      if (sign*(p[x]-p[x-down]) < 44 || sign*(p[y]-p[y-across]) < 44) return 0
    }
    return sign
  }

  // Overlap adjacent cells so a cluster crossing a block edge survives.
  const hits = new Uint32Array(32*18)
  let count=0, peak=0, cell
  for (let y=length; y<=height-length; y++) {
    if (!boundary(y, sourceHeight, height)) continue
    for (const x of columns) {
      const i = y*width + x
      for (let quadrant=0; quadrant<4; quadrant++) {
        const across = quadrant&1 ? -1 : 1, down = quadrant&2 ? -width : width
        const start = i - (across<0 ? 1 : 0) - (down<0 ? width : 0)
        const sign = corner(after, start, across, down)
        if (!sign || sign === corner(before, start, across, down)) continue
        count++
        const u = Math.floor(32*x/width), v = Math.floor(18*y/height)
        for (let row=Math.max(0,v-1); row<=Math.min(v,16); row++) {
          for (let col=Math.max(0,u-1); col<=Math.min(u,30); col++) {
            const n = ++hits[32*row+col]
            if (n>peak) { peak=n; cell=[8*col,8*row] }
          }
        }
      }
    }
  }
  // Shorter edges also occur on foliage. Demand a denser cluster there.
  return { count, peak, cell, length, suspect: peak >= (length===4 ? 8 : 18) }
}

// Compare full-size, RGB-only captures of a single pose on opposite sides
// of a survey handover. A small visible grove can occupy less than a percent
// of the picture. Inspect local blocks too. Map the strongest one into the
// same 256 x 144 preview space as the signed depth and contact probes.
export function surveyDifference(a,b,width,height,sourceWidth,sourceHeight) {
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<32||height<18||
      a.length!==3*width*height||a.length!==b.length)throw Error('Expected equally sized RGB survey pictures')
  let count=0,error=0,peak=0,cell
  for(let row=0;row<18;row++)for(let col=0;col<32;col++){
    const l=Math.floor(col*width/32),r=Math.floor((col+1)*width/32)
    const top=Math.floor(row*height/18),bottom=Math.floor((row+1)*height/18)
    let hard=0
    for(let y=top;y<bottom;y++)for(let i=3*(y*width+l),end=3*(y*width+r);i<end;i+=3){
      const shift=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])
      if(shift>=3*32)hard++
      error+=shift
    }
    count+=hard
    const fraction=hard/((bottom-top)*(r-l))
    if(fraction>peak){peak=fraction;cell=[col*8,row*8]}
  }
  // Review triggers only. On a stationary marsh pass, a same-origin
  // replacement changed 0.16–0.55% overall and up to 13% locally.
  // The two reported pops changed 1.74–2.35%, with 25–40% peaks.
  const ratio=count/(width*height)
  const result={count,ratio,mean:error/(width*height*3),peak,cell,suspect:ratio>=.01||peak>=.20}
  if (Number.isSafeInteger(sourceWidth) && sourceWidth>0 &&
      Number.isSafeInteger(sourceHeight) && sourceHeight>0)
    result.corners=gridCorners(a,b,width,height,sourceWidth,sourceHeight)
  return result
}

// Conservative checks on what the renderer actually submitted, not on the
// number of jobs still in queues. These are necessary, never sufficient:
// an on-time frame can still contain a visual flaw outside our probes.
export function issues(f, port, pixels) {
  const faults = []
  if (f.graphicsLost) faults.push('graphics context lost')
  if (f.active) {
    if (!f.tiles?.covered) faults.push('terrain coverage')
    else if (!f.tiles.focused) faults.push('coarse terrain')
    if (f.requiredMetres && !(f.tiles?.metres > 0 && f.tiles.metres <= f.requiredMetres))
      faults.push('under-resolution')
    if (f.clearance < 0) faults.push('below terrain')
    if (f.rise > 2) faults.push('moving ground')
    // All surveyed berth districts, including C4 3.69 km from datum.
    if (port && f.focus && Math.hypot(...f.focus) < 8000) {
      if (!f.port || f.portShare < 1) faults.push('incomplete port')
      if (!f.port && !f.sketch) faults.push('missing port')
    }
    if (!f.whole) faults.push('unfinished scenery')
  } else if (f.low && f.height < 4500) faults.push('missing local surface')
  if (!f.mapped && (!f.active || f.share > .01)) faults.push('unmapped planet')
  if (!f.lighting) faults.push('incomplete lighting')
  if (pixels) {
    if (f.imageMissing) faults.push('missing picture')
    if (f.grid?.unavailable) faults.push('missing terrain depth')
    if (f.grid?.short) faults.push('visible coarse terrain')
    if (f.blacks) faults.push('black block')
    if (f.surveyChange?.suspect) faults.push('survey discontinuity')
    if (f.surveyChange?.corners?.suspect) faults.push('grid-aligned corners')
    if (f.contactEdge?.suspect) faults.push('possible contact seam')
    if (f.spots?.count >= 4) faults.push('isolated dark pixels')
    if (f.flash) faults.push('flash')
    if (f.jump) faults.push('unexplained change')
    const discrepancy = depthFault(f.depth)
    if (discrepancy) faults.push(discrepancy)
  }
  return faults
}

// The browser reports CPU submissions. A successful readback also bounds
// GPU completion from above, including capture cost and scheduling delays.
// Neither signal tells us which refresh the compositor actually presented.
// Keep this separate from scene-only, synchronous and incomplete recordings.
export function auditPictures(frames, start, budget, {buffered, depth, realtime, errors} = {}) {
  if (!realtime || !buffered || !depth || frames.length-start < 2 || errors?.length) return null
  const delays = [], intervals = [], work = []
  // Older recordings can bound completion only after submission. Never
  // silently downgrade a run with missing or mixed start timestamps.
  const fromUpdate = frames.some(f => f.frameBeganMs !== undefined)
  let overWorkMs = 0
  let inspectedMs = 0, withinMs = 0, unknownMs = 0, overMs = 0, streak = 0, longest = 0
  let previous = -Infinity
  for (let i = start; i < frames.length; i++) {
    const f = frames[i], next = frames[i+1]
    if (f.frame !== i || !Number.isFinite(f.ms) || next?.ms < f.ms ||
        !Number.isFinite(f.fenceByMs) || f.fenceByMs < f.ms || f.fenceByMs < previous ||
        !Array.isArray(f.issues) || !Number.isFinite(f.mean) || f.imageMissing) return null
    previous = f.fenceByMs
    const wait = f.fenceByMs-f.ms
    const begin = fromUpdate ? f.frameBeganMs : f.ms
    if (!Number.isFinite(begin) || begin > f.ms || (i > start && begin < frames[i-1].ms)) return null
    const elapsed = f.fenceByMs - begin
    work.push(elapsed)
    delays.push(wait)
    if (!next) break
    const dt = next.ms-f.ms
    // Inspect the whole interval of this picture. In space the local
    // surface is absent by design. Across local charts the depth pair
    // cannot be compared, so don't award that interval a clean result.
    const local = f.active && f.low
    const comparable = !local || (f.grid && !f.grid.unavailable &&
      (i === start || !frames[i-1].active || !frames[i-1].low ||
       (f.depth?.forward && f.depth.backward)))
    if (comparable) inspectedMs += dt
    else unknownMs += dt
    if (wait > budget) overMs += dt
    if (elapsed > budget) overWorkMs += dt
    intervals[i] = !!(comparable && !f.issues.length && dt <= budget && elapsed <= budget)
    if (intervals[i]) {
      withinMs += dt
      streak = 0
    } else {
      streak += dt
      longest = Math.max(streak, longest)
    }
  }
  if (!(inspectedMs+unknownMs > 0)) return null
  delays.sort((a,b)=>a-b)
  work.sort((a,b)=>a-b)
  return { intervals, summary:{ inspectedMs, unknownMs, withinMs, overMs, longest,
    share: withinMs/(inspectedMs+unknownMs),
    fromUpdate, overWorkMs, p95WorkMs: work[Math.ceil(.95*work.length)-1], maxWorkMs:work.at(-1),
    p95FenceMs: delays[Math.ceil(.95*delays.length)-1], maxFenceMs:delays.at(-1) } }
}

// Summarise intervals between submissions, including the full duration
// of long frames. Crossing a boundary during a freeze still belongs to the
// last visible view. Heights are metres above sea level, like the altimeter.
export function flightIntervals(frames, start, budget, audit, contiguous=false) {
  const groups = new Map()
  let part = 0, previous
  for (let i = start; i + 1 < frames.length; i++) {
    const f = frames[i], next = frames[i+1]
    const ms = next.ms - f.ms
    const name = f.alt >= 100000 ? 'Orbit' : f.alt >= 16500 ? 'Upper atmosphere' :
      f.alt >= 4500 ? next.alt >= f.alt ? 'Climb' : 'Re-entry' : 'Low flight'
    // Keep outbound and returning intervals separate in the replay. An
    // approach to a new location has no opportunity to reuse launch data.
    if (name !== previous) part++
    previous = name
    const key = contiguous ? part : name
    let group = groups.get(key)
    if (!group) {
      group = {name, from:f.frame, count:0, ms:0, problems:{}, firstIssue:null, incompleteMs:0,
        overBudgetMs:0, missedMs:0, onTimeMs:0, longest:0, worst:f.frame, intervals:[]}
      groups.set(key,group)
    }
    group.count++
    group.to = next.frame
    if (audit) group.withinMs = (group.withinMs ?? 0) + (audit.intervals[i] ? ms : 0)
    group.ms += ms
    group.intervals.push(ms)
    if (ms > group.longest) {
      group.longest = ms
      group.worst = f.frame
    }
    const excess = Math.max(0,ms-budget)
    group.overBudgetMs += excess
    if (f.issues?.length) {
      group.firstIssue ??= f.frame
      group.incompleteMs += ms
      for (const key of f.issues) group.problems[key] = (group.problems[key] ?? 0)+ms
      group.missedMs += ms
    } else {
      group.missedMs += excess
      if (ms <= budget) group.onTimeMs += ms
    }
  }
  return Array.from(groups.values(),({intervals,...group})=>{
    intervals.sort((a,b)=>a-b)
    return {...group, pictureShare:group.ms>0 && audit ? group.withinMs/group.ms : null, p95:intervals[Math.ceil(intervals.length*.95)-1],
      unflaggedOnTime:group.ms>0?group.onTimeMs/group.ms:null,
      observedOnBudget:group.ms>0?1-group.missedMs/group.ms:null}
  })
}

// Budget by wall time. A frozen display cannot improve this score by
// contributing one sample instead of all the pictures it failed to show.
export function delivery(frames, {port=false, pixels=false, budget=1000/30, ...capture}={}) {
  if (pixels) markContactEdges(frames)
  const problems = {}, times = []
  let onTimeMs = 0, breakMs = 0, longestBreakMs = 0
  let lost = 0, missed = 0, longestGap = 0, gap = 0, farthest = 0, unflaggedSubmissions = 0
  let longestStall = 0, longestStallFrame = null, incomplete = 0, late = 0
  const first = frames.findIndex(f => f.at >= 0)
  if (first < 0) return null
  // Include the very first exposed picture. Only intentionally warm
  // diagnostic runs may skip frames, and those carry a separate label.
  const start = Math.max(0, first - 1)
  const begin = frames[start].ms
  const span = frames.at(-1).ms - begin
  for (let i = start; i < frames.length; i++) {
    const f = frames[i]
    const duration = (frames[i+1]?.ms ?? f.ms) - f.ms
    f.issues = issues(f,port,pixels)
    if (f.issues.length) {
      incomplete++
      lost += duration
      gap += duration
      longestGap = Math.max(longestGap,gap)
    } else gap = 0
    for (const k of f.issues) {
      const p = problems[k] ??= { frames: 0, ms: 0, first: f.frame }
      p.frames++
      p.ms += duration
    }
    if (i === start) continue
    const previous = frames[i-1]
    const dt = f.ms - previous.ms
    times.push(dt)
    if (dt > longestStall) { longestStall = dt; longestStallFrame = f.frame }
    if (dt > budget) late++
    const distance = (f.metresTravelled ?? 0) - (previous.metresTravelled ?? 0)
    farthest = Math.max(farthest,distance)
    // Assign each interval to the image actually held. If that picture
    // was suspect OR the next submission was late, the entire interval
    // fails. Keep capped time below for backwards-compatible comparisons.
    if (!previous.issues.length && dt <= budget) {
      onTimeMs += dt
      breakMs = 0
    } else {
      breakMs += dt
      longestBreakMs = Math.max(longestBreakMs,breakMs)
    }
    if (previous.issues.length) missed += dt
    else missed += Math.max(0, dt - budget)
    if (!f.issues.length && dt <= budget) unflaggedSubmissions++
  }
  times.sort((a,b)=>a-b)
  const q = p => times[Math.max(0,Math.ceil(p*times.length)-1)] ?? null
  const audit = pixels ? auditPictures(frames,start,budget,capture) : null
  const phases = flightIntervals(frames,start,budget,audit)
  const passes = flightIntervals(frames,start,budget,audit,true)
  return { audit:audit?.summary ?? null, budget, pixels, checks:pixels?'image and scene':'scene only', onTimeMs, longestBreakMs,
    unflaggedOnTime:span>0?onTimeMs/span:null,
    phases, passes, frames: times.length + 1, startMs: begin, elapsedMs: span,
    p50Ms: q(.5), p95Ms: q(.95), p99Ms: q(.99), longestStall, longestStallFrame,
    farthest, late, incomplete, incompleteMs: lost, longestIncompleteMs: longestGap, problems,
    rawFps: span > 0 ? 1000 * times.length/span : null, unflaggedSubmissions,
    flaggedOrLateMs: missed, observedOnBudget: span > 0 ? 1 - missed/span : null }
}

// A visual regression run can inspect a fixed sequence. A live run needs
// evidence for every interval, from the update through GPU completion.
export function meetsFlightTarget(stats, realtime) {
  if (!stats?.pixels || stats.incomplete || !(stats.elapsedMs > 0)) return false
  if (!realtime) return true
  const audit = stats.audit
  return !!audit?.fromUpdate && audit.share === 1 && audit.maxWorkMs <= stats.budget &&
    !audit.unknownMs && !stats.late && stats.passes.every(p => p.pictureShare === 1)
}

// The visible grid follows the lens in the local chart. A chase camera
// over a hill can need finer cells than the craft over the valley below.
// Keep the ship measurement for old fixtures without observer coordinates.
export function lensGrid(observer, below, viewHeight, shipGround, grain, metres) {
  const sampled = observer && Number.isFinite(below)
  const ground = sampled ? below : shipGround
  const height = (sampled ? observer[1] : viewHeight) - (ground ?? 0)
  const four = Math.min(512, 8 / (6 * grain))
  const required = metres !== undefined && Number.isFinite(ground)
    ? height < four / 2 ? 2 : height < four ? 4 : height < 1.9 * 1024 ? 8 : 0
    : 0
  return {height, required}
}

// Optional WebGPU timestamps for one frame or section. Empty compute
// passes mark boundaries without submitting the engine's encoder early.
// Queue completion and CPU wall time are not substitutes for GPU time.
export function flightTimer(engine, report, limit = 12) {
  const device = engine._device
  const supported = device.features.has('timestamp-query')
  Object.assign(report, { supported, measured: 0, skipped: 0, invalid: 0, outstanding: 0 })
  if (!supported) return
  const available = [], jobs = new Set()
  let running
  function allocate() {
    return {
      query: device.createQuerySet({ type: 'timestamp', count: 2 }),
      result: device.createBuffer({ size: 16, usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC }),
      copy: device.createBuffer({ size: 16, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST }),
    }
  }
  // Metal may omit empty passes and leave the query at zero. One
  // workgroup ensures both boundaries exist, including across encoders.
  const marker = device.createComputePipeline({
    label: 'Flight • timestamp marker', layout: 'auto',
    compute: { module: device.createShaderModule({ code: '@compute @workgroup_size(1) fn mark() {}' }) },
  })
  function boundary(slot, first, native) {
    if (!native) engine._endCurrentRenderPass()
    const timestampWrites = first
      ? { querySet: slot.query, beginningOfPassWriteIndex: 0 }
      : { querySet: slot.query, endOfPassWriteIndex: 1 }
    const encoder = native ?? engine._renderEncoder
    const boundary = encoder.beginComputePass({ label: 'Flight • timer', timestampWrites })
    boundary.setPipeline(marker)
    boundary.dispatchWorkgroups(1)
    boundary.end()
  }
  return {
    begin(native) {
      if (running || jobs.size >= limit) { report.skipped++; return }
      running = available.pop() ?? allocate()
      boundary(running, true, native)
    },
    end(frame, native) {
      if (!running) return
      const slot = running
      running = undefined
      boundary(slot, false, native)
      const encoder = native ?? engine._renderEncoder
      encoder.resolveQuerySet(slot.query, 0, 2, slot.result, 0)
      encoder.copyBufferToBuffer(slot.result, 0, slot.copy, 0, 16)
      const job = new Promise(done => engine.onEndFrameObservable.addOnce(done))
        .then(() => slot.copy.mapAsync(GPUMapMode.READ))
        .then(() => {
          const [start, end] = new BigUint64Array(slot.copy.getMappedRange())
          slot.copy.unmap()
          if (!frame || start === 0n || end < start) { report.invalid++; return }
          frame.gpuMs = Number(end - start) / 1e6
          report.measured++
        }, () => { report.invalid++ })
        .finally(() => {
          available.push(slot)
          jobs.delete(job)
          report.outstanding = jobs.size
        })
      jobs.add(job)
      report.outstanding = jobs.size
    },
    async close() {
      this.end()
      await Promise.all(jobs)
      for (const {query, result, copy} of available) {
        query.destroy()
        result.destroy()
        copy.destroy()
      }
      available.length = 0
    },
  }
}

// A persistent rectangular material seam can fool motion and height checks.
// Reproject the actual boundary used in this frame. At a crossing, compare
// a two-pixel colour step to the slopes immediately beside it. Keep the
// sign relative to the *inside*, so a constant gradient contributes little.
// This is a review cue, not proof that a coast, path or wall is wrong.
export function contactEdge(frame, rgba, depth, width, height) {
  const {aperture: box, depthEye: eye, view: v, projection: p} = frame
  if (!box || !eye || !depth || !rgba || !(box[2] > box[0] && box[3] > box[1])) return
  const n = width * height, mask = new Uint8Array(n)
  for (let j = 0, k = 0; j < height; j++) {
    const down = (1 - 2*(j+.5)/height + p[9]) / p[5]
    for (let i = 0; i < width; i++, k++) {
      const z = depth[k]
      if (!(z > 0 && z < 1000)) continue // ship, sky or distant mountains
      const right = (2*(i+.5)/width - 1 + p[8]) / p[0]
      const x = eye[0] + (v[0]*right + v[1]*down - v[2])*z
      const y = eye[2] + (v[8]*right + v[9]*down - v[10])*z
      mask[k] = x < box[0] ? 1 : y < box[1] ? 2 : x > box[2] ? 3 : y > box[3] ? 4 : 5
    }
  }
  let tested = 0, best
  const groups = new Map()
  function crossing(k, step, along, axis) {
    const side = mask[k-step]
    if (!side || side === 5 || mask[k+step] !== 5 || mask[k-2*step] !== side) return
    const z = depth[k]
    if (Math.abs(depth[k-step] - z) > z*.05 ||
        Math.abs(depth[k+step] - depth[k-2*step]) > z*.12) return
    tested++
    // Two overlapping windows, each covering 32 adjacent scan lines.
    // Tally each side and scan direction separately, once per line.
    const score = []
    for (let c = 0; c < 3; c++) {
      const i = 4*k+c, s = step*4
      const a = rgba[i-2*s], b = rgba[i-s], d = rgba[i], e = rgba[i+s]
      score[c] = Math.max(-64, Math.min(64, d-b-.5*((b-a)+(e-d))))
    }
    const slot = Math.floor(along/16)
    for (const bin of [slot, slot+1]) {
      const key = (axis*8+side)*width*height + bin
      let g = groups.get(key)
      if (!g) {
        g = {seen:0, n:0, side, sum:[0,0,0]}
        groups.set(key, g)
      }
      const bit = 1 << (along & 31)
      if (g.seen & bit) continue
      g.seen |= bit
      g.n++
      if (g.n === 8) g.cell = [Math.max(0,k%width-4), Math.max(0,Math.floor(k/width)-4)]
      for (let c = 0; c < 3; c++) g.sum[c] += score[c]
    }
  }
  for (let j = 2; j < height-2; j++) for (let i = 2; i < width-2; i++) {
    const k = j*width+i
    if (mask[k] !== 5) continue
    if (mask[k-1] !== 5) crossing(k,1,j,0)
    if (mask[k+1] !== 5) crossing(k,-1,j,0)
    if (mask[k-width] !== 5) crossing(k,width,i,1)
    if (mask[k+width] !== 5) crossing(k,-width,i,1)
  }
  for (const {n, side, sum, cell} of groups.values()) {
    if (n < 16) continue
    const contrast = Math.max(...sum.map(Math.abs)) / Math.max(24,n)
    if (!best || contrast > best.contrast) best = {contrast, side, lines:n, cell}
  }
  return {tested, best}
}

// Follow the same side of the contact patch for three submissions. A
// single bright reed or a passing shadow is not a sustained boundary.
// Retain the raw per-frame evidence for comparisons against a control.
export function markContactEdges(frames) {
  let prior = 0, streak = 0
  for (let i = 0; i < frames.length; i++) {
    const row = frames[i], edge = row.contactEdge
    if (edge) delete edge.suspect
    const side = edge?.best?.contrast > 20 ? edge.best.side : 0
    if (!side || side !== prior || row.frame !== frames[i-1]?.frame+1 ||
        JSON.stringify(row.chart) !== JSON.stringify(frames[i-1]?.chart)) streak = 0
    prior = side
    if (!side || ++streak < 3) continue
    edge.suspect = true
    if (streak === 3) frames[i-1].contactEdge.suspect = frames[i-2].contactEdge.suspect = true
  }
}
