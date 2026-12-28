// This function runs once in the instrumented page after startup, outside
// the timing window. Consult the survey, never the current display LOD.
export function planRoute({site, steps, speed, rate}, context, plants, obstacleScan) {
  const { sounding, soundingAt, readers } = context
  const ground = { base: sounding.base, site: sounding.site }
  const terrain = (x,z) => soundingAt(ground,x,z)
  const length = steps * speed / rate
  let x, z, yaw, evidence
  // Biome slots and packed soil bytes match land/field.ts and land/ground.ts.
  const {east,south,biomes,soils} = ground.base
  function closest(axis,x) {
    let lo=0, hi=axis.length-1
    while(hi-lo>1) {
      const mid=(lo+hi)>>1
      if(axis[mid]<x)lo=mid
      else hi=mid
    }
    return x-axis[lo]<axis[hi]-x?lo:hi
  }
  function dune(x,z) {
    const i=closest(east,x)+east.length*closest(south,z)
    return {desert:biomes[8*i+5],sand:soils[12*i+6]/255}
  }
  if(site==='forest') {
    // Vote on fixed 16 m strips near the native forest launch. Trees at
    // least 4.5 m tall count once each within 28 m of the flight line.
    if(!plants?.length)throw Error('No live planting survey')
    const votes=new Uint32Array(65), start=-2440-length/2
    for(const patch of plants) {
      const a=patch.trees
      for(let i=0;i<a.length;i+=8){
        if(a[i+3]<4.5 || a[i+2]<start || a[i+2]>start+length)continue
        const dx=a[i]+640
        for(let j=Math.max(-32,Math.ceil((dx-28)/16));j<=Math.min(32,Math.floor((dx+28)/16));j++)votes[j+32]++
      }
    }
    const best=votes.reduce((k,n,i)=>n>votes[k]?i:k,0)
    if(!votes[best])throw Error('No mature tree corridor')
    x=-640+(best-32)*16; z=start; yaw=Math.PI/2
    evidence={roots:votes[best],halfWidth:28,minHeight:4.5}
  } else if(site==='dune') {
    // Desert climate alone includes clay and stone. Also require the
    // wind-blown sand field actually read by the ground material.
    let best=-1
    for(let i=-8;i<=8;i++)for(let j=-8;j<=8;j++){
      const a=i*96-length/2,b=j*96
      let desert=0,sand=0
      for(let k=0;k<=32;k++){
        const sample=dune(a+length*k/32,b)
        desert+=sample.desert/33
        sand+=sample.sand/33
      }
      const score=desert*sand
      if(score>best){best=score;x=a;z=b;yaw=0;evidence={desert,sand}}
    }
    if(!(best>0))throw Error('No surveyed sand under dune flight')
  } else {
    const town=ground.site, city=town?.capital
    if(!city?.wards?.length || !readers)throw Error('Missing capital or obstacle readers')
    // Prefer dense blocks near the actual freight yards. Keep the ward
    // ahead for most of the flight, without relying on the camera cache.
    let best=-Infinity
    const yards=town.districts.filter(d=>!d.outpost && (d.kind==='yards'||d.kind==='cargo'))
    if(!yards.length)throw Error('Missing freight districts')
    for(const ward of city.wards){
      const [wx,wz,,,,,,,first,count]=ward
      if(!count || Math.hypot(wx,wz)>8000)continue
      let tall=0
      for(let k=0;k<count;k++)if(readers.address(city,first+k)[4]>=40)tall++
      for(const d of yards) {
        const dist=Math.hypot(wx-d.x,wz-d.z)
        const gap=Math.max(0,dist-length*.68-Math.hypot(d.halfX,d.halfZ))
        const score=(count+tall*2)/(1+gap/120)
        if(score<=best)continue
        best=score
        yaw=Math.atan2(wz-d.z,wx-d.x)
        x=wx-length*.68*Math.cos(yaw);z=wz-length*.68*Math.sin(yaw)
        evidence={ward:[wx,wz],addresses:count,towers40m:tall,yard:[d.x,d.z],kind:d.kind,
          startToYard:Math.hypot(x-d.x,z-d.z)}
      }
    }
    if(!evidence)throw Error('Missing populated capital wards')
  }
  const pitch = site==='city' ? .62 : .38
  const margin = site==='city' ? 35 : site==='forest' ? 27 : 16
  const step = speed / rate
  // Include shadows of the approach behind the start: a wide camera is
  // up to ~750 m behind the vehicle. Both ends of every swept segment
  // must clear each authored roof, even one between two samples.
  const pad=Math.ceil(820/step)
  const path=Array.from({length:pad+steps+1},(_,i)=>{
    const d=(i-pad)*step, east=x+d*Math.cos(yaw),south=z+d*Math.sin(yaw)
    const ground=terrain(east,south)
    if(!Number.isFinite(ground))throw Error('Route leaves the survey')
    return {east,south,ground}
  })
  const obstacles=site==='city'?obstacleScan(path,[0,0],ground.site,readers,36):null
  if(obstacles)evidence.crossed=obstacles.crossed
  const slope=step*(site==='city'?.39:.28)
  for(let i=0;i<path.length;i++){
    const p=path[i]
    p.roof=Number.isFinite(obstacles?.roofs[i])?obstacles.roofs[i]:null
    p.altitude=Math.max(p.ground,p.roof??-Infinity)+margin
  }
  // Smooth before and after each crest. Do not follow streamed heights.
  for(let i=path.length-2;i>=0;i--)path[i].altitude=Math.max(path[i].altitude,path[i+1].altitude-slope)
  for(let i=1;i<path.length;i++)path[i].altitude=Math.max(path[i].altitude,path[i-1].altitude-slope)
  return {x,z,yaw,pitch,margin,length,evidence,points:path.slice(pad)}
}
