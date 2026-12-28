// Runs once, outside timing, in both the offline survey and the fixture.
// Rank straight streets using the obstruction survey, never resident meshes.
export function planStreet({site,steps,speed,rate}, {sounding,soundingAt,readers}, _plants, obstacleScan) {
  const town=sounding.site, city=town?.capital
  if(site!=='city'||!city?.wards?.length||!readers?.urbanStructures)throw Error('Missing street survey')
  const length=steps*speed/rate, half=length/2
  // Kestrel has a 19.9 m span and reaches 11.9 m ahead of its origin.
  // Expand entire boxes by 18 m. Fly level for the full course and the
  // 61 m chase view behind it. Only the stationary midpoint zoom reaches
  // farther back (746.94 m). Its lens rises at least 0.18 m per metre.
  const pitch=.24, radius=18, margin=18, slope=.18, zoomReach=760, chase=64
  const start=Math.min(-chase,half-zoomReach)
  const ground={base:sounding.base,site:town}
  const terrain=(x,z)=>soundingAt(ground,x,z)
  const {structures,urbanStructures,address,building}=readers
  const anchors=city.wards.filter(w=>w[9]>0&&Math.hypot(w[0],w[1])<=6800)
    .sort((a,b)=>b[9]-a[9]).slice(0,140)
  const cells=new Map(), width=256, bin=x=>Math.floor(x/width)
  function add(box,house=false) {
    const [x,z,u,v,y,h,c=1,s=0]=box
    if(!Number.isFinite(x+z+u+v+y+h+c+s))throw Error('Invalid street obstacle')
    const r=u+v
    if(Math.max(Math.abs(x),Math.abs(z))>9200+r)return
    const b={x,z,u,v,top:y+h,c,s,house}
    for(let i=bin(x-r);i<=bin(x+r);i++)for(let j=bin(z-r);j<=bin(z+r);j++){
      const k=i*65536+j
      if(!cells.has(k))cells.set(k,[])
      cells.get(k).push(b)
    }
  }
  const {base,central,districts,services}=town
  for(const {base:y,block:[x,z,u,v,h]} of structures({base,central,districts,services}))add([x,z,u,v,y,h])
  for(const [x,z,u,v,,h] of town.terraces??[])add([x,z,u,v,base,h])
  for(const {box,ward} of urbanStructures(town,false,undefined,true)) {
    add(box,box.length>=14)
    if(ward&&Math.max(Math.abs(ward[0]),Math.abs(ward[1]))<=9200+ward[2]+ward[3])
      for(let i=ward[8];i<ward[8]+ward[9];i++)add(building(ward,address(city,i)),true)
  }

  // Broad phase. Project each nearby oriented envelope into the street
  // frame once per heading. The expanded projections deliberately over-
  // estimate the final swept box test, including the diagonal padding.
  let cutoff=0,tried=0
  const ranked=[]
  for(const [wx,wz,u,v,level,,c,s,first,count] of anchors){
    const near=new Set(), reach=Math.max(half,zoomReach)+500
    for(let i=bin(wx-reach);i<=bin(wx+reach);i++)for(let j=bin(wz-reach);j<=bin(wz+reach);j++)
      for(const b of cells.get(i*65536+j)??[])near.add(b)
    for(const axis of [0,1])for(const angle of [0,-.04,.04]){
      const yaw=Math.atan2(-s,c)+axis*Math.PI/2+angle, dx=Math.cos(yaw), dz=Math.sin(yaw)
      const projected=[]
      for(const b of near){
        const a=Math.abs(b.c*dx-b.s*dz),d=Math.abs(b.s*dx+b.c*dz)
        const f=(b.x-wx)*dx+(b.z-wz)*dz,side=(b.z-wz)*dx-(b.x-wx)*dz
        const long=a*b.u+d*b.v, wide=a*b.v+d*b.u, pad=radius*(a+d)
        if(Math.abs(side)>340+wide||Math.abs(f)>reach+long)continue
        projected.push({f,side,long,wide,pad,house:b.house,top:b.top})
      }
      const span=Math.min(190,(axis?u:v)+64)
      for(let off=0;off<=span;off+=6)for(const shift of off?[off,-off]:[0]){
        const line=projected.filter(b=>Math.abs(b.side-shift)<b.wide+140)
        for(const sign of [1,-1])for(const bias of [0,-115,115]){
          tried++
          let height=level+margin
          for(const b of line){
            if(Math.abs(b.side-shift)>b.wide+b.pad)continue
            const d=sign*(b.f-bias)+half,r=b.long+b.pad
            if(d+r<start||d-r>length)continue
            const lift=d+r+2< -chase?(half-d-r-2)*slope:0
            height=Math.max(height,b.top+margin-lift)
            if(height-level>92)break
          }
          if(height-level>92)continue
          let left=0,right=0,tallLeft=0,tallRight=0,nearby=0
          for(const b of line){
            const f=sign*(b.f-bias), gap=Math.abs(b.side-shift)-b.wide
            if(!b.house||gap<radius||gap>125||Math.abs(f)>half||b.top<level+20)continue
            const l=sign*(b.side-shift)<0
            if(l)left++;else right++
            if(b.top>height+17){if(l)tallLeft++;else tallRight++}
            if(gap<64)nearby++
          }
          if(!tallLeft||!tallRight||left+right<8||!nearby)continue
          const density=(nearby+left+right+2*(tallLeft+tallRight)+4*Math.min(tallLeft,tallRight))/(height-level+36)
          if(density<=cutoff)continue
          const x=wx+(bias-sign*half)*dx-shift*dz,z=wz+(bias-sign*half)*dz+shift*dx
          const a=sign*dx,b=sign*dz
          // The ward deck can be 100+ m above the surrounding terrain.
          // Prefer close ground over the *whole* pass, not just a low
          // deck crossing at its midpoint. This coarse score never
          // substitutes for the independent continuous obstacle sweep.
          let sum=0,peak=0
          for(let i=0;i<=8;i++){
            const d=i*length/8,h=height-terrain(x+d*a,z+d*b)
            sum+=h
            peak=Math.max(peak,h)
          }
          const score=density/(1+Math.max(0,sum/9-35)/30+Math.max(0,peak-70)/35)
          if(!Number.isFinite(score)||score<=cutoff)continue
          let high=height
          for(let d=start;d<=length;d+=4){
            const y=terrain(x+d*a,z+d*b)
            high=Math.max(high,y+margin-(d< -chase?(half-d)*slope:0))
          }
          if(!Number.isFinite(high)||high>height+5)continue
          ranked.push({x,z,yaw:yaw+(sign<0?Math.PI:0),score,height:high,level,ward:[wx,wz],first,count})
          ranked.sort((a,b)=>b.score-a.score)
          if(ranked.length>=24){ranked.length=24;cutoff=ranked.at(-1).score}
        }
      }
    }
  }
  if(!ranked.length)throw Error('No low, two-sided street corridor clears the survey')
  for(const [rejected,best] of ranked.entries()){
    const route=verify(best,rejected)
    if(route)return route
  }
  throw Error('Low street failed clearance or density check on '+ranked.length+' finalists')
  function verify(best,rejected){
    const {x,z,yaw,level,ward,first,count}=best
    const dx=Math.cos(yaw),dz=Math.sin(yaw),step=speed/rate
    const at=d=>({east:x+dx*d,south:z+dz*d,ground:terrain(x+dx*d,z+dz*d)})
    // The independent collision hook marks BOTH ends of every segment.
    // Keep intervals <=2 m even when recording very few rendered frames.
    const back=Math.ceil(-start/2),sub=Math.ceil(step/2)
    const path=Array.from({length:back+steps*sub+1},(_,i)=>at(i<back?(i-back)*2:(i-back)*step/sub))
    const {roofs,crossed}=obstacleScan(path,[0,0],town,readers,radius)
    let height=best.height, highest=-Infinity,min=Infinity,max=-Infinity
    for(let i=0;i<path.length;i++){
      const p=path[i],d=i<back?(i-back)*2:(i-back)*step/sub
      if(!Number.isFinite(p.ground))return
      if(i>=back){min=Math.min(min,p.ground);max=Math.max(max,p.ground)}
      const floor=Math.max(p.ground,roofs[i])
      const lift=d< -chase?(half-d)*slope:0
      height=Math.max(height,floor+margin-lift)
      highest=Math.max(highest,floor-lift)
    }
    const points=Array.from({length:steps+1},(_,i)=>{
      const k=back+i*sub
      return {...path[k],roof:Number.isFinite(roofs[k])?roofs[k]:null,altitude:height}
    })
    const flanks=[0,0], taller=[0,0], lots=new Set()
    let near=0
    for(const cell of cells.values())for(const b of cell){
      if(!b.house||lots.has(b)||b.top<level+20)continue
      lots.add(b)
      const along=dx*(b.x-x)+dz*(b.z-z),side=dx*(b.z-z)-dz*(b.x-x)
      const gap=Math.abs(side)-Math.abs(b.s*dx+b.c*dz)*b.u-Math.abs(b.c*dx-b.s*dz)*b.v
      if(along<0||along>length||gap<radius||gap>125)continue
      const j=Number(side>0)
      flanks[j]++
      if(b.top>height+12)taller[j]++
      if(gap<64)near++
    }
    if(height-level>100||!Math.min(...taller)||!near||flanks[0]+flanks[1]<8)return
    const evidence={street:true,ward,first,count,level,height,aboveWard:height-level,agl:[height-max,height-min],tried,rejected,flanks,taller,near,crossed,
      radius,slope,start,chase,zoomReach,samples:path.length,minClearance:height-highest}
    return {x,z,yaw,pitch,margin,length,evidence,points}
  }
}
