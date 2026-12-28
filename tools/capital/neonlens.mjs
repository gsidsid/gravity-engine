// Camera-only adapter for the hosted review harness. Operate on a throwaway
// copy. No edits to the client, scene clock, weather or quality settings.
//   node neonlens.mjs field.mjs neonfield.mjs
//   OBSERVER=1 MODEL_LOG=1 SETTLE=1 PREFETCH=1 node neonfield.mjs snowport output
// PICK uses the ordinary field filter. See neon.json for sightline metadata.
import { readFileSync,writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
const [source,dest]=process.argv.slice(2)
if(!source||!dest||resolve(source)===resolve(dest))throw Error('Specify field.mjs and a separate camera copy')

function neonViews(world=globalThis){
  const camera=world.__neonSurvey, city=world.__studyCity
  if(!camera||!city||camera.city.wards!==city.wards||!world.__cityRoot)
    throw Error('No active capital lighting survey')
  const {theme,plan,boxes,work}=camera
  const eyeHeight=1.65
  const climate=theme==='ice'?1:theme==='badlands'?2:0
  const names=['Marlowe','KERN','Orsini','Marlowe','KERN','Orsini','Pelagos','Strait Union','Long Arc','Solstice','Linden','Marlowe']
  const views=[],chosen=new Set(),coverage={},found={}
  const {abs,min,max,hypot}=Math
  const quarter=[1,0,-1,0]
  const aim=(t,u=0,v=0,d=0)=>[t.x+t.c*u+t.s*d,t.y+v,t.z-t.s*u+t.c*d]
  const locate=(w,u,v,d)=>{
    const [x,z,,,y,,c,s]=w
    return [x+c*u+s*d,y+v,z-s*u+c*d]
  }
  const extent=(list,box)=>{
    // Local oriented rectangles for buildings, transport, deck and plant.
    const [x,z,a,b,y,h,c,s]=box
    if(!Number.isFinite(x+z+a+b+y+h+c+s)||h<=0)return
    const wide=abs(a*c)+abs(b*s),deep=abs(b*c)+abs(a*s)
    list.push({x,y,z,a,b,c,s,h,wide,deep})
  }
  const chart=[]
  for(const {box} of boxes())extent(chart,box)
  const near=(list,x,z,r)=>list.filter(b=>abs(b.x-x)<=r+b.wide&&abs(b.z-z)<=r+b.deep)
  function hit(p,q,box,end,pad) {
    let lo=0,hi=end
    const {x,z,y,c,s,a,b,h}=box
    if(max(p[1],q[1])<y-pad||min(p[1],q[1])>y+h+pad)return false
    const ax=p[0]-x,az=p[2]-z,bx=q[0]-x,bz=q[2]-z
    if(min(ax,bx)>box.wide+pad||max(ax,bx)<-box.wide-pad||
       min(az,bz)>box.deep+pad||max(az,bz)<-box.deep-pad)return false
    function clip(u,v,k){
      const du=v-u
      if(abs(du)<1e-8)return abs(u)<=k
      const a=(-k-u)/du,b=(k-u)/du
      lo=max(lo,min(a,b));hi=min(hi,max(a,b))
      return lo<=hi
    }
    return clip(ax*c-az*s,bx*c-bz*s,a+pad)&&clip(ax*s+az*c,bx*s+bz*c,b+pad)&&
      clip(p[1]-y-.5*h,q[1]-y-.5*h,.5*h+pad)
  }

  // Obtain the as-built optical plane including a quarter-turned portrait
  // or paired fascia. Retain triangles *in front* of the plane so that
  // struts, the extending canopy and the vending bay can mask a camera.
  const faces=new Map()
  function glass(piece){
    if(faces.has(piece.id))return faces.get(piece.id)
    const g=work(piece)
    const {pos:p,norm:n,uv}=g.content()
    const result=[]
    for(const [i,count] of g.flats){
      const k=i*2,j=i*3
      if(count!==4||uv[k]>-1.06||uv[k]<-1.46||uv[k+1]>-40||uv[k+1]<-41)continue
      const x=(p[j]+p[j+6])/2,y=(p[j+1]+p[j+7])/2,z=(p[j+2]+p[j+8])/2
      const c=n[j+2],s=n[j]
      const w=hypot(p[j]-p[j+6],p[j+2]-p[j+8]),h=abs(p[j+1]-p[j+7])
      const row=Math.floor((-uv[k+1]-40)*12)
      const prior=result.find(e=>e.c===c&&e.s===s&&e.row===row&&abs(e.y-y)<.02)
      if(prior){
        prior.x=(prior.x+x)/2;prior.z=(prior.z+z)/2;prior.w+=w
      }else result.push({x,y,z,c,s,w,h,row,front:[]})
    }
    for(const t of result){
      const loc=(i)=>{
        const x=p[3*i]-t.x,z=p[3*i+2]-t.z
        return [t.c*x-t.s*z,p[3*i+1]-t.y,t.s*x+t.c*z]
      }
      const dist=i=>t.s*(p[3*i]-t.x)+t.c*(p[3*i+2]-t.z)
      for(let j=0;j<g.idx.length;j+=3){
        const a=g.idx[j],b=g.idx[j+1],c=g.idx[j+2]
        if(max(dist(a),dist(b),dist(c))<.007)continue
        t.front.push([...loc(a),...loc(b),...loc(c)])
      }
    }
    faces.set(piece.id,result)
    return result
  }
  // Two-sided ray/triangle intersection, expressed in the sign's own
  // metre frame. End the ray immediately in front of the image itself.
  function covered(tris,u,v,w,px,py) {
    const rx=px-u,ry=py-v,rz=-w
    for(const tri of tris){
      const [x,y,z,b,c,d,e,f,g]=tri
      if(max(x,b,e)<min(u,px)||min(x,b,e)>max(u,px)||max(y,c,f)<min(v,py)||min(y,c,f)>max(v,py))continue
      const a1=b-x,a2=c-y,a3=d-z,b1=e-x,b2=f-y,b3=g-z
      const h1=ry*b3-rz*b2,h2=rz*b1-rx*b3,h3=rx*b2-ry*b1
      const det=a1*h1+a2*h2+a3*h3
      if(abs(det)<1e-8)continue
      const sx=u-x,sy=v-y,sz=w-z
      const j=(sx*h1+sy*h2+sz*h3)/det
      if(j<0||j>1)continue
      const q1=sy*a3-sz*a2,q2=sz*a1-sx*a3,q3=sx*a2-sy*a1
      const k=(rx*q1+ry*q2+rz*q3)/det
      if(k<0||j+k>1)continue
      const l=(b1*q1+b2*q2+b3*q3)/det
      if(l>=0&&l<.99997)return true
    }
    return false
  }
  function wardPose(w,p){
    const {x,z,y,piece,turn}=p
    const ca=quarter[turn],sa=quarter[(turn+3)%4]
    const c=w[6]*ca-w[7]*sa,s=w[6]*sa+w[7]*ca
    const [east,level,south]=locate(w,x,y,z)
    return [east,south,piece.width/2,piece.depth/2,level,piece.height,c,s]
  }
  const inside=(w,[x,,z],pad=0)=>{
    const dx=x-w[0],dz=z-w[1]
    return abs(dx*w[6]-dz*w[7])<=w[2]-pad&&abs(dx*w[7]+dz*w[6])<=w[3]-pad
  }
  const cameraEyes=new Map()
  function populated(index) {
    const known=cameraEyes.get(index)
    if(known)return known
    const w=city.wards[index]
    const seats=plan(index)
    const fixtures=[]
    for(const seat of seats){
      const k=fixtures.length
      const lot=wardPose(w,seat)
      extent(fixtures,lot)
      if(fixtures.length>k){fixtures[k].piece=seat.piece;fixtures[k].lot=lot}
    }
    const street={index,w,fixtures}
    cameraEyes.set(index,street)
    return street
  }
  function offer(group,t,street,fixture,priority=0,far=false) {
    const {index,w,fixtures}=street
    const id=fixture?fixture.piece.id:group
    const rank=priority+min(55,fixtures.filter(q=>q.y-w[4]<2&&q.h>.8).length)+min(20,w[9])
    ;(found[group]??=[]).push({...t,wid:index,ward:w,id,fixture,street,rank,far})
  }
  const signs=/^(?:shelter [0-3]|pavilion (?:BROTH|BATHS|STEAM PRESS)|shopfront-(?:leaf-press|ember-flatbread|grain-mill|stitch-loft|survey-yard|shard-kiln))$/
  const active=world.__actualPlazas||[]
  const phased=new Set(active.map(p=>p.index))
  const wards=city.wards.map((w,i)=>[hypot(w[0],w[1]),i]).sort((a,b)=>a[0]-b[0])
  for(const [,i] of wards.slice(0,178)){
    if(phased.has(i))continue
    const street=populated(i)
    for(const f of street.fixtures){
      if(!signs.test(f.piece.id))continue
      for(const q of glass(f.piece)){
        const [x,y,z]=locate(f.lot,q.x,q.y,q.z)
        const c=q.c*f.c-q.s*f.s,s=q.c*f.s+q.s*f.c
        const t={...q,x,y,z,c,s}
        const key=f.piece.id.startsWith('shop')?'shop':f.piece.id.startsWith('shelter')?'stop':q.h<1?'neon':'counter'
        const accent=(q.row+climate*5)%12
        offer(key,t,street,f,key==='neon'&&q.w>5?42:accent*.48+min(8,q.w*2.5))
      }
    }
    if(cameraEyes.size>=80&&['shop','neon','counter','stop'].every(k=>(found[k]?.length??0)>12))break
  }

  // The tower walls and street arcades use their actual eight-vertex
  // drawing. Do not infer addresses from a sample plot or a mock lot.
  const panels=world.__cityRoot.getChildMeshes().find(m=>m.name==='City • commercial façades')
  if(panels){
    const p=panels.getVerticesData('position'),n=panels.getVerticesData('axis'),spec=panels.getVerticesData('spec')
    for(let i=0;i+7<p.length/3;i+=8){
      const j=3*i,k=4*i
      const x=(p[j]+p[j+6])/2,y=(p[j+1]+p[j+7])/2,z=(p[j+2]+p[j+8])/2
      const w=spec[k],h=spec[k+1],s=n[j],c=n[j+2],row=Math.round(spec[k+2])
      const wid=city.wards.findIndex(w=>inside(w,[x,y,z],-2.1)&&w[4]<y)
      if(wid<0||phased.has(wid))continue
      const group=h<3?'arcade':w>h?'board':'tower'
      const plate={x,y,z,w,h,s,c,row,phase:spec[k+3]}
      offer(group,plate,populated(wid),null,group==='board'?40-y*.038:0,true)
    }
  }

  const rays=[ [0,0],[-.427,-.396],[.427,-.396],[-.427,.396],[.427,.396] ]
  function test(t,room,offset,v,d,scale=1) {
    const p=aim(t,offset,v,d)
    const end=t.far?max(.1,1-2.6/hypot(offset,v,d)):1
    let count=0
    for(const [j,k] of rays){
      const w=j*t.w*scale,h=k*t.h*scale
      const q=aim(t,w,h)
      if(room.some(b=>hit(p,q,b,end,.063))||t.front&&covered(t.front,offset,v,d,w,h)){
        if(!j)return 0
      }else count++
    }
    return count
  }
  function record(name,t,from,at,fov,clear,eye){
    const lens={name,from,at,fov,wait:60,metric:true}
    views.push(lens)
    const proof={ward:t.wid,id:t.id,company:names[t.row],campaign:t.row,phase:t.phase,
      pane:[t.x,t.y,t.z,t.w,t.h,t.c,t.s],clear,eye,fixtures:t.street.fixtures.length}
    coverage[name]=proof
  }
  // The standard placement survey reserves only a lantern's base. A
  // camera looking up from an actual sidewalk can be metres below its
  // outstretched arm. Measure both sets of lights off the issued mesh.
  let guards
  function overhead(screen,fixtures){
    for(const {piece,lot} of fixtures){
      if(piece?.id!=='street lantern')continue
      if(!guards){
        const pos=work(piece).content().pos
        guards=[]
        for(const side of [-1,1]){
          let x=Infinity,y=Infinity,z=Infinity,a=-Infinity,b=-Infinity,c=-Infinity
          for(let j=0;j<pos.length;j+=3)if(pos[j+2]*side>.13&&pos[j+1]>2.9){
            x=min(x,pos[j]);a=max(a,pos[j])
            y=min(y,pos[j+1]);b=max(b,pos[j+1])
            z=min(z,pos[j+2]);c=max(c,pos[j+2])
          }
          if(a>x)guards.push([.5*(a+x),y,.5*(c+z),.5*(a-x),.5*(c-z),b-y])
        }
      }
      for(const [u,v,w,a,b,h] of guards){
        const [x,y,z]=locate(lot,u,v,w)
        extent(screen,[x,z,a+.09,b+.09,y-.12,h+.22,lot[6],lot[7]])
      }
    }
  }
  // A slender mast or a pedestrian canopy could miss all five corner
  // rays while crossing the centre of the line. Check along the baseline
  // and shoulders of the lettering as well as all four corners.
  function readLine(t,room,from){
    let count=0
    for(let j=-7;j<=7;j++)for(const k of [-.224,.174]){
      const dest=aim(t,t.w*j/15,t.h*k)
      if(!room.some(b=>hit(from,dest,b,1,.11)))count++
    }
    return count
  }
  function pair(key) {
    const list=found[key]??[]
    if(!list.length)return
    const weight=t=>t.rank-(chosen.has(names[t.row])?24:0)
    list.sort((a,b)=>weight(b)-weight(a))
    let best,bestScore=-Infinity
    for(const t of list.slice(0,96)){
      const {street:{w,fixtures},far}=t
      const aircraft=key==='board'||key==='tower'
      const rise=t.y-w[4]-eyeHeight
      const aperture=max(.66*t.w,1.228*t.h)
      const close=max(1.88,aperture,aircraft?0:.72*rise)
      const allowance=far?min(560,close*2.4+10):max(21,close*2.7)
      const room=near(chart,t.x,t.z,allowance)
      room.push(...near(fixtures,t.x,t.z,allowance).filter(b=>t.fixture!==b))
      const locate=(context)=>{
        let peak,high=-Infinity
        const angles=context?[.44,-.46,.21,-.19,0]:[-.209,.242,-.047,0]
        const distance=context?[1.93,2.38,1.54,1.26]:[1.084,.944,.792,1.238]
        for(const m of distance)for(const angle of angles){
          const d=close*m,offset=d*angle
          const v=aircraft?-.28*t.h: -rise
          const from=aim(t,offset,v,d)
          if(!aircraft&&!inside(w,from,.72))continue
          const clear=test(t,room,offset,v,d)
          if(clear<4)continue
          // Occupied rear alleys and approaches with actual equipment in
          // frame are preferable to an otherwise equal empty wall.
          let local=0
          for(const b of fixtures){
            if(b===t.fixture||b.h<.36||b.y>from[1]+5||b.y+b.h<from[1]-1.61)continue
            const u=b.x-from[0],r=b.z-from[2],a=t.x-from[0],l=t.z-from[2]
            const forward=(u*a+r*l)/hypot(a,l),side=abs(u*l-r*a)/hypot(a,l)
            if(forward>.7&&forward<min(38,4*d)&&side<forward*.79)local++
          }
          const score=25*clear+min(10,local)*(context?1.8:.75)-
            18*abs(m-(context?1.92:1.06))-12*abs(abs(angle)-(context?.41:.217))
          if(score<=high)continue
          const shift=context?-offset*.282:0
          const at=aim(t,shift,context&&!aircraft?-.22*rise+.18:0)
          const fov=context?1.014:min(1.18,max(.782,2*Math.atan(.612*aperture/hypot(d,v,offset))*1.21))
          peak={score,from,at,fov,clear,eye:aircraft?'flight':eyeHeight}
          high=score
        }
        return peak
      }
      const detail=locate(false)
      if(!detail)continue
      const street=locate(true)
      const score=detail.score+(street?.score||0)+weight(t)*.74
      if(score>bestScore){bestScore=score;best={t,detail,street}}
      if(detail.clear===5&&street?.clear===5&&bestScore>weight(list[0])*.74+250)break
    }
    if(!best)return
    const {t,detail,street}=best
    chosen.add(names[t.row])
    for(const [suffix,v] of [['',detail],['-street',street]]){
      if(v)record('ad-'+key+suffix,t,v.from,v.at,v.fov,v.clear,v.eye)
    }
  }
  for(const group of ['neon','stop','shop','counter','arcade','board','tower'])pair(group)
  for(const p of active){
    const {id,index,width,height,base,x,y,z,c,s}=p
    const street=populated(index),streetLevel=base+eyeHeight
    const row=id==='serevin'?0:id==='tenrib'?1:2
    const t={x,y:y+.455*height,z,c,s,w:width,h:.86*height,row,wid:index,id,street}
    const room=near(chart,x,z,height*2.17)
    room.push(...street.fixtures)
    overhead(room,street.fixtures)
    // exhibition.title puts the optical plane 106/119 units ahead of
    // the spindle in a drawing of diameter 1,000. Character height
    // scales with the width. Only the 41-unit rise uses vertical scale.
    const front=width*(row===0?.106:.119)
    const typeScale=(row===0?1.12:1.06)*width
    const title={...t,y:y+.041*height+.093*typeScale,h:.165*typeScale,w:.789*typeScale}
    let best,peak=-Infinity
    // Eye-level approach on the existing crossing. Keep a line of
    // sight to the publisher's enlarged baseline as well as the product.
    for(const side of [1,-1]){
      const streetSign={...title,x:x+s*side*front,z:z+c*side*front}
      for(const u of [-7.24,7.24,-5.98,5.98,-4.35,4.35,-2.88,2.88,-.35]){
        for(const step of [.483,.463,.441,.425,.392,.375,.363,.339,.31]){
          const d=side*step*width,v=streetLevel-t.y
          const from=aim(t,u,v,d)
          if(!inside(street.w,from,1))continue
          const clear=test(t,room,u,v,d,.76)
          if(clear<3)continue
          const type=test(streetSign,room,u,streetLevel-streetSign.y,d-side*front,1.087)
          if(type<1)continue
          const ink=readLine(streetSign,room,from)
          const score=clear*3+type*3+ink*6+step*11+(abs(u)>5.8?5:0)
          if(score<peak)continue
          const low=Math.atan2(y-streetLevel,abs(d)),high=Math.atan2(y+height-streetLevel,abs(d))
          const at=aim(t,0,streetLevel-t.y+abs(d)*Math.tan((low+high)*.5-.024))
          const fov=min(1.42,max(1.106,high-low+.331))
          best={from,at,fov,clear,type,ink};peak=score
        }
      }
    }
    if(best){
      record('ad-'+names[row].toLowerCase()+'-street',t,best.from,best.at,best.fov,best.clear,eyeHeight)
      coverage[views.at(-1).name].titleRays=best.type
      coverage[views.at(-1).name].ink=best.ink
    }
    let hero,score=-Infinity
    for(const side of [1,-1])for(const radius of [1.22,1.063,1.38,1.64,.876])
      for(const r of [-.14,.17,.36,-.37,.04])for(const elevation of [-.022,.232,.386,-.195]){
        const d=side*radius*height,u=d*r,v=elevation*height
        if(score>=max(0,5*3+5*2-abs(radius-1.22)*2-abs(r+.14)-abs(elevation+.022)))continue
        const clear=test(t,room,u,v,d)
        if(clear<3)continue
        const mark={...title,x:x+s*side*front,z:p.z+c*side*front}
        // Use the physical depth of the typography. A front or back
        // approach sees the corresponding half-turn of this one drawing.
        const type=test(mark,room,u,t.y+v-mark.y,d-side*front,.94)
        if(type<3)continue
        const weight=clear*3+type*2-abs(radius-1.22)*2-abs(r+.14)-abs(elevation+.022)
        if(weight<=score)continue
        const from=aim(t,u,v,d)
        const fov=2*Math.atan(.629*height/hypot(d,u))
        score=weight
        hero={from,at:aim(t),fov,clear,type}
      }
    if(hero){
      record('ad-'+names[row].toLowerCase(),t,hero.from,hero.at,hero.fov,hero.clear,'flight')
      coverage[views.at(-1).name].titleRays=hero.type
    }
  }
  if(!views.length)throw Error('No unblocked signs for '+theme)
  return {views,coverage,theme,counts:Object.fromEntries(Object.entries(found).map(([key,rows])=>[key,rows.length]))}
}

function install(src){
  const hook='const kit = inventory(theme)'
  if(!src.includes(hook))throw Error('Missing street kit')
  return "import { Works as LensDrawing } from '../port/kit'\nimport { capitalBoxes as lensBoxes } from './chart'\n"+src.replace(hook,hook+`
  globalThis.__neonSurvey={
    city,theme,
    plan: (i)=>furnish(city.wards[i],city,kit),
    boxes: ()=>lensBoxes(globalThis.__studyCity),
    work: (piece)=>{
      const g=new LensDrawing()
      piece.build(g,true)
      forecourt(g,theme,piece,true)
      return g.g
    }
  }`)
}
// Hosted address-only rehearsal. Supply the exact deployment snapshot.
// Frame the same cabinet batch as cityMedia without launching the client.
//   node tools/capital/dispatch/neonlens.mjs --survey seatplan/live.json [neon.json]
async function verify(file,output){
  const {library,Works}=await import('../terrace/load.mjs')
  const {inventory,furnish}=await library('../urban/fittings.ts')
  const {forecourt}=await library('layers/forecourt.ts')
  const {capitalBoxes,building,address}=await library('../urban/chart.ts')
  const {plazaPlan}=await library('projectors/survey.ts')
  const {streetPlan,retired}=await library('projectors/plan.ts')
  const {commissions}=await library('products/survey.ts')
  const {display}=await library('../urban/media/screens.ts')
  const signed=JSON.parse(readFileSync(file,'utf8'))
  const city=signed.capital??signed.site?.capital
  if(!city?.gate)throw Error('Survey requires a complete capital')
  const theme=['alpine','badlands','ice'][city.gate[6]]
  const plazas=plazaPlan(city),frontage=streetPlan(city),kit=inventory(theme)
  const lots=[]
  for(const w of city.wards){
    const plaza=plazas.at.get(w)
    for(let i=w[8];i<w[8]+w[9];i++){
      if(plaza&&retired(plaza,i))continue
      const a=address(city,i),f=a[5]
      if(f!==15&&(f<46||f>67))continue
      const lot=building(w,a)
      if(f===15){lot[8]=5;lot[9]=0}
      lots.push(lot)
    }
  }
  const batch={p:[],axis:[],uv:[],spec:[],index:[]}
  const sequence=commissions(lots,theme,city)
  let entry
  do{entry=sequence.next()}while(!entry.done)
  for(const site of entry.value)display(batch,site,true)
  const mesh={name:'City • commercial façades',getVerticesData:name=>batch[name==='position'?'p':name]}
  const study=neonViews({
    __studyCity:city,__actualPlazas:plazas.sites,__cityRoot:{getChildMeshes:()=>[mesh]},
    __neonSurvey:{
      city:frontage,theme,
      plan:i=>furnish(frontage.wards[i],frontage,kit),
      boxes:()=>capitalBoxes(city),
      work(piece){
        const g=new Works()
        piece.build(g,true)
        forecourt(g,theme,piece,true)
        return g.g
      }
    }
  })
  console.log(file,theme,study.counts,'signed views',study.views.length)
  for(const shot of study.views){
    const t=study.coverage[shot.name]
    if(![...shot.from,...shot.at,shot.fov].every(Number.isFinite)||!(t.clear>=3))throw Error(shot.name+' invalid survey')
    console.log(shot.name,t.company,'rays',t.clear,t.titleRays??'-','line',t.ink??'-','ward',t.ward,t.id,
      'frame',shot.from.concat(shot.at).map(n=>+n.toFixed(3)),+shot.fov.toFixed(3))
  }
  if(output)writeFileSync(output,JSON.stringify(study,null,2))
}

if(source==='--survey')await verify(dest,process.argv[4])
else {
const anchor="if(process.env.CITYLIFE&&id.endsWith('/sandbox/urban/fittings.ts')){"
const select="writeFileSync(folder+'/itinerary.json',JSON.stringify({mission,W,H,list},null,2))"
const field=readFileSync(source,'utf8')
if(!field.includes(anchor)||!field.includes(select))throw Error('field.mjs changed, please check hooks')
const extra=`const survey=await page.evaluate(${neonViews.toString()})
 writeFileSync(folder+'/neon.json',JSON.stringify(survey,null,2))
 log('sign survey',survey.theme,survey.counts,Object.keys(survey.coverage))
 list=survey.views
 `
writeFileSync(dest,field.replace(anchor,`if(id.endsWith('/sandbox/urban/fittings.ts'))return (${install.toString()})(src)
 ${anchor}`).replace(select,extra+select))
}
