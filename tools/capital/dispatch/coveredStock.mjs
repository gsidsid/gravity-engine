// Hosted Node 24. Use the street model seen by the worker, not direct
// calls to individual shop builders. All samples read the uploaded panel.
import {Works,library} from '../terrace/load.mjs'
const {drawStreet}=await library('../view/streetModels.ts')
const {prepareWorks}=await library('../port/prepared.ts')
const {roofStudy,mapRoofs,side,count,n:usable}=await library('../urban/daylight/relief.ts')
const {size:pixels,pages}=await library('../urban/daylight/elevations.ts')
const {dimensions}=await library('../urban/chart.ts')
const {estateIndex,firstAddition,familyLimit}=await library('../urban/estates/ledger.ts')
const {buildingWorks}=await library('fabric/surfaces.ts')
const {tenants,fitOut}=await library('tenants/leases.ts')
const {indoors}=await library('merchants/shelter.ts')
const {diningRoom}=await library('merchants/diningPlan.ts')
const {tenancy}=await library('merchants/trades/plan.ts')
const {bankingRoom}=await library('branches/survey.ts')
const {garageEV}=await library('garages/plan.ts')
const {property,serviceBed}=await library('garages/parcel.ts')
const {salesLayout,salesGrade}=await library('garages/salesPlan.ts')
const {metal}=await library('../port/metalwork.ts')
const {tile}=await library('../port/kit.ts')
const {dot,cross,sub}=await library('../vessel/geometry.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const zones={outside:0,flashing:0,heated:-1,shelter:-2}
const fail=new Map()
let checks=0,models=0,measured=0,heated=0,rooms=0,roofs=0,points=0,stocks=0
function expect(ok,why,where){
  checks++
  if(ok)return
  if(!fail.has(why))fail.set(why,{count:0,samples:[]})
  const q=fail.get(why)
  if(q.count++<5)q.samples.push(where)
}
function finish(w){
  const writer=prepareWorks(w,false,true)
  let result=writer.next()
  while(!result.done)result=writer.next()
  return result.value
}

// An existing writer, two sibling drawings and an inherited shop all
// append to one street. Clearing it must clear every view without
// leaking state to the next address. Include a measured window in the room.
function chain(theme){
  const owner=new Works(),unrelated=new Works()
  const shell=buildingWorks(owner,theme),branch=fitOut(shell,tenants[31])
  const sibling=buildingWorks(owner,theme)
  let prior=0
  owner.chartStock=()=>{prior++}
  const seats=[]
  function piece(w,y,tag){
    const k=w.g.pos.length/3
    w.g.box(metal.grit(0x54736f),[0,y,0],[8,.11,6])
    seats.push([k,w.g.pos.length/3,tag])
  }
  piece(owner,10,'roof')
  shell.heatedFloor(()=>piece(shell,1,'heated'))
  indoors(branch,()=>{
    piece(branch,2,'shelter')
    branch.sheet(tile.glazing,0xffffff,[[-2,4,0],[2,4,0],[2,2,0],[-2,2,0]],[0,0,1])
  })
  indoors(sibling,()=>sibling.heatedFloor(()=>piece(sibling,3,'shelter')))
  indoors(shell,()=>piece(shell,4,'shelter'))
  expect(shell.chartStock===branch.chartStock&&sibling.chartStock===owner.chartStock,
    'views detached',theme)
  expect(!unrelated.chartStock,'cross-address callback',theme)
  mapRoofs(owner,roofStudy(31,0,40,30,100),2)
  const {panel,data}=finish(owner)
  for(const [i,k,tag] of seats)for(let v=i;v<k;v++){
    if(data.normal[3*v+1]<.82)continue
    const u=panel[4*v],h=panel[4*v+1]
    expect(tag==='roof'?u>0&&h< -2:u===zones[tag]&&h===0,'nested '+tag,[theme,u,h])
  }
  expect(owner.faces.length>0,'missing glazing control',theme)
  for(const {at,id} of owner.faces)for(let i=at;i<at+4;i++)
    expect(panel[4*i]===4&&panel[4*i+1]===2&&panel[4*i+2]===id,'glazing overwritten',theme)
  expect(prior===1,'previous callback bypassed',[theme,prior])
  expect(!owner.chartStock&&!branch.chartStock&&!sibling.chartStock&&!shell.chartStock,
    'retained callback',theme)
}

function installed(theme,family,variant,level,charted){
  const id=[theme,family,variant,level,charted?'roof':'native'].join('/')
  const w=new Works(),size=dimensions(family,0)
  const roof=charted?roofStudy(family,variant,...size):undefined
  drawStreet(w,{theme,family,variant,level,roof})
  const raw=w.g.finish,uv=w.g.uv
  const {panel,data:{position:p,normal:n,uv:art,indices:ix}}=finish(w)
  if(!panel)throw Error(id+' missing panel')
  // Resolve the expected texel independently from the surveyed address.
  // An exposed slab can carry an atlas projection when this plot has a
  // roof study. Neither a sign's fitted width nor a de-iced face is one.
  function validRoof(i){
    if(!roof)return false
    const {width,depth,slot}=roof
    const u=(slot%count+.5)*side/pixels+usable/(2*width*pixels)*p[3*i]
    const v=(Math.floor(slot/count)+.5)*side/(pixels*pages)+usable/(2*depth*pixels*pages)*p[3*i+2]
    return panel[4*i]===Math.fround(u)&&panel[4*i+1]===Math.fround(-2-level-v)
  }
  models++
  let room=0,outside=0,warm=0,atlas=0,changed=0,leaked=0,replace=0
  for(let i=0;i<p.length/3;i++){
    const value=panel[4*i],v=panel[4*i+1],y=p[3*i+1]
    if(value===-2){
      room++
      if(y>6.05)leaked++
    }
    if(value===-1)warm++
    if(value>0&&v< -2){
      atlas++
      expect(validRoof(i),'wrong roof coordinates',[id,i,value,v])
    }
    if(y>7&&n[3*i+1]>.84&&value>=0)outside++
    if(raw[i*2+1]>=64){
      stocks++
      if(panel[i*4+2]!==raw[i*2+1]||Math.abs(panel[i*4+3]-raw[i*2])>1e-6)changed++
      if(Math.abs(art[i*2]-uv[i*2])>1e-5||Math.abs(art[i*2+1]-uv[i*2+1])>1e-5)replace++
    }
  }
  expect(!changed,'changed coating',[id,changed])
  expect(!replace,'changed material chart',[id,replace])
  expect(outside>0&&!leaked,'exterior shelter',[id,outside,leaked])
  expect(charted?atlas>0:atlas===0,'roof projection',[id,atlas])
  expect(!w.chartStock&&!w.heated,'uncleared drawing',id)
  for(const {at,id:sheet,p:corners,normal} of w.faces){
    const width=Math.hypot(...sub(corners[0],corners[1]))
    const height=Math.hypot(...sub(corners[0],corners[3]))
    const sign=dot(cross(sub(corners[1],corners[0]),sub(corners[0],corners[3])),normal)<0?-1:1
    for(let i=at;i<at+4;i++){
      measured++
      expect(panel[4*i]===Math.fround(width)&&panel[4*i+1]===Math.fround(height)&&
        panel[4*i+2]===sheet&&panel[4*i+3]===sign*(1+at%613),'fitted elevation',[id,sheet,i])
    }
  }
  heated+=warm;rooms+=room;roofs+=atlas
  console.log(id,'triangles',ix.length/3,'sheltered',room,'heated',warm,'mapped roof',atlas,
    'exposed high points',outside,'surveyed sheets',w.faces.length)

  // Ray to a known walking plane or a machine foot. Test all three
  // corners of every hit, so interpolation cannot hide a mixed triangle.
  const tests=[]
  function point(label,x,z,low,high,tag='shelter'){
    tests.push({label,x,z,low,high,tag})
  }
  function scan(){
    const top=Math.max(...tests.map(q=>q.high))+.001
    for(let j=0;j<ix.length;j+=3){
      const a=3*ix[j],b=3*ix[j+1],c=3*ix[j+2]
      if(n[a+1]<.71||n[b+1]<.71||n[c+1]<.71||Math.min(p[a+1],p[b+1],p[c+1])>top)continue
      const x=p[a],z=p[a+2],u=p[b]-x,t=p[b+2]-z,v=p[c]-x,h=p[c+2]-z,det=u*h-t*v
      if(Math.abs(det)<1e-12)continue
      for(const q of tests){
        const dx=q.x-x,dz=q.z-z,s=(dx*h-dz*v)/det,r=(dz*u-dx*t)/det
        if(s< -1e-6||r< -1e-6||s+r>1.000001)continue
        const y=p[a+1]+(p[b+1]-p[a+1])*s+(p[c+1]-p[a+1])*r
        if(y<q.low-1e-5||y>q.high+1e-5)continue
        points++
        q.hit=true
        const values=[panel[4*ix[j]],panel[4*ix[j+1]],panel[4*ix[j+2]]]
        const valid=values.every((value,k)=>q.tag==='outside'&&charted?
          validRoof(ix[j+k]):value===zones[q.tag]&&panel[4*ix[j+k]+1]===0)
        expect(valid,q.label+' weather',[id,q.x,y,q.z,q.tag,values])
      }
    }
    for(const q of tests)expect(q.hit,q.label+' missing',[id,q.x,q.z,q.low,q.high])
  }
  return {id,p,n,panel,point,scan}
}

function parking(theme,f,k,lod,charted=false){
  const {id,p,panel,point,scan}=installed(theme,f,k,lod,charted)
  const {v,bed}=property(f),{charger:[x,y,z],bay}=garageEV(f)
  for(const a of [-1,1]){
    point('guard socket',x+a*(.675+.111),z+(a<0?.227:.519),y+.143,y+.145)
    point('guard head',x+a*.675+.019,z+(a<0?.227:.519)+.012,y+.828,y+.852)
    point('charger shoe',x+.173+a*.461,z-.196,y+.143,y+.145)
    point('passage',a*1.799,v-2.429,.038,.04,'heated')
  }
  point('EV table',bay[0]+.221,bay[2]-.37,.037,.039,'heated')
  for(const a of [4.064,4.729,5.553,6.621,6.956])for(const d of [.812,1.514,2.079,2.673])
    point('ticket path',a,v-d,.034,.084)
  let machine=0,wet=0
  for(let i=0;i<p.length;i+=3){
    if(Math.abs(p[i]-5.553)>.804||p[i+1]<.092||p[i+1]>2.438||
        p[i+2]<v-3.823||p[i+2]>v-2.808)continue
    machine++
    if(panel[4*(i/3)]!==-2)wet++
  }
  expect(machine>=12&&!wet,'pay housing',[id,machine,wet])
  if(k===1){
    point('service floor',bed-2.942,v-4.39,.043,.045)
    for(const a of [-1,1])point('cradle',bed+a*.811,v-5.425,serviceBed-.001,serviceBed+.001)
    point('heated sill',5.553,v-.243,.015,.035,'heated')
  }else{
    const layout=salesLayout(f)
    for(const a of [4.416,6.442,8.895,9.55])point('gallery link',a,v-6.447,.038,.04)
    for(const q of layout.cars)for(const h of [-1,1])
      point('display shoe',q.x+h*.756*q.c,q.z-h*.756*q.s,q.y-.001,q.y+.001)
    const {x,half}=layout.gate
    for(const t of [5.553,x-half-.127,x+half+.127,13.02])
      point('external approach',t,v-.201,.009,.015,'outside')
    for(const ox of [.04,-.33,.33,-half+.051,half-.051])for(const d of [.044,.127,.34,.552]){
      const h=salesGrade*d/.674
      point('entrance sill',x+ox,v-d,h-.0002,h+.0002)
      const cover=d<.15?2.991:3.1385
      point('entrance flashing',x+ox,v-d,cover-.0002,cover+.0002,'flashing')
    }
  }
  scan()
}

// Pick actual occupied estates, prioritising those with a further
// fitOut wrapper. Include both sides of occupied floor plans.
function shops(theme){
  const order=[...Array.from({length:30},(_,i)=>16+i),
    ...Array.from({length:familyLimit-firstAddition},(_,i)=>firstAddition+i)]
  order.sort((a,b)=>Number(!!tenants[b])-Number(!!tenants[a]))
  const chosen=new Map(),trades=new Set()
  for(const f of order){
    const index=estateIndex(f)
    for(const s of [-1,1]){
      const d=diningRoom(theme,index,s),p=d??tenancy(theme,index,s)
      if(!p)continue
      const trade=d?'dining':p.use
      if(trades.has(trade))continue
      trades.add(trade)
      if(!chosen.has(f))chosen.set(f,[])
      chosen.get(f).push({p,d,trade,s})
    }
  }
  expect(trades.size===9,'missing trade coverage',[theme,...trades])
  let levelOne=true
  for(const [f,uses] of chosen){
    for(const lod of levelOne?[1,2]:[2]){
      const {point,scan,id,p:P,panel}=installed(theme,f,0,lod,true)
      for(const {p,d,trade,s} of uses){
        const width=d?p.width:p.w
        for(const f of [.183,.419,.582,.806]){
          const x=s*(p.start+width*f)
          point(trade+' floor',x,p.front+1.157,.017,.025)
        }
        let equipment=0
        for(let i=0;i<P.length;i+=3)if(P[i]*s>p.start+.145&&P[i]*s<p.start+width-.145&&
          P[i+2]>p.front+.141&&P[i+2]<p.front+p.depth-.21&&P[i+1]>.173&&P[i+1]<2.78&&
          panel[4*(i/3)]===-2)equipment++
        expect(equipment>10,'interior equipment',[id,trade,equipment])
      }
      scan()
    }
    levelOne=false
  }
}

for(const theme of themes){
  chain(theme)
  for(const f of [99,100,101])for(const k of [1,2])for(const level of [0,1,2])
    parking(theme,f,k,level)
  for(const k of [1,2])parking(theme,100,k,2,true)
  for(const f of [35,37]){
    const {point,scan}=installed(theme,f,1,2,false)
    const {entry,front}=bankingRoom(f)
    point('bank threshold',entry,front-2.85+.722,.023,.025,theme==='ice'?'heated':'outside')
    scan()
  }
  shops(theme)
}
const issues=[...fail.values()].reduce((a,q)=>a+q.count,0)
console.log({models,checks,points,measured,stocks,heated,rooms,roofs,issues})
for(const [k,q] of fail)console.log(k,JSON.stringify(q))
if((issues||!models||!points||!measured||!heated||!rooms||!roofs)&&process.env.STRICT!=='0')process.exitCode=1
